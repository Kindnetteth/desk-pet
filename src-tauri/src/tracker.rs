//! Every few seconds: which app is in front, what project is open, are you even here?
//! Cheap calls only — no screenshots, no AI. Uses ~0% CPU.

use crate::classify;
use crate::progress::ProgressStore;
use crate::store::{Settings, Store};
use serde_json::json;
use std::collections::HashMap;
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const TICK: u64 = 5;
/// Claude / ChatGPT count as coding while you've been in an editor or terminal this recently.
const DEV_WINDOW: Duration = Duration::from_secs(20 * 60);

/// When each creative category (editing / music / design) was last in front, and by which app.
pub type Recent = Arc<Mutex<HashMap<&'static str, (Instant, String)>>>;

fn idle_seconds() -> u64 {
    user_idle::UserIdle::get_time()
        .map(|u| u.as_seconds())
        .unwrap_or(0)
}

pub fn start(
    app: AppHandle,
    store: Arc<Mutex<Store>>,
    settings: Arc<RwLock<Settings>>,
    recent: Recent,
    progress: Arc<Mutex<ProgressStore>>,
) {
    std::thread::spawn(move || {
        let mut last_payload = String::new();
        let mut last_project = String::new();
        let mut busy_secs: u64 = 0;
        let mut nudged = false;
        let mut away_since: Option<Instant> = None;
        let mut last_dev: Option<Instant> = None;

        loop {
            std::thread::sleep(Duration::from_secs(TICK));
            let cfg = match settings.read() {
                Ok(s) => s.clone(),
                Err(_) => continue,
            };
            let idle_limit = cfg.idle_minutes.max(1) * 60;
            let idle = idle_seconds();
            let front = active_win_pos_rs::get_active_window().ok();
            // Hands off the keyboard but a video is playing in the front app? You're watching, not away.
            let watching = idle >= idle_limit
                && front.as_ref().map_or(false, |w| {
                    crate::screen::keeps_display_awake(
                        w.process_id as i64,
                        &classify::app_name_from_path(&w.process_path),
                    )
                });

            let payload;
            if idle >= idle_limit && !watching {
                // You're away: pet naps, the current stretch ends.
                if away_since.is_none() {
                    let now = Instant::now();
                    away_since = Some(now.checked_sub(Duration::from_secs(idle)).unwrap_or(now));
                }
                if let Ok(mut s) = store.lock() {
                    s.break_segment();
                }
                if idle >= 5 * 60 {
                    busy_secs = 0; // a 5 min break counts as a real break
                    nudged = false;
                }
                payload =
                    json!({ "state": "sleepy", "app": "", "project": "", "category": "away" });
            } else {
                if let Some(t) = away_since.take() {
                    let mins = t.elapsed().as_secs() / 60;
                    if mins >= 20 {
                        let msg = if mins >= 120 {
                            format!(
                                "You're back! You were gone {}h {}m. I missed you 🥹",
                                mins / 60,
                                mins % 60
                            )
                        } else {
                            format!("Welcome back! You were away {mins} min 👋")
                        };
                        let t = if mins >= 60 { format!("{}h {}m", mins / 60, mins % 60) } else { format!("{mins} min") };
                        let _ = app.emit("say", json!({ "text": msg, "kind": "back", "t": t }));
                    }
                }

                let win = match front {
                    Some(w) => w,
                    None => continue,
                };
                let raw = classify::app_name_from_path(&win.process_path);
                let lower = raw.to_lowercase();
                if lower.contains("desk pet")
                    || lower.contains("desk-pet")
                    || lower.contains("deskpet")
                {
                    continue; // that's me
                }
                if cfg
                    .ignore_apps
                    .iter()
                    .any(|i| !i.trim().is_empty() && lower.contains(&i.trim().to_lowercase()))
                {
                    continue;
                }
                let app_name = classify::pretty_app(&raw);
                let mut category = classify::category(&raw);
                if category == "coding" {
                    last_dev = Some(Instant::now());
                } else if classify::is_ai_assistant(&raw)
                    && last_dev.map_or(false, |t| t.elapsed() < DEV_WINDOW)
                {
                    // pairing with Claude on the code you're writing — work, not chatting
                    category = "coding";
                    last_dev = Some(Instant::now());
                }
                if matches!(category, "editing" | "music" | "design") {
                    if let Ok(mut r) = recent.lock() {
                        r.insert(category, (Instant::now(), app_name.clone()));
                    }
                }
                let project = if cfg.track_projects {
                    classify::project(&raw, &win.title)
                } else {
                    String::new()
                };

                let mut greet: Option<(String, serde_json::Value)> = None;
                if let Ok(mut s) = store.lock() {
                    // first time today on a project -> say hi
                    if !project.is_empty()
                        && project != last_project
                        && !s.seen_today(&app_name, &project)
                    {
                        greet = Some(match s.days_since(&project, 14) {
                            Some(d) if d >= 3 => (format!("Back to {project} after {d} days! 👀"), json!({ "kind": "project_hi", "project": project, "days": d })),
                            Some(_) => (format!("Ooh, {project} again. Let's go!"), json!({ "kind": "project_again", "project": project })),
                            None => (format!("New project? {project} ✨"), json!({ "kind": "project_new", "project": project })),
                        });
                    }
                    s.add_time(&app_name, &project, category, TICK);
                }
                let notices = progress
                    .lock()
                    .map(|mut p| p.tick_active(category, TICK))
                    .unwrap_or_default();
                crate::emit_notices(&app, notices);
                if !project.is_empty() {
                    last_project = project.clone();
                }
                if let Some((msg, mut extra)) = greet {
                    extra["text"] = json!(msg);
                    let _ = app.emit("say", extra);
                }

                if !watching {
                    busy_secs += TICK; // a movie isn't a work stretch
                }
                let break_limit = cfg.break_reminder_minutes * 60;
                if break_limit > 0 && busy_secs >= break_limit && !nudged {
                    nudged = true;
                    let _ = app.emit(
                        "say",
                        json!({ "text": format!("You've been going for {} min straight. Stretch break? 🧘", busy_secs / 60), "mood": "tired", "kind": "break", "mins": busy_secs / 60 }),
                    );
                }

                payload = json!({
                    "state": "awake",
                    "app": app_name,
                    "project": project,
                    "category": category,
                });
            }

            let p = payload.to_string();
            if p != last_payload {
                last_payload = p;
                let _ = app.emit("activity", payload);
            }
        }
    });
}
