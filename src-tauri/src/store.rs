//! Tiny local storage: one small JSON file per day, plus settings.json.
//! Everything stays on your computer (and in your own iCloud Drive, if you turn on the backup).

use chrono::{Duration as CDuration, Local, NaiveDate};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Instant;

pub fn data_dir() -> PathBuf {
    let d = dirs::data_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("DeskPet");
    let _ = fs::create_dir_all(d.join("days"));
    d
}

/// Write a file so it can never end up half-written: into a neighbour first, then swapped in.
/// (A crash or a full disk mid-save must not cost anyone their pet, level or history.)
pub fn write_safe(path: &Path, text: &str) -> std::io::Result<()> {
    use std::io::Write;
    let tmp = path.with_extension("tmp");
    let mut f = fs::File::create(&tmp)?;
    f.write_all(text.as_bytes())?;
    f.sync_all()?;
    drop(f);
    fs::rename(&tmp, path)
}

/// Read a saved file. One that's there but can't be understood is kept aside (.broken)
/// instead of being written over with a fresh start.
pub fn read_safe<T: serde::de::DeserializeOwned>(path: &Path) -> Option<T> {
    let t = fs::read_to_string(path).ok()?;
    match serde_json::from_str(&t) {
        Ok(v) => Some(v),
        Err(_) => {
            let _ = fs::copy(path, path.with_extension("broken"));
            None
        }
    }
}

pub fn expand_home(p: &str) -> PathBuf {
    if let Some(rest) = p.strip_prefix("~/") {
        if let Some(h) = dirs::home_dir() {
            return h.join(rest);
        }
    }
    PathBuf::from(p)
}

// ---------------------------------------------------------------- settings

fn before_presents() -> i32 {
    -1
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub pet_name: String,
    /// cat | blackcat | shiba | fox | dragon | bunny | penguin | frog (+ unlockables, people included)
    pub species: String,
    /// Pick a random (unlocked) pet every time Desk Pet starts.
    pub random_pet: bool,
    /// Let the pet walk around the screen edges.
    pub roam: bool,
    /// chill | curious | explorer
    pub roam_level: String,
    /// s | m | l
    pub size: String,
    /// system | light | dark
    pub theme: String,
    pub celebrate_exports: bool,
    /// New downloads, screenshots and exports show up in the pet's paws.
    pub hand_files: bool,
    /// Look for finished exports in all your folders + external drives.
    pub watch_everywhere: bool,
    /// Extra folders to watch (e.g. a NAS). Files here count if you used a matching
    /// app in the last few hours (not just the last few minutes).
    pub watch_folders: Vec<String>,
    /// Optional. A Claude API key unlocks "AI recap".
    pub anthropic_api_key: String,
    pub ai_model: String,
    /// Suggest a break after this many minutes of non-stop activity (0 = off).
    pub break_reminder_minutes: u64,
    /// No mouse/keyboard for this long = you're away (pet falls asleep).
    pub idle_minutes: u64,
    /// Apps to never track (case-insensitive substring match).
    pub ignore_apps: Vec<String>,
    /// Set false to stop recording window titles / project names.
    pub track_projects: bool,
    /// quiet | normal | chatty: how often the pet talks on its own.
    pub chattiness: String,
    /// off | sometimes | often: friends dropping by
    pub visitors: String,
    /// Come over to your mouse on its own: say hi when you're back.
    pub follow_mouse: bool,
    /// always | idle | off: achievement / level / friend popups (idle = wait until you're not working)
    pub notices: String,
    /// How long a focus session (right-click → Focus) lasts, in minutes.
    pub focus_minutes: u64,
    /// hat id ("" = none)
    pub hat: String,
    /// face / neck / back cosmetics ("" = none)
    pub face: String,
    pub neck: String,
    pub back: String,
    /// seasonal looks: holiday hats, falling leaves / snow, themed bubbles
    pub seasonal: bool,
    /// dress for the job: headphones in music apps, beret while editing...
    pub work_outfits: bool,
    /// Which screen the pet lives on: "" = wherever you put it, otherwise a display's name.
    pub display: String,
    /// Duck out of sight while your screen is being recorded or shared.
    pub hide_when_recording: bool,
    /// Stay quiet (no talking, no friends) during calls and meetings.
    pub quiet_in_calls: bool,
    /// On battery / Low Power Mode: move less, animate less.
    pub battery_saver: bool,
    /// Each pet's own outfit: species -> slot (head/body/face/neck/back) -> item id
    pub outfits: std::collections::BTreeMap<String, std::collections::BTreeMap<String, String>>,
    /// the names you gave your pets (pet id → name)
    pub pet_names: std::collections::BTreeMap<String, String>,
    /// how many level presents you've opened (-1: a save from before there were presents)
    #[serde(default = "before_presents")]
    pub gifts_opened: i32,
    /// true: every pet keeps its own outfit. false: your pet keeps one outfit ("*") whichever
    /// species you pick (visiting friends always wear their own)
    pub own_outfits: bool,
    /// what the pet sets off when you finish something (an effect id, see cosmetics.js)
    pub celebration: String,
    /// extra items in the menu-bar menu (Settings, Hide / show pet and Quit are always there):
    /// any of "today", "week", "activity", "focus"
    pub tray_extras: Vec<String>,
    /// keep a copy of the notes in iCloud Drive (off until someone asks for it)
    pub backup: bool,
    /// fetch new versions by itself
    pub auto_update: bool,
    /// what you're into (ids from hobbies.rs): goals and unlocks follow it. Empty = a bit of everything
    pub hobbies: Vec<String>,
    /// you've answered (or skipped) the question
    pub hobbies_asked: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            pet_name: "Biscuit".into(),
            species: "cat".into(),
            random_pet: false,
            roam: true,
            roam_level: "curious".into(),
            size: "m".into(),
            theme: "system".into(),
            celebrate_exports: true,
            hand_files: true,
            watch_everywhere: true,
            watch_folders: vec![],
            anthropic_api_key: String::new(),
            ai_model: "claude-haiku-5-5".into(),
            break_reminder_minutes: 90,
            idle_minutes: 5,
            ignore_apps: vec!["1Password".into(), "Keychain".into()],
            track_projects: true,
            chattiness: "normal".into(),
            visitors: "sometimes".into(),
            follow_mouse: false,
            notices: "idle".into(),
            focus_minutes: 25,
            hat: String::new(),
            face: String::new(),
            neck: String::new(),
            back: String::new(),
            seasonal: true,
            work_outfits: true,
            display: String::new(),
            celebration: "confetti".into(),
            hide_when_recording: true,
            quiet_in_calls: true,
            battery_saver: true,
            outfits: Default::default(),
            pet_names: Default::default(),
            gifts_opened: 0,
            own_outfits: true,
            tray_extras: vec![],
            backup: false,
            auto_update: true,
            hobbies: vec![],
            hobbies_asked: false,
        }
    }
}

