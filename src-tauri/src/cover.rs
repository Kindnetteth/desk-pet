//! A still picture of the pet, held in place while its real window changes size.
//!
//! macOS resizes a window right away, but the web page inside redraws a moment later. For
//! that one frame the old picture sits in a corner of the new window: a flash of the pet in the
//! wrong place. So: put a picture of the pet exactly where it is, make the real window see-through,
//! resize it, let it redraw, show it again, take the picture away.
#![cfg(target_os = "macos")]
use std::collections::HashMap;
use std::ffi::{c_char, c_void, CStr, CString};
use std::sync::Mutex;

pub type Id = *mut c_void;
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}
extern "C" {
    fn sel_registerName(name: *const c_char) -> Id;
    fn objc_getClass(name: *const c_char) -> Id;
    pub fn objc_msgSend();
    fn dlsym(handle: *mut c_void, name: *const c_char) -> *mut c_void;
}
#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGMainDisplayID() -> u32;
    fn CGDisplayBounds(id: u32) -> Rect;
    fn CGImageGetWidth(i: Id) -> usize;
    fn CGImageGetHeight(i: Id) -> usize;
    fn CGImageGetBytesPerRow(i: Id) -> usize;
    fn CGImageGetDataProvider(i: Id) -> Id;
    fn CGDataProviderCopyData(p: Id) -> Id;
    fn CGImageRelease(i: Id);
}
#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    fn CFRelease(o: *const c_void);
    fn CFDataGetBytePtr(d: Id) -> *const u8;
    fn CFDataGetLength(d: Id) -> isize;
    fn CFArrayCreate(a: Id, v: *const *const c_void, n: isize, cb: Id) -> Id;
}

pub fn sel(n: &CStr) -> Id {
    unsafe { sel_registerName(n.as_ptr()) }
}
pub fn class(n: &CStr) -> Id {
    unsafe { objc_getClass(n.as_ptr()) }
}
macro_rules! send {
    ($o:expr, $s:expr $(, $t:ty: $v:expr)* => $r:ty) => {{
        let f: extern "C" fn($crate::cover::Id, $crate::cover::Id $(, $t)*) -> $r = std::mem::transmute($crate::cover::objc_msgSend as *const ());
        f($o, $crate::cover::sel($s) $(, $v)*)
    }};
}
pub(crate) use send;

// one picture window per pet window, kept and reused (addresses, used on the main thread only)
static COVERS: Mutex<Option<HashMap<String, (usize, usize)>>> = Mutex::new(None);

/// Debug runs only: note what happened, and when.
fn note(what: &str) {
    if std::env::var_os("DESKPET_DEBUG").is_some() {
        let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() % 1_000_000).unwrap_or(0);
        eprintln!("COVER {t} {what}");
    }
}

