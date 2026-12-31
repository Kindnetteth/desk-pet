#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ableton;
mod ai;
mod backup;
mod classify;
mod cover;
mod dock;
mod handoff;
mod hobbies;
mod nowplaying;
mod progress;
mod screen;
mod store;
mod tracker;
mod update;
mod watcher;

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager};

pub fn emit_notices(app: &AppHandle, notices: Vec<progress::Notice>) {
    for n in notices {
        let _ = app.emit("progress", n);
    }
}

struct AppState {
    progress: Arc<Mutex<progress::ProgressStore>>,
    store: Arc<Mutex<store::Store>>,
    settings: Arc<RwLock<store::Settings>>,
    data_dir: PathBuf,
}

impl AppState {
    fn settings(&self) -> store::Settings {
        self.settings.read().map(|s| s.clone()).unwrap_or_default()
    }
}

// ================================================================== commands

#[tauri::command]
fn get_recap(state: tauri::State<'_, AppState>, days: u32) -> store::Recap {
    state.store.lock().unwrap().recap(days)
}

/// The last 7 days, for the week card.
#[tauri::command]
fn get_week(state: tauri::State<'_, AppState>) -> store::Week {
    state.store.lock().unwrap().week()
}

/// Copy the week card, to paste straight into a chat.
#[tauri::command]
fn copy_card(png: Vec<u8>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    if png.starts_with(b"\x89PNG") && cover::copy_png(&png) {
        return Ok(());
    }
    let _ = png;
    Err("copying didn't work".into())
}

/// Save the week card in Pictures/Desk Pet and show it in Finder.
#[tauri::command(async)]
fn save_card(name: String, png: Vec<u8>) -> Result<(), String> {
    if !png.starts_with(b"\x89PNG") {
        return Err("not a picture".into());
    }
    let safe: String = name.chars().filter(|c| c.is_alphanumeric() || " -".contains(*c)).take(60).collect();
    let dir = store::expand_home("~/Pictures/Desk Pet");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(format!("{safe}.png"));
    std::fs::write(&path, png).map_err(|e| e.to_string())?;
    if std::env::var("DESKPET_DEBUG").is_err() {
        reveal(&path.to_string_lossy());
    }
    Ok(())
}

// (off the main thread: years of days take a moment to read)
#[tauri::command(async)]
fn get_history(state: tauri::State<'_, AppState>, days: u32) -> store::History {
    state.store.lock().unwrap().history(days)
}

#[tauri::command]
fn get_settings(state: tauri::State<'_, AppState>) -> store::Settings {
    state.settings()
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    settings: store::Settings,
) -> Result<(), String> {
    settings.save(&state.data_dir).map_err(|e| e.to_string())?;
    // the menu-bar menu follows the extras picked in Settings
    let tray_changed = state.settings.read().map(|s| s.tray_extras != settings.tray_extras).unwrap_or(true);
    if tray_changed {
        if let (Some(tray), Ok(menu)) = (app.tray_by_id("main"), tray_menu(&app, &settings)) {
            let _ = tray.set_menu(Some(menu));
        }
    }
    if let Ok(mut p) = state.progress.lock() {
        p.set_active(&settings.species);
        p.set_hobbies(&settings.hobbies);
    }
    if let Ok(mut s) = state.settings.write() {
        *s = settings.clone();
    }
    let _ = app.emit("settings-changed", settings);
    Ok(())
}

