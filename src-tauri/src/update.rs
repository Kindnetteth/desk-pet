//! New versions, from the releases on GitHub. Looked for a few minutes after starting and then
//! twice a day, fetched in the background, and only switched to while you're away.
//! (Every update is signed: one that doesn't match the key in tauri.conf.json is refused.)

use crate::store::Settings;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::UpdaterExt;

const EVERY: Duration = Duration::from_secs(12 * 3600);
const AWAY: u64 = 10 * 60;

#[derive(Clone, Default, Serialize)]
pub struct Status {
    pub version: String,
    /// installed and waiting for a restart
    pub ready: String,
    pub error: String,
    pub checked: bool,
}
static NOW: Mutex<Option<Status>> = Mutex::new(None);
static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

pub fn status(app: &AppHandle) -> Status {
    let mut s = NOW.lock().ok().and_then(|s| s.clone()).unwrap_or_default();
    s.version = app.package_info().version.to_string();
    s
}
fn set(f: impl FnOnce(&mut Status)) {
    if let Ok(mut s) = NOW.lock() {
        f(s.get_or_insert_with(Default::default));
    }
}

/// Look for a newer version and put it in place. It takes over at the next start.
pub fn look(app: &AppHandle) -> Status {
    let _one = ONE_AT_A_TIME.lock();
    if !status(app).ready.is_empty() {
        return status(app);
    }
    let a = app.clone();
    let got: Result<Option<String>, String> = tauri::async_runtime::block_on(async move {
        let up = a.updater_builder().timeout(Duration::from_secs(30)).build().map_err(|e| e.to_string())?;
        let Some(new) = up.check().await.map_err(|e| e.to_string())? else { return Ok(None) };
        new.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
        Ok(Some(new.version.clone()))
    });
    set(|s| {
        s.checked = true;
        match got {
            Ok(v) => { s.error.clear(); s.ready = v.unwrap_or_default(); }
            Err(e) => s.error = e,
        }
    });
    status(app)
}

#[derive(Serialize, Deserialize, Default)]
struct Seen {
    version: String,
}
/// Did it change since last time? (Not on the very first start.)
fn changed(data: &Path, version: &str) -> bool {
    let p = data.join("version.json");
    let old: Option<Seen> = crate::store::read_safe(&p);
    if old.as_ref().map_or(false, |o| o.version == version) {
        return false;
    }
    let _ = crate::store::write_safe(&p, &serde_json::to_string(&Seen { version: version.into() }).unwrap_or_default());
    old.is_some()
}

pub fn start(app: AppHandle, data: PathBuf, settings: Arc<RwLock<Settings>>) {
    std::thread::spawn(move || {
        let version = app.package_info().version.to_string();
        if changed(&data, &version) {
            std::thread::sleep(Duration::from_secs(20));
            let _ = app.emit("say", serde_json::json!({ "text": format!("I just got an update! I'm version {version} now.") }));
        }
        let quick = std::env::var_os("DESKPET_UPDATE_NOW").is_some(); // (for testing: don't wait)
        if cfg!(debug_assertions) || (std::env::var_os("DESKPET_DEBUG").is_some() && !quick) {
            return;
        }
        std::thread::sleep(Duration::from_secs(if quick { 3 } else { 180 }));
        let mut last: Option<Instant> = None;
        loop {
            if settings.read().map_or(false, |s| s.auto_update) {
                if status(&app).ready.is_empty() && last.map_or(true, |t| t.elapsed() > EVERY) {
                    last = Some(Instant::now());
                    look(&app);
                }
                let away = user_idle::UserIdle::get_time().map_or(0, |t| t.as_seconds());
                if !status(&app).ready.is_empty() && (away >= AWAY || quick) && !busy(&app) {
                    crate::restart_app(app.clone());
                }
            }
            std::thread::sleep(Duration::from_secs(60));
        }
    });
}

/// A film can run for hours without anyone touching the mouse: that's not being away.
fn busy(app: &AppHandle) -> bool {
    app.get_webview_window("settings").map_or(false, |w| w.is_visible().unwrap_or(false))
        || active_win_pos_rs::get_active_window().map_or(false, |w| crate::screen::keeps_display_awake(w.process_id as i64, &crate::classify::app_name_from_path(&w.process_path)))
}

#[cfg(test)]
mod tests {
    #[test]
    fn says_so_once_after_an_update() {
        let d = std::env::temp_dir().join(format!("deskpet-version-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        assert!(!super::changed(&d, "1.0.0")); // brand new: nothing to say
        assert!(!super::changed(&d, "1.0.0"));
        assert!(super::changed(&d, "1.1.0"));
        assert!(!super::changed(&d, "1.1.0"));
        let _ = std::fs::remove_dir_all(&d);
    }
}
