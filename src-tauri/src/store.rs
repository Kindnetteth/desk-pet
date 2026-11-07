//! Tiny local storage: one small JSON file per day, plus settings.json.
//! Everything stays on your computer.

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

pub fn expand_home(p: &str) -> PathBuf {
    if let Some(rest) = p.strip_prefix("~/") {
        if let Some(h) = dirs::home_dir() {
            return h.join(rest);
        }
    }
    PathBuf::from(p)
}

// ---------------------------------------------------------------- settings

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub pet_name: String,
    /// cat | blackcat | shiba | fox | dragon | bunny | penguin | frog (+ unlockables)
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
    /// Come over to your mouse on its own: play chase when you wiggle near it, say hi when you're back.
    pub follow_mouse: bool,
    /// always | idle | off: achievement / level / friend popups (idle = wait until you're not working)
    pub notices: String,
    /// How long a focus session (right-click → Focus) lasts, in minutes.
    pub focus_minutes: u64,
    /// hat id ("" = none)
    pub hat: String,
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
            seasonal: true,
            work_outfits: true,
            display: String::new(),
            hide_when_recording: true,
            quiet_in_calls: true,
            battery_saver: true,
        }
    }
}

impl Settings {
    pub fn load_or_create(dir: &Path) -> Self {
        let p = dir.join("settings.json");
        let s = fs::read_to_string(&p)
            .ok()
            .and_then(|t| serde_json::from_str::<Settings>(&t).ok())
            .unwrap_or_default();
        let _ = s.save(dir); // write back so new fields appear
        s
    }

    pub fn save(&self, dir: &Path) -> std::io::Result<()> {
        let json = serde_json::to_string_pretty(self).unwrap_or_default();
        fs::write(dir.join("settings.json"), json)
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
        let t = fs::read_to_string(Self::day_path(dir, date)).ok()?;
        serde_json::from_str(&t).ok()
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
    pub fn clear_all(&mut self) {
        if let Ok(entries) = fs::read_dir(self.dir.join("days")) {
            for e in entries.flatten() {
                let _ = fs::remove_file(e.path());
            }
        }
        self.today = Day {
            date: today_str(),
            ..Default::default()
        };
        self.seg_open = false;
        self.dirty = false;
    }

    pub fn save(&mut self) {
        if let Ok(json) = serde_json::to_string(&self.today) {
            let _ = fs::write(Self::day_path(&self.dir, &self.today.date), json);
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
            // keep files small
            if self.today.segments.len() > 600 {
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

    pub fn add_event(&mut self, kind: &str, detail: &str) {
        self.roll_day();
        self.today.events.push(PetEvent {
            time: now_hm(),
            kind: kind.into(),
            detail: detail.into(),
        });
        self.dirty = true;
        self.save();
    }

    /// Has this project already shown up earlier today?
    pub fn seen_today(&self, app: &str, project: &str) -> bool {
        self.today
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
        let mut all: Vec<Day> = vec![self.today.clone()];
        for back in 1..days as i64 {
            let d = today - CDuration::days(back);
            if let Some(day) = Self::read_day(&self.dir, &d.format("%Y-%m-%d").to_string()) {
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
                bump(&mut by_app, &u.app, &u.category, u.seconds);
                bump(&mut by_category, &u.category, &u.category, u.seconds);
                // older days may still hold dialogs / plugin windows as "projects"
                let project = crate::classify::tidy_project(&u.app, &u.project);
                if !project.is_empty() && !crate::classify::is_terminal(&u.app) {
                    bump(&mut by_project, &project, &u.category, u.seconds);
                    if let Some(p) = by_project.iter_mut().find(|p| p.name == project) {
                        if p.app.is_empty() {
                            p.app = u.app.clone();
                        }
                    }
                }
            }
            for e in &day.events {
                events.push(PetEvent {
                    time: if days > 1 {
                        format!("{} {}", &day.date[5..], e.time)
                    } else {
                        e.time.clone()
                    },
                    kind: e.kind.clone(),
                    detail: e.detail.clone(),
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

        let mut timeline: Vec<Segment> = self
            .today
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
