//! Which song is open in Ableton Live.
//!
//! On a Mac, Live's window title often doesn't say it's Live (a plugin window looks the same), so
//! hours of music ended up without a name. Live's own log notes every song it opens, with the
//! time: that's read here. Only names are used, and nothing is ever written to Ableton's files.
use crate::store::{read_safe, write_safe, Day, Usage};
use chrono::{NaiveDate, NaiveDateTime};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

pub fn is_live(app: &str) -> bool {
    let l = app.to_lowercase();
    l == "live" || l.contains("ableton")
}

/// Every Live version's log, the most recently used one last.
fn logs() -> Vec<PathBuf> {
    #[cfg(target_os = "windows")]
    let (root, sub) = (std::env::var_os("APPDATA").map(|h| PathBuf::from(h).join("Ableton")), "Preferences/Log.txt");
    #[cfg(not(target_os = "windows"))]
    let (root, sub) = (std::env::var_os("HOME").map(|h| PathBuf::from(h).join("Library/Preferences/Ableton")), "Log.txt");
    let mut v: Vec<_> = root
        .and_then(|r| fs::read_dir(r).ok())
        .into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path().join(sub))
        .filter_map(|p| Some((p.metadata().ok()?.modified().ok()?, p)))
        .collect();
    v.sort();
    v.into_iter().map(|(_, p)| p).collect()
}

/// One line of the log: when, and the song that's open from then on ("" = a new, unnamed one).
fn read_line(line: &str) -> Option<(NaiveDateTime, String)> {
    let when = || NaiveDateTime::parse_from_str(line.get(..19)?, "%Y-%m-%dT%H:%M:%S").ok();
    if line.contains(" Started: Live ") {
        return Some((when()?, String::new()));
    }
    let path = line.split_once("Loading document \"")?.1.trim_end().trim_end_matches('"');
    let own = path.contains("/App-Resources/") || path.contains("\\Resources\\") || path.contains("/Templates/");
    if own && !path.contains("DefaultLiveSet") {
        return None; // a default track or a demo part, the song stays the same
    }
    let file = path.rsplit(['/', '\\']).next()?;
    let name = file.strip_suffix(".als")?.trim();
    let name = if own || name.eq_ignore_ascii_case("untitled") { "" } else { name };
    Some((when()?, name.chars().take(48).collect()))
}

/// Follows the log while Live is in front, reading only what's new.
#[derive(Default)]
pub struct Song {
    path: Option<PathBuf>,
    looked: Option<Instant>,
    pos: u64,
    rest: Vec<u8>,
    name: Option<String>,
}
impl Song {
    /// The open song; None if there's no log to go by.
    pub fn now(&mut self) -> Option<String> {
        if self.looked.map_or(true, |t| t.elapsed() > Duration::from_secs(60)) {
            self.looked = Some(Instant::now());
            let p = logs().pop();
            if p != self.path {
                *self = Song { path: p, looked: self.looked, ..Default::default() };
            }
        }
        let path = self.path.clone()?;
        self.catch_up(&path);
        self.name.clone()
    }
    fn catch_up(&mut self, path: &Path) {
        let Ok(mut f) = File::open(path) else { return };
        let len = f.metadata().map(|m| m.len()).unwrap_or(0);
        if len < self.pos {
            (self.pos, self.rest) = (0, vec![]); // Live started a new log
        }
        if len == self.pos || f.seek(SeekFrom::Start(self.pos)).is_err() {
            return;
        }
        if let Ok(n) = f.read_to_end(&mut self.rest) {
            self.pos += n as u64;
        }
        let end = self.rest.iter().rposition(|b| *b == b'\n').map_or(0, |i| i + 1);
        let whole: Vec<u8> = self.rest.drain(..end).collect();
        for l in String::from_utf8_lossy(&whole).lines() {
            if let Some((_, n)) = read_line(l) {
                self.name = Some(n);
            }
        }
    }
}

/// Once: name the hours in Live that were saved without a song, as far back as the log goes.
/// Only blanks are filled and every total stays the same. The days as they were are kept in `days-before-songs`.
pub fn fill_old_days(dir: &Path) {
    let done = dir.join("songs-filled");
    if done.exists() {
        return;
    }
    let mut opens: Vec<(NaiveDateTime, String)> = logs()
        .iter()
        .filter_map(|p| fs::read(p).ok())
        .flat_map(|b| String::from_utf8_lossy(&b).lines().filter_map(read_line).collect::<Vec<_>>())
        .collect();
    opens.sort_by_key(|o| o.0);
    if opens.is_empty() {
        return;
    }
    let keep = dir.join("days-before-songs");
    for e in fs::read_dir(dir.join("days")).into_iter().flatten().flatten() {
        let p = e.path();
        if p.extension().map_or(true, |x| x != "json") {
            continue;
        }
        let Some(mut day) = read_safe::<Day>(&p) else { continue };
        if !fill(&mut day, &opens) {
            continue;
        }
        let Ok(json) = serde_json::to_string(&day) else { continue };
        if fs::create_dir_all(&keep).is_err() || fs::copy(&p, keep.join(e.file_name())).is_err() {
            return; // (no copy, no change)
        }
        let _ = write_safe(&p, &json);
    }
    let _ = fs::write(done, "");
}