/// Put a picture (PNG, base64) at this spot. False if the window isn't on screen anyway.
pub fn show(label: &str, ns: Id, r: Rect, png: &str) -> bool {
    note(&format!("show {label}"));
    *SHOWN.lock().unwrap_or_else(|e| e.into_inner()).get_or_insert_with(HashMap::new).entry(label.to_string()).or_insert(0) += 1;
    unsafe {
        if ns.is_null() || send!(ns, c"isVisible" => i8) == 0 {
            return false;
        }
        let Ok(c) = CString::new(png) else { return false };
        let s = send!(class(c"NSString"), c"stringWithUTF8String:", *const c_char: c.as_ptr() => Id);
        let data = send!(send!(class(c"NSData"), c"alloc" => Id), c"initWithBase64EncodedString:options:", Id: s, u64: 0 => Id);
        if data.is_null() {
            return false;
        }
        let img = send!(send!(class(c"NSImage"), c"alloc" => Id), c"initWithData:", Id: data => Id);
        send!(data, c"release" => ());
        if img.is_null() {
            return false;
        }
        let frame = Rect { x: r.x, y: CGDisplayBounds(CGMainDisplayID()).h - r.y - r.h, w: r.w, h: r.h };
        let mut g = COVERS.lock().unwrap_or_else(|e| e.into_inner());
        let (win, view) = *g.get_or_insert_with(HashMap::new).entry(label.to_string()).or_insert_with(|| {
            let w = send!(send!(class(c"NSWindow"), c"alloc" => Id), c"initWithContentRect:styleMask:backing:defer:", Rect: frame, u64: 0, u64: 2, i8: 0 => Id);
            send!(w, c"setReleasedWhenClosed:", i8: 0 => ());
            send!(w, c"setOpaque:", i8: 0 => ());
            send!(w, c"setHasShadow:", i8: 0 => ());
            send!(w, c"setIgnoresMouseEvents:", i8: 1 => ());
            send!(w, c"setAnimationBehavior:", i64: 2 => ());
            send!(w, c"setBackgroundColor:", Id: send!(class(c"NSColor"), c"clearColor" => Id) => ());
            let v = send!(send!(class(c"NSImageView"), c"alloc" => Id), c"init" => Id);
            send!(v, c"setImageScaling:", u64: 1 => ());
            send!(w, c"setContentView:", Id: v => ());
            (w as usize, v as usize)
        });
        let (win, view) = (win as Id, view as Id);
        // same layer, same desktops, and just as hidden from screen recordings as the pet itself
        send!(win, c"setLevel:", i64: send!(ns, c"level" => i64) => ());
        send!(win, c"setCollectionBehavior:", u64: send!(ns, c"collectionBehavior" => u64) => ());
        send!(win, c"setSharingType:", u64: send!(ns, c"sharingType" => u64) => ());
        send!(win, c"setFrame:display:", Rect: frame, i8: 1 => ());
        send!(view, c"setImage:", Id: img => ());
        send!(img, c"release" => ());
        send!(win, c"display" => ());
        send!(win, c"orderFrontRegardless" => ());
        true
    }
}

/// Put a picture (PNG) on the clipboard, ready to paste into a chat.
pub fn copy_png(png: &[u8]) -> bool {
    unsafe {
        // (test copies use a clipboard of their own, so yours stays as it is)
        let test = std::env::var_os("DESKPET_DEBUG").is_some();
        let board = if test {
            let n = send!(class(c"NSString"), c"stringWithUTF8String:", *const c_char: c"deskpet-test".as_ptr() => Id);
            send!(class(c"NSPasteboard"), c"pasteboardWithName:", Id: n => Id)
        } else {
            send!(class(c"NSPasteboard"), c"generalPasteboard" => Id)
        };
        let kind = send!(class(c"NSString"), c"stringWithUTF8String:", *const c_char: c"public.png".as_ptr() => Id);
        let data = send!(class(c"NSData"), c"dataWithBytes:length:", *const c_void: png.as_ptr() as *const c_void, usize: png.len() => Id);
        if board.is_null() || data.is_null() {
            return false;
        }
        send!(board, c"clearContents" => i64);
        let ok = send!(board, c"setData:forType:", Id: data, Id: kind => i8) != 0;
        if test {
            let back = send!(board, c"dataForType:", Id: kind => Id);
            let n = if back.is_null() { 0 } else { send!(back, c"length" => usize) };
            note(&format!("copied {ok}: {n} of {} bytes", png.len()));
        }
        ok
    }
}

/// Make the real window see-through (on) or show it again (off).
pub fn veil(ns: Id, on: bool) {
    note(if on { "veil on" } else { "veil off" });
    unsafe {
        if !ns.is_null() {
            send!(ns, c"setAlphaValue:", f64: if on { 0.0 } else { 1.0 } => ());
        }
    }
}

pub fn hide(label: &str) {
    note(&format!("hide {label}"));
    let g = COVERS.lock().unwrap_or_else(|e| e.into_inner());
    if let Some((w, _)) = g.as_ref().and_then(|m| m.get(label)) {
        unsafe { send!(*w as Id, c"orderOut:", Id: std::ptr::null_mut() => ()) }
    }
}

