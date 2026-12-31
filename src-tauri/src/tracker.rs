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
/// A plugin window or dialog keeps counting toward the project you had open
/// in that app this recently.
const STICKY: Duration = Duration::from_secs(30 * 60);

/// When each creative category (editing / music / design) was last in front, and by which app.
pub type Recent = Arc<Mutex<HashMap<&'static str, (Instant, String)>>>;

/// Everything the pet knows about the current moment.
struct FrontInfo {
    app_name: String,
    category: &'static str,
    scene: &'static str,
    media: Option<classify::Media>,
    project: String,
    file: String,
    song: String,
    call: bool,
    edited: bool,
    playing: bool,
}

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
        let mut kinds: HashMap<std::path::PathBuf, Option<&'static str>> = HashMap::new();
        let mut last_tick = std::time::SystemTime::now();
        let mut last_payload = String::new();
        let mut last_project = String::new();
        let mut busy_secs: u64 = 0;
        let mut non_work_secs: u64 = 0;
        let mut nudged = false;
        let mut away_since: Option<Instant> = None;
        let mut last_dev: Option<Instant> = None;
        let mut live_song = crate::ableton::Song::default();
        // app -> the last real project open in it (for plugin windows and dialogs)
        let mut sticky: HashMap<String, (String, Instant)> = HashMap::new();
        // the code project you were last in (any editor / engine), for AI helpers
        let mut code_project: Option<(String, Instant)> = None;

        loop {
            std::thread::sleep(Duration::from_secs(TICK));
            // the computer slept: what was open before isn't one long stretch
            let tick = std::time::SystemTime::now();
            if tick.duration_since(last_tick).map_or(true, |d| d.as_secs() > TICK + 40) {
                if let Ok(mut s) = store.lock() {
                    s.break_segment();
                }
            }
            last_tick = tick;
            let cfg = match settings.read() {
                Ok(s) => s.clone(),
                Err(_) => continue,
            };
            let idle_limit = cfg.idle_minutes.max(1) * 60;
            let idle = idle_seconds();
            let front = active_win_pos_rs::get_active_window().ok();

            // Look at the front window even while you're idle: a movie that's
            // actually playing should keep the pet awake, not put it to sleep.
            let mut info: Option<FrontInfo> = None;
            if let Some(win) = front.as_ref() {
                let raw = classify::app_name_from_path(&win.process_path);
                let lower = raw.to_lowercase();
                let skip = classify::is_system_noise(&raw)
                    || lower.contains("desk pet")
                    || lower.contains("desk-pet")
                    || lower.contains("deskpet")
                    || cfg
                        .ignore_apps
                        .iter()
                        .any(|i| !i.trim().is_empty() && lower.contains(&i.trim().to_lowercase()));
                if !skip {
                    let app_name = classify::pretty_app(&raw);
                    let mut category = classify::category(&raw);
                    if category == "other" {
                        // not one we know by name: the app itself may say what it is
                        category = kinds.entry(win.process_path.clone()).or_insert_with(|| classify::says_it_is(&win.process_path)).unwrap_or(category);
                    }
                    if category == "browsing" {
                        // Google Docs in a tab is writing, not browsing
                        category = classify::web_category(&win.title).unwrap_or(category);
                    }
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

                    let media = classify::media(&raw, &win.title);
                    let playing = media.as_ref().map_or(false, |m| {
                        matches!(
                            m.kind.as_str(),
                            "movie" | "episode" | "video" | "clip" | "stream"
                        )
                    }) && crate::screen::keeps_display_awake(win.process_id as i64, &raw);
                    let call = classify::in_call(&raw, &win.title);
                    let scene = classify::scene(category, media.as_ref(), call);
                    let titles_ok = cfg.track_projects;
                    let mut project = if titles_ok {
                        classify::project(&raw, &win.title)
                    } else {
                        String::new()
                    };
                    // Asking Claude / OpenCode about the game you're building is still that game.
                    if titles_ok && category == "coding" {
                        if !project.is_empty() && !classify::is_terminal(&raw) {
                            code_project = Some((project.clone(), Instant::now()));
                        } else if project.is_empty() && classify::is_code_helper(&raw) {
                            if let Some((p, t)) = &code_project {
                                if t.elapsed() < DEV_WINDOW {
                                    project = p.clone();
                                }
                            }
                        }
                    }
                    // Ableton rarely says which song it is: its log does.
                    let mut known = false;
                    if titles_ok && project.is_empty() && crate::ableton::is_live(&raw) {
                        if let Some(s) = live_song.now() {
                            (project, known) = (s, true);
                        }
                    }
                    // A plugin window, an export dialog, the Save box: still the same project.
                    if titles_ok && !known && matches!(category, "coding" | "editing" | "design" | "music" | "writing" | "office") {
                        if !project.is_empty() {
                            sticky.insert(app_name.clone(), (project.clone(), Instant::now()));
                        } else if win.title.trim().is_empty() || classify::side_window(&raw, &win.title) {
                            if let Some((p, t)) = sticky.get(&app_name) {
                                if t.elapsed() < STICKY {
                                    project = p.clone();
                                }
                            }
                        }
                    }
                    // live context for the pet to notice (never stored): the file
                    // you're in, unsaved changes, a call, what's playing
                    let file = if titles_ok
                        && matches!(category, "coding" | "editing" | "design" | "music")
                    {
                        classify::file_in_title(&win.title)
                    } else {
                        String::new()
                    };
                    let song = if titles_ok {
                        match media.as_ref() {
                            Some(m) if m.kind == "song" || m.kind == "podcast" => {
                                if m.artist.is_empty() {
                                    m.title.clone()
                                } else {
                                    format!("{} • {}", m.title, m.artist)
                                }
                            }
                            _ => classify::spotify_song(&raw, &win.title),
                        }
                    } else {
                        String::new()
                    };
                    info = Some(FrontInfo {
                        app_name,
                        category,
                        scene,
                        media,
                        project,
                        file,
                        song,
                        call,
                        edited: titles_ok && classify::title_edited(&win.title),
                        playing,
                    });
                }
            }

            let playing_video = info.as_ref().map_or(false, |i| {
                i.playing
                    || (!cfg!(target_os = "macos")
                        && i.scene == "watching"
                        && i.media.is_some())
            });

            let payload;
            if idle >= idle_limit && !playing_video {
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
                    non_work_secs = 0;
                    nudged = false;
                }
                payload = json!({
                    "state": "sleepy",
                    "app": "",
                    "project": "",
                    "category": "away",
                    "scene": "away",
                    "media": null,
                    "playing": false,
                });
            } else {
                if let Some(t) = away_since.take() {
                    let mins = t.elapsed().as_secs() / 60;
                    if mins >= 20 {
                        let msg = if mins >= 120 {
                            format!(
                                "You're back! You were gone {}h {}m. I missed you",
                                mins / 60,
                                mins % 60
                            )
                        } else {
                            format!("Welcome back! You were away {mins} min")
                        };
                        let t = if mins >= 60 { format!("{}h {}m", mins / 60, mins % 60) } else { format!("{mins} min") };
                        let _ = app.emit("say", json!({ "text": msg, "kind": "back", "t": t }));
                    }
                }

                let FrontInfo {
                    app_name,
                    category,
                    scene,
                    media,
                    project,
                    file,
                    song,
                    call,
                    edited,
                    playing,
                } = match info {
                    Some(i) => i,
                    None => {
                        if let Ok(mut s) = store.lock() {
                            s.break_segment();
                        }
                        // back at the desk, but in something that isn't tracked (Desk Pet's own
                        // window, an ignored app): nothing to count, but do wake the pet up
                        if last_payload.contains("\"sleepy\"") {
                            let payload = json!({
                                "state": "awake", "app": "", "project": "", "category": "other",
                                "scene": "other", "media": null, "playing": false,
                            });
                            last_payload = payload.to_string();
                            let _ = app.emit("activity", payload);
                        }
                        continue;
                    }
                };

                let mut greet: Option<(String, serde_json::Value)> = None;
                if let Ok(mut s) = store.lock() {
                    // first time today on a project -> say hi
                    if !project.is_empty()
                        && project != last_project
                        && !s.seen_today(&app_name, &project)
                    {
                        greet = Some(match s.days_since(&project, 14) {
                            Some(d) if d >= 3 => (format!("Back to {project} after {d} days!"), json!({ "kind": "project_hi", "project": project, "days": d })),
                            Some(_) => (format!("Ooh, {project} again. Let's go!"), json!({ "kind": "project_again", "project": project })),
                            None => (format!("New project? {project}"), json!({ "kind": "project_new", "project": project })),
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

                // Break nudges are about a work stretch. A movie, a show, music or
                // a game is rest: it doesn't add to busy time, and five minutes of
                // it resets the stretch.
                if scene == "work" {
                    busy_secs += TICK;
                    non_work_secs = 0;
                } else {
                    non_work_secs += TICK;
                    if non_work_secs >= 5 * 60 {
                        busy_secs = 0;
                        nudged = false;
                    }
                }
                let break_limit = cfg.break_reminder_minutes * 60;
                if break_limit > 0 && scene == "work" && busy_secs >= break_limit && !nudged {
                    nudged = true;
                    let _ = app.emit(
                        "say",
                        json!({ "text": format!("You've been going for {} min straight. Stretch break?", busy_secs / 60), "mood": "tired", "kind": "break", "mins": busy_secs / 60 }),
                    );
                }

                // the song a player announced (it may well be playing behind your work), else the
                // one in the front window's title. Never for an app you told us to ignore.
                let heard = crate::nowplaying::now().filter(|p| {
                    let l = p.app.to_lowercase();
                    cfg.track_projects && !cfg.ignore_apps.iter().any(|i| !i.trim().is_empty() && l.contains(&i.trim().to_lowercase()))
                });
                let (song, artist, music) = match heard {
                    Some(p) => (p.song, p.artist, p.app),
                    None => (song, String::new(), String::new()),
                };
                payload = json!({
                    "state": "awake",
                    "app": app_name,
                    "project": project,
                    "category": category,
                    "scene": scene,
                    "media": media,
                    "playing": playing,
                    "file": file,
                    "edited": edited,
                    "call": call,
                    "song": song,
                    "artist": artist,
                    "music": music,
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