#[tauri::command]
async fn ai_recap(state: tauri::State<'_, AppState>, days: u32) -> Result<String, String> {
    let recap = state.store.lock().map_err(|e| e.to_string())?.recap(days);
    if recap.total_seconds < 120 {
        return Err("Not much to recap yet. Go make something and ask me later!".into());
    }
    let settings = state.settings();
    tauri::async_runtime::spawn_blocking(move || ai::summarize(&settings, &recap))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn test_ai(state: tauri::State<'_, AppState>) -> Result<String, String> {
    let settings = state.settings();
    tauri::async_runtime::spawn_blocking(move || ai::ping(&settings))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn dock_info() -> Option<dock::DockInfo> {
    tauri::async_runtime::spawn_blocking(dock::dock_info)
        .await
        .ok()
        .flatten()
}

#[derive(serde::Serialize)]
struct WinBounds {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    id: String,
}

/// The window you're using right now (for Explorer mode: the pet hops onto its top edge).
/// Only its position and size — no title, no contents.
#[tauri::command]
fn active_window() -> Option<WinBounds> {
    let w = active_win_pos_rs::get_active_window().ok()?;
    let name = classify::app_name_from_path(&w.process_path).to_lowercase();
    if name.contains("desk pet") || name.contains("desk-pet") || name.contains("deskpet") {
        return None;
    }
    Some(WinBounds {
        x: w.position.x,
        y: w.position.y,
        w: w.position.width,
        h: w.position.height,
        id: format!("{}:{}", w.process_id, w.window_id),
    })
}

/// Is the app you're using full-screen on its own Space? `cover`: the pet
/// already saw its window fill the screen (used when Accessibility is off).
#[tauri::command]
fn front_fullscreen(cover: bool) -> bool {
    let Ok(w) = active_win_pos_rs::get_active_window() else { return false };
    let name = classify::app_name_from_path(&w.process_path).to_lowercase();
    if name.contains("desk pet") || name.contains("desk-pet") {
        return false;
    }
    screen::front_fullscreen(w.process_id as i64, cover)
}

/// On battery, or in Low Power Mode? Then the pet takes it easy (battery saver).
#[tauri::command]
fn power_saver() -> bool {
    #[cfg(target_os = "macos")]
    unsafe {
        use std::ffi::{c_char, c_void, CStr};
        #[link(name = "IOKit", kind = "framework")]
        extern "C" {
            fn IOPSCopyPowerSourcesInfo() -> *const c_void;
            fn IOPSGetProvidingPowerSourceType(blob: *const c_void) -> *const c_void;
        }
        #[link(name = "CoreFoundation", kind = "framework")]
        extern "C" {
            fn CFRelease(cf: *const c_void);
            fn CFStringGetCString(s: *const c_void, buf: *mut c_char, size: isize, enc: u32) -> bool;
        }
        extern "C" {
            fn objc_getClass(name: *const c_char) -> *mut c_void;
            fn sel_registerName(name: *const c_char) -> *mut c_void;
            fn objc_msgSend();
        }
        let mut battery = false;
        let blob = IOPSCopyPowerSourcesInfo();
        if !blob.is_null() {
            let t = IOPSGetProvidingPowerSourceType(blob); // not owned
            let mut buf = [0 as c_char; 64];
            if !t.is_null() && CFStringGetCString(t, buf.as_mut_ptr(), 64, 0x0800_0100) {
                battery = CStr::from_ptr(buf.as_ptr()).to_string_lossy() == "Battery Power";
            }
            CFRelease(blob);
        }
        let send_id: extern "C" fn(*mut c_void, *mut c_void) -> *mut c_void = std::mem::transmute(objc_msgSend as *const ());
        let send_b: extern "C" fn(*mut c_void, *mut c_void) -> i8 = std::mem::transmute(objc_msgSend as *const ());
        let pi = send_id(objc_getClass(c"NSProcessInfo".as_ptr()), sel_registerName(c"processInfo".as_ptr()));
        let low = !pi.is_null() && send_b(pi, sel_registerName(c"isLowPowerModeEnabled".as_ptr())) != 0;
        battery || low
    }
    #[cfg(not(target_os = "macos"))]
    false
}

/// Is your screen being recorded or shared? (what gave it away, or null)
#[tauri::command]
async fn screen_captured() -> Option<&'static str> {
    tauri::async_runtime::spawn_blocking(screen::screen_captured).await.ok().flatten()
}

/// Ask macOS to leave the pet's windows out of screenshots and recordings.
/// (Older capture paths respect it; newer ones may not, which is why the pet
/// Debug runs only: a line from the page in the terminal.
#[tauri::command]
fn debug_log(text: String) {
    if std::env::var("DESKPET_DEBUG").is_ok() {
        eprintln!("PAGE {text}");
    }
}

#[tauri::command]
fn set_capture_hidden(app: AppHandle, hidden: bool) {
    // (debug runs stay visible to screenshots, so the UI can be checked)
    let hidden = hidden && std::env::var("DESKPET_DEBUG").is_err();
    let a2 = app.clone();
    let _ = app.run_on_main_thread(move || {
        for label in ["main", "visitor"] {
            if let Some(w) = a2.get_webview_window(label) {
                let _ = w.set_content_protected(hidden);
            }
        }
    });
}

/// Is the pet on the Space you're looking at? (A visitor never shows up anywhere
/// the pet itself isn't.)
#[tauri::command]
fn pet_on_active_space(app: AppHandle) -> Option<bool> {
    #[cfg(target_os = "macos")]
    {
        use std::ffi::c_void;
        extern "C" {
            fn sel_registerName(name: *const std::ffi::c_char) -> *mut c_void;
            fn objc_msgSend();
        }
        let w = app.get_webview_window("main")?;
        let ns = w.ns_window().ok()?;
        if ns.is_null() {
            return None;
        }
        unsafe {
            let send: extern "C" fn(*mut c_void, *mut c_void) -> i8 = std::mem::transmute(objc_msgSend as *const ());
            Some(send(ns, sel_registerName(c"isOnActiveSpace".as_ptr())) != 0)
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        None
    }
}

/// All normal windows on this Space, front to back (positions only).
#[tauri::command]
async fn window_list() -> Vec<screen::Win> {
    tauri::async_runtime::spawn_blocking(screen::windows)
        .await
        .unwrap_or_default()
}

/// The window the pet is standing on (0 = none). While it's on one, a small loop
/// watches just that window and says "ride-changed" the moment it moves or goes.
static RIDING: std::sync::atomic::AtomicI64 = std::sync::atomic::AtomicI64::new(0);
#[tauri::command]
fn watch_ride(app: tauri::AppHandle, id: i64) {
    use std::sync::atomic::Ordering::SeqCst;
    if RIDING.swap(id, SeqCst) == id || id == 0 {
        return;
    }
    #[cfg(target_os = "macos")]
    std::thread::spawn(move || {
        let mut last = screen::window_at(id);
        while RIDING.load(SeqCst) == id {
            std::thread::sleep(std::time::Duration::from_millis(50));
            let now = screen::window_at(id);
            if now != last {
                last = now;
                let _ = app.emit("ride-changed", id);
            }
        }
    });
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

/// The Dock's exact edges (needs Accessibility; None otherwise).
#[tauri::command]
async fn dock_rect() -> Option<screen::Rect> {
    tauri::async_runtime::spawn_blocking(screen::dock_rect)
        .await
        .ok()
        .flatten()
}

/// Some(true/false) on macOS, None elsewhere.
#[tauri::command]
fn ax_status() -> Option<bool> {
    if cfg!(target_os = "macos") {
        Some(screen::ax_trusted())
    } else {
        None
    }
}

#[tauri::command]
fn ax_request() -> bool {
    let ok = screen::ax_request();
    #[cfg(target_os = "macos")]
    {
        if !ok {
            let _ = std::process::Command::new("open")
                .arg(
                    "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility",
                )
                .spawn();
        }
    }
    ok
}

#[tauri::command]
fn get_progress(state: tauri::State<'_, AppState>) -> Option<progress::Snapshot> {
    state.progress.lock().ok().map(|p| p.snapshot())
}

/// Things the pet did that earn XP: "pet", "ride", "climb", "focus", "ai".
#[tauri::command]
fn pet_event(app: AppHandle, state: tauri::State<'_, AppState>, kind: String) {
    let notices = state
        .progress
        .lock()
        .map(|mut p| p.event(&kind))
        .unwrap_or_default();
    emit_notices(&app, notices);
}

/// Menu-bar icon = your current pet (a small PNG drawn by the pet window).
#[tauri::command]
fn set_tray_icon(app: AppHandle, png: Vec<u8>) -> Result<(), String> {
    let img = tauri::image::Image::from_bytes(&png).map_err(|e| e.to_string())?;
    if let Some(tray) = app.tray_by_id("main") {
        tray.set_icon(Some(img)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Mouse position in logical screen points (the same units window positions
/// use), so the pet can notice you coming near.
#[tauri::command]
fn cursor_pos(app: AppHandle) -> Option<(f64, f64)> {
    cursor_logical(&app)
}

/// Mac: ask CoreGraphics directly. It reports points from the top-left of the
/// main display, exactly like window positions, on every screen. (Converting
/// the physical position with one display's scale goes wrong with a Retina
/// laptop next to a regular monitor: the pet would think you're hovering a
/// bubble you're nowhere near, and it would never close.)
#[cfg(target_os = "macos")]
fn cursor_logical(_app: &AppHandle) -> Option<(f64, f64)> {
    use std::ffi::c_void;
    #[repr(C)]
    struct CGPoint {
        x: f64,
        y: f64,
    }
    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGEventCreate(source: *const c_void) -> *mut c_void;
        fn CGEventGetLocation(event: *mut c_void) -> CGPoint;
    }
    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFRelease(cf: *const c_void);
    }
    unsafe {
        let e = CGEventCreate(std::ptr::null());
        if e.is_null() {
            return None;
        }
        let p = CGEventGetLocation(e);
        CFRelease(e as *const c_void);
        Some((p.x, p.y))
    }
}

/// Elsewhere: physical pixels, scaled by the display the cursor is actually on.
#[cfg(not(target_os = "macos"))]
fn cursor_logical(app: &AppHandle) -> Option<(f64, f64)> {
    let p = app.cursor_position().ok()?;
    let sf = app
        .available_monitors()
        .ok()
        .and_then(|ms| {
            ms.into_iter().find(|m| {
                let (pos, size) = (m.position(), m.size());
                p.x >= pos.x as f64
                    && p.y >= pos.y as f64
                    && p.x < pos.x as f64 + size.width as f64
                    && p.y < pos.y as f64 + size.height as f64
            })
        })
        .map(|m| m.scale_factor())
        .unwrap_or(1.0);
    Some((p.x / sf, p.y / sf))
}

/// Is a mouse button held down anywhere on screen (not just over the pet)?
/// Lets a bubble close when you click somewhere else, and tells the pet the
/// moment you let go of it mid-throw.
/// None where we can't tell (the pet then falls back to guessing from movement).
#[tauri::command]
fn mouse_down() -> Option<bool> {
    mouse_down_impl()
}

#[cfg(target_os = "macos")]
fn mouse_down_impl() -> Option<bool> {
    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGEventSourceButtonState(state: i32, button: u32) -> bool;
    }
    // kCGEventSourceStateCombinedSessionState = 0; buttons: 0 left, 1 right
    Some(unsafe { CGEventSourceButtonState(0, 0) || CGEventSourceButtonState(0, 1) })
}

#[cfg(target_os = "windows")]
fn mouse_down_impl() -> Option<bool> {
    #[link(name = "user32")]
    extern "system" {
        fn GetAsyncKeyState(key: i32) -> i16;
    }
    // VK_LBUTTON = 1, VK_RBUTTON = 2; the high bit means "held right now"
    Some(unsafe { (GetAsyncKeyState(1) as u16 & 0x8000) != 0 || (GetAsyncKeyState(2) as u16 & 0x8000) != 0 })
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn mouse_down_impl() -> Option<bool> {
    None
}

/// Cursor (logical points) and whether a button is held, in one call: the pet's
/// own drag loop asks this ~60 times a second while you're carrying it.
#[tauri::command]
fn pointer(app: AppHandle) -> Option<(f64, f64, Option<bool>)> {
    let (x, y) = cursor_logical(&app)?;
    Some((x, y, mouse_down_impl()))
}

#[tauri::command]
fn reveal_file(path: String) -> Result<(), String> {
    // moved or deleted since: open the folder it was in instead (if that's still there)
    let p = Path::new(&path);
    if p.exists() {
        reveal(&path);
        return Ok(());
    }
    match p.parent() {
        Some(dir) if dir.exists() => {
            open_path(dir);
            Err("moved".into())
        }
        _ => Err("gone".into()),
    }
}

/// You're pulling these files out of the pet's paws: carry on as a normal file drag.
#[tauri::command]
#[allow(unused_variables)]
fn hand_over(window: tauri::WebviewWindow, paths: Vec<String>) -> bool {
    #[cfg(target_os = "macos")]
    if let Ok(ns) = window.ns_window() {
        return handoff::drag_out(window.app_handle().clone(), ns, &paths);
    }
    false
}
#[tauri::command]
fn files_there(paths: Vec<String>) -> Vec<bool> {
    paths.iter().map(|p| Path::new(p).exists()).collect()
}

/// Older "finished" entries only kept the file's name: find it (newest file with exactly
/// that name, via Spotlight on Mac) and show it in Finder.
#[tauri::command(async)]
fn reveal_named(name: String) -> Result<(), String> {
    if name.is_empty() || name.contains('/') {
        return Err("gone".into());
    }
    #[cfg(target_os = "macos")]
    {
        let out = std::process::Command::new("mdfind")
            .args(["-name", &name])
            .output()
            .map_err(|e| e.to_string())?;
        let best = String::from_utf8_lossy(&out.stdout)
            .lines()
            .map(PathBuf::from)
            .filter(|p| p.file_name().map(|n| n.to_string_lossy() == name).unwrap_or(false))
            .filter_map(|p| p.metadata().and_then(|m| m.modified()).ok().map(|t| (t, p)))
            .max_by_key(|(t, _)| *t)
            .map(|(_, p)| p);
        if let Some(p) = best {
            reveal(&p.to_string_lossy());
            return Ok(());
        }
    }
    Err("gone".into())
}

#[tauri::command]
fn open_data_folder(state: tauri::State<'_, AppState>) {
    open_path(&state.data_dir);
}

#[tauri::command]
async fn open_settings(app: AppHandle, tab: Option<String>) -> Result<(), String> {
    show_settings(&app).map_err(|e| e.to_string())?;
    if let Some(tab) = tab {
        // (twice: a window that has only just opened may miss the first one)
        std::thread::spawn(move || {
            for wait in [150u64, 700] {
                std::thread::sleep(std::time::Duration::from_millis(wait));
                let _ = app.emit("settings-tab", tab.clone());
            }
        });
    }
    Ok(())
}

/// A friend comes to visit: a second little transparent window (driven by the pet window).
#[tauri::command]
async fn visitor_open(app: AppHandle, x: f64, y: f64, size: f64) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("visitor") {
        let _ = w.destroy();
    }
    #[allow(unused_mut)]
    let mut b = tauri::WebviewWindowBuilder::new(&app, "visitor", tauri::WebviewUrl::App("visitor.html".into()))
        .title("Desk Pet Visitor")
        .inner_size(size, size)
        .position(x, y)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .focused(false)
        .focusable(false) // never "key": showing it must not pull you out of a full-screen app
        .visible(false)
        .visible_on_all_workspaces(true);
    #[cfg(target_os = "macos")]
    {
        b = b.accept_first_mouse(true);
    }
    let w = b.build().map_err(|e| e.to_string())?;
    let w2 = w.clone();
    let _ = app.run_on_main_thread(move || float_everywhere(&w2));
    Ok(())
}

/// Show a pet window on every desktop Space (not over full-screen apps), and keep
/// it out of Exposé / ⌘` window cycling. Must run on the main thread.
#[cfg(target_os = "macos")]
fn float_everywhere(w: &tauri::WebviewWindow) {
    use std::ffi::{c_void, CStr};
    extern "C" {
        fn sel_registerName(name: *const std::ffi::c_char) -> *mut c_void;
        fn objc_msgSend();
    }
    // NSWindowCollectionBehavior: CanJoinAllSpaces | Stationary | IgnoresCycle | FullScreenNone.
    // Every normal desktop, but never a full-screen app's Space: the pet (and any
    // friend visiting) stays home on your desktop while you watch or play full screen.
    const BEHAVIOR: u64 = 1 | 16 | 64 | 512;
    // NSStatusWindowLevel: above normal and floating windows, like menu-bar extras
    const LEVEL: i64 = 25;
    let Ok(ns) = w.ns_window() else { return };
    if ns.is_null() {
        return;
    }
    unsafe {
        let send_u64: extern "C" fn(*mut c_void, *mut c_void, u64) = std::mem::transmute(objc_msgSend as *const ());
        let send_i64: extern "C" fn(*mut c_void, *mut c_void, i64) = std::mem::transmute(objc_msgSend as *const ());
        let sel = |n: &CStr| sel_registerName(n.as_ptr());
        send_u64(ns, sel(c"setCollectionBehavior:"), BEHAVIOR);
        send_i64(ns, sel(c"setLevel:"), LEVEL);
    }
}

#[cfg(not(target_os = "macos"))]
fn float_everywhere(_w: &tauri::WebviewWindow) {}


/// Move and size the calling window in one go. (Two separate calls let macOS draw a
/// frame in between, with the pet in the wrong spot.) Logical points, top-left origin.
#[tauri::command]
fn place_window(window: tauri::WebviewWindow, x: f64, y: f64, w: f64, h: f64) {
    #[cfg(target_os = "macos")]
    {
        use std::ffi::c_void;
        #[repr(C)]
        #[derive(Clone, Copy)]
        struct Frame {
            x: f64,
            y: f64,
            w: f64,
            h: f64,
        }
        extern "C" {
            fn sel_registerName(name: *const std::ffi::c_char) -> *mut c_void;
            fn objc_msgSend();
        }
        #[link(name = "CoreGraphics", kind = "framework")]
        extern "C" {
            fn CGMainDisplayID() -> u32;
            fn CGDisplayBounds(id: u32) -> Frame;
        }
        let Ok(ns) = window.ns_window() else { return };
        if ns.is_null() {
            return;
        }
        // (a plain command runs on the main thread, where AppKit has to be called)
        unsafe {
            let main_h = CGDisplayBounds(CGMainDisplayID()).h;
            let send: extern "C" fn(*mut c_void, *mut c_void, Frame, i8) = std::mem::transmute(objc_msgSend as *const ());
            send(ns, sel_registerName(c"setFrame:display:".as_ptr()), Frame { x, y: main_h - y - h, w, h }, 1);
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = window.set_size(tauri::LogicalSize::new(w, h));
        let _ = window.set_position(tauri::LogicalPosition::new(x, y));
    }
}

/// Hold a picture of the pet where it is while its window changes size (see cover.rs).
#[tauri::command]
#[allow(unused_variables)]
fn cover_show(window: tauri::WebviewWindow, x: f64, y: f64, w: f64, h: f64, png: String) -> bool {
    #[cfg(target_os = "macos")]
    if let Ok(ns) = window.ns_window() {
        let up = cover::show(window.label(), ns, cover::Rect { x, y, w, h }, &png);
        if up {
            let (turn, win) = (cover::shown(window.label()), window.clone());
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(1200));
                let w = win.clone();
                let _ = win.run_on_main_thread(move || {
                    cover::rescue(w.label(), w.ns_window().unwrap_or(std::ptr::null_mut()), turn);
                });
            });
        }
        return up;
    }
    false
}
#[tauri::command]
#[allow(unused_variables)]
fn cover_veil(window: tauri::WebviewWindow, on: bool) {
    #[cfg(target_os = "macos")]
    if let Ok(ns) = window.ns_window() {
        cover::veil(ns, on);
    }
}
#[tauri::command]
#[allow(unused_variables)]
fn cover_hide(window: tauri::WebviewWindow) {
    #[cfg(target_os = "macos")]
    cover::hide(window.label());
}

/// Debug runs only: watch our own windows for a few seconds, frame by frame, and print every
/// time what's on screen changes. This is how a one-frame flash gets caught.
#[cfg(target_os = "macos")]
fn record_windows(app: tauri::AppHandle, secs: u64) {
    std::thread::spawn(move || {
        let nums = Arc::new(Mutex::new(Vec::<i64>::new()));
        let (t0, mut last, mut frames) = (std::time::Instant::now(), None, 0);
        while t0.elapsed().as_secs() < secs {
            let (a, n) = (app.clone(), nums.clone());
            let _ = app.run_on_main_thread(move || {
                let ns: Vec<_> = ["main", "visitor"].iter().filter_map(|l| a.get_webview_window(l)).filter_map(|w| w.ns_window().ok()).collect();
                if let Ok(mut g) = n.lock() {
                    *g = cover::numbers(&ns);
                }
            });
            let list = nums.lock().map(|g| g.clone()).unwrap_or_default();
            if !list.is_empty() {
                let now = cover::look(&list);
                frames += 1;
                if now != last {
                    eprintln!("REC {} {:?}", t0.elapsed().as_millis(), now);
                    last = now;
                }
            }
            std::thread::sleep(std::time::Duration::from_millis(3));
        }
        eprintln!("REC done, {frames} looks");
    });
}

/// Let clicks through the calling window (on) or catch them (off).
#[tauri::command]
fn set_passthrough(window: tauri::WebviewWindow, on: bool) {
    let _ = window.set_ignore_cursor_events(on);
}

#[tauri::command]
fn visitor_close(app: AppHandle) {
    if let Some(w) = app.get_webview_window("visitor") {
        let _ = w.destroy();
    }
}

#[tauri::command(async)]
fn clear_history(state: tauri::State<'_, AppState>) -> Result<(), String> {
    state.store.lock().map_err(|e| e.to_string())?.clear_all()?;
    backup::clear(&state.data_dir)
}

#[tauri::command]
fn update_status(app: AppHandle) -> update::Status {
    update::status(&app)
}

#[tauri::command(async)]
fn update_check(app: AppHandle) -> update::Status {
    update::look(&app)
}

#[tauri::command(async)]
fn backup_status(state: tauri::State<'_, AppState>) -> backup::Status {
    backup::status(&state.data_dir)
}

#[tauri::command(async)]
fn backup_now(state: tauri::State<'_, AppState>) -> Result<(), String> {
    if let Ok(mut s) = state.store.lock() {
        s.save();
    }
    if let Ok(mut p) = state.progress.lock() {
        p.save();
    }
    backup::save(&state.data_dir)
}

/// Bring a backup back, and carry on with it right away.
#[tauri::command(async)]
fn backup_restore(app: AppHandle, state: tauri::State<'_, AppState>) -> Result<usize, String> {
    let n = {
        // (held throughout, so nothing saves over what's coming back)
        let mut st = state.store.lock().map_err(|e| e.to_string())?;
        let mut pr = state.progress.lock().map_err(|e| e.to_string())?;
        st.save();
        pr.save();
        let n = backup::restore(&state.data_dir)?;
        *st = store::Store::load(&state.data_dir);
        *pr = progress::ProgressStore::load(&state.data_dir);
        n
    };
    let s = store::Settings::load_or_create(&state.data_dir);
    save_settings(app, state, s)?;
    Ok(n)
}

#[tauri::command]
fn restart_app(app: AppHandle) {
    if let Some(st) = app.try_state::<AppState>() {
        if let Ok(mut p) = st.progress.lock() {
            p.save();
        }
        if let Ok(mut s) = st.store.lock() {
            s.save();
        }
    }
    // let go of the single-instance lock, or the new copy would think we're a duplicate
    if let Ok(mut l) = INSTANCE_LOCK.lock() {
        l.take();
    }
    app.restart();
}

/// Native "choose folder" dialog. Returns "~/..." when inside the home folder.
#[tauri::command]
async fn pick_folder() -> Option<String> {
    let picked = tauri::async_runtime::spawn_blocking(native_pick_folder)
        .await
        .ok()
        .flatten()?;
    if let Some(home) = dirs::home_dir() {
        if let Ok(rest) = Path::new(&picked).strip_prefix(&home) {
            return Some(format!("~/{}", rest.display()));
        }
    }
    Some(picked)
}

fn native_pick_folder() -> Option<String> {
    #[cfg(target_os = "macos")]
    let out = std::process::Command::new("osascript")
        .args([
            "-e",
            "POSIX path of (choose folder with prompt \"Pick a folder where your exports land\")",
        ])
        .output()
        .ok()?;
    #[cfg(target_os = "windows")]
    let out = {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-STA",
                "-Command",
                "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; if ($f.ShowDialog() -eq 'OK') { $f.SelectedPath }",
            ])
            .creation_flags(0x0800_0000)
            .output()
            .ok()?
    };
    #[cfg(target_os = "linux")]
    let out = std::process::Command::new("zenity")
        .args(["--file-selection", "--directory"])
        .output()
        .ok()?;

    if !out.status.success() {
        return None;
    }
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let s = if s.len() > 1 {
        s.trim_end_matches(['/', '\\']).to_string()
    } else {
        s
    };
    if s.is_empty() {
        None
    } else {
        Some(s)
    }
}

