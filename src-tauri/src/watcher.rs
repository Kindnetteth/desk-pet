//! Spots finished exports *anywhere* you'd save them — your home folders and
//! external drives — not just a fixed list of folders.
//!
//! To stay smart (and quiet), a new file only counts as an export when it
//! matches what you were just doing:
//!   video  → you used an editing app (Premiere, Resolve, Media Encoder…) recently
//!   audio  → you used a music app (FL Studio, Ableton, Logic…) recently
//!   image  → you used a design app (Photoshop, Figma…) recently
//! Downloads, screenshots, caches, previews and auto-saves are ignored.
//! Uses the OS's native file events (FSEvents on Mac), so it costs ~nothing while idle.

use crate::progress::ProgressStore;
use crate::store::{expand_home, Settings, Store};
use crate::tracker::Recent;
use notify::{Event, EventKind, RecursiveMode, Watcher};
use serde_json::json;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const SETTLE: Duration = Duration::from_secs(6);
/// How recently you must have used a matching app for a file to count.
const RECENT_WINDOW: Duration = Duration::from_secs(45 * 60);
/// More new files than this in one folder at once = a copy, not exports.
const BURST_FILES: usize = 3;
/// How long a folder stays ignored after such a burst.
const BURST_QUIET: Duration = Duration::from_secs(120);

fn kind_of(p: &Path) -> Option<&'static str> {
    let ext = p.extension()?.to_string_lossy().to_lowercase();
    match ext.as_str() {
        "mp4" | "mov" | "m4v" | "mxf" | "mkv" | "avi" | "webm" | "gif" => Some("video"),
        "wav" | "mp3" | "aiff" | "aif" | "flac" | "m4a" | "ogg" => Some("audio"),
        "png" | "jpg" | "jpeg" | "webp" => Some("image"),
        _ => None,
    }
}

fn min_size(kind: &str) -> u64 {
    match kind {
        "video" => 300 * 1024,
        "audio" => 100 * 1024,
        _ => 30 * 1024,
    }
}

/// Paths that are never "exports": caches, previews, recordings, system stuff.
fn ignored(p: &Path) -> bool {
    let s = p.to_string_lossy().to_lowercase().replace('\\', "/");
    const SKIP: &[&str] = &[
        "/.",
        "/library/",
        "/appdata/",
        "node_modules",
        "/target/",
        "$recycle",
        ".trash",
        "/tmp/",
        "/temp/",
        "cache",
        "preview",
        "auto-save",
        "autosave",
        "backup",
        "peak files",
        "proxies",
        "proxy",
        "conformed",
        "render files",
        "rendered",
        "analysis files",
        "transcoded",
        "/samples/",
        "freeze",
        "crossfade",
        "screenshot",
        "screen shot",
        "screen recording",
        "/downloads/",
        "thumbnails",
        ".photoslibrary",
        ".fcpbundle",
        ".logicx",
        ".band/",
        "/steam",
        "/games/",
    ];
    if SKIP.iter().any(|k| s.contains(k)) {
        return true;
    }
    match p.file_name() {
        Some(n) => {
            let n = n.to_string_lossy();
            n.starts_with('.') || n.starts_with('~')
        }
        None => true,
    }
}

fn human_size(b: u64) -> String {
    let mb = b as f64 / 1_048_576.0;
    if mb >= 1024.0 {
        format!("{:.1} GB", mb / 1024.0)
    } else if mb >= 1.0 {
        format!("{:.0} MB", mb)
    } else {
        format!("{} KB", b / 1024)
    }
}

