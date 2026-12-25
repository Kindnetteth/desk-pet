//! Spots finished exports *anywhere* you'd save them — your home folders and
//! external drives — not just a fixed list of folders.
//!
//! To stay smart (and quiet), a new file only counts as an export when it
//! matches what you were just doing:
//!   video  → you used an editing app (Premiere, Resolve, Media Encoder…) recently
//!   audio  → you used a music app (FL Studio, Ableton, Logic…) recently
//!   image  → you used a design app (Photoshop, Figma…) recently
//! Downloads, screenshots, caches, previews, auto-saves and sample libraries are
//! ignored, and so is anything inside a code project (a git repo) or a build
//! output folder: that's a build or a sync writing files, not you exporting.
//! Files that were only moved, copied or renamed (they were born a while ago)
//! don't count either, and the mp3 + wav of the same bounce count once.
//! Uses the OS's native file events (FSEvents on Mac), so it costs ~nothing while idle.

use crate::progress::ProgressStore;
use crate::store::{expand_home, Settings, Store};
use crate::tracker::Recent;
use notify::event::ModifyKind;
use notify::{Event, EventKind, RecursiveMode, Watcher};
use serde_json::json;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant, SystemTime};
use tauri::{AppHandle, Emitter};

const SETTLE: Duration = Duration::from_secs(6);
/// How recently you must have used a matching app for a file to count.
/// (Video renders can take a while; an image export is basically instant.)
fn recent_window(kind: &str) -> Duration {
    match kind {
        "image" => Duration::from_secs(5 * 60),
        "audio" => Duration::from_secs(30 * 60),
        _ => Duration::from_secs(45 * 60),
    }
}
/// Folders you added yourself (a NAS, a render drive) are trusted a bit more:
/// a matching app any time in the last few hours is enough.
const EXPLICIT_WINDOW: Duration = Duration::from_secs(3 * 3600);
/// The same name again this soon is the same export (mp3 + wav, or a move): skip it.
const SAME_EXPORT: Duration = Duration::from_secs(3 * 60);
/// A re-export this soon is a tweak: still celebrated, but no extra XP.
const REEXPORT: Duration = Duration::from_secs(20 * 60);
/// Songs are longer than this; shorter audio is a sample, a loop, a sound effect.
const MIN_SONG_SECS: f64 = 20.0;
/// More new files than this in one folder within BURST_SPAN = a copy/build, not exports.
const BURST_FILES: usize = 3;
const BURST_SPAN: Duration = Duration::from_secs(30);
/// How long a folder stays ignored after such a burst.
const BURST_QUIET: Duration = Duration::from_secs(120);

pub fn kind_of(p: &Path) -> Option<&'static str> {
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
        // sample libraries and plugin content (Splice drops files in one at a time)
        "splice",
        "loopcloud",
        "/sounds/",
        "sample pack",
        "/packs/",
        "one shot",
        "one-shot",
        "drum kit",
        "/kits/",
        "presets",
        "/user library/",
        "factory packs",
        "native instruments",
        "impulse response",
        "/plug-ins/",
        "/plugins/",
        "/vst",
        "/components/",
        // the week cards the pet makes itself
        "/pictures/desk pet/",
        "cleanshot",
        "shottr",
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
        // build output: apps, installers, bundled assets
        "/dist/",
        "/build/",
        "/_internal/",
        ".app/",
        "site-packages",
        "/venv/",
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

/// Inside a git repo? Code projects get files written by builds, git and
/// syncing all the time. Cached per folder, since FSEvents fire a lot.
fn in_repo(p: &Path, cache: &mut HashMap<PathBuf, bool>) -> bool {
    let dir = match p.parent() {
        Some(d) => d.to_path_buf(),
        None => return false,
    };
    if let Some(v) = cache.get(&dir) {
        return *v;
    }
    let v = dir.ancestors().any(|a| a.join(".git").exists());
    if cache.len() > 2000 {
        cache.clear();
    }
    cache.insert(dir, v);
    v
}