// ---------------------------------------------------------------- open at login

#[cfg(target_os = "macos")]
fn launch_agent_path() -> Option<PathBuf> {
    dirs::home_dir().map(|h| h.join("Library/LaunchAgents/com.deskpet.app.plist"))
}

#[tauri::command]
fn get_login_item() -> bool {
    login_item_get()
}

#[tauri::command]
fn set_login_item(enabled: bool) -> Result<(), String> {
    login_item_set(enabled)
}

#[cfg(target_os = "macos")]
fn login_item_get() -> bool {
    launch_agent_path().map(|p| p.exists()).unwrap_or(false)
}

#[cfg(target_os = "macos")]
fn login_item_set(enabled: bool) -> Result<(), String> {
    let path = launch_agent_path().ok_or("no home folder")?;
    if !enabled {
        if path.exists() {
            std::fs::remove_file(&path).map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let esc = exe
        .to_string_lossy()
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    let plist = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.deskpet.app</string>
  <key>ProgramArguments</key><array><string>{esc}</string></array>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
"#
    );
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    std::fs::write(&path, plist).map_err(|e| e.to_string())
}

#[cfg(target_os = "windows")]
const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";

#[cfg(target_os = "windows")]
fn login_item_get() -> bool {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("reg")
        .args(["query", RUN_KEY, "/v", "DeskPet"])
        .creation_flags(0x0800_0000)
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

#[cfg(target_os = "windows")]
fn login_item_set(enabled: bool) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut cmd = std::process::Command::new("reg");
    if enabled {
        cmd.args([
            "add",
            RUN_KEY,
            "/v",
            "DeskPet",
            "/t",
            "REG_SZ",
            "/d",
            &format!("\"{}\"", exe.display()),
            "/f",
        ]);
    } else {
        cmd.args(["delete", RUN_KEY, "/v", "DeskPet", "/f"]);
    }
    cmd.creation_flags(0x0800_0000)
        .status()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn login_item_get() -> bool {
    false
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn login_item_set(_enabled: bool) -> Result<(), String> {
    Err("Not supported on this system yet".into())
}

// ---------------------------------------------------------------- window-title permission (macOS)

#[cfg(target_os = "macos")]
#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGPreflightScreenCaptureAccess() -> bool;
    fn CGRequestScreenCaptureAccess() -> bool;
}

/// Some(true/false) on macOS, None elsewhere (no permission needed).
#[tauri::command]
fn screen_permission() -> Option<bool> {
    screen_permission_impl()
}

#[cfg(target_os = "macos")]
fn screen_permission_impl() -> Option<bool> {
    Some(unsafe { CGPreflightScreenCaptureAccess() })
}

#[cfg(not(target_os = "macos"))]
fn screen_permission_impl() -> Option<bool> {
    None
}

#[tauri::command]
fn request_screen_permission() {
    #[cfg(target_os = "macos")]
    {
        let granted = unsafe { CGRequestScreenCaptureAccess() };
        if !granted {
            let _ = std::process::Command::new("open")
                .arg(
                    "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture",
                )
                .spawn();
        }
    }
}

// ================================================================== helpers

fn open_path(p: &Path) {
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg(p).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer").arg(p).spawn();
    #[cfg(target_os = "linux")]
    let _ = std::process::Command::new("xdg-open").arg(p).spawn();
}

fn reveal(path: &str) {
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open")
        .args(["-R", path])
        .spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer")
        .arg(format!("/select,{path}"))
        .spawn();
    #[cfg(target_os = "linux")]
    let _ = std::process::Command::new("xdg-open")
        .arg(Path::new(path).parent().unwrap_or(Path::new("/")))
        .spawn();
}

fn show_settings(app: &AppHandle) -> tauri::Result<()> {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.unminimize();
        w.show()?;
        w.set_focus()?;
        return Ok(());
    }
    #[allow(unused_mut)]
    let mut builder = tauri::WebviewWindowBuilder::new(
        app,
        "settings",
        tauri::WebviewUrl::App("settings.html".into()),
    )
    .title("Desk Pet Settings")
    .inner_size(640.0, 760.0)
    .min_inner_size(520.0, 520.0)
    .center()
    .focused(true);
    #[cfg(target_os = "macos")]
    {
        builder = builder
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .hidden_title(true);
    }
    let w = builder.build()?;
    let _ = w.set_focus();
    Ok(())
}

/// The menu-bar menu: Hide / show pet, Settings and Quit, plus any extras picked in Settings.
fn tray_menu(app: &AppHandle, s: &store::Settings) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::new(app)?;
    let mut any = false;
    for (id, label) in [("today", "Today's recap"), ("week", "This week"), ("activity", "Activity…"), ("focus", "Focus timer")] {
        if s.tray_extras.iter().any(|x| x == id) {
            menu.append(&MenuItem::with_id(app, id, label, true, None::<&str>)?)?;
            any = true;
        }
    }
    if any {
        menu.append(&PredefinedMenuItem::separator(app)?)?;
    }
    menu.append(&MenuItem::with_id(app, "toggle", "Hide / show pet", true, None::<&str>)?)?;
    menu.append(&MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?)?;
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&MenuItem::with_id(app, "quit", "Quit Desk Pet", true, None::<&str>)?)?;
    Ok(menu)
}