/// Folders to watch: every normal folder in your home (except Library & friends),
/// connected external drives, plus any extra folders you added in Settings.
fn roots(s: &Settings) -> (Vec<PathBuf>, Vec<PathBuf>) {
    let mut auto = vec![];
    if s.watch_everywhere {
        if let Some(home) = dirs::home_dir() {
            const SKIP_HOME: &[&str] = &[
                "Library",
                "Downloads",
                "Applications",
                "Public",
                "AppData",
                "Application Data",
                "node_modules",
                "go",
                "miniconda3",
                "anaconda3",
                "OneDrive - Personal",
            ];
            if let Ok(rd) = std::fs::read_dir(&home) {
                for e in rd.flatten() {
                    let name = e.file_name().to_string_lossy().to_string();
                    let is_dir = e
                        .file_type()
                        .map(|t| t.is_dir() && !t.is_symlink())
                        .unwrap_or(false);
                    if is_dir && !name.starts_with('.') && !SKIP_HOME.contains(&name.as_str()) {
                        auto.push(e.path());
                    }
                }
            }
        }
        #[cfg(target_os = "macos")]
        {
            if let Ok(rd) = std::fs::read_dir("/Volumes") {
                for e in rd.flatten() {
                    let p = e.path();
                    let name = e.file_name().to_string_lossy().to_lowercase();
                    let is_link = e.file_type().map(|t| t.is_symlink()).unwrap_or(true); // "Macintosh HD" → /
                    if is_link
                        || name.contains("time machine")
                        || name.contains("backup")
                        || name.starts_with("com.apple")
                        || name == "recovery"
                        || p.join("Backups.backupdb").exists()
                    {
                        continue;
                    }
                    auto.push(p);
                }
            }
        }
        #[cfg(target_os = "windows")]
        {
            for letter in b'D'..=b'Z' {
                let p = PathBuf::from(format!("{}:\\", letter as char));
                if p.exists() {
                    auto.push(p);
                }
            }
        }
        #[cfg(target_os = "linux")]
        {
            if let Ok(user) = std::env::var("USER") {
                if let Ok(rd) = std::fs::read_dir(format!("/media/{user}")) {
                    for e in rd.flatten() {
                        auto.push(e.path());
                    }
                }
            }
        }
    }
    let mut extra = vec![];
    for f in &s.watch_folders {
        let p = expand_home(f);
        if p.is_dir() {
            extra.push(p);
        }
    }
    (auto, extra)
}

