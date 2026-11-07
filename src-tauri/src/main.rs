#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod classify;
mod dock;
mod progress;
mod screen;
mod store;
mod tracker;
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
    if let Ok(mut p) = state.progress.lock() {
        p.set_active(&settings.species);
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
        return Err("Not much to recap yet — go make something and ask me later! 🐾".into());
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
/// also ducks out when it spots a recording.)
#[tauri::command]
fn set_capture_hidden(app: AppHandle, hidden: bool) {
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
fn reveal_file(path: String) {
    reveal(&path);
}

#[tauri::command]
fn open_data_folder(state: tauri::State<'_, AppState>) {
    open_path(&state.data_dir);
}

#[tauri::command]
async fn open_settings(app: AppHandle) -> Result<(), String> {
    show_settings(&app).map_err(|e| e.to_string())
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


#[tauri::command]
fn visitor_close(app: AppHandle) {
    if let Some(w) = app.get_webview_window("visitor") {
        let _ = w.destroy();
    }
}

#[tauri::command]
fn clear_history(state: tauri::State<'_, AppState>) {
    if let Ok(mut s) = state.store.lock() {
        s.clear_all();
    }
}

#[tauri::command]
fn restart_app(app: AppHandle) {
    if let Some(st) = app.try_state::<AppState>() {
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
        "toggle" => {
            if let Some(w) = app.get_webview_window("main") {
                if w.is_visible().unwrap_or(true) {
                    let _ = w.hide();
                } else {
                    let _ = w.show();
                }
            }
        }
        other => {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
            }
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
        .invoke_handler(tauri::generate_handler![
            get_recap,
            get_settings,
            save_settings,
            ai_recap,
            test_ai,
            reveal_file,
            open_data_folder,
            open_settings,
            clear_history,
            restart_app,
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
            ax_request,
            get_progress,
            visitor_open,
            visitor_close,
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
                    std::thread::sleep(std::time::Duration::from_secs(3));
                    if std::path::Path::new("/tmp/deskpet-visit").exists() {
                        let _ = std::fs::remove_file("/tmp/deskpet-visit");
                        let _ = h.emit("debug-visit", ());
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
            let store = Arc::new(Mutex::new(store::Store::load(&data_dir)));
            let progress = Arc::new(Mutex::new(progress::ProgressStore::load(&data_dir)));
            if let (Ok(mut p), Ok(s)) = (progress.lock(), settings.read()) {
                p.set_active(&s.species);
            }
            app.manage(AppState {
                progress: progress.clone(),
                store: store.clone(),
                settings: settings.clone(),
                data_dir: data_dir.clone(),
            });

            let recent: tracker::Recent = Default::default();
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

            // Menu-bar / system-tray menu
            let today = MenuItem::with_id(app, "today", "Today's recap", true, None::<&str>)?;
            let week = MenuItem::with_id(app, "week", "This week", true, None::<&str>)?;
            let smart = MenuItem::with_id(app, "ai", "AI recap ✨", true, None::<&str>)?;
            let toggle = MenuItem::with_id(app, "toggle", "Hide / show pet", true, None::<&str>)?;
            let prefs = MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Desk Pet", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(
                app,
                &[&today, &week, &smart, &sep1, &toggle, &prefs, &sep2, &quit],
            )?;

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