fn on_tray_menu(app: &AppHandle, id: &str) {
    match id {
        "quit" => {
            if let Some(st) = app.try_state::<AppState>() {
                if let Ok(mut s) = st.store.lock() {
                    s.save();
                }
            }
            app.exit(0);
        }
        "settings" => {
            let _ = show_settings(app);
        }
        "activity" => {
            let _ = show_settings(app);
            // (a freshly opened window needs a moment before it can hear this)
            let app = app.clone();
            std::thread::spawn(move || {
                for wait in [150u64, 700] {
                    std::thread::sleep(std::time::Duration::from_millis(wait));
                    let _ = app.emit("settings-tab", "activity");
                }
            });
        }
        "toggle" => {
            // (the pet does it itself, so a visiting friend goes too and "hide for an hour" agrees)
            let _ = app.emit("tray", "toggle");
        }
        other => {
            let _ = app.emit("tray", other.to_string());
        }
    }
}

// ================================================================== main

/// Only one Desk Pet at a time: login can start it twice (a LaunchAgent plus a
/// Login Item), and two pets fighting over the screen is no fun. The OS drops
/// the lock when the process exits, so a crash never leaves it stuck.
static INSTANCE_LOCK: Mutex<Option<std::fs::File>> = Mutex::new(None);

fn single_instance() -> bool {
    let dir = store::data_dir();
    let _ = std::fs::create_dir_all(&dir);
    let Ok(f) = std::fs::OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(false)
        .open(dir.join("desk-pet.lock"))
    else {
        return true; // can't make a lock file: don't refuse to start over it
    };
    match f.try_lock() {
        Ok(()) => {
            if let Ok(mut l) = INSTANCE_LOCK.lock() {
                *l = Some(f); // held for the life of the app
            }
            true
        }
        Err(std::fs::TryLockError::WouldBlock) => false,
        Err(_) => true,
    }
}