pub fn start(
    app: AppHandle,
    store: Arc<Mutex<Store>>,
    settings: Arc<RwLock<Settings>>,
    recent: Recent,
    progress: Arc<Mutex<ProgressStore>>,
) {
    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel::<notify::Result<Event>>();
        let mut watcher = match notify::recommended_watcher(move |res: notify::Result<Event>| {
            let _ = tx.send(res);
        }) {
            Ok(w) => w,
            Err(e) => {
                eprintln!("watcher unavailable: {e}");
                return;
            }
        };

        let mut watched: Vec<PathBuf> = Vec::new();
        let mut explicit: Vec<PathBuf> = Vec::new();
        let mut last_sync = Instant::now() - Duration::from_secs(3600);
        let mut last_cfg = String::new();

        // path -> (first seen, last change)
        let mut pending: HashMap<PathBuf, (Instant, Instant)> = HashMap::new();
        let mut announced: HashMap<PathBuf, Instant> = HashMap::new();
        let mut last_emit = Instant::now() - Duration::from_secs(60);
        let mut quiet_batch: u32 = 0;
        // folders where a pile of files just landed at once: a copy, sync, unzip or clone
        let mut bursts: HashMap<PathBuf, Instant> = HashMap::new();

        loop {
            // re-sync watch roots when settings change, and every minute (new drives / folders)
            let cfg = settings.read().map(|s| s.clone()).unwrap_or_default();
            let sig = format!("{}|{:?}", cfg.watch_everywhere, cfg.watch_folders);
            if sig != last_cfg || last_sync.elapsed() >= Duration::from_secs(60) {
                last_cfg = sig;
                last_sync = Instant::now();
                let (auto, extra) = roots(&cfg);
                let mut want: Vec<PathBuf> = auto.clone();
                for p in &extra {
                    if !want.iter().any(|r| p.starts_with(r)) {
                        want.push(p.clone());
                    }
                }
                for p in watched.iter().filter(|p| !want.contains(p)) {
                    let _ = watcher.unwatch(p);
                }
                for p in want.iter().filter(|p| !watched.contains(p)) {
                    if let Err(e) = watcher.watch(p, RecursiveMode::Recursive) {
                        eprintln!("can't watch {}: {e}", p.display());
                    }
                }
                watched = want;
                explicit = extra;
            }

            if let Ok(Ok(ev)) = rx.recv_timeout(Duration::from_secs(2)) {
                if matches!(ev.kind, EventKind::Create(_) | EventKind::Modify(_)) {
                    for p in ev.paths {
                        if kind_of(&p).is_some() && !ignored(&p) {
                            let now = Instant::now();
                            pending
                                .entry(p)
                                .and_modify(|e| e.1 = now)
                                .or_insert((now, now));
                        }
                    }
                }
            }

            let now = Instant::now();
            let settled: Vec<(PathBuf, Instant)> = pending
                .iter()
                .filter(|(_, (_, last))| now.duration_since(*last) >= SETTLE)
                .map(|(p, (first, _))| (p.clone(), *first))
                .collect();

            // You don't export a dozen files in the same second. When that many land in one
            // folder together, it's files being copied in, not your work: skip the folder a while.
            let mut per_dir: HashMap<PathBuf, usize> = HashMap::new();
            for (p, _) in &settled {
                if let (Some(_), Some(dir)) = (kind_of(p), p.parent()) {
                    *per_dir.entry(dir.to_path_buf()).or_default() += 1;
                }
            }
            for (dir, n) in per_dir {
                if n > BURST_FILES {
                    bursts.insert(dir, now);
                }
            }
            bursts.retain(|_, t| now.duration_since(*t) < BURST_QUIET);

            for (p, first) in settled {
                pending.remove(&p);
                if p.parent().map_or(false, |d| bursts.contains_key(d)) {
                    continue;
                }
                let kind = match kind_of(&p) {
                    Some(k) => k,
                    None => continue,
                };
                let size = match std::fs::metadata(&p) {
                    Ok(m) if m.is_file() => m.len(),
                    _ => continue,
                };
                if size < min_size(kind) {
                    continue;
                }
                if let Some(t) = announced.get(&p) {
                    if now.duration_since(*t) < Duration::from_secs(300) {
                        continue;
                    }
                }

                // Does it match what you were just doing?
                let cats: &[&str] = match kind {
                    "video" => &["editing", "design"],
                    "audio" => &["music", "editing"],
                    _ => &["design", "editing"],
                };
                let source = recent.lock().ok().and_then(|m| {
                    cats.iter()
                        .filter_map(|c| m.get(*c).cloned())
                        .filter(|(t, _)| t.elapsed() < RECENT_WINDOW)
                        .max_by_key(|(t, _)| *t)
                        .map(|(_, app)| app)
                });
                let in_explicit = explicit.iter().any(|r| p.starts_with(r));
                let app_name = match (source, in_explicit) {
                    (Some(a), _) => a,
                    (None, true) => String::new(),
                    (None, false) => continue, // probably a download or a game writing files
                };
                announced.insert(p.clone(), now);

                let name = p
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_default();
                let took = now
                    .duration_since(first)
                    .as_secs()
                    .saturating_sub(SETTLE.as_secs());
                let label = match (kind, app_name.is_empty()) {
                    ("video", true) => "Video export".to_string(),
                    ("audio", true) => "Audio bounce".to_string(),
                    (_, true) => "Image export".to_string(),
                    ("video", false) => format!("{app_name} export"),
                    ("audio", false) => format!("{app_name} bounce"),
                    (_, false) => format!("{app_name} export"),
                };
                let detail = format!("{name} ({})", human_size(size));
                if let Ok(mut s) = store.lock() {
                    s.add_event(&label, &detail);
                }
                let notices = progress
                    .lock()
                    .map(|mut p| p.event("export"))
                    .unwrap_or_default();
                crate::emit_notices(&app, notices);

                // Don't spam when lots of files land at once
                if now.duration_since(last_emit) < Duration::from_secs(15) {
                    quiet_batch += 1;
                    continue;
                }
                last_emit = now;
                let extra = if quiet_batch > 0 {
                    format!("(+{quiet_batch} more) ")
                } else {
                    String::new()
                };
                quiet_batch = 0;
                let _ = app.emit(
                    "export",
                    json!({
                        "kind": kind,
                        "label": label,
                        "name": name,
                        "size": human_size(size),
                        "path": p.to_string_lossy(),
                        "seconds": took,
                        "extra": extra,
                    }),
                );
            }

            if announced.len() > 500 {
                announced.retain(|_, t| now.duration_since(*t) < Duration::from_secs(600));
            }
        }
    });
}