/// Length of a WAV / AIFF file from its header (None when it can't tell).
fn audio_seconds(p: &Path) -> Option<f64> {
    use std::io::Read;
    let ext = p.extension()?.to_string_lossy().to_lowercase();
    let mut f = std::fs::File::open(p).ok()?;
    let mut buf = vec![0u8; 64 * 1024];
    let n = f.read(&mut buf).ok()?;
    let b = &buf[..n];
    let total = std::fs::metadata(p).ok()?.len();
    let le32 = |i: usize| b.get(i..i + 4).map(|x| u32::from_le_bytes([x[0], x[1], x[2], x[3]]));
    let be32 = |i: usize| b.get(i..i + 4).map(|x| u32::from_be_bytes([x[0], x[1], x[2], x[3]]));
    if ext == "wav" && b.get(0..4) == Some(b"RIFF") {
        let mut i = 12;
        let mut rate: Option<u32> = None;
        while i + 8 <= b.len() {
            let id = &b[i..i + 4];
            let size = le32(i + 4)? as usize;
            if id == b"fmt " {
                rate = le32(i + 8 + 8); // average bytes per second
            } else if id == b"data" {
                let r = rate? as f64;
                // a bounce still being written (or one with a 0 / -1 size) → use the file size
                let data = if size == 0 || size == u32::MAX as usize { total.saturating_sub(i as u64 + 8) } else { size as u64 };
                return (r > 0.0).then(|| data as f64 / r);
            }
            i += 8 + size + (size & 1);
        }
        return None;
    }
    if (ext == "aif" || ext == "aiff") && b.get(0..4) == Some(b"FORM") {
        let mut i = 12;
        while i + 8 <= b.len() {
            let id = &b[i..i + 4];
            let size = be32(i + 4)? as usize;
            if id == b"COMM" {
                let frames = be32(i + 10)? as f64;
                // sample rate is an 80-bit float: exponent + 64-bit mantissa
                let e = u16::from_be_bytes([*b.get(i + 16)?, *b.get(i + 17)?]) as i32;
                let m = u64::from_be_bytes(b.get(i + 18..i + 26)?.try_into().ok()?) as f64;
                let rate = m * 2f64.powi(e - 16383 - 63);
                return (rate > 0.0).then(|| frames / rate);
            }
            i += 8 + size + (size & 1);
        }
    }
    None
}

/// "Late Bus V5.wav" and "TRASH V5.mp3" are the same export.
fn stem_key(p: &Path) -> String {
    p.file_stem().map(|s| s.to_string_lossy().to_lowercase()).unwrap_or_default()
}