// counts every show, for each pet, so an old timer never touches a newer picture
static SHOWN: Mutex<Option<HashMap<String, u64>>> = Mutex::new(None);
pub fn shown(label: &str) -> u64 {
    SHOWN.lock().unwrap_or_else(|e| e.into_inner()).as_ref().and_then(|m| m.get(label).copied()).unwrap_or(0)
}
/// The safety net: a picture is only ever needed for a moment. If it's still up long after that,
/// take it away and show the real pet again, whatever went wrong.
pub fn rescue(label: &str, ns: Id, turn: u64) {
    if shown(label) != turn {
        return;
    }
    let up = COVERS.lock().unwrap_or_else(|e| e.into_inner()).as_ref().and_then(|m| m.get(label).copied());
    unsafe {
        let stuck = up.is_some_and(|(w, _)| send!(w as Id, c"isVisible" => i8) != 0);
        let veiled = !ns.is_null() && send!(ns, c"alphaValue" => f64) < 1.0;
        if stuck || veiled {
            note(&format!("RESCUE {label} stuck={stuck} veiled={veiled}"));
            veil(ns, false);
            hide(label);
        }
    }
}

/// Debug runs only: every window we have on screen right now, and where.
pub fn list(pets: &[(&str, Id)]) -> String {
    let g = COVERS.lock().unwrap_or_else(|e| e.into_inner());
    let covers = g.iter().flat_map(|m| m.iter().map(|(k, v)| (format!("cover-{k}"), v.0 as Id)));
    let all = pets.iter().map(|(k, w)| (k.to_string(), *w)).chain(covers).filter(|(_, w)| !w.is_null());
    unsafe {
        all.map(|(k, w)| {
            let id = send!(w, c"windowNumber" => i64);
            let at = if id > 0 { look(&[id]) } else { None };
            format!("{k}: up={} alpha={} {:?}", send!(w, c"isVisible" => i8), send!(w, c"alphaValue" => f64), at)
        })
        .collect::<Vec<_>>()
        .join(" | ")
    }
}

/// Debug runs only: the window numbers of the pet windows and their covers.
pub fn numbers(ns: &[Id]) -> Vec<i64> {
    let g = COVERS.lock().unwrap_or_else(|e| e.into_inner());
    let covers = g.iter().flat_map(|m| m.values().map(|v| v.0 as Id));
    unsafe { ns.iter().copied().chain(covers).filter(|w| !w.is_null()).map(|w| send!(w, c"windowNumber" => i64)).filter(|n| *n > 0).collect() }
}

/// Debug runs only: what our own windows really look like on screen right now, as
/// (left, top, right, bottom, how many pixels are drawn).
pub fn look(nums: &[i64]) -> Option<(usize, usize, usize, usize, usize)> {
    unsafe {
        let f = dlsym(-2isize as Id, c"CGWindowListCreateImageFromArray".as_ptr());
        if f.is_null() {
            return None;
        }
        let f: extern "C" fn(Rect, Id, u32) -> Id = std::mem::transmute(f);
        let ids: Vec<*const c_void> = nums.iter().map(|n| *n as usize as *const c_void).collect();
        let arr = CFArrayCreate(std::ptr::null_mut(), ids.as_ptr(), ids.len() as isize, std::ptr::null_mut());
        let img = f(CGDisplayBounds(CGMainDisplayID()), arr, 1 | 16);
        CFRelease(arr as *const c_void);
        if img.is_null() {
            return None;
        }
        let (w, h, bpr) = (CGImageGetWidth(img), CGImageGetHeight(img), CGImageGetBytesPerRow(img));
        let data = CGDataProviderCopyData(CGImageGetDataProvider(img));
        CGImageRelease(img);
        if data.is_null() {
            return None;
        }
        let px = std::slice::from_raw_parts(CFDataGetBytePtr(data), CFDataGetLength(data) as usize);
        let (mut a, mut b, mut c, mut d, mut n) = (w, h, 0, 0, 0);
        for y in 0..h {
            for x in 0..w {
                if px.get(y * bpr + x * 4 + 3).copied().unwrap_or(0) > 90 {
                    (a, b, c, d, n) = (a.min(x), b.min(y), c.max(x), d.max(y), n + 1);
                }
            }
        }
        CFRelease(data as *const c_void);
        Some((a, b, c, d, n))
    }
}