fn fill(day: &mut Day, opens: &[(NaiveDateTime, String)]) -> bool {
    let Ok(date) = NaiveDate::parse_from_str(&day.date, "%Y-%m-%d") else { return false };
    let at = |hm: &str| -> Option<NaiveDateTime> {
        let (h, m) = hm.split_once(':')?;
        date.and_hms_opt(h.parse().ok()?, m.parse().ok()?, 30)
    };
    // minute by minute: which song was open while Live was in front
    let mut got: Vec<(String, u64)> = vec![];
    for s in day.segments.iter_mut().filter(|s| is_live(&s.app) && s.project.is_empty()) {
        let (Some(a), Some(b)) = (at(&s.start), at(&s.end)) else { continue };
        let mut here: Vec<(String, u64)> = vec![];
        let mut t = a;
        while t <= b {
            let i = opens.partition_point(|o| o.0 <= t);
            let name = if i == 0 { "" } else { opens[i - 1].1.as_str() };
            for v in [&mut here, &mut got] {
                match v.iter_mut().find(|x| x.0 == name) {
                    Some(x) => x.1 += 1,
                    None => v.push((name.into(), 1)),
                }
            }
            t += chrono::Duration::minutes(1);
        }
        if let Some(best) = here.into_iter().max_by_key(|x| x.1) {
            s.project = best.0;
        }
    }
    let all: u64 = got.iter().map(|g| g.1).sum();
    if !got.iter().any(|g| !g.0.is_empty()) {
        return false;
    }
    // share the unnamed time out the same way
    let mut usage: Vec<Usage> = vec![];
    for u in day.usage.drain(..) {
        if !is_live(&u.app) || !u.project.is_empty() {
            usage.push(u);
            continue;
        }
        let mut left = u.seconds;
        for (i, (name, n)) in got.iter().enumerate() {
            let secs = if i + 1 == got.len() { left } else { (u.seconds * n / all).min(left) };
            left -= secs;
            if secs > 0 {
                usage.push(Usage { project: name.clone(), seconds: secs, ..u.clone() });
            }
        }
    }
    day.usage = usage;
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::Segment;
    const SONG: &str = r#"2026-12-21T09:30:00.127626: info: Loading document "/Users/me/Music/night drive Project/night drive.als""#;
    const NEW: &str = r#"2026-12-21T08:45:49.537071: info: Loading document "/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Builtin/Templates/DefaultLiveSet.als""#;
    const TRACK: &str = r#"2026-12-23T15:47:47.806752: info: Loading document "/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Core Library/Defaults/Creating Tracks/Audio Track/Default Audio Track.als""#;

    #[test]
    fn reads_the_log() {
        assert_eq!(read_line(SONG).unwrap().1, "night drive");
        assert_eq!(read_line(NEW).unwrap().1, "");
        assert!(read_line(TRACK).is_none());
        assert_eq!(read_line("2026-12-21T15:48:25.780980: info: Started: Live 12.4.6 Build: x").unwrap().1, "");
        for junk in ["", "é", "2026-12-21", "    file:///Users/me/a.als", "Loading document \"ẞİ.als\""] {
            assert!(read_line(junk).is_none(), "{junk}");
        }
    }
    #[test]
    fn follows_a_growing_log() {
        let p = std::env::temp_dir().join(format!("deskpet-live-{}.txt", std::process::id()));
        let mut s = Song::default();
        fs::write(&p, format!("{NEW}\n{}", &SONG[..60])).unwrap();
        s.catch_up(&p);
        assert_eq!(s.name.as_deref(), Some(""));
        fs::write(&p, format!("{NEW}\n{SONG}\n{TRACK}\n")).unwrap();
        s.catch_up(&p);
        assert_eq!(s.name.as_deref(), Some("night drive"));
        fs::write(&p, format!("{NEW}\n")).unwrap(); // a fresh, shorter log
        s.catch_up(&p);
        assert_eq!(s.name.as_deref(), Some(""));
        let _ = fs::remove_file(&p);
    }
    #[test]
    fn old_days_get_names_and_keep_their_totals() {
        let u = |app: &str, project: &str, seconds| Usage { app: app.into(), project: project.into(), category: "music".into(), seconds };
        let seg = |a: &str, b: &str, app: &str| Segment { start: a.into(), end: b.into(), app: app.into(), project: String::new() };
        let mut d = Day { date: "2026-12-21".into(), usage: vec![u("Ableton", "", 3601), u("Safari", "", 50), u("Ableton", "TRASH", 70)], segments: vec![seg("09:00", "09:59", "Ableton"), seg("10:00", "10:30", "Safari")], ..Default::default() };
        let opens: Vec<_> = [NEW, SONG].iter().filter_map(|l| read_line(l)).collect();
        assert!(fill(&mut d, &opens));
        assert_eq!(d.usage.iter().map(|x| x.seconds).sum::<u64>(), 3721);
        let named = d.usage.iter().find(|x| x.project == "night drive").unwrap().seconds;
        assert!((1700..=1900).contains(&named), "{named}");
        assert_eq!(d.segments[1].project, "");
        assert!(d.usage.iter().any(|x| x.project == "TRASH" && x.seconds == 70));
        // a day before the log begins is left alone
        let mut old = Day { date: "2026-11-01".into(), usage: vec![u("Ableton", "", 60)], segments: vec![seg("09:00", "09:10", "Ableton")], ..Default::default() };
        assert!(!fill(&mut old, &opens));
        assert_eq!(old.usage.len(), 1);
    }
}
