//! A copy of your notes in iCloud Drive, in case something happens to this computer.
//!
//! Each computer has a folder of its own ("Mac-1a2b"), laid out like the data folder: one file
//! per day. No two computers ever write the same file, so adding them up later is safe.

use crate::store::{write_safe, Day, Settings};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const EVERY: u64 = 20 * 3600; // about once a day
static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

/// Kept on this computer: which folder is ours and how the last copy went.
#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
struct Mine {
    id: String,
    last: u64,
    error: String,
}

/// Kept in the backup, next to the days.
#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
struct Card {
    os: String,
    saved: u64,
    /// the folder that took over from this one, after a restore
    replaced_by: String,
}

#[derive(Serialize, Default)]
pub struct Status {
    pub available: bool,
    /// seconds since 1970, 0 = never
    pub last: u64,
    pub error: String,
    /// days in a backup that this computer doesn't have
    pub missing: usize,
}

/// Where backups go, if iCloud Drive is set up here.
fn cloud() -> Option<PathBuf> {
    let home = dirs::home_dir()?;
    #[cfg(target_os = "macos")]
    let drive = home.join("Library/Mobile Documents/com~apple~CloudDocs");
    #[cfg(not(target_os = "macos"))]
    let drive = home.join("iCloudDrive");
    drive.is_dir().then(|| drive.join("Desk Pet"))
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

fn json<T: serde::de::DeserializeOwned>(p: &Path) -> Option<T> {
    serde_json::from_str(&fs::read_to_string(p).ok()?).ok()
}
fn put<T: Serialize>(p: &Path, v: &T) -> Result<(), String> {
    write_safe(p, &serde_json::to_string(v).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

fn mine(data: &Path) -> Mine {
    let mut m: Mine = json(&data.join("backup.json")).unwrap_or_default();
    if m.id.is_empty() {
        let n = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_nanos()) ^ ((std::process::id() as u128) << 7);
        let os = if cfg!(target_os = "macos") { "Mac" } else if cfg!(windows) { "PC" } else { "Computer" };
        m.id = format!("{os}-{:06x}", (n / 1000) % 0x100_0000);
        let _ = put(&data.join("backup.json"), &m);
    }
    m
}

/// The day files in a folder ("2026-12-25.json"), nothing else.
fn days(dir: &Path) -> Vec<String> {
    let Ok(rd) = fs::read_dir(dir.join("days")) else { return vec![] };
    let ok = |n: &String| n.strip_suffix(".json").is_some_and(|d| chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").is_ok());
    rd.flatten().map(|e| e.file_name().to_string_lossy().to_string()).filter(ok).collect()
}
fn seconds(p: &Path) -> Option<u64> {
    json::<Day>(p).map(|d| d.usage.iter().map(|u| u.seconds).sum())
}
fn xp(p: &Path) -> Option<u64> {
    json::<serde_json::Value>(p)?.get("xp")?.as_u64()
}

/// Copy what's new. Never deletes, and never puts a shorter day over a longer one.
fn copy_to(data: &Path, root: &Path) -> Result<(), String> {
    let _one = ONE_AT_A_TIME.lock();
    let (mut m, began) = (mine(data), now());
    let to = root.join(&m.id);
    let work = || -> Result<(), String> {
        fs::create_dir_all(to.join("days")).map_err(|e| e.to_string())?;
        for n in days(data) {
            let (a, b) = (data.join("days").join(&n), to.join("days").join(&n));
            let changed = fs::metadata(&a).and_then(|x| x.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(true, |t| t.as_secs() + 2 >= m.last);
            let there = b.exists();
            if there && !changed {
                continue;
            }
            let Some(s) = seconds(&a) else { continue }; // can't be read: keep the good copy
            if there && seconds(&b).is_some_and(|old| old > s) {
                continue;
            }
            let text = fs::read_to_string(&a).map_err(|e| e.to_string())?;
            write_safe(&b, &text).map_err(|e| e.to_string())?;
        }
        // the pet: level, rewards, names and outfits. The AI key is a secret and stays here.
        let (a, b) = (data.join("progress.json"), to.join("progress.json"));
        if let Some(x) = xp(&a) {
            if xp(&b).map_or(true, |old| old <= x) {
                write_safe(&b, &fs::read_to_string(&a).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
                if let Some(mut s) = json::<Settings>(&data.join("settings.json")) {
                    s.anthropic_api_key.clear();
                    put(&to.join("settings.json"), &s)?;
                }
            }
        }
        put(&to.join("computer.json"), &Card { os: std::env::consts::OS.into(), saved: began, replaced_by: String::new() })
    };
    let done = work();
    match &done {
        Ok(()) => { m.last = began; m.error.clear(); }
        Err(e) => m.error = e.clone(),
    }
    let _ = put(&data.join("backup.json"), &m);
    done
}

/// The backup with the most days this computer doesn't have: (folder, how many).
fn best(data: &Path, root: &Path) -> Option<(PathBuf, usize)> {
    let here: std::collections::HashSet<String> = days(data).into_iter().collect();
    fs::read_dir(root).ok()?.flatten().map(|e| e.path())
        .filter(|p| json::<Card>(&p.join("computer.json")).is_some_and(|c| c.replaced_by.is_empty()))
        .map(|p| { let n = days(&p).iter().filter(|d| !here.contains(*d)).count(); (p, n) })
        .filter(|(_, n)| *n > 0)
        .max_by_key(|(_, n)| *n)
}

/// Bring a backup back. Days only ever get added or longer. Gives how many came back.
fn copy_from(data: &Path, root: &Path) -> Result<usize, String> {
    let _one = ONE_AT_A_TIME.lock();
    let (from, _) = best(data, root).ok_or("There's nothing to bring back.")?;
    fs::create_dir_all(data.join("days")).map_err(|e| e.to_string())?;
    let mut n = 0;
    for d in days(&from) {
        let (a, b) = (from.join("days").join(&d), data.join("days").join(&d));
        let text = fs::read_to_string(&a).map_err(|e| e.to_string())?;
        let Some(s) = seconds(&a) else { continue };
        if seconds(&b).map_or(true, |have| s > have) {
            write_safe(&b, &text).map_err(|e| e.to_string())?;
            n += 1;
        }
    }
    let (a, b) = (from.join("progress.json"), data.join("progress.json"));
    if xp(&a) > xp(&b) {
        write_safe(&b, &fs::read_to_string(&a).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
        if let Some(mut s) = json::<Settings>(&from.join("settings.json")) {
            s.anthropic_api_key = json::<Settings>(&data.join("settings.json")).map(|o| o.anthropic_api_key).unwrap_or_default();
            s.backup = true;
            s.save(data).map_err(|e| e.to_string())?;
        }
    }
    // this computer carries on in that folder, so nothing is ever counted twice
    let (mut m, id) = (mine(data), from.file_name().unwrap_or_default().to_string_lossy().to_string());
    if m.id != id {
        let old = root.join(&m.id).join("computer.json");
        if let Some(mut c) = json::<Card>(&old) {
            c.replaced_by = id.clone();
            put(&old, &c)?;
        }
        m = Mine { id, ..Default::default() };
        put(&data.join("backup.json"), &m)?;
    }
    Ok(n)
}

// ---------------------------------------------------------------- for the app

pub fn status(data: &Path) -> Status {
    let m = mine(data);
    let root = cloud();
    Status { available: root.is_some(), last: m.last, error: m.error, missing: root.and_then(|r| best(data, &r)).map_or(0, |b| b.1) }
}
pub fn save(data: &Path) -> Result<(), String> {
    copy_to(data, &cloud().ok_or("iCloud Drive isn't set up on this computer.")?)
}
pub fn restore(data: &Path) -> Result<usize, String> {
    copy_from(data, &cloud().ok_or("iCloud Drive isn't set up on this computer.")?)
}
/// "Clear history" means everywhere: this computer's days go from its backup too.
pub fn clear(data: &Path) -> Result<(), String> {
    let _one = ONE_AT_A_TIME.lock();
    let Some(root) = cloud() else { return Ok(()) };
    let dir = root.join(mine(data).id);
    for d in days(&dir) {
        fs::remove_file(dir.join("days").join(d)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Once a day, by itself, a minute after the app has settled in.
pub fn start(data: PathBuf, settings: std::sync::Arc<std::sync::RwLock<Settings>>) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(60));
        loop {
            if settings.read().map_or(false, |s| s.backup) && now().saturating_sub(mine(&data).last) > EVERY {
                let _ = save(&data);
            }
            std::thread::sleep(Duration::from_secs(900));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    fn day(dir: &Path, date: &str, secs: u64) {
        fs::create_dir_all(dir.join("days")).unwrap();
        fs::write(dir.join("days").join(format!("{date}.json")), format!(r#"{{"date":"{date}","usage":[{{"app":"Ableton","project":"","category":"music","seconds":{secs}}}]}}"#)).unwrap();
    }
    #[test]
    fn losing_everything_and_getting_it_back() {
        let t = std::env::temp_dir().join(format!("deskpet-backup-{}", std::process::id()));
        let _ = fs::remove_dir_all(&t);
        let (old, new, cloud) = (t.join("old"), t.join("new"), t.join("cloud"));
        day(&old, "2026-12-01", 100);
        day(&old, "2026-12-02", 200);
        fs::write(old.join("progress.json"), r#"{"xp":900}"#).unwrap();
        Settings { pet_name: "Pip".into(), anthropic_api_key: "secret".into(), ..Default::default() }.save(&old).unwrap();
        copy_to(&old, &cloud).unwrap();
        let folder = cloud.join(mine(&old).id);
        assert!(!fs::read_to_string(folder.join("settings.json")).unwrap().contains("secret"));
        // a broken, shortened or missing day never harms the copy
        fs::write(old.join("days/2026-12-01.json"), "{oops").unwrap();
        day(&old, "2026-12-02", 5);
        copy_to(&old, &cloud).unwrap();
        fs::remove_file(old.join("days/2026-12-01.json")).unwrap();
        copy_to(&old, &cloud).unwrap();
        assert_eq!((seconds(&folder.join("days/2026-12-01.json")), seconds(&folder.join("days/2026-12-02.json"))), (Some(100), Some(200)));
        // a longer one does get through
        day(&old, "2026-12-02", 250);
        copy_to(&old, &cloud).unwrap();
        assert_eq!(seconds(&folder.join("days/2026-12-02.json")), Some(250));
        // a new computer, already used for a day and backed up on its own
        day(&new, "2026-12-03", 30);
        fs::write(new.join("progress.json"), r#"{"xp":3}"#).unwrap();
        Settings { anthropic_api_key: "mine".into(), ..Default::default() }.save(&new).unwrap();
        copy_to(&new, &cloud).unwrap();
        assert_ne!(mine(&new).id, mine(&old).id);
        assert_eq!(best(&new, &cloud).unwrap().1, 2);
        assert_eq!(copy_from(&new, &cloud).unwrap(), 2);
        assert_eq!((days(&new).len(), xp(&new.join("progress.json"))), (3, Some(900)));
        let s: Settings = json(&new.join("settings.json")).unwrap();
        assert_eq!((s.pet_name.as_str(), s.anthropic_api_key.as_str(), s.backup), ("Pip", "mine", true));
        // it carries on in the old folder, and there's nothing left to bring back
        assert_eq!(mine(&new).id, folder.file_name().unwrap().to_string_lossy());
        copy_to(&new, &cloud).unwrap();
        assert_eq!(days(&folder).len(), 3);
        assert!(best(&new, &cloud).is_none());
        let _ = fs::remove_dir_all(&t);
    }
}