pub fn human_size(b: u64) -> String {
    let mb = b as f64 / 1_048_576.0;
    if mb >= 1024.0 {
        format!("{:.1} GB", mb / 1024.0)
    } else if mb >= 1.0 {
        format!("{:.0} MB", mb)
    } else {
        format!("{} KB", (b / 1024).max(1))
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
        // folder -> when new files showed up there lately (for spotting bursts)
        let mut arrivals: HashMap<PathBuf, Vec<Instant>> = HashMap::new();
        let mut repo_cache: HashMap<PathBuf, bool> = HashMap::new();
        // file name (no extension) -> when it was last announced, and how big it was
        let mut stems: HashMap<String, (Instant, u64)> = HashMap::new();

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
                // metadata-only changes are iCloud/Spotlight/Finder touching a file, not new content
                // (a rename / move still gets a look: some apps save to a temp file and
                // rename it into place. Files that are only being moved around are
                // caught later: they were born long before they showed up here.)
                let content = match ev.kind {
                    EventKind::Create(_) => true,
                    EventKind::Modify(ModifyKind::Metadata(_)) => false,
                    EventKind::Modify(_) => true,
                    _ => false,
                };
                if content {
                    for p in ev.paths {
                        if kind_of(&p).is_some() && !ignored(&p) {
                            let now = Instant::now();
                            if !pending.contains_key(&p) {
                                if let Some(dir) = p.parent() {
                                    let a = arrivals.entry(dir.to_path_buf()).or_default();
                                    a.retain(|t| now.duration_since(*t) < BURST_SPAN);
                                    a.push(now);
                                    if a.len() > BURST_FILES {
                                        bursts.insert(dir.to_path_buf(), now);
                                    }
                                }
                            }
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
            arrivals.retain(|_, a| a.last().map_or(false, |t| now.duration_since(*t) < BURST_SPAN));

            for (p, first) in settled {
                pending.remove(&p);
                if p.parent().map_or(false, |d| bursts.contains_key(d)) {
                    continue;
                }
                let kind = match kind_of(&p) {
                    Some(k) => k,
                    None => continue,
                };
                let in_explicit = explicit.iter().any(|r| p.starts_with(r));
                if !in_explicit && in_repo(&p, &mut repo_cache) {
                    continue;
                }
                let meta = match std::fs::metadata(&p) {
                    Ok(m) if m.is_file() => m,
                    _ => continue,
                };
                // an old file that only got touched (synced, moved, re-tagged) isn't a new export
                let age = |t: std::io::Result<SystemTime>| t.ok().and_then(|t| SystemTime::now().duration_since(t).ok());
                if age(meta.modified()).map_or(false, |a| a > Duration::from_secs(3 * 60)) {
                    continue;
                }
                // Copied, moved or unzipped files keep the date they were first made.
                // A real export is born right when we first spot it (renders take a while,
                // so allow for that).
                let watching_for = now.duration_since(first);
                let slack = Duration::from_secs(if kind == "video" { 15 * 60 } else { 120 });
                if let Some(born) = age(meta.created()) {
                    if born > watching_for + slack {
                        continue;
                    }
                }
                let size = meta.len();
                if size < min_size(kind) {
                    continue;
                }
                // a few seconds of audio is a sample or a sound, not a song
                if kind == "audio" && audio_seconds(&p).map_or(false, |secs| secs < MIN_SONG_SECS) {
                    continue;
                }
                if let Some(t) = announced.get(&p) {
                    if now.duration_since(*t) < Duration::from_secs(300) {
                        continue;
                    }
                }
                let stem = stem_key(&p);
                let last_same = stems.get(&stem).copied();
                if let Some((t, sz)) = last_same {
                    let since = now.duration_since(t);
                    // the mp3 next to the wav, or the very same file moved / copied somewhere
                    if since < SAME_EXPORT || (since < REEXPORT && sz == size) {
                        continue;
                    }
                }
                let reexport = last_same.map_or(false, |(t, _)| now.duration_since(t) < REEXPORT);

                // Does it match what you were just doing?
                let cats: &[&str] = match kind {
                    "video" => &["editing", "design"],
                    "audio" => &["music", "editing"],
                    _ => &["design", "editing"],
                };
                let window = if in_explicit { EXPLICIT_WINDOW } else { recent_window(kind) };
                let source = recent.lock().ok().and_then(|m| {
                    cats.iter()
                        .filter_map(|c| m.get(*c).cloned())
                        .filter(|(t, _)| t.elapsed() < window)
                        .max_by_key(|(t, _)| *t)
                        .map(|(_, app)| app)
                });
                // no matching app lately: probably a download, a sync or a game writing files
                let Some(app_name) = source else { continue };
                announced.insert(p.clone(), now);
                stems.insert(stem, (now, size));

                let name = p
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_default();
                let took = now
                    .duration_since(first)
                    .as_secs()
                    .saturating_sub(SETTLE.as_secs());
                // said like a person would: "Finished a song in FL Studio"
                let what = match kind {
                    "video" => "a video",
                    "audio" => "a song",
                    _ => "an image",
                };
                let label = format!("Finished {what} in {app_name}");
                let detail = format!("{name} ({})", human_size(size));
                if let Ok(mut s) = store.lock() {
                    s.add_event_at(&label, &detail, &p.to_string_lossy());
                }
                // re-exporting the same thing after a tweak doesn't farm XP
                if !reexport {
                    let notices = progress
                        .lock()
                        .map(|mut p| p.event("export"))
                        .unwrap_or_default();
                    crate::emit_notices(&app, notices);
                }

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
                        "app": app_name,
                        "name": name,
                        "size": human_size(size),
                        "path": p.to_string_lossy(),
                        "seconds": took,
                        "extra": extra,
                        "again": reexport,
                    }),
                );
            }

            if announced.len() > 500 {
                announced.retain(|_, t| now.duration_since(*t) < Duration::from_secs(600));
            }
            if stems.len() > 500 {
                stems.retain(|_, (t, _)| now.duration_since(*t) < REEXPORT);
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    fn wav(path: &Path, secs: u32) {
        let rate = 44_100u32 * 2 * 2; // 16-bit stereo
        let data = rate * secs;
        let mut b = Vec::new();
        b.extend_from_slice(b"RIFF");
        b.extend_from_slice(&(36 + data).to_le_bytes());
        b.extend_from_slice(b"WAVEfmt ");
        b.extend_from_slice(&16u32.to_le_bytes());
        b.extend_from_slice(&1u16.to_le_bytes());
        b.extend_from_slice(&2u16.to_le_bytes());
        b.extend_from_slice(&44_100u32.to_le_bytes());
        b.extend_from_slice(&rate.to_le_bytes());
        b.extend_from_slice(&4u16.to_le_bytes());
        b.extend_from_slice(&16u16.to_le_bytes());
        b.extend_from_slice(b"data");
        b.extend_from_slice(&data.to_le_bytes());
        b.resize(b.len() + data as usize, 0);
        std::fs::write(path, b).unwrap();
    }
    #[test]
    fn wav_length_tells_songs_from_samples() {
        let dir = std::env::temp_dir().join(format!("deskpet-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let (a, b) = (dir.join("snare.wav"), dir.join("song.wav"));
        wav(&a, 2);
        wav(&b, 30);
        assert!((audio_seconds(&a).unwrap() - 2.0).abs() < 0.01);
        assert!((audio_seconds(&b).unwrap() - 30.0).abs() < 0.01);
        let _ = std::fs::remove_dir_all(&dir);
    }
    #[test]
    fn sample_libraries_are_ignored() {
        assert!(ignored(Path::new("/Users/me/Splice/sounds/packs/kick.wav")));
        assert!(ignored(Path::new("/Users/me/Music/Drum Kit Vol 2/snare.wav")));
        assert!(!ignored(Path::new("/Users/me/Music/Exports/Late Bus V5.wav")));
        assert_eq!(stem_key(Path::new("/x/TRASH V5.mp3")), stem_key(Path::new("/y/trash v5.wav")));
    }
}