fn main() {
    if !single_instance() {
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            get_recap,
            get_history,
            get_week,
            save_card,
            copy_card,
            get_settings,
            save_settings,
            ai_recap,
            test_ai,
            reveal_file,
            reveal_named,
            open_data_folder,
            open_settings,
            clear_history,
            update_status,
            update_check,
            backup_status,
            backup_now,
            backup_restore,
            restart_app,
            debug_log,
            cover_show,
            cover_veil,
            cover_hide,
            pick_folder,
            get_login_item,
            set_login_item,
            screen_permission,
            request_screen_permission,
            dock_info,
            active_window,
            front_fullscreen,
            pet_on_active_space,
            screen_captured,
            set_capture_hidden,
            power_saver,
            window_list,
            dock_rect,
            ax_status,
            watch_ride,
            hand_over,
            handoff::shots_copied,
            files_there,
            ax_request,
            get_progress,
            visitor_open,
            visitor_close,
            place_window,
            set_passthrough,
            pet_event,
            set_tray_icon,
            cursor_pos,
            mouse_down,
            pointer
        ])
        .setup(|app| {
            // Mac: no Dock icon, just the pet + a menu-bar icon
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            #[cfg(target_os = "macos")]
            if std::env::var("DESKPET_DEBUG").is_ok() {
                let h = app.handle().clone();
                std::thread::spawn(move || loop {
                    std::thread::sleep(std::time::Duration::from_secs(1));
                    if std::path::Path::new("/tmp/deskpet-visit").exists() {
                        let _ = std::fs::remove_file("/tmp/deskpet-visit");
                        let _ = h.emit("debug-visit", ());
                    }
                    if let Ok(cmd) = std::fs::read_to_string("/tmp/deskpet-cmd") {
                        let _ = std::fs::remove_file("/tmp/deskpet-cmd");
                        #[cfg(target_os = "macos")]
                        if let Some(s) = cmd.trim().strip_prefix("rec ") {
                            record_windows(h.clone(), s.parse().unwrap_or(5));
                            continue;
                        }
                        #[cfg(target_os = "macos")]
                        if cmd.trim() == "windows" {
                            let a = h.clone();
                            let _ = h.run_on_main_thread(move || {
                                let ws: Vec<_> = ["main", "visitor"].iter().filter_map(|l| a.get_webview_window(l).and_then(|w| w.ns_window().ok()).map(|n| (*l, n))).collect();
                                eprintln!("WINS {}", cover::list(&ws));
                            });
                            continue;
                        }
                        let _ = h.emit("debug-cmd", cmd.trim().to_string());
                    }
                    let h2 = h.clone();
                    let _ = h.run_on_main_thread(move || {
                        for label in ["main", "visitor"] {
                            if let Some(w) = h2.get_webview_window(label) {
                                if let Ok(ns) = w.ns_window() {
                                    use std::ffi::c_void;
                                    extern "C" {
                                        fn sel_registerName(name: *const std::ffi::c_char) -> *mut c_void;
                                        fn objc_msgSend();
                                    }
                                    unsafe {
                                        let g: extern "C" fn(*mut c_void, *mut c_void) -> u64 = std::mem::transmute(objc_msgSend as *const ());
                                        let b: extern "C" fn(*mut c_void, *mut c_void) -> i8 = std::mem::transmute(objc_msgSend as *const ());
                                        let l: extern "C" fn(*mut c_void, *mut c_void) -> i64 = std::mem::transmute(objc_msgSend as *const ());
                                        eprintln!("DBG {label} behavior={} level={} onActive={} visible={}", g(ns, sel_registerName(c"collectionBehavior".as_ptr())), l(ns, sel_registerName(c"level".as_ptr())), b(ns, sel_registerName(c"isOnActiveSpace".as_ptr())), b(ns, sel_registerName(c"isVisible".as_ptr())));
                                    }
                                }
                            }
                        }
                    });
                });
            }
            if let Some(w) = app.get_webview_window("main") {
                // The pet never becomes the "key" window, so when it shows up or talks
                // macOS doesn't treat Desk Pet as the app you're using and swipe you
                // to another Space (out of a full-screen app). Clicks still work.
                let _ = w.set_focusable(false);
                float_everywhere(&w);
            }

            let data_dir = store::data_dir();
            let settings = Arc::new(RwLock::new(store::Settings::load_or_create(&data_dir)));
            if settings.read().map_or(false, |s| s.track_projects) {
                ableton::fill_old_days(&data_dir);
            }
            let store = Arc::new(Mutex::new(store::Store::load(&data_dir)));
            let progress = Arc::new(Mutex::new(progress::ProgressStore::load(&data_dir)));
            if let (Ok(mut p), Ok(mut s)) = (progress.lock(), settings.write()) {
                // here since before the hobby question: the answer is already in the numbers
                if !s.hobbies_asked && s.hobbies.is_empty() {
                    let guess = p.guess_hobbies();
                    if !guess.is_empty() {
                        s.hobbies = guess;
                        s.hobbies_asked = true;
                        let _ = s.save(&data_dir);
                    }
                }
                p.set_active(&s.species);
                p.set_hobbies(&s.hobbies);
            }
            app.manage(AppState {
                progress: progress.clone(),
                store: store.clone(),
                settings: settings.clone(),
                data_dir: data_dir.clone(),
            });

            backup::start(data_dir.clone(), settings.clone());
            update::start(app.handle().clone(), data_dir.clone(), settings.clone());

            let recent: tracker::Recent = Default::default();
            nowplaying::listen();
            tracker::start(
                app.handle().clone(),
                store.clone(),
                settings.clone(),
                recent.clone(),
                progress.clone(),
            );
            watcher::start(
                app.handle().clone(),
                store.clone(),
                settings.clone(),
                recent,
                progress.clone(),
            );

            handoff::start(app.handle().clone(), settings.clone());

            // Menu-bar / system-tray menu
            let menu = tray_menu(app.handle(), &settings.read().map(|s| s.clone()).unwrap_or_default())?;

            // The tray icon itself is declared in tauri.conf.json ("trayIcon"); attach the menu here.
            match app.tray_by_id("main") {
                Some(tray) => {
                    tray.set_menu(Some(menu))?;
                    tray.on_menu_event(|app, event| on_tray_menu(app, event.id.as_ref()));
                }
                None => {
                    let mut builder = TrayIconBuilder::with_id("main")
                        .tooltip("Desk Pet")
                        .menu(&menu)
                        .on_menu_event(|app, event| on_tray_menu(app, event.id.as_ref()));
                    if let Some(icon) = app.default_window_icon() {
                        builder = builder.icon(icon.clone());
                    }
                    builder.build(app)?;
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while starting Desk Pet")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                if let Some(st) = app.try_state::<AppState>() {
                    if let Ok(mut p) = st.progress.lock() {
                        p.save();
                    }
                    if let Ok(mut s) = st.store.lock() {
                        s.save();
                    }
                }
            }
        });
}
