//! The pet hands you things: a download or a screenshot that just landed shows up in its
//! paws, and any file it holds can be dragged straight out into another app.
//!
//! Only looks at names, sizes and dates of new files at the top of your Downloads and
//! screenshot folders. It never opens them, and nothing leaves the computer.

use crate::store::{expand_home, Settings};
use notify::{EventKind, RecursiveMode, Watcher};
use serde_json::json;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant, SystemTime};
use tauri::{AppHandle, Emitter};

/// Browsers write to one of these first and rename it when it's done.
fn half_done(p: &Path) -> bool {
    let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    matches!(ext.as_str(), "crdownload" | "download" | "part" | "partial" | "tmp" | "opdownload" | "aria2" | "filepart")
}
fn hidden(p: &Path) -> bool {
    p.file_name().map_or(true, |n| {
        let n = n.to_string_lossy();
        n.starts_with('.') || n.starts_with('~') || n == "Icon\r" || n == "desktop.ini"
    })
}

/// Where screenshots are saved: the folder picked in macOS's screenshot options, else the Desktop.
fn shots_dir() -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    {
        let out = std::process::Command::new("defaults").args(["read", "com.apple.screencapture", "location"]).output().ok();
        if let Some(o) = out.filter(|o| o.status.success()) {
            let p = expand_home(String::from_utf8_lossy(&o.stdout).trim());
            if p.is_dir() {
                return Some(p);
            }
        }
        dirs::desktop_dir()
    }
    #[cfg(not(target_os = "macos"))]
    {
        dirs::picture_dir().map(|p| p.join("Screenshots")).filter(|p| p.is_dir())
    }
}
/// Set to copy screenshots instead of saving them? Then there's never a file to hand over.
#[tauri::command]
pub fn shots_copied() -> bool {
    #[cfg(target_os = "macos")]
    {
        let out = std::process::Command::new("defaults").args(["read", "com.apple.screencapture", "target"]).output();
        out.map_or(false, |o| String::from_utf8_lossy(&o.stdout).trim() == "clipboard")
    }
    #[cfg(not(target_os = "macos"))]
    false
}
/// macOS marks its own screenshots, whatever language their names are in.
#[cfg(target_os = "macos")]
fn is_shot(p: &Path) -> bool {
    use std::os::unix::ffi::OsStrExt;
    extern "C" {
        fn getxattr(path: *const i8, name: *const i8, v: *mut u8, size: usize, pos: u32, opt: i32) -> isize;
    }
    let Ok(c) = std::ffi::CString::new(p.as_os_str().as_bytes()) else { return false };
    unsafe { getxattr(c.as_ptr() as *const i8, c"com.apple.metadata:kMDItemIsScreenCapture".as_ptr() as *const i8, std::ptr::null_mut(), 0, 0, 0) > 0 }
}
#[cfg(not(target_os = "macos"))]
fn is_shot(p: &Path) -> bool {
    crate::watcher::kind_of(p) == Some("image")
}

/// A brand-new file, not an old one that was edited, renamed or moved here.
fn brand_new(born: Option<Duration>, finished_download: bool) -> bool {
    finished_download || born.map_or(false, |a| a < Duration::from_secs(120))
}

pub fn start(app: AppHandle, settings: Arc<RwLock<Settings>>) {
    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel::<notify::Result<notify::Event>>();
        let Ok(mut watcher) = notify::recommended_watcher(move |e| {
            let _ = tx.send(e);
        }) else {
            return;
        };
        let downloads = dirs::download_dir();
        let shots = shots_dir();
        for d in [&downloads, &shots].into_iter().flatten() {
            let _ = watcher.watch(d, RecursiveMode::NonRecursive);
        }
        // file -> (size when last looked, since when it's been that size)
        let mut pending: HashMap<PathBuf, (u64, Instant)> = HashMap::new();
        let mut done: HashMap<PathBuf, Instant> = HashMap::new();
        let mut half_at: Option<Instant> = None;
        loop {
            // (asleep until something happens; only checks often while a file is settling)
            let wait = if pending.is_empty() { Duration::from_secs(3600) } else { Duration::from_millis(400) };
            match rx.recv_timeout(wait) {
                Ok(Ok(ev)) if matches!(ev.kind, EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_)) => {
                    if !settings.read().map(|s| s.hand_files).unwrap_or(false) {
                        pending.clear();
                        continue;
                    }
                    for p in ev.paths {
                        let dir = p.parent();
                        // (names can differ in case or go through /private: the last part is enough here)
                        let in_dir = |d: &Option<PathBuf>| d.as_deref().map_or(false, |d| dir == Some(d));
                        if !in_dir(&downloads) && !in_dir(&shots) {
                            continue;
                        }
                        if half_done(&p) {
                            half_at = Some(Instant::now());
                        } else if !hidden(&p) && !done.contains_key(&p) {
                            pending.entry(p).or_insert((0, Instant::now()));
                        }
                    }
                }
                Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => return,
                _ => {}
            }
            let mut ready = vec![];
            pending.retain(|p, (size, since)| {
                let Ok(m) = std::fs::metadata(p) else { return since.elapsed() < Duration::from_secs(5) };
                if !m.is_file() {
                    return false;
                }
                if m.len() != *size {
                    *size = m.len();
                    *since = Instant::now();
                    return true;
                }
                if *size == 0 {
                    return since.elapsed() < Duration::from_secs(600); // (Firefox saves its place with an empty file)
                }
                if since.elapsed() < Duration::from_millis(900) {
                    return true;
                }
                let born = m.created().ok().and_then(|t| SystemTime::now().duration_since(t).ok());
                let shot = is_shot(p);
                let from_browser = half_at.map_or(false, |t| t.elapsed() < Duration::from_secs(4));
                let dl = downloads.as_deref() == p.parent();
                if (shot || dl) && brand_new(born, dl && from_browser) {
                    ready.push((p.clone(), *size, shot));
                }
                false
            });
            done.retain(|_, t| t.elapsed() < Duration::from_secs(3600));
            // a whole pile at once is something being copied in, not you downloading
            if ready.len() > 10 {
                continue;
            }
            for (p, size, shot) in ready {
                done.insert(p.clone(), Instant::now());
                let name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
                let _ = app.emit("fresh-file", json!({
                    "path": p.to_string_lossy(),
                    "name": name,
                    "size": crate::watcher::human_size(size),
                    "shot": shot,
                }));
            }
        }
    });
}