impl Settings {
    pub fn load_or_create(dir: &Path) -> Self {
        let p = dir.join("settings.json");
        let mut s: Settings = read_safe(&p).unwrap_or_default();
        if s.ai_model == "claude-sonnet-5-5" {
            s.ai_model = "claude-sonnet-5-6".into(); // (the newer one took its place in the menu)
        }
        let _ = s.save(dir); // write back so new fields appear
        s
    }

    pub fn save(&self, dir: &Path) -> std::io::Result<()> {
        let json = serde_json::to_string_pretty(self).unwrap_or_default();
        write_safe(&dir.join("settings.json"), &json)
    }
}

// ---------------------------------------------------------------- day data

#[derive(Default, Serialize, Deserialize, Clone)]
#[serde(default)]
pub struct Day {
    pub date: String,
    pub usage: Vec<Usage>,
    pub segments: Vec<Segment>,
    pub events: Vec<PetEvent>,
}

impl Day {
    /// Older days have stretches that ran on while the computer slept. The seconds were always
    /// counted right, so no app's stretches may add up to more than those: the longest give way.
    fn awake(mut self) -> Day {
        // apps an early version didn't know yet, or put in the wrong group (films as "listening")
        for u in &mut self.usage {
            let now = crate::classify::category(&u.app);
            if now != "other" && (u.category == "other" || (u.category == "listening" && now == "watching")) {
                u.category = now.into();
            }
        }
        let hm = |t: &str| -> Option<u32> { let (h, m) = t.split_once(':')?; Some(h.parse::<u32>().ok()? * 60 + m.parse::<u32>().ok()?) };
        let mut apps: Vec<String> = self.segments.iter().map(|s| s.app.clone()).collect();
        apps.sort();
        apps.dedup();
        for app in apps {
            let counted = (self.usage.iter().filter(|u| u.app == app).map(|u| u.seconds).sum::<u64>() / 60) as u32;
            let mut mine: Vec<(usize, u32, u32)> = self.segments.iter().enumerate().filter(|(_, s)| s.app == app)
                .filter_map(|(i, s)| { let (a, b) = (hm(&s.start)?, hm(&s.end)?); (b > a).then_some((i, a, b - a)) }).collect();
            // (each stretch is rounded to whole minutes, so allow a little for every one)
            let mut extra = mine.iter().map(|m| m.2).sum::<u32>().saturating_sub(counted + 5 + mine.len() as u32);
            while extra > 0 {
                mine.sort_by(|a, b| b.2.cmp(&a.2));
                let next = mine.get(1).map_or(0, |m| m.2);
                let cut = extra.min((mine[0].2 - next).max(1));
                mine[0].2 -= cut;
                extra -= cut;
            }
            for (i, a, len) in mine {
                self.segments[i].end = format!("{:02}:{:02}", (a + len) / 60, (a + len) % 60);
            }
        }
        self
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Usage {
    pub app: String,
    pub project: String,
    pub category: String,
    pub seconds: u64,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Segment {
    pub start: String,
    pub end: String,
    pub app: String,
    pub project: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct PetEvent {
    pub time: String,
    pub kind: String,
    pub detail: String,
    /// the file it's about (finished work), so clicking it can show it in Finder
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub path: String,
}

pub struct Store {
    dir: PathBuf,
    pub today: Day,
    seg_open: bool,
    last_save: Instant,
    dirty: bool,
}

fn today_str() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}
fn now_hm() -> String {
    Local::now().format("%H:%M").to_string()
}

impl Store {
    pub fn load(dir: &Path) -> Self {
        let date = today_str();
        let today = Self::read_day(dir, &date).unwrap_or(Day {
            date: date.clone(),
            ..Default::default()
        });
        Store {
            dir: dir.to_path_buf(),
            today,
            seg_open: false,
            last_save: Instant::now(),
            dirty: false,
        }
    }

    fn day_path(dir: &Path, date: &str) -> PathBuf {
        dir.join("days").join(format!("{date}.json"))
    }

    fn read_day(dir: &Path, date: &str) -> Option<Day> {
        read_safe(&Self::day_path(dir, date)).map(Day::awake)
    }

    fn roll_day(&mut self) {
        let d = today_str();
        if self.today.date != d {
            self.save();
            self.today = Day {
                date: d,
                ..Default::default()
            };
            self.seg_open = false;
        }
    }

    /// Erase every saved day, including today.
    pub fn clear_all(&mut self) -> Result<(), String> {
        let mut failed = None;
        if let Ok(entries) = fs::read_dir(self.dir.join("days")) {
            for e in entries.flatten() {
                if let Err(err) = fs::remove_file(e.path()) {
                    failed = Some(err.to_string());
                }
            }
        }
        // (and the copies kept from before Ableton's songs were filled in)
        let copies = self.dir.join("days-before-songs");
        if copies.exists() {
            if let Err(err) = fs::remove_dir_all(copies) {
                failed = Some(err.to_string());
            }
        }
        self.today = Day {
            date: today_str(),
            ..Default::default()
        };
        self.seg_open = false;
        self.dirty = false;
        failed.map_or(Ok(()), Err)
    }

    pub fn save(&mut self) {
        if let Ok(json) = serde_json::to_string(&self.today) {
            let _ = write_safe(&Self::day_path(&self.dir, &self.today.date), &json);
        }
        self.dirty = false;
        self.last_save = Instant::now();
    }

    fn maybe_save(&mut self) {
        if self.dirty && self.last_save.elapsed().as_secs() >= 60 {
            self.save();
        }
    }

    pub fn add_time(&mut self, app: &str, project: &str, category: &str, secs: u64) {
        self.roll_day();
        if let Some(u) = self
            .today
            .usage
            .iter_mut()
            .find(|u| u.app == app && u.project == project && u.category == category)
        {
            u.seconds += secs;
        } else {
            self.today.usage.push(Usage {
                app: app.into(),
                project: project.into(),
                category: category.into(),
                seconds: secs,
            });
        }
        let now = now_hm();
        let extend = self.seg_open
            && self
                .today
                .segments
                .last()
                .map(|s| s.app == app && s.project == project)
                .unwrap_or(false);
        if extend {
            if let Some(s) = self.today.segments.last_mut() {
                s.end = now;
            }
        } else {
            self.today.segments.push(Segment {
                start: now.clone(),
                end: now,
                app: app.into(),
                project: project.into(),
            });
            // (a very busy day has about 600: this only stops something going wrong)
            if self.today.segments.len() > 5000 {
                self.today.segments.remove(0);
            }
        }
        self.seg_open = true;
        self.dirty = true;
        self.maybe_save();
    }

    pub fn break_segment(&mut self) {
        self.seg_open = false;
    }

    #[allow(dead_code)]
    pub fn add_event(&mut self, kind: &str, detail: &str) {
        self.add_event_at(kind, detail, "");
    }

    pub fn add_event_at(&mut self, kind: &str, detail: &str, path: &str) {
        self.roll_day();
        self.today.events.push(PetEvent {
            time: now_hm(),
            kind: kind.into(),
            detail: detail.into(),
            path: path.into(),
        });
        self.dirty = true;
        self.save();
    }

    /// Today's page. Just after midnight, before anything new was tracked, that's a blank one.
    fn page(&self) -> Day {
        let d = today_str();
        if self.today.date == d {
            self.today.clone()
        } else {
            Day { date: d, ..Default::default() }
        }
    }
    /// A day before today: still in memory if it only just ended, otherwise from its file.
    fn past(&self, date: &str) -> Option<Day> {
        if self.today.date == date {
            Some(self.today.clone())
        } else {
            Self::read_day(&self.dir, date)
        }
    }

    /// Has this project already shown up earlier today?
    pub fn seen_today(&self, app: &str, project: &str) -> bool {
        self.page()
            .usage
            .iter()
            .any(|u| u.app == app && u.project == project && u.seconds > 30)
    }

    /// Last day (within `lookback` days, excluding today) a project was worked on.
    pub fn days_since(&self, project: &str, lookback: i64) -> Option<i64> {
        let today = Local::now().date_naive();
        for back in 1..=lookback {
            let d = today - CDuration::days(back);
            if let Some(day) = Self::read_day(&self.dir, &d.format("%Y-%m-%d").to_string()) {
                if day.usage.iter().any(|u| u.project == project) {
                    return Some(back);
                }
            }
        }
        None
    }

    pub fn recap(&self, days: u32) -> Recap {
        let days = days.clamp(1, 31);
        let today: NaiveDate = Local::now().date_naive();
        let page = self.page();
        let mut all: Vec<Day> = vec![page.clone()];
        for back in 1..days as i64 {
            let d = today - CDuration::days(back);
            if let Some(day) = self.past(&d.format("%Y-%m-%d").to_string()) {
                all.push(day);
            }
        }

        let mut by_app: Vec<Item> = vec![];
        let mut by_project: Vec<Item> = vec![];
        let mut by_category: Vec<Item> = vec![];
        let mut events = vec![];
        let mut total = 0u64;
        let mut active_days = 0u32;

        for day in &all {
            if day.usage.iter().map(|u| u.seconds).sum::<u64>() > 300 {
                active_days += 1;
            }
            for u in &day.usage {
                // the lock screen, password prompts, notification pop-ups (older days)
                if crate::classify::is_system_noise(&u.app) {
                    continue;
                }
                total += u.seconds;
                // short names, even for older days ("Ableton Live 12 Suite" → "Ableton")
                let app_name = crate::classify::pretty_app(&u.app);
                bump(&mut by_app, &app_name, &u.category, u.seconds);
                bump(&mut by_category, &u.category, &u.category, u.seconds);
                // older days may still hold dialogs / plugin windows as "projects"
                let project = crate::classify::tidy_project(&u.app, &u.project);
                if !project.is_empty() && !crate::classify::is_terminal(&u.app) {
                    bump(&mut by_project, &project, &u.category, u.seconds);
                    if let Some(p) = by_project.iter_mut().find(|p| p.name == project) {
                        if p.app.is_empty() {
                            p.app = app_name.clone();
                        }
                    }
                }
            }
            for e in &day.events {
                events.push(PetEvent {
                    time: if days > 1 {
                        format!("{} {}", day.date.get(5..).unwrap_or(""), e.time)
                    } else {
                        e.time.clone()
                    },
                    kind: e.kind.clone(),
                    detail: e.detail.clone(),
                    path: e.path.clone(),
                });
            }
        }
        for v in [&mut by_app, &mut by_project, &mut by_category] {
            v.sort_by(|a, b| b.seconds.cmp(&a.seconds));
        }
        by_app.truncate(10);
        by_project.truncate(10);
        let n_events = events.len();
        if n_events > 15 {
            events.drain(0..n_events - 15);
        }

        let mut timeline: Vec<Segment> = page
            .segments
            .iter()
            .filter(|s| s.start != s.end) // drop < 1 min blips
            .cloned()
            .collect();
        let tl = timeline.len();
        if tl > 12 {
            timeline.drain(0..tl - 12);
        }

        let mut r = Recap {
            days,
            active_days,
            total_seconds: total,
            by_app,
            by_project,
            by_category,
            events,
            timeline,
            text: String::new(),
        };
        r.text = r.to_text();
        r
    }
}

// ---------------------------------------------------------------- history (the Activity tab)

#[derive(Serialize, Clone)]
pub struct DayStat {
    pub date: String,
    pub seconds: u64,
    pub by_category: Vec<Item>,
}

#[derive(Serialize, Clone)]
pub struct Finished {
    pub date: String,
    pub time: String,
    pub kind: String,
    pub name: String,
    pub size: String,
    pub path: String,
}

/// 50 years: only there so a file with a silly date can't make an endless list.
const MOST_DAYS: i64 = 50 * 366;

#[derive(Serialize, Clone)]
pub struct History {
    /// every calendar day in the range, oldest first (0 seconds on days with nothing)
    pub days: Vec<DayStat>,
    pub total_seconds: u64,
    pub active_days: u32,
    /// the first day Desk Pet has anything for
    pub first_date: String,
    pub by_app: Vec<Item>,
    pub by_project: Vec<Item>,
    pub by_category: Vec<Item>,
    /// newest first, the latest 200
    pub finished: Vec<Finished>,
    /// how many there were in all
    pub finished_total: usize,
    /// seconds per hour of the day (0..23): when you tend to work
    pub hours: Vec<u64>,
}

impl Store {
    /// `days` = how far back (0 = everything on record)
    pub fn history(&self, days: u32) -> History {
        let today: NaiveDate = Local::now().date_naive();
        // the first day on record
        let mut first = today;
        if let Ok(rd) = fs::read_dir(self.dir.join("days")) {
            for e in rd.flatten() {
                let n = e.file_name().to_string_lossy().to_string();
                if let Some(d) = n.strip_suffix(".json").and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok()) {
                    if d < first {
                        first = d;
                    }
                }
            }
        }
        let span = if days == 0 { (today - first).num_days().clamp(0, MOST_DAYS) + 1 } else { (days as i64).clamp(1, MOST_DAYS) };
        self.stretch(first, today - CDuration::days(span - 1), today)
    }

    /// The last 7 days, today included (the same days Activity and the Week tab count, so the
    /// numbers always agree), and how much time the 7 days before them had.
    pub fn week(&self) -> Week {
        self.week_to(Local::now().date_naive())
    }
    fn week_to(&self, to: NaiveDate) -> Week {
        let from = to - CDuration::days(6);
        let before = self.stretch(from, from - CDuration::days(7), to - CDuration::days(7));
        Week {
            from: from.format("%Y-%m-%d").to_string(),
            to: to.format("%Y-%m-%d").to_string(),
            before_seconds: before.total_seconds,
            before_by_category: before.by_category,
            rhythm: self.rhythm(from, to),
            week: self.stretch(from, from, to),
        }
    }

    /// For each kind of thing you do: the longest sitting, and which hours of the day it's done in.
    fn rhythm(&self, from: NaiveDate, to: NaiveDate) -> Vec<Rhythm> {
        const BREATHER: u32 = 10; // minutes away from it that don't end a sitting
        let today = Local::now().date_naive();
        let hm = |t: &str| -> Option<u32> { let (h, m) = t.split_once(':')?; Some(h.parse::<u32>().ok()? * 60 + m.parse::<u32>().ok()?) };
        let mut out: Vec<Rhythm> = vec![];
        for d in from.iter_days().take_while(|d| *d <= to) {
            let Some(day) = (if d == today { Some(self.page()) } else { self.past(&d.format("%Y-%m-%d").to_string()) }) else { continue };
            // the sitting going on for each kind, today: (start, end)
            let mut open: std::collections::HashMap<String, (u32, u32)> = Default::default();
            for s in &day.segments {
                let (Some(a), Some(b)) = (hm(&s.start), hm(&s.end)) else { continue };
                // the group its time was counted under that day
                let kind = day.usage.iter().filter(|u| u.app == s.app).max_by_key(|u| (u.project == s.project, u.seconds)).map_or_else(|| crate::classify::category(&s.app).to_string(), |u| u.category.clone());
                let b = b.max(a);
                let run = open.entry(kind.clone()).or_insert((a, b));
                *run = if a <= run.1 + BREATHER { (run.0, run.1.max(b)) } else { (a, b) };
                let i = out.iter().position(|r| r.name == kind).unwrap_or_else(|| {
                    out.push(Rhythm { name: kind.clone(), longest_seconds: 0, hours: vec![0; 24] });
                    out.len() - 1
                });
                out[i].longest_seconds = out[i].longest_seconds.max((run.1 - run.0) as u64 * 60);
                for m in a..b {
                    out[i].hours[((m / 60) % 24) as usize] += 1;
                }
            }
        }
        out
    }

    /// Everything from one day to another, both included (days still to come are empty).
    fn stretch(&self, first: NaiveDate, from: NaiveDate, to: NaiveDate) -> History {
        let today = Local::now().date_naive();
        let mut out = History {
            days: vec![],
            total_seconds: 0,
            active_days: 0,
            first_date: first.format("%Y-%m-%d").to_string(),
            by_app: vec![],
            by_project: vec![],
            by_category: vec![],
            finished: vec![],
            finished_total: 0,
            hours: vec![0; 24],
        };
        for d in from.iter_days().take_while(|d| *d <= to) {
            let date = d.format("%Y-%m-%d").to_string();
            let day = if d == today { Some(self.page()) } else if d > today { None } else { self.past(&date) };
            let mut stat = DayStat { date: date.clone(), seconds: 0, by_category: vec![] };
            if let Some(day) = day {
                for u in &day.usage {
                    if crate::classify::is_system_noise(&u.app) {
                        continue;
                    }
                    stat.seconds += u.seconds;
                    bump(&mut stat.by_category, &u.category, &u.category, u.seconds);
                    let app_name = crate::classify::pretty_app(&u.app);
                    bump(&mut out.by_app, &app_name, &u.category, u.seconds);
                    bump(&mut out.by_category, &u.category, &u.category, u.seconds);
                    let project = crate::classify::tidy_project(&u.app, &u.project);
                    if !project.is_empty() && !crate::classify::is_terminal(&u.app) {
                        bump(&mut out.by_project, &project, &u.category, u.seconds);
                        if let Some(p) = out.by_project.iter_mut().find(|p| p.name == project) {
                            if p.app.is_empty() {
                                p.app = app_name.clone();
                            }
                        }
                    }
                }
                // when in the day: spread each stretch of work over the hours it covers
                for s in &day.segments {
                    let hm = |t: &str| -> Option<u32> { let (h, m) = t.split_once(':')?; Some(h.parse::<u32>().ok()? * 60 + m.parse::<u32>().ok()?) };
                    if let (Some(a), Some(b)) = (hm(&s.start), hm(&s.end)) {
                        for m in a..b.max(a) {
                            out.hours[((m / 60) % 24) as usize] += 60;
                        }
                    }
                }
                for e in &day.events {
                    if !e.kind.contains("Finished") {
                        continue;
                    }
                    let (name, size) = match e.detail.rsplit_once(" (") {
                        Some((n, s)) => (n.to_string(), s.trim_end_matches(')').to_string()),
                        None => (e.detail.clone(), String::new()),
                    };
                    out.finished.push(Finished { date: date.clone(), time: e.time.clone(), kind: e.kind.clone(), name, size, path: e.path.clone() });
                }
            }
            if stat.seconds > 300 {
                out.active_days += 1;
            }
            out.total_seconds += stat.seconds;
            out.days.push(stat);
        }
        for v in [&mut out.by_app, &mut out.by_project, &mut out.by_category] {
            v.sort_by(|a, b| b.seconds.cmp(&a.seconds));
        }
        out.by_app.truncate(12);
        out.by_project.truncate(12);
        out.finished.reverse();
        out.finished_total = out.finished.len();
        out.finished.truncate(200);
        out
    }
}

#[derive(Serialize, Clone)]
pub struct Week {
    pub from: String,
    pub to: String,
    pub before_seconds: u64,
    pub before_by_category: Vec<Item>,
    pub rhythm: Vec<Rhythm>,
    pub week: History,
}

#[derive(Serialize, Clone)]
pub struct Rhythm {
    pub name: String,
    pub longest_seconds: u64,
    /// minutes per hour of the day
    pub hours: Vec<u64>,
}

#[cfg(test)]
mod week_tests {
    use super::*;
    /// A look at real notes: DESKPET_LOOK=<folder with days/> cargo test look_at -- --nocapture
    #[test]
    fn look_at_real_days() {
        let Ok(dir) = std::env::var("DESKPET_LOOK") else { return };
        let st = Store::load(Path::new(&dir));
        let h = st.history(0);
        println!("LOOK {} days, {} h counted, {} h on the timeline", h.days.len(), h.total_seconds / 3600, h.hours.iter().sum::<u64>() / 3600);
        for r in st.week().rhythm { println!("LOOK week {} longest {} min", r.name, r.longest_seconds / 60); }
        for p in h.by_project { println!("LOOK project {} ({}) {} min", p.name, p.app, p.seconds / 60); }
        for p in h.by_app { println!("LOOK app {} ({}) {} min", p.name, p.category, p.seconds / 60); }
    }
    #[test]
    fn sleep_is_not_a_session() {
        let seg = |a: &str, b: &str, app: &str| Segment { start: a.into(), end: b.into(), app: app.into(), project: String::new() };
        let usage = |app: &str, m: u64| Usage { app: app.into(), project: String::new(), category: "other".into(), seconds: m * 60 };
        // 50 minutes of Safari, with a night's sleep in the middle of one stretch
        let d = Day { usage: vec![usage("Safari", 50), usage("Ableton", 53)], segments: vec![seg("01:22", "02:15", "Ableton"), seg("02:49", "13:24", "Safari"), seg("14:00", "14:20", "Safari")], ..Default::default() }.awake();
        let len = |i: usize| { let m = |t: &str| t[..2].parse::<i32>().unwrap() * 60 + t[3..].parse::<i32>().unwrap(); m(&d.segments[i].end) - m(&d.segments[i].start) };
        assert_eq!((len(0), len(2)), (53, 20));
        let old = Day { usage: vec![Usage { app: "IINA".into(), project: String::new(), category: "listening".into(), seconds: 60 }], ..Default::default() }.awake();
        assert_eq!(old.usage[0].category, "watching");
        assert_eq!(len(1), 37); // 50 + a little room - the other 20
    }
    #[test]
    fn ten_years_all_count() {
        let dir = std::env::temp_dir().join(format!("deskpet-years-{}", std::process::id()));
        fs::create_dir_all(dir.join("days")).unwrap();
        let today = Local::now().date_naive();
        for back in 0..3650 {
            let date = (today - CDuration::days(back)).format("%Y-%m-%d").to_string();
            let segments = (0..60).map(|i| Segment { start: format!("{:02}:{:02}", 9 + i / 10, i % 10 * 6), end: format!("{:02}:{:02}", 9 + i / 10, i % 10 * 6 + 5), app: "Ableton".into(), project: "night drive".into() }).collect();
            let day = Day { date: date.clone(), usage: vec![Usage { app: "Ableton".into(), project: "night drive".into(), category: "music".into(), seconds: 3600 }], segments, events: vec![PetEvent { time: "20:00".into(), kind: "Finished a song in Ableton".into(), detail: "a.wav (1 MB)".into(), path: String::new() }] };
            fs::write(dir.join("days").join(format!("{date}.json")), serde_json::to_string(&day).unwrap()).unwrap();
        }
        let st = Store::load(&dir);
        let t = Instant::now();
        let h = st.history(0);
        println!("ten years read in {:?}", t.elapsed());
        assert_eq!((h.days.len(), h.total_seconds, h.active_days), (3650, 3650 * 3600, 3650));
        assert_eq!((h.finished_total, h.finished.len()), (3650, 200));
        let _ = fs::remove_dir_all(&dir);
    }
    #[test]
    fn a_week_adds_up_and_ignores_its_neighbours() {
        let dir = std::env::temp_dir().join(format!("deskpet-week-{}", std::process::id()));
        fs::create_dir_all(dir.join("days")).unwrap();
        let today = Local::now().date_naive();
        let (mon, sun) = (today - CDuration::days(13), today - CDuration::days(7));
        for (d, secs) in [(mon, 3600), (sun, 1800), (mon - CDuration::days(1), 7200), (sun + CDuration::days(1), 999)] {
            let date = d.format("%Y-%m-%d").to_string();
            let day = Day { date: date.clone(), usage: vec![Usage { app: "Premiere Pro".into(), project: "Vlog".into(), category: "editing".into(), seconds: secs }], ..Default::default() };
            fs::write(dir.join("days").join(format!("{date}.json")), serde_json::to_string(&day).unwrap()).unwrap();
        }
        let w = Store::load(&dir).week_to(sun);
        assert_eq!((w.week.days.len(), w.week.total_seconds, w.week.active_days, w.before_seconds), (7, 5400, 2, 7200));
        // the card and Activity must never disagree
        let st = Store::load(&dir);
        let (card, act, tab) = (st.week().week, st.history(7), st.recap(7));
        assert_eq!((card.days.len(), card.total_seconds), (7, 999));
        assert_eq!((card.total_seconds, card.days[0].date.clone()), (act.total_seconds, act.days[0].date.clone()));
        assert_eq!(card.total_seconds, tab.total_seconds);
        // a sitting survives a short look at something else, not a long break
        let seg = |a: &str, b: &str, app: &str| Segment { start: a.into(), end: b.into(), app: app.into(), project: String::new() };
        let used = |app: &str, m: u64| Usage { app: app.into(), project: String::new(), category: crate::classify::category(app).into(), seconds: m * 60 };
        let day = Day { date: mon.format("%Y-%m-%d").to_string(), usage: vec![used("Ableton", 145), used("Safari", 5)], segments: vec![seg("09:00", "10:00", "Ableton"), seg("10:00", "10:05", "Safari"), seg("10:05", "11:00", "Ableton"), seg("13:00", "13:30", "Ableton")], ..Default::default() };
        fs::write(dir.join("days").join(format!("{}.json", day.date)), serde_json::to_string(&day).unwrap()).unwrap();
        let r = Store::load(&dir).week_to(sun).rhythm;
        let m = r.iter().find(|r| r.name == "music").unwrap();
        assert_eq!((m.longest_seconds, m.hours[9], m.hours[10], m.hours[13]), (7200, 60, 55, 30));
        let _ = fs::remove_dir_all(&dir);
    }
}

fn bump(v: &mut Vec<Item>, name: &str, cat: &str, secs: u64) {
    if let Some(i) = v.iter_mut().find(|i| i.name == name) {
        i.seconds += secs;
    } else {
        v.push(Item {
            name: name.into(),
            category: cat.into(),
            app: String::new(),
            seconds: secs,
        });
    }
}

#[derive(Serialize, Clone)]
pub struct Item {
    pub name: String,
    pub category: String,
    pub app: String,
    pub seconds: u64,
}

#[derive(Serialize, Clone)]
pub struct Recap {
    pub days: u32,
    pub active_days: u32,
    pub total_seconds: u64,
    pub by_app: Vec<Item>,
    pub by_project: Vec<Item>,
    pub by_category: Vec<Item>,
    pub events: Vec<PetEvent>,
    pub timeline: Vec<Segment>,
    pub text: String,
}

pub fn fmt_dur(secs: u64) -> String {
    let m = secs / 60;
    if m < 60 {
        format!("{m}m")
    } else {
        format!("{}h {:02}m", m / 60, m % 60)
    }
}

impl Recap {
    /// Plain-text version (also what gets sent for AI recaps).
    pub fn to_text(&self) -> String {
        let mut s = String::new();
        let period = if self.days == 1 {
            "Today".to_string()
        } else {
            format!("Last {} days", self.days)
        };
        s += &format!(
            "{period}: {} of active computer time",
            fmt_dur(self.total_seconds)
        );
        if self.days > 1 {
            s += &format!(" across {} active days", self.active_days);
        }
        s += ".\n";
        if !self.by_category.is_empty() {
            s += "By type: ";
            s += &self
                .by_category
                .iter()
                .map(|c| format!("{} {}", c.name, fmt_dur(c.seconds)))
                .collect::<Vec<_>>()
                .join(", ");
            s += ".\n";
        }
        if !self.by_project.is_empty() {
            s += "Projects:\n";
            for p in self.by_project.iter().take(8) {
                s += &format!("- {} ({}) {}\n", p.name, p.app, fmt_dur(p.seconds));
            }
        }
        if !self.by_app.is_empty() {
            s += "Apps:\n";
            for a in self.by_app.iter().take(8) {
                s += &format!("- {} {}\n", a.name, fmt_dur(a.seconds));
            }
        }
        if !self.events.is_empty() {
            s += "Finished files:\n";
            for e in &self.events {
                s += &format!("- {} {}: {}\n", e.time, e.kind, e.detail);
            }
        }
        if self.days == 1 && !self.timeline.is_empty() {
            s += "Timeline today:\n";
            for t in &self.timeline {
                let what = if t.project.is_empty() {
                    t.app.clone()
                } else {
                    format!("{} ({})", t.project, t.app)
                };
                s += &format!("- {}-{} {}\n", t.start, t.end, what);
            }
        }
        s
    }
}

#[cfg(test)]
mod name_tests {
    use super::*;

    #[test]
    fn names_and_presents_survive_a_save() {
        // a save from an older version: no names, no presents
        let old: Settings = serde_json::from_str(r#"{"pet_name":"Bandit","species":"raccoon"}"#).unwrap();
        assert_eq!((old.gifts_opened, old.pet_names.len()), (-1, 0));
        let mut s = Settings::default();
        assert_eq!(s.gifts_opened, 0);
        s.pet_names.insert("fox".into(), "Foxy".into());
        let back: Settings = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back.pet_names.get("fox").map(String::as_str), Some("Foxy"));
    }

    #[test]
    fn saves_are_safe_and_broken_files_are_kept() {
        let dir = std::env::temp_dir().join(format!("deskpet-safe-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let p = dir.join("settings.json");
        write_safe(&p, "{\"pet_name\":\"Bandit\"}").unwrap();
        assert!(!dir.join("settings.tmp").exists());
        assert_eq!(Settings::load_or_create(&dir).pet_name, "Bandit");
        fs::write(&p, "{\"pet_na").unwrap(); // cut off halfway
        let _ = Settings::load_or_create(&dir);
        assert_eq!(fs::read_to_string(dir.join("settings.broken")).unwrap(), "{\"pet_na");
        let _ = fs::remove_dir_all(&dir);
    }
    #[test]
    fn after_midnight_today_is_blank_and_yesterday_counts_once() {
        let dir = std::env::temp_dir().join(format!("deskpet-night-{}", std::process::id()));
        fs::create_dir_all(dir.join("days")).unwrap();
        let mut st = Store::load(&dir);
        st.today.date = (Local::now().date_naive() - CDuration::days(1)).format("%Y-%m-%d").to_string();
        st.today.usage.push(Usage { app: "Premiere Pro".into(), project: "vlog".into(), category: "editing".into(), seconds: 3600 });
        st.save();
        assert_eq!(st.recap(1).total_seconds, 0);
        assert_eq!(st.recap(7).total_seconds, 3600);
        assert_eq!(st.history(7).total_seconds, 3600);
        assert!(!st.seen_today("Premiere Pro", "vlog"));
        let _ = fs::remove_dir_all(&dir);
    }
}
