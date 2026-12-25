//! What's on screen (macOS):
//!   • the list of normal windows, front to back, with their positions — so the
//!     pet can jump onto window tops and ride along when you drag them. macOS
//!     gives positions without any permission; we never read titles or contents.
//!   • the Dock's exact edges, read through the Accessibility API (only if you
//!     allowed it in Settings) so the pet lands on the Dock perfectly.
//! On other systems these return nothing and the pet sticks to the taskbar.

use serde::Serialize;

#[derive(Serialize, Clone, Debug)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[derive(Serialize, Clone, Debug)]
pub struct Win {
    pub id: i64,
    pub pid: i64,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub app: String,
    /// false = something floating in front (a panel, an always-on-top window):
    /// it hides what's behind it, but the pet doesn't stand on it.
    pub stand: bool,
}

#[cfg(target_os = "macos")]
mod mac {
    use super::{Rect, Win};
    use std::ffi::{c_void, CStr, CString};
    use std::os::raw::c_char;
    use std::ptr::null;

    type Ref = *const c_void;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct CGPoint {
        x: f64,
        y: f64,
    }
    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct CGSize {
        w: f64,
        h: f64,
    }
    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct CGRect {
        o: CGPoint,
        s: CGSize,
    }

    const UTF8: u32 = 0x0800_0100;
    const NUM_I64: isize = 4;
    const NUM_F64: isize = 13;
    const ON_SCREEN_ONLY: u32 = 1;
    const EXCLUDE_DESKTOP: u32 = 16;

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFArrayGetCount(a: Ref) -> isize;
        fn CFArrayGetValueAtIndex(a: Ref, i: isize) -> Ref;
        fn CFDictionaryGetValue(d: Ref, k: Ref) -> Ref;
        fn CFDictionaryGetCount(d: Ref) -> isize;
        fn CFDictionaryGetKeysAndValues(d: Ref, keys: *mut Ref, values: *mut Ref);
        fn CFNumberGetValue(n: Ref, t: isize, out: *mut c_void) -> bool;
        fn CFStringCreateWithCString(alloc: Ref, s: *const c_char, enc: u32) -> Ref;
        fn CFStringGetCString(s: Ref, buf: *mut c_char, size: isize, enc: u32) -> bool;
        fn CFRelease(r: Ref);
        fn CFDictionaryCreate(
            alloc: Ref,
            keys: *const Ref,
            values: *const Ref,
            n: isize,
            kcb: *const c_void,
            vcb: *const c_void,
        ) -> Ref;
        static kCFTypeDictionaryKeyCallBacks: [usize; 6];
        static kCFTypeDictionaryValueCallBacks: [usize; 5];
        static kCFBooleanTrue: Ref;
    }

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGWindowListCopyWindowInfo(option: u32, relative_to: u32) -> Ref;
        fn CGRectMakeWithDictionaryRepresentation(d: Ref, r: *mut CGRect) -> bool;
        static kCGWindowBounds: Ref;
        static kCGWindowLayer: Ref;
        static kCGWindowNumber: Ref;
        static kCGWindowOwnerPID: Ref;
        static kCGWindowOwnerName: Ref;
        static kCGWindowAlpha: Ref;
        static kCGWindowName: Ref;
        static kCGWindowIsOnscreen: Ref;
    }

    #[link(name = "IOKit", kind = "framework")]
    extern "C" {
        fn IOPMCopyAssertionsByProcess(out: *mut Ref) -> i32;
    }

    #[link(name = "ApplicationServices", kind = "framework")]
    extern "C" {
        fn AXIsProcessTrusted() -> bool;
        fn AXIsProcessTrustedWithOptions(options: Ref) -> bool;
        fn AXUIElementCreateApplication(pid: i32) -> Ref;
        fn AXUIElementCopyAttributeValue(e: Ref, attr: Ref, out: *mut Ref) -> i32;
        fn AXValueGetValue(v: Ref, t: u32, out: *mut c_void) -> bool;
        fn AXUIElementSetMessagingTimeout(e: Ref, secs: f32) -> i32;
        static kAXTrustedCheckOptionPrompt: Ref;
    }

    unsafe fn num_i64(d: Ref, k: Ref) -> Option<i64> {
        let v = CFDictionaryGetValue(d, k);
        if v.is_null() {
            return None;
        }
        let mut out: i64 = 0;
        if CFNumberGetValue(v, NUM_I64, &mut out as *mut i64 as *mut c_void) {
            Some(out)
        } else {
            None
        }
    }
    unsafe fn num_f64(d: Ref, k: Ref) -> Option<f64> {
        let v = CFDictionaryGetValue(d, k);
        if v.is_null() {
            return None;
        }
        let mut out: f64 = 0.0;
        if CFNumberGetValue(v, NUM_F64, &mut out as *mut f64 as *mut c_void) {
            Some(out)
        } else {
            None
        }
    }
    unsafe fn to_string(s: Ref) -> String {
        if s.is_null() {
            return String::new();
        }
        let mut buf = [0 as c_char; 256];
        if CFStringGetCString(s, buf.as_mut_ptr(), 256, UTF8) {
            CStr::from_ptr(buf.as_ptr()).to_string_lossy().into_owned()
        } else {
            String::new()
        }
    }
    fn cfstr(s: &str) -> Ref {
        let c = CString::new(s).unwrap_or_default();
        unsafe { CFStringCreateWithCString(null(), c.as_ptr(), UTF8) }
    }

    struct Raw {
        id: i64,
        pid: i64,
        layer: i64,
        alpha: f64,
        r: CGRect,
        owner: String,
    }

    fn raw_list() -> Vec<Raw> {
        let mut v = Vec::new();
        unsafe {
            let arr = CGWindowListCopyWindowInfo(ON_SCREEN_ONLY | EXCLUDE_DESKTOP, 0);
            if arr.is_null() {
                return v;
            }
            let n = CFArrayGetCount(arr);
            for i in 0..n {
                let d = CFArrayGetValueAtIndex(arr, i);
                if d.is_null() {
                    continue;
                }
                let b = CFDictionaryGetValue(d, kCGWindowBounds);
                let mut r = CGRect::default();
                if b.is_null() || !CGRectMakeWithDictionaryRepresentation(b, &mut r) {
                    continue;
                }
                v.push(Raw {
                    id: num_i64(d, kCGWindowNumber).unwrap_or(0),
                    pid: num_i64(d, kCGWindowOwnerPID).unwrap_or(0),
                    layer: num_i64(d, kCGWindowLayer).unwrap_or(0),
                    alpha: num_f64(d, kCGWindowAlpha).unwrap_or(1.0),
                    r,
                    owner: to_string(CFDictionaryGetValue(d, kCGWindowOwnerName)),
                });
            }
            CFRelease(arr);
        }
        v
    }

    // system stuff that owns big invisible windows
    const SKIP_OWNERS: &[&str] = &[
        "Window Server", "Dock", "Control Center", "Notification Center", "SystemUIServer",
        "Spotlight", "screencaptureui", "Screenshot", "TextInputMenuAgent", "Wallpaper",
        "CursorUIViewService", "AutoFill", "universalAccessAuthWarn", "Universal Control",
    ];

    use std::collections::HashMap;
    use std::sync::Mutex;
    use std::time::{Duration, Instant};
    // window id → (checked at, is it a real window?)
    static REAL: Mutex<Option<HashMap<i64, (Instant, bool)>>> = Mutex::new(None);

    /// The frames of an app's real windows (Accessibility). None = couldn't ask.
    unsafe fn ax_frames(pid: i64) -> Option<Vec<CGRect>> {
        let app = AXUIElementCreateApplication(pid as i32);
        if app.is_null() {
            return None;
        }
        AXUIElementSetMessagingTimeout(app, 0.25); // never hang on a busy app
        let k_wins = cfstr("AXWindows");
        let k_pos = cfstr("AXPosition");
        let k_size = cfstr("AXSize");
        let mut list: Ref = null();
        let mut out = None;
        if AXUIElementCopyAttributeValue(app, k_wins, &mut list) == 0 && !list.is_null() {
            let mut v = Vec::new();
            for i in 0..CFArrayGetCount(list) {
                let el = CFArrayGetValueAtIndex(list, i);
                let (mut p, mut s): (Ref, Ref) = (null(), null());
                let mut r = CGRect::default();
                let ok_p = AXUIElementCopyAttributeValue(el, k_pos, &mut p) == 0
                    && !p.is_null()
                    && AXValueGetValue(p, 1, &mut r.o as *mut CGPoint as *mut c_void);
                let ok_s = AXUIElementCopyAttributeValue(el, k_size, &mut s) == 0
                    && !s.is_null()
                    && AXValueGetValue(s, 2, &mut r.s as *mut CGSize as *mut c_void);
                if !p.is_null() {
                    CFRelease(p);
                }
                if !s.is_null() {
                    CFRelease(s);
                }
                if ok_p && ok_s {
                    v.push(r);
                }
            }
            CFRelease(list);
            out = Some(v);
        }
        for k in [k_wins, k_pos, k_size] {
            if !k.is_null() {
                CFRelease(k);
            }
        }
        CFRelease(app);
        out
    }

    /// Apps (Electron, Chrome, Claude...) sometimes keep invisible "windows" on
    /// screen. With Accessibility allowed we only keep windows the app really has.
    /// Returns (keep it, not sure about it) for each window.
    fn keep_real(list: &[Raw]) -> (Vec<bool>, Vec<bool>) {
        let mut keep = vec![true; list.len()];
        let mut unsure = vec![false; list.len()];
        if !ax_trusted() {
            return (keep, unsure);
        }
        let Ok(mut guard) = REAL.lock() else { return (keep, unsure) };
        let cache = guard.get_or_insert_with(HashMap::new);
        // (old answers stay until the window is gone, for when its app is too busy to reply)
        cache.retain(|id, _| list.iter().any(|w| w.id == *id));
        let mut frames: HashMap<i64, Option<Vec<CGRect>>> = HashMap::new();
        for (i, w) in list.iter().enumerate() {
            if w.layer != 0 {
                continue;
            }
            let before = cache.get(&w.id).copied();
            if let Some((at, real)) = before {
                // a "no" is asked again soon: windows that are just opening don't match yet
                if at.elapsed() < Duration::from_millis(if real { 8000 } else { 1500 }) {
                    keep[i] = real;
                    continue;
                }
            }
            let f = frames.entry(w.pid).or_insert_with(|| unsafe { ax_frames(w.pid) });
            let real = match f {
                // app didn't answer: what it said last time. Never seen it answer?
                // Then it may be invisible, so the pet doesn't stand on it.
                None => match before {
                    Some((_, real)) => real,
                    None => {
                        unsure[i] = true;
                        continue;
                    }
                },
                Some(v) => v.iter().any(|r| {
                    (r.o.x - w.r.o.x).abs() <= 4.0
                        && (r.o.y - w.r.o.y).abs() <= 4.0
                        && (r.s.w - w.r.s.w).abs() <= 4.0
                        && (r.s.h - w.r.s.h).abs() <= 4.0
                }),
            };
            cache.insert(w.id, (Instant::now(), real));
            keep[i] = real;
        }
        (keep, unsure)
    }

    /// Windows on the current Space, front to back: normal windows the pet can
    /// stand on, plus floating ones (panels, always-on-top windows) that only
    /// hide what's behind them.
    pub fn windows() -> Vec<Win> {
        let me = std::process::id() as i64;
        let list: Vec<Raw> = raw_list()
            .into_iter()
            .filter(|w| {
                w.pid != me
                    && w.layer >= 0
                    && w.layer < 20
                    && w.alpha > 0.05
                    && w.r.s.w >= 40.0
                    && w.r.s.h >= 40.0
                    && !SKIP_OWNERS.contains(&w.owner.as_str())
            })
            .collect();
        let asked = Instant::now();
        let (keep, unsure) = keep_real(&list);
        // asking slow apps takes a moment, and windows may have moved or gone meanwhile
        let now: Option<HashMap<i64, CGRect>> = (asked.elapsed() > Duration::from_millis(12))
            .then(|| raw_list().into_iter().map(|w| (w.id, w.r)).collect());
        list.into_iter()
            .zip(keep.into_iter().zip(unsure))
            .filter(|(_, (k, _))| *k)
            .filter_map(|(mut w, (_, unsure))| {
                if let Some(now) = &now {
                    w.r = *now.get(&w.id)?;
                }
                Some((w, unsure))
            })
            .map(|(w, unsure)| Win {
                id: w.id,
                pid: w.pid,
                x: w.r.o.x,
                y: w.r.o.y,
                w: w.r.s.w,
                h: w.r.s.h,
                // (fading out = closing)
                stand: w.layer == 0 && !unsure && w.alpha > 0.5 && w.r.s.w >= 80.0 && w.r.s.h >= 60.0,
                app: w.owner,
            })
            .collect()
    }

    /// Where one window is right now. None = closed, minimized, hidden or on another
    /// Space. Cheap enough to ask many times a second.
    pub fn window_at(id: i64) -> Option<(f64, f64, f64, f64)> {
        const INCLUDING_WINDOW: u32 = 8;
        unsafe {
            let arr = CGWindowListCopyWindowInfo(INCLUDING_WINDOW, id as u32);
            if arr.is_null() {
                return None;
            }
            let mut out = None;
            if CFArrayGetCount(arr) > 0 {
                let d = CFArrayGetValueAtIndex(arr, 0);
                let on = CFDictionaryGetValue(d, kCGWindowIsOnscreen);
                let b = CFDictionaryGetValue(d, kCGWindowBounds);
                let mut r = CGRect::default();
                if on == kCFBooleanTrue
                    && !b.is_null()
                    && num_f64(d, kCGWindowAlpha).unwrap_or(1.0) > 0.5
                    && CGRectMakeWithDictionaryRepresentation(b, &mut r)
                {
                    out = Some((r.o.x, r.o.y, r.s.w, r.s.h));
                }
            }
            CFRelease(arr);
            out
        }
    }

    pub fn ax_trusted() -> bool {
        unsafe { AXIsProcessTrusted() }
    }

    /// Is this app keeping the screen awake (a video playing, a call)? Then you're
    /// watching, not away, even with your hands off the keyboard. Asks the power
    /// manager, the same list `pmset -g assertions` shows. No permission needed.
    pub fn keeps_display_awake(pid: i64, app: &str) -> bool {
        unsafe {
            let mut by_pid: Ref = null();
            if IOPMCopyAssertionsByProcess(&mut by_pid) != 0 || by_pid.is_null() {
                return false;
            }
            let mut lists = vec![null(); CFDictionaryGetCount(by_pid).max(0) as usize];
            CFDictionaryGetKeysAndValues(by_pid, std::ptr::null_mut(), lists.as_mut_ptr());
            let keys = [
                cfstr("AssertType"),
                cfstr("AssertPID"),
                cfstr("AssertionOnBehalfOfPID"),
                cfstr("Process Name"),
            ];
            let mut found = false;
            'all: for list in lists {
                if list.is_null() {
                    continue;
                }
                for i in 0..CFArrayGetCount(list) {
                    let a = CFArrayGetValueAtIndex(list, i);
                    let kind = to_string(CFDictionaryGetValue(a, keys[0]));
                    if kind != "PreventUserIdleDisplaySleep" && kind != "NoDisplaySleepAssertion" {
                        continue;
                    }
                    // helpers count too: "Google Chrome Helper", Safari's WebKit video process
                    let name = to_string(CFDictionaryGetValue(a, keys[3]));
                    if num_i64(a, keys[1]) == Some(pid)
                        || num_i64(a, keys[2]) == Some(pid)
                        || (!app.is_empty() && name.starts_with(app))
                        || (app == "Safari" && name.contains("WebKit"))
                    {
                        found = true;
                        break 'all;
                    }
                }
            }
            for k in keys {
                if !k.is_null() {
                    CFRelease(k);
                }
            }
            CFRelease(by_pid);
            found
        }
    }

    /// Shows macOS's "allow Accessibility" prompt (once) and returns the current state.
    pub fn ax_request() -> bool {
        unsafe {
            let keys = [kAXTrustedCheckOptionPrompt];
            let vals = [kCFBooleanTrue];
            let dict = CFDictionaryCreate(
                null(),
                keys.as_ptr(),
                vals.as_ptr(),
                1,
                &kCFTypeDictionaryKeyCallBacks as *const _ as *const c_void,
                &kCFTypeDictionaryValueCallBacks as *const _ as *const c_void,
            );
            let ok = AXIsProcessTrustedWithOptions(dict);
            if !dict.is_null() {
                CFRelease(dict);
            }
            ok
        }
    }

    /// The Dock's icon strip, exactly. Needs Accessibility.
    pub fn dock_rect() -> Option<Rect> {
        if !ax_trusted() {
            return None;
        }
        let pid = raw_list().into_iter().find(|w| w.owner == "Dock")?.pid as i32;
        unsafe {
            let app = AXUIElementCreateApplication(pid);
            if app.is_null() {
                return None;
            }
            let k_children = cfstr("AXChildren");
            let k_role = cfstr("AXRole");
            let k_pos = cfstr("AXPosition");
            let k_size = cfstr("AXSize");
            let mut out = None;
            let mut children: Ref = null();
            if AXUIElementCopyAttributeValue(app, k_children, &mut children) == 0
                && !children.is_null()
            {
                let n = CFArrayGetCount(children);
                for i in 0..n {
                    let el = CFArrayGetValueAtIndex(children, i);
                    let mut role: Ref = null();
                    if AXUIElementCopyAttributeValue(el, k_role, &mut role) != 0 || role.is_null() {
                        continue;
                    }
                    let is_list = to_string(role) == "AXList";
                    CFRelease(role);
                    if !is_list {
                        continue;
                    }
                    let mut p: Ref = null();
                    let mut s: Ref = null();
                    let mut pt = CGPoint::default();
                    let mut sz = CGSize::default();
                    let ok_p = AXUIElementCopyAttributeValue(el, k_pos, &mut p) == 0
                        && !p.is_null()
                        && AXValueGetValue(p, 1, &mut pt as *mut CGPoint as *mut c_void);
                    let ok_s = AXUIElementCopyAttributeValue(el, k_size, &mut s) == 0
                        && !s.is_null()
                        && AXValueGetValue(s, 2, &mut sz as *mut CGSize as *mut c_void);
                    if !p.is_null() {
                        CFRelease(p);
                    }
                    if !s.is_null() {
                        CFRelease(s);
                    }
                    if ok_p && ok_s && sz.w > 0.0 {
                        out = Some(Rect {
                            x: pt.x,
                            y: pt.y,
                            w: sz.w,
                            h: sz.h,
                        });
                        break;
                    }
                }
                CFRelease(children);
            }
            for k in [k_children, k_role, k_pos, k_size] {
                if !k.is_null() {
                    CFRelease(k);
                }
            }
            CFRelease(app);
            out
        }
    }

    /// Is your screen being recorded or shared right now? (No public API says so,
    /// so this adds up the signs.) Returns what gave it away, or None.
    pub fn screen_captured() -> Option<&'static str> {
        unsafe {
            // macOS's own "someone is watching the screen" flag (screen sharing, AirPlay…)
            type Watcher = unsafe extern "C" fn() -> i32;
            static WATCHER: std::sync::OnceLock<Option<Watcher>> = std::sync::OnceLock::new();
            let f = WATCHER.get_or_init(|| {
                extern "C" {
                    fn dlopen(path: *const c_char, mode: i32) -> *mut c_void;
                    fn dlsym(h: *mut c_void, name: *const c_char) -> *mut c_void;
                }
                let h = dlopen(c"/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight".as_ptr(), 1);
                if h.is_null() {
                    return None;
                }
                let p = dlsym(h, c"SLSIsScreenWatcherPresent".as_ptr());
                let p = if p.is_null() { dlsym(h, c"CGSIsScreenWatcherPresent".as_ptr()) } else { p };
                (!p.is_null()).then(|| std::mem::transmute::<*mut c_void, Watcher>(p))
            });
            if let Some(f) = f {
                if f() != 0 {
                    return Some("watcher");
                }
            }
            // every window, on screen or not (OBS minimised still counts)
            let arr = CGWindowListCopyWindowInfo(0, 0);
            if arr.is_null() {
                return None;
            }
            let mut found = None;
            for i in 0..CFArrayGetCount(arr) {
                let d = CFArrayGetValueAtIndex(arr, i);
                let owner = to_string(CFDictionaryGetValue(d, kCGWindowOwnerName)).to_lowercase();
                let name = to_string(CFDictionaryGetValue(d, kCGWindowName)).to_lowercase();
                let layer = num_i64(d, kCGWindowLayer).unwrap_or(0);
                // OBS is open: you're probably recording or streaming
                if owner == "obs" || owner == "obs studio" || owner.starts_with("obs ") {
                    found = Some("obs");
                    break;
                }
                // ⌘⇧5 / QuickTime recording, or the screenshot overlay
                if owner == "screencaptureui" && layer >= 20 {
                    found = Some("macos");
                    break;
                }
                // share toolbars in meeting apps
                let meeting = ["zoom", "teams", "webex", "discord", "slack", "google chrome", "safari", "arc", "facetime", "skype"]
                    .iter()
                    .any(|m| owner.contains(m));
                if meeting
                    && (name.contains("share toolbar")
                        || name.contains("sharing toolbar")
                        || name.contains("you are screen sharing")
                        || name.contains("you're screen sharing")
                        || name.contains("is sharing your screen")
                        || name.contains("stop sharing")
                        || name.contains("sharing control bar")
                        || name.contains("screen share")
                        || name.contains("go live"))
                {
                    found = Some("share");
                    break;
                }
            }
            CFRelease(arr);
            found
        }
    }

    /// Is the app in front showing a full-screen window (its own Space)?
    /// Asks Accessibility when allowed; otherwise guesses: a window covering the
    /// whole screen while the menu bar is hidden.
    pub fn front_fullscreen(pid: i64, cover: bool) -> bool {
        if ax_trusted() {
            unsafe {
                let app = AXUIElementCreateApplication(pid as i32);
                if !app.is_null() {
                    AXUIElementSetMessagingTimeout(app, 0.25);
                    let k_win = cfstr("AXFocusedWindow");
                    let k_fs = cfstr("AXFullScreen");
                    let mut w: Ref = null();
                    let mut ans: Option<bool> = None;
                    if AXUIElementCopyAttributeValue(app, k_win, &mut w) == 0 && !w.is_null() {
                        let mut v: Ref = null();
                        if AXUIElementCopyAttributeValue(w, k_fs, &mut v) == 0 && !v.is_null() {
                            ans = Some(v == kCFBooleanTrue);
                            CFRelease(v);
                        }
                        CFRelease(w);
                    }
                    CFRelease(k_win);
                    CFRelease(k_fs);
                    CFRelease(app);
                    if let Some(a) = ans {
                        return a;
                    }
                }
            }
        }
        // the menu bar window is on screen on every normal desktop; full-screen Spaces hide it
        cover && !raw_list().iter().any(|w| w.owner == "Window Server" && w.layer == 24 && w.r.o.y <= 1.0)
    }
}

#[cfg(target_os = "macos")]
pub use mac::{ax_request, ax_trusted, dock_rect, front_fullscreen, keeps_display_awake, screen_captured, window_at, windows};
#[cfg(not(target_os = "macos"))]
pub fn screen_captured() -> Option<&'static str> {
    None
}
#[cfg(not(target_os = "macos"))]
pub fn front_fullscreen(_pid: i64, _cover: bool) -> bool {
    false
}

#[cfg(not(target_os = "macos"))]
pub fn windows() -> Vec<Win> {
    vec![]
}
#[cfg(not(target_os = "macos"))]
pub fn dock_rect() -> Option<Rect> {
    None
}
#[cfg(not(target_os = "macos"))]
pub fn ax_trusted() -> bool {
    false
}
#[cfg(not(target_os = "macos"))]
pub fn ax_request() -> bool {
    false
}
#[cfg(not(target_os = "macos"))]
pub fn keeps_display_awake(_pid: i64, _app: &str) -> bool {
    false
}