/// Drag these files out of the pet, as if from Finder. Must run on the main thread, with
/// the mouse button still down. "handed" is emitted when you let go.
#[cfg(target_os = "macos")]
pub fn drag_out(app: AppHandle, ns: *mut std::ffi::c_void, paths: &[String]) -> bool {
    use crate::cover::{class, sel, send, Id, Rect};
    use std::ffi::{c_char, CString};
    use std::sync::OnceLock;
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Pt {
        x: f64,
        y: f64,
    }
    extern "C" {
        fn objc_allocateClassPair(sup: Id, name: *const c_char, extra: usize) -> Id;
        fn objc_registerClassPair(c: Id);
        fn class_addMethod(c: Id, sel: Id, imp: *const (), types: *const c_char) -> i8;
    }
    static APP: OnceLock<AppHandle> = OnceLock::new();
    static SOURCE: OnceLock<usize> = OnceLock::new();
    // like Finder: copy into other apps, move or copy between folders. Never the Trash.
    extern "C" fn mask(_: Id, _: Id, _: Id, _: i64) -> u64 {
        1 | 4 | 16
    }
    extern "C" fn ended(_: Id, _: Id, _: Id, _at: Pt, op: u64) {
        if let Some(a) = APP.get() {
            let _ = a.emit("handed", op != 0);
        }
    }
    let _ = APP.set(app);
    unsafe {
        if ns.is_null() || send!(class(c"NSEvent"), c"pressedMouseButtons" => u64) & 1 == 0 {
            return false; // (already let go: a drag with no button held would swallow the next click)
        }
        let source = *SOURCE.get_or_init(|| {
            let c = objc_allocateClassPair(class(c"NSObject"), c"DeskPetDragSource".as_ptr(), 0);
            class_addMethod(c, sel(c"draggingSession:sourceOperationMaskForDraggingContext:"), mask as *const (), c"Q@:@q".as_ptr());
            class_addMethod(c, sel(c"draggingSession:endedAtPoint:operation:"), ended as *const (), c"v@:@{CGPoint=dd}Q".as_ptr());
            objc_registerClassPair(c);
            send!(send!(c, c"alloc" => Id), c"init" => Id) as usize
        }) as Id;
        let view = send!(ns, c"contentView" => Id);
        let at = send!(ns, c"mouseLocationOutsideOfEventStream" => Pt);
        let here = send!(view, c"convertPoint:fromView:", Pt: at, Id: std::ptr::null_mut() => Pt);
        let items = send!(class(c"NSMutableArray"), c"array" => Id);
        let space = send!(class(c"NSWorkspace"), c"sharedWorkspace" => Id);
        for (i, p) in paths.iter().filter(|p| Path::new(p).exists()).enumerate() {
            let Ok(c) = CString::new(p.as_str()) else { continue };
            let s = send!(class(c"NSString"), c"stringWithUTF8String:", *const c_char: c.as_ptr() => Id);
            let url = send!(class(c"NSURL"), c"fileURLWithPath:", Id: s => Id);
            let icon = send!(space, c"iconForFile:", Id: s => Id);
            let item = send!(send!(class(c"NSDraggingItem"), c"alloc" => Id), c"initWithPasteboardWriter:", Id: url => Id);
            let o = i.min(4) as f64 * 5.0;
            send!(item, c"setDraggingFrame:contents:", Rect: Rect { x: here.x - 24.0 + o, y: here.y - 24.0 + o, w: 48.0, h: 48.0 }, Id: icon => ());
            send!(items, c"addObject:", Id: item => ());
            send!(item, c"release" => ());
        }
        if send!(items, c"count" => u64) == 0 {
            return false;
        }
        let now = send!(send!(class(c"NSProcessInfo"), c"processInfo" => Id), c"systemUptime" => f64);
        let ev = send!(class(c"NSEvent"), c"mouseEventWithType:location:modifierFlags:timestamp:windowNumber:context:eventNumber:clickCount:pressure:",
            u64: 6, Pt: at, u64: 0, f64: now, i64: send!(ns, c"windowNumber" => i64), Id: std::ptr::null_mut(), i64: 0, i64: 1, f32: 1.0 => Id);
        !send!(view, c"beginDraggingSessionWithItems:event:source:", Id: items, Id: ev, Id: source => Id).is_null()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_finished_new_files_count() {
        assert!(half_done(Path::new("/d/Unconfirmed 1234.crdownload")));
        assert!(half_done(Path::new("/d/Report.pdf.download")));
        assert!(!half_done(Path::new("/d/Report.pdf")));
        assert!(hidden(Path::new("/d/.DS_Store")) && hidden(Path::new("/d/.Screenshot 1.png")) && !hidden(Path::new("/d/a.png")));
        // an old file edited or renamed in Downloads isn't handed over, a slow download is
        assert!(!brand_new(Some(Duration::from_secs(9000)), false));
        assert!(brand_new(Some(Duration::from_secs(9000)), true));
        assert!(brand_new(Some(Duration::from_secs(3)), false));
    }
}
