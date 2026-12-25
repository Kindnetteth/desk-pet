//! Pet progress: XP, levels, achievements and unlockable pets.
//! Stored in progress.json next to your settings. Nothing leaves your computer.

use chrono::{Duration as CDuration, Local, Timelike};
use crate::hobbies;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::Instant;

pub struct Ach {
    pub id: &'static str,
    pub name: &'static str,
    pub desc: &'static str,
    pub icon: &'static str,
    pub xp: u64,
}

pub const ACHIEVEMENTS: &[Ach] = &[
    Ach {
        id: "hello",
        name: "Hello there",
        desc: "Meet your desk pet",
        icon: "",
        xp: 10,
    },
    Ach {
        id: "pet_10",
        name: "Good pet",
        desc: "Pet your pet 10 times",
        icon: "",
        xp: 30,
    },
    Ach {
        id: "pet_100",
        name: "Best friends",
        desc: "Pet your pet 100 times",
        icon: "",
        xp: 120,
    },
    Ach {
        id: "export_1",
        name: "Shipped it",
        desc: "Finish your first song, video or image",
        icon: "",
        xp: 40,
    },
    Ach {
        id: "export_10",
        name: "Ten and counting",
        desc: "Finish 10 songs, videos or images",
        icon: "",
        xp: 120,
    },
    Ach {
        id: "export_50",
        name: "Prolific",
        desc: "Finish 50 songs, videos or images",
        icon: "",
        xp: 300,
    },
    Ach {
        id: "edit_10h",
        name: "Editor brain",
        desc: "Edit video for 10 hours",
        icon: "",
        xp: 150,
    },
    Ach {
        id: "music_10h",
        name: "Beat maker",
        desc: "Make music for 10 hours",
        icon: "",
        xp: 150,
    },
    Ach {
        id: "code_10h",
        name: "Game dev grind",
        desc: "Code or build games for 10 hours",
        icon: "",
        xp: 150,
    },
    Ach {
        id: "design_5h",
        name: "Color wizard",
        desc: "Make art or designs for 5 hours",
        icon: "",
        xp: 100,
    },
    Ach {
        id: "night_owl",
        name: "Night owl",
        desc: "Be up after 11 at night",
        icon: "",
        xp: 40,
    },
    Ach {
        id: "early_bird",
        name: "Early bird",
        desc: "Be up before 8 in the morning",
        icon: "",
        xp: 40,
    },
    Ach {
        id: "streak_3",
        name: "On a roll",
        desc: "Use your computer 3 days in a row",
        icon: "",
        xp: 60,
    },
    Ach {
        id: "streak_7",
        name: "Week warrior",
        desc: "Use your computer 7 days in a row",
        icon: "",
        xp: 150,
    },
    Ach {
        id: "streak_30",
        name: "Unstoppable",
        desc: "Use your computer 30 days in a row",
        icon: "",
        xp: 600,
    },
    Ach {
        id: "focus_1",
        name: "Deep work",
        desc: "Finish a focus session",
        icon: "",
        xp: 40,
    },
    Ach {
        id: "focus_10",
        name: "Zen master",
        desc: "Finish 10 focus sessions",
        icon: "",
        xp: 200,
    },
    Ach {
        id: "ai_1",
        name: "Looking back",
        desc: "Look back at your week",
        icon: "",
        xp: 20,
    },
    Ach {
        id: "surfer",
        name: "Window surfer",
        desc: "Your pet hopped onto a window",
        icon: "",
        xp: 30,
    },
    Ach {
        id: "climber",
        name: "Wall climber",
        desc: "Your pet climbed a wall",
        icon: "",
        xp: 30,
    },
    Ach {
        id: "play_10",
        name: "Playtime",
        desc: "Play 10 games with your pet",
        icon: "",
        xp: 60,
    },
    Ach {
        id: "visit_1",
        name: "Company!",
        desc: "A friend came to visit",
        icon: "",
        xp: 30,
    },
    Ach {
        id: "visit_25",
        name: "Social butterfly",
        desc: "25 friend visits",
        icon: "",
        xp: 150,
    },
    Ach {
        id: "bond_5",
        name: "Bestie",
        desc: "Reach bond level 5 with a pet",
        icon: "",
        xp: 100,
    },
    Ach {
        id: "collector_5",
        name: "Collector",
        desc: "Unlock 5 extra pets",
        icon: "",
        xp: 150,
    },
    Ach {
        id: "level_5",
        name: "Level 5",
        desc: "Reach level 5",
        icon: "",
        xp: 0,
    },
    Ach {
        id: "level_10",
        name: "Double digits",
        desc: "Reach level 10",
        icon: "",
        xp: 0,
    },
    Ach {
        id: "music_100h",
        name: "Platinum record",
        desc: "Make music for 100 hours",
        icon: "",
        xp: 500,
    },
    Ach {
        id: "edit_50h",
        name: "Final cut",
        desc: "Edit video for 50 hours",
        icon: "",
        xp: 400,
    },
    Ach {
        id: "code_50h",
        name: "It compiles",
        desc: "Code or build games for 50 hours",
        icon: "",
        xp: 400,
    },
    Ach {
        id: "design_25h",
        name: "Pixel perfect",
        desc: "Make art or designs for 25 hours",
        icon: "",
        xp: 300,
    },
    Ach {
        id: "export_250",
        name: "Unreal output",
        desc: "Finish 250 songs, videos or images",
        icon: "",
        xp: 600,
    },
    Ach {
        id: "streak_60",
        name: "Part of the furniture",
        desc: "Use your computer 60 days in a row",
        icon: "",
        xp: 800,
    },
    Ach {
        id: "bond_10",
        name: "Soulmates",
        desc: "Reach bond level 10 with a pet",
        icon: "",
        xp: 200,
    },
    // secret ones: hidden (a "?") until you stumble on them
    Ach {
        id: "flyer",
        name: "Frequent flyer",
        desc: "Throw your pet 20 times",
        icon: "",
        xp: 60,
    },
    Ach {
        id: "stars",
        name: "Seeing stars",
        desc: "Bonk your pet into a wall hard enough to make it dizzy",
        icon: "",
        xp: 40,
    },
    Ach {
        id: "fashion",
        name: "Fashionista",
        desc: "Change hats 10 times",
        icon: "",
        xp: 40,
    },
];

/// Rarity, badge art and secrecy for each achievement.
/// Common 10 pts · Rare 25 · Epic 50 · Legendary 100 · Secret 50.
pub fn ach_style(id: &str) -> (&'static str, &'static str, bool) {
    match id {
        "hello" => ("common", "smile", false),
        "pet_10" => ("common", "heart", false),
        "export_1" => ("common", "box", false),
        "surfer" => ("common", "surf", false),
        "focus_1" => ("common", "hourglass", false),
        "visit_1" => ("common", "house", false),
        "ai_1" => ("common", "star", false),
        "streak_3" => ("rare", "flame", false),
        "export_10" => ("rare", "rocket", false),
        "night_owl" => ("rare", "moon", false),
        "early_bird" => ("rare", "sun", false),
        "play_10" => ("rare", "yarn", false),
        "climber" => ("rare", "peak", false),
        "level_5" => ("rare", "gem", false),
        "streak_7" => ("epic", "blueflame", false),
        "music_10h" => ("epic", "note", false),
        "code_10h" => ("epic", "pad", false),
        "edit_10h" => ("epic", "clap", false),
        "design_5h" => ("epic", "star", false),
        "pet_100" => ("epic", "hearts", false),
        "focus_10" => ("epic", "lotus", false),
        "bond_5" => ("epic", "bond", false),
        "visit_25" => ("epic", "house", false),
        "streak_30" => ("legendary", "crown", false),
        "export_50" => ("legendary", "trophy", false),
        "collector_5" => ("legendary", "star", false),
        "level_10" => ("legendary", "gem", false),
        "music_100h" => ("legendary", "note", false),
        "edit_50h" => ("legendary", "clap", false),
        "code_50h" => ("legendary", "pad", false),
        "design_25h" => ("legendary", "peak", false),
        "export_250" => ("legendary", "trophy", false),
        "streak_60" => ("legendary", "flame", false),
        "bond_10" => ("legendary", "bond", false),
        "flyer" => ("secret", "rocket", true),
        "stars" => ("secret", "star", true),
        "fashion" => ("secret", "crown", true),
        _ => ("common", "star", false),
    }
}
pub fn tier_points(tier: &str) -> u64 {
    match tier {
        "rare" => 25,
        "epic" => 50,
        "legendary" => 100,
        "secret" => 50,
        _ => 10,
    }
}

/// What it takes to unlock a pet.
pub enum Need {
    /// your level
    Level(u32),
    /// an achievement
    Ach(&'static str),
    /// a counter reaching a number: (counter, target, how to say it)
    Count(&'static str, u64, &'static str),
    /// best daily streak
    Streak(u32),
    /// any one pet reaching this bond level
    Bond(u32),
    /// this many different pets at this bond level
    BondPets(u32, u32),
    /// level 20 and a pet at bond level 10
    Legend,
    /// this many things finished, or this many good days at your hobbies
    Done(u64, u64),
    /// this many hours on your hobbies
    Hours(u64),
}

/// A good day: half an hour of something you're into.
const GOOD_DAY: u64 = 30 * 60;
/// The "finish something" badges, for people whose hobbies don't leave a file behind:
/// (badge, finished things, or good days, its name then)
const DONE: [(&str, u64, u64, &str); 4] =
    [("export_1", 1, 1, "Good start"), ("export_10", 10, 7, "Good week"), ("export_50", 50, 40, "Good habit"), ("export_250", 250, 150, "Part of who you are")];

/// Extra pets you can unlock (pet id, what it takes, secret?). Starter pets aren't listed.
pub const PET_UNLOCKS: &[(&str, Need, bool)] = &[
    ("corgi", Need::Level(3), false),
    ("ren", Need::Level(4), false),
    ("duck", Need::Streak(3), false),
    ("redpanda", Need::Level(5), false),
    ("kaze", Need::Streak(5), false),
    ("hazel", Need::Level(6), false),
    ("hamster", Need::Count("pets", 150, "pets"), false),
    ("ghost", Need::Ach("night_owl"), false),
    ("bear", Need::Count("focus", 5, "focus sessions"), false),
    ("nova", Need::Count("focus", 10, "focus sessions"), false),
    ("rook", Need::Done(10, 7), false),
    ("byte", Need::Ach("code_10h"), false),
    ("capybara", Need::Level(8), false),
    ("koala", Need::Streak(7), false),
    ("panda", Need::Level(12), false),
    ("momo", Need::Level(14), false),
    ("shiro", Need::Level(16), false),
    ("raiden", Need::Level(18), false),
    ("sheep", Need::Count("focus", 15, "focus sessions"), false),
    ("raccoon", Need::Done(25, 20), false),
    ("pig", Need::Count("pets", 500, "pets"), false),
    ("axolotl", Need::Bond(5), false),
    ("lune", Need::Count("sec_total", 30 * 3600, "hours with Desk Pet"), false),
    ("robot", Need::Hours(40), false),
    ("owl", Need::Count("sec_total", 100 * 3600, "hours with Desk Pet"), false),
    ("slime", Need::BondPets(3, 3), true),
    ("unicorn", Need::Legend, false),
];

/// Every pet, for bond levels.
pub const ALL_PETS: &[&str] = &[
    "cat", "blackcat", "shiba", "fox", "dragon", "bunny", "penguin", "frog", "corgi", "duck",
    "redpanda", "hamster", "ghost", "bear", "capybara", "koala", "panda", "sheep", "raccoon",
    "pig", "axolotl", "robot", "owl", "slime", "unicorn", "ren", "nova", "rook", "kaze", "lune", "sunny", "hazel", "byte", "shiro", "raiden", "momo",
];

/// Bond titles by bond level.
pub fn bond_title(l: u32) -> &'static str {
    match l {
        0..=1 => "New friend",
        2..=3 => "Buddy",
        4..=5 => "Pal",
        6..=7 => "Best friend",
        8..=9 => "Soulmate",
        _ => "Legend",
    }
}

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
pub struct Progress {
    pub xp: u64,
    pub unlocked: Vec<String>,
    pub counters: BTreeMap<String, u64>,
    pub active_days: Vec<String>,
    pub streak: u32,
    pub best_streak: u32,
    pub pets_today: u64,
    pub today: String,
    /// bond XP per pet
    pub bond: BTreeMap<String, u64>,
    /// pets you've unlocked stay unlocked, even if the rules change
    pub pets: Vec<String>,
    /// the pet that's out right now
    pub active: String,
    /// achievement id → the day you earned it ("2026-11-04")
    pub earned: BTreeMap<String, String>,
    /// what a badge was called when you earned it, if it followed your hobbies: (name, what you did)
    pub earned_as: BTreeMap<String, (String, String)>,
    /// time on your hobbies today
    pub hobby_today: u64,
}

#[derive(Serialize, Clone)]
pub struct Notice {
    pub kind: String, // level | achievement | unlock
    pub title: String,
    pub desc: String,
    pub icon: String,
    pub pet: String,
}

#[derive(Serialize)]
pub struct AchView {
    pub id: String,
    pub name: String,
    pub desc: String,
    pub icon: String,
    pub unlocked: bool,
    /// common | rare | epic | legendary | secret
    pub tier: String,
    /// which pixel badge to draw
    pub art: String,
    pub points: u64,
    pub secret: bool,
    /// the day it was earned, if known
    pub earned: String,
    /// XP you get for it
    pub xp: u64,
    /// how far along you are (seconds for the hour goals)
    pub have: u64,
    pub need: u64,
}

#[derive(Serialize)]
pub struct PetLock {
    pub id: String,
    pub unlocked: bool,
    pub how: String,
    pub have: u64,
    pub need: u64,
    pub secret: bool,
}

#[derive(Serialize)]
pub struct BondView {
    pub id: String,
    pub level: u32,
    pub into: u64,
    pub need: u64,
    pub title: String,
}

#[derive(Serialize)]
pub struct Snapshot {
    pub level: u32,
    pub xp: u64,
    pub into: u64,
    pub need: u64,
    pub streak: u32,
    pub best_streak: u32,
    pub achievements: Vec<AchView>,
    pub pets: Vec<PetLock>,
    pub bonds: Vec<BondView>,
    pub active: String,
    pub counters: BTreeMap<String, u64>,
}

/// XP needed to go from level l to l+1.
fn need_for(l: u32) -> u64 {
    120 + 60 * (l as u64 - 1)
}

/// Bond XP needed to go from bond level l to l+1.
fn bond_need(l: u32) -> u64 {
    60 + 40 * (l as u64 - 1)
}

pub fn bond_info(xp: u64) -> (u32, u64, u64) {
    let mut l = 1u32;
    let mut left = xp;
    while left >= bond_need(l) {
        left -= bond_need(l);
        l += 1;
    }
    (l, left, bond_need(l))
}

pub fn level_info(xp: u64) -> (u32, u64, u64) {
    let mut l = 1u32;
    let mut left = xp;
    while left >= need_for(l) {
        left -= need_for(l);
        l += 1;
    }
    (l, left, need_for(l))
}

pub struct ProgressStore {
    pub p: Progress,
    dir: PathBuf,
    dirty: bool,
    last_save: Instant,
    /// seconds not yet turned into XP
    sec_acc: u64,
    /// what you're into (from the settings)
    hobbies: Vec<&'static str>,
}

fn today() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

impl ProgressStore {
    pub fn load(dir: &Path) -> Self {
        let p: Progress = crate::store::read_safe(&dir.join("progress.json")).unwrap_or_default();
        let mut st = ProgressStore {
            p,
            dir: dir.to_path_buf(),
            dirty: true,
            last_save: Instant::now(),
            sec_acc: 0,
            hobbies: vec![],
        };
        // keep pets unlocked under the old (easier) rules
        if st.p.pets.is_empty() {
            let l = st.level();
            let has = |a: &str| st.p.unlocked.iter().any(|u| u == a);
            let old: Vec<&str> = [
                ("corgi", l >= 2),
                ("redpanda", l >= 4),
                ("hamster", l >= 6),
                ("capybara", l >= 8),
                ("bear", l >= 10),
                ("ghost", has("night_owl")),
                ("duck", has("streak_3")),
            ]
            .iter()
            .filter(|(_, ok)| *ok)
            .map(|(id, _)| *id)
            .collect();
            st.p.pets = old.into_iter().map(String::from).collect();
        }
        st
    }

    pub fn save(&mut self) {
        if let Ok(json) = serde_json::to_string_pretty(&self.p) {
            let _ = crate::store::write_safe(&self.dir.join("progress.json"), &json);
        }
        self.dirty = false;
        self.last_save = Instant::now();
    }

    fn maybe_save(&mut self) {
        if self.dirty && self.last_save.elapsed().as_secs() >= 30 {
            self.save();
        }
    }

    fn c(&self, k: &str) -> u64 {
        *self.p.counters.get(k).unwrap_or(&0)
    }
    fn bump(&mut self, k: &str, n: u64) {
        *self.p.counters.entry(k.to_string()).or_insert(0) += n;
        self.dirty = true;
    }

    pub fn level(&self) -> u32 {
        level_info(self.p.xp).0
    }

    pub fn set_hobbies(&mut self, picked: &[String]) {
        self.hobbies = hobbies::known(picked);
    }
    /// Someone from before the question existed: what they've clearly been doing, most first.
    pub fn guess_hobbies(&self) -> Vec<String> {
        let mut l: Vec<(u64, &str)> = [("videos", "sec_editing"), ("music", "sec_music"), ("art", "sec_design"), ("code", "sec_coding"), ("games", "sec_gaming")]
            .iter()
            .map(|(h, k)| (self.c(k), *h))
            .filter(|(s, _)| *s >= 3600)
            .collect();
        l.sort_by(|a, b| b.0.cmp(&a.0));
        l.into_iter().map(|(_, h)| h.to_string()).collect()
    }
    /// Time spent on these kinds of things (none named: all of it).
    fn secs_on(&self, cats: &[&str]) -> u64 {
        if cats.is_empty() {
            self.c("sec_total")
        } else {
            cats.iter().map(|c| self.c(&format!("sec_{c}"))).sum()
        }
    }
    /// (by good days?, have, need): whichever way you're closer; a tie goes to what fits your hobbies
    fn done(&self, things: u64, days: u64) -> (bool, u64, u64) {
        let (a, b) = (self.c("exports").min(things), self.c("good_days").min(days));
        let (ra, rb) = (a * days, b * things);
        if rb > ra || (rb == ra && !hobbies::makes_files(&self.hobbies)) {
            (true, b, days)
        } else {
            (false, a, things)
        }
    }
    fn good_days_text(&self, days: u64) -> String {
        let what = if self.hobbies.is_empty() { "with Desk Pet" } else { "on your hobbies" };
        if days == 1 {
            format!("Spend 30 minutes {what} in a day")
        } else {
            format!("Spend 30 minutes {what} on {days} different days")
        }
    }
    /// What a badge is called and asks for: its own words, or the ones that fit your hobbies.
    fn words(&self, a: &Ach) -> (String, String) {
        if let Some(w) = self.p.earned_as.get(a.id) {
            return w.clone();
        }
        let own = (a.name.to_string(), a.desc.to_string());
        if self.p.unlocked.iter().any(|u| u == a.id) || self.met_as_made(a.id) {
            return own;
        }
        if let Some((_, things, days, name)) = DONE.iter().find(|d| d.0 == a.id) {
            return if self.done(*things, *days).0 { (name.to_string(), self.good_days_text(*days)) } else { own };
        }
        hobbies::goal(a.id, &self.hobbies).map_or(own, |g| (g.name, g.desc))
    }

    fn met(&self, id: &str) -> bool {
        self.met_as_made(id)
            || DONE.iter().any(|d| d.0 == id && self.c("good_days") >= d.2)
            || hobbies::goal(id, &self.hobbies).map_or(false, |g| self.secs_on(&g.cats) >= g.secs)
    }

    fn met_as_made(&self, id: &str) -> bool {
        let c = |k: &str| self.c(k);
        match id {
            "hello" => true,
            "pet_10" => c("pets") >= 10,
            "pet_100" => c("pets") >= 100,
            "export_1" => c("exports") >= 1,
            "export_10" => c("exports") >= 10,
            "export_50" => c("exports") >= 50,
            "edit_10h" => c("sec_editing") >= 36_000,
            "music_10h" => c("sec_music") >= 36_000,
            "code_10h" => c("sec_coding") >= 36_000,
            "design_5h" => c("sec_design") >= 18_000,
            "night_owl" => c("night") >= 1,
            "early_bird" => c("early") >= 1,
            "streak_3" => self.p.best_streak >= 3,
            "streak_7" => self.p.best_streak >= 7,
            "streak_30" => self.p.best_streak >= 30,
            "focus_1" => c("focus") >= 1,
            "focus_10" => c("focus") >= 10,
            "ai_1" => c("ai") + c("week") >= 1,
            "surfer" => c("ride") >= 1,
            "climber" => c("climb") >= 1,
            "play_10" => c("play") >= 10,
            "visit_1" => c("visits") >= 1,
            "visit_25" => c("visits") >= 25,
            "bond_5" => self.best_bond() >= 5,
            "collector_5" => self.unlocked_pets().len() >= 5,
            "level_5" => self.level() >= 5,
            "level_10" => self.level() >= 10,
            "music_100h" => c("sec_music") >= 360000,
            "edit_50h" => c("sec_editing") >= 180000,
            "code_50h" => c("sec_coding") >= 180000,
            "design_25h" => c("sec_design") >= 90000,
            "export_250" => c("exports") >= 250,
            "streak_60" => (self.p.best_streak as u64) >= 60,
            "bond_10" => self.best_bond() as u64 >= 10,
            "flyer" => c("throw") >= 20,
            "stars" => c("dizzy") >= 1,
            "fashion" => c("hat") >= 10,
            _ => false,
        }
    }

    /// (have, need) toward an achievement, for its progress bar.
    fn ach_meter(&self, id: &str) -> (u64, u64) {
        if let Some((_, things, days, _)) = DONE.iter().find(|d| d.0 == id) {
            let (_, have, need) = self.done(*things, *days);
            return (have, need);
        }
        if let Some(g) = hobbies::goal(id, &self.hobbies) {
            return (self.secs_on(&g.cats).min(g.secs), g.secs);
        }
        let c = |k: &str| self.c(k);
        let (have, need) = match id {
            "hello" => (1, 1),
            "pet_10" => (c("pets"), 10),
            "pet_100" => (c("pets"), 100),
            "export_1" => (c("exports"), 1),
            "export_10" => (c("exports"), 10),
            "export_50" => (c("exports"), 50),
            "edit_10h" => (c("sec_editing"), 36_000),
            "music_10h" => (c("sec_music"), 36_000),
            "code_10h" => (c("sec_coding"), 36_000),
            "design_5h" => (c("sec_design"), 18_000),
            "night_owl" => (c("night").min(1), 1),
            "early_bird" => (c("early").min(1), 1),
            "streak_3" => (self.p.best_streak as u64, 3),
            "streak_7" => (self.p.best_streak as u64, 7),
            "streak_30" => (self.p.best_streak as u64, 30),
            "focus_1" => (c("focus"), 1),
            "focus_10" => (c("focus"), 10),
            "ai_1" => (c("ai") + c("week"), 1),
            "surfer" => (c("ride"), 1),
            "climber" => (c("climb"), 1),
            "play_10" => (c("play"), 10),
            "visit_1" => (c("visits"), 1),
            "visit_25" => (c("visits"), 25),
            "bond_5" => (self.best_bond() as u64, 5),
            "collector_5" => (self.unlocked_pets().len() as u64, 5),
            "level_5" => (self.level() as u64, 5),
            "level_10" => (self.level() as u64, 10),
            "music_100h" => (c("sec_music"), 360000),
            "edit_50h" => (c("sec_editing"), 180000),
            "code_50h" => (c("sec_coding"), 180000),
            "design_25h" => (c("sec_design"), 90000),
            "export_250" => (c("exports"), 250),
            "streak_60" => (self.p.best_streak as u64, 60),
            "bond_10" => (self.best_bond() as u64, 10),
            "flyer" => (c("throw"), 20),
            "stars" => (c("dizzy").min(1), 1),
            "fashion" => (c("hat"), 10),
            _ => (0, 1),
        };
        (have.min(need), need)
    }

    pub fn bond_level(&self, pet: &str) -> u32 {
        bond_info(*self.p.bond.get(pet).unwrap_or(&0)).0
    }
    fn best_bond(&self) -> u32 {
        ALL_PETS.iter().map(|p| self.bond_level(p)).max().unwrap_or(1)
    }

    /// (have, need) toward a goal
    fn need_progress(&self, n: &Need) -> (u64, u64) {
        match n {
            Need::Level(l) => (self.level() as u64, *l as u64),
            Need::Ach(a) => {
                let (have, need) = self.ach_meter(a);
                // (earned is earned; and until it is, never quite full)
                (if self.p.unlocked.iter().any(|u| u == a) { need } else { have.min(need - 1) }, need)
            }
            Need::Done(things, days) => {
                let (_, have, need) = self.done(*things, *days);
                (have, need)
            }
            Need::Hours(h) => {
                let (cats, h) = (hobbies::cats(&self.hobbies), if self.hobbies.is_empty() { h * 2 } else { *h });
                (self.secs_on(&cats).max(self.c("sec_coding")), h * 3600)
            }
            Need::Count(k, t, _) => (self.c(k), *t),
            Need::Streak(d) => (self.p.best_streak as u64, *d as u64),
            Need::Bond(l) => (self.best_bond() as u64, *l as u64),
            Need::BondPets(n, l) => (
                ALL_PETS.iter().filter(|p| self.bond_level(p) >= *l).count() as u64,
                *n as u64,
            ),
            Need::Legend => {
                let a = (self.level() as u64).min(20);
                let b = (self.best_bond() as u64).min(10);
                (a + b, 30)
            }
        }
    }

    fn how(&self, n: &Need) -> String {
        match n {
            Need::Level(l) => format!("Reach level {l}"),
            Need::Ach(a) => {
                let (name, desc) = ACHIEVEMENTS.iter().find(|x| x.id == *a).map(|x| self.words(x)).unwrap_or_default();
                format!("Earn “{name}” ({}{})", desc[..1].to_lowercase(), &desc[1..])
            }
            Need::Done(things, days) => {
                if self.done(*things, *days).0 {
                    self.good_days_text(*days)
                } else {
                    format!("{things} things you finished")
                }
            }
            Need::Hours(h) => {
                if self.hobbies.is_empty() {
                    format!("{} hours with Desk Pet", h * 2)
                } else {
                    format!("{h} hours on your hobbies")
                }
            }
            Need::Count(k, t, what) => {
                let t = if k.starts_with("sec_") { t / 3600 } else { *t };
                format!("{t} {what}")
            }
            Need::Streak(d) => format!("{d}-day streak"),
            Need::Bond(l) => format!("Get any pet to bond level {l}"),
            Need::BondPets(n, l) => format!("Get {n} different pets to bond level {l}"),
            Need::Legend => "Reach level 20 and bond level 10 with a pet".into(),
        }
    }

    pub fn pet_unlocked(&self, pet: &str) -> bool {
        match PET_UNLOCKS.iter().find(|(id, _, _)| *id == pet) {
            None => true, // starter pets
            Some((_, n, _)) => {
                if self.p.pets.iter().any(|p| p == pet) {
                    return true;
                }
                let (have, need) = self.need_progress(n);
                match n {
                    Need::Legend => self.level() >= 20 && self.best_bond() >= 10,
                    _ => have >= need,
                }
            }
        }
    }

    fn unlocked_pets(&self) -> Vec<&'static str> {
        PET_UNLOCKS
            .iter()
            .filter(|(id, _, _)| self.pet_unlocked(id))
            .map(|(id, _, _)| *id)
            .collect()
    }

    /// Which pet is out (it earns bond XP).
    pub fn set_active(&mut self, pet: &str) {
        if self.p.active != pet {
            self.p.active = pet.to_string();
            self.dirty = true;
        }
    }

    fn gain(&mut self, xp: u64, out: &mut Vec<Notice>) {
        if xp == 0 {
            return;
        }
        let before = self.level();
        self.p.xp += xp;
        self.dirty = true;
        // the pet that's out grows its bond too
        if !self.p.active.is_empty() {
            let pet = self.p.active.clone();
            let b0 = self.bond_level(&pet);
            *self.p.bond.entry(pet.clone()).or_insert(0) += xp;
            let b1 = self.bond_level(&pet);
            if b1 > b0 {
                out.push(Notice {
                    kind: "bond".into(),
                    title: format!("Bond level {b1}"),
                    desc: bond_title(b1).into(),
                    icon: "".into(),
                    pet: pet.clone(),
                });
            }
        }
        let after = self.level();
        if after > before {
            out.push(Notice {
                kind: "level".into(),
                title: format!("Level {after}!"),
                desc: "You leveled up".into(),
                icon: "".into(),
                pet: String::new(),
            });
        }
    }

    /// Check achievements + pet unlocks after anything changed.
    fn check(&mut self, out: &mut Vec<Notice>) {
        for _ in 0..4 {
            let pets_before = self.unlocked_pets();
            let mut new_xp = 0;
            for a in ACHIEVEMENTS {
                if !self.p.unlocked.iter().any(|u| u == a.id) && self.met(a.id) {
                    let words = self.words(a);
                    self.p.unlocked.push(a.id.to_string());
                    self.p.earned.insert(a.id.to_string(), today());
                    self.dirty = true;
                    new_xp += a.xp;
                    out.push(Notice {
                        kind: "achievement".into(),
                        title: words.0.clone(),
                        desc: words.1.clone(),
                        icon: a.icon.into(),
                        pet: String::new(),
                    });
                    if words.0 != a.name {
                        self.p.earned_as.insert(a.id.to_string(), words);
                    }
                }
            }
            self.gain(new_xp, out);
            for pet in self.unlocked_pets() {
                // (also when an update brings a pet you've already earned)
                if !self.p.pets.iter().any(|p| p == pet) {
                    self.p.pets.push(pet.to_string());
                    self.dirty = true;
                    out.push(Notice {
                        kind: "unlock".into(),
                        title: "New pet unlocked!".into(),
                        desc: pet.into(),
                        icon: "".into(),
                        pet: pet.into(),
                    });
                }
            }
            if new_xp == 0 && self.unlocked_pets().len() == pets_before.len() {
                break;
            }
        }
    }

    fn roll_day(&mut self, out: &mut Vec<Notice>) {
        let t = today();
        if self.p.today == t {
            return;
        }
        let yesterday = (Local::now().date_naive() - CDuration::days(1))
            .format("%Y-%m-%d")
            .to_string();
        self.p.streak = if self.p.active_days.last() == Some(&yesterday) {
            self.p.streak + 1
        } else {
            1
        };
        self.p.best_streak = self.p.best_streak.max(self.p.streak);
        if self.p.active_days.last() != Some(&t) {
            self.p.active_days.push(t.clone());
            if self.p.active_days.len() > 60 {
                self.p.active_days.remove(0);
            }
        }
        self.p.today = t;
        self.p.pets_today = 0;
        self.p.hobby_today = 0;
        self.dirty = true;
        self.gain(20, out); // daily hello bonus
    }

    /// Called every few seconds while you're at the computer.
    pub fn tick_active(&mut self, category: &str, secs: u64) -> Vec<Notice> {
        let mut out = vec![];
        self.roll_day(&mut out);
        self.bump("sec_total", secs);
        self.bump(&format!("sec_{category}"), secs);
        let anything = self.hobbies.is_empty();
        let mine = anything || hobbies::cats(&self.hobbies).contains(&category);
        if mine {
            let before = self.p.hobby_today;
            self.p.hobby_today += secs;
            if before < GOOD_DAY && self.p.hobby_today >= GOOD_DAY {
                self.bump("good_days", 1);
            }
        }
        let h = Local::now().hour();
        if h >= 23 || h < 4 {
            self.bump("night", 1);
        }
        if (4..8).contains(&h) {
            self.bump("early", 1);
        }
        // XP a minute. What you're into counts double (sitting back with a show: once), and so does
        // making things. Anything else is just being around, unless you didn't pick any hobbies.
        let rate = match category {
            "editing" | "music" | "design" | "coding" => 2,
            "watching" | "listening" => (mine) as u64,
            _ if mine && !anything => 2,
            "gaming" | "writing" | "office" | "learning" | "reading" => 1,
            _ => anything as u64,
        };
        self.sec_acc += secs * rate;
        let xp = self.sec_acc / 60;
        self.sec_acc %= 60;
        self.gain(xp, &mut out);
        self.check(&mut out);
        self.maybe_save();
        out
    }

    /// Things the pet window or the export watcher report.
    pub fn event(&mut self, kind: &str) -> Vec<Notice> {
        let mut out = vec![];
        self.roll_day(&mut out);
        match kind {
            "pet" => {
                self.bump("pets", 1);
                if self.p.pets_today < 20 {
                    self.p.pets_today += 1;
                    self.gain(2, &mut out);
                }
            }
            "export" => {
                self.bump("exports", 1);
                self.gain(40, &mut out);
            }
            "week" => {
                if self.c("week") == 0 {
                    self.bump("week", 1);
                }
            }
            "focus" => {
                self.bump("focus", 1);
                self.gain(30, &mut out);
            }
            "ai" => {
                self.bump("ai", 1);
                self.gain(5, &mut out);
            }
            "visit" => {
                self.bump("visits", 1);
                self.gain(8, &mut out);
            }
            "play" => {
                self.bump("play", 1);
                self.gain(3, &mut out);
            }
            "ride" => self.bump("ride", 1),
            "climb" => self.bump("climb", 1),
            "throw" => self.bump("throw", 1),
            "dizzy" => self.bump("dizzy", 1),
            "hat" => self.bump("hat", 1),
            _ => {}
        }
        self.check(&mut out);
        self.dirty = true;
        self.save();
        out
    }

    pub fn snapshot(&self) -> Snapshot {
        let (level, into, need) = level_info(self.p.xp);
        Snapshot {
            level,
            xp: self.p.xp,
            into,
            need,
            streak: self.p.streak,
            best_streak: self.p.best_streak,
            achievements: ACHIEVEMENTS
                .iter()
                .map(|a| {
                    let unlocked = self.p.unlocked.iter().any(|u| u == a.id);
                    let (have, need) = self.ach_meter(a.id);
                    let (tier, art, secret) = ach_style(a.id);
                    let (name, desc) = self.words(a);
                    AchView {
                        id: a.id.into(),
                        name,
                        desc,
                        icon: a.icon.into(),
                        unlocked,
                        tier: tier.into(),
                        art: art.into(),
                        points: tier_points(tier),
                        secret,
                        earned: self.p.earned.get(a.id).cloned().unwrap_or_default(),
                        xp: a.xp,
                        have: if unlocked { need } else { have },
                        need,
                    }
                })
                .collect(),
            pets: PET_UNLOCKS
                .iter()
                .map(|(id, n, secret)| {
                    let (have, need) = self.need_progress(n);
                    PetLock {
                        id: (*id).into(),
                        unlocked: self.pet_unlocked(id),
                        how: self.how(n),
                        have: have.min(need),
                        need,
                        secret: *secret,
                    }
                })
                .collect(),
            bonds: ALL_PETS
                .iter()
                .map(|id| {
                    let (level, into, need) = bond_info(*self.p.bond.get(*id).unwrap_or(&0));
                    BondView { id: (*id).into(), level, into, need, title: bond_title(level).into() }
                })
                .collect(),
            active: self.p.active.clone(),
            counters: self.p.counters.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A long-time user updates: new pets and badges they've already earned arrive once, and only once.
    #[test]
    fn update_brings_what_was_already_earned() {
        let dir = std::env::temp_dir().join(format!("deskpet-progress-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let mut p = ProgressStore::load(&dir);
        p.p.xp = 20697;
        p.p.bond.insert("fox".into(), 3968);
        let mut out = vec![];
        p.check(&mut out);
        let shiro = |o: &[Notice]| o.iter().filter(|n| n.pet == "shiro").count();
        assert!(p.level() >= 25);
        assert_eq!(shiro(&out), 1);
        assert!(p.p.unlocked.iter().any(|u| u == "bond_10"));
        // forget Shiro only, as in a save from before this version
        p.p.pets.retain(|x| x != "shiro");
        let mut out = vec![];
        p.check(&mut out);
        assert_eq!((shiro(&out), out.len()), (1, 1));
        let mut out = vec![];
        p.check(&mut out);
        assert!(out.is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn every_badge_can_be_measured() {
        let dir = std::env::temp_dir().join(format!("deskpet-badges-{}", std::process::id()));
        let p = ProgressStore::load(&dir);
        for a in ACHIEVEMENTS {
            assert!(p.ach_meter(a.id).1 > 0, "{} has no goal", a.id);
        }
    }

    fn fresh(name: &str, picked: &[&str]) -> ProgressStore {
        let dir = std::env::temp_dir().join(format!("deskpet-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let mut p = ProgressStore::load(&dir);
        p.set_hobbies(&picked.iter().map(|s| s.to_string()).collect::<Vec<_>>());
        p.set_active("cat");
        p
    }

    /// Whatever you're into, even one hobby or none, and never finishing a single file:
    /// every badge and every pet can be earned.
    #[test]
    fn every_hobby_unlocks_everything() {
        let mut people: Vec<Vec<&str>> = hobbies::HOBBIES.iter().map(|h| vec![h.0]).collect();
        people.push(vec![]);
        people.push(hobbies::HOBBIES.iter().map(|h| h.0).collect());
        people.push(vec!["writing", "school", "work", "reading", "shows"]);
        for (n, who) in people.iter().enumerate() {
            let mut p = fresh(&format!("all{n}"), who);
            let does: Vec<&str> = if who.is_empty() { vec!["browsing"] } else { hobbies::cats(&hobbies::known(&who.iter().map(|s| s.to_string()).collect::<Vec<_>>())) };
            // half a year of it, an hour or two of each a day
            for day in 0..200 {
                p.p.today = String::new();
                p.p.active_days = vec![(Local::now().date_naive() - CDuration::days(1)).format("%Y-%m-%d").to_string()];
                p.roll_day(&mut vec![]);
                p.last_save = Instant::now();
                for c in &does {
                    p.tick_active(c, 5400);
                }
                // (what events count, without saving to disk each time)
                for k in ["pets", "pets", "pets", "focus", "visits", "play", "week", "ride", "climb", "throw", "dizzy", "hat"] {
                    p.bump(k, 1);
                }
                p.gain(50, &mut vec![]);
                p.set_active(ALL_PETS[day % 4]);
            }
            p.bump("night", 1);
            p.bump("early", 1);
            p.p.bond.insert("cat".into(), 5000);
            p.check(&mut vec![]);
            let snap = p.snapshot();
            let left: Vec<_> = snap.achievements.iter().filter(|a| !a.unlocked).map(|a| (&a.name, a.have, a.need)).collect();
            assert!(left.is_empty(), "{who:?} can't earn {left:?}");
            let left: Vec<_> = snap.pets.iter().filter(|a| !a.unlocked).map(|a| (&a.id, &a.how, a.have, a.need)).collect();
            assert!(left.is_empty(), "{who:?} (level {}) can't get {left:?}", snap.level);
        }
    }

    /// No two goals with the same name, and nobody is asked for something they don't do.
    #[test]
    fn goals_fit_the_person() {
        for h in hobbies::HOBBIES {
            let p = fresh(&format!("fit-{}", h.0), &[h.0]);
            let s = p.snapshot();
            let mut names: Vec<_> = s.achievements.iter().map(|a| a.name.clone()).collect();
            names.sort();
            let n = names.len();
            names.dedup();
            assert_eq!(n, names.len(), "{}: two badges share a name", h.0);
            for (other, words) in [("videos", "Edit video"), ("music", "Make music"), ("code", "Code or"), ("art", "Make art")] {
                if other != h.0 {
                    assert!(!s.achievements.iter().any(|a| a.desc.starts_with(words)), "{} is asked to: {words}", h.0);
                }
            }
        }
        let p = fresh("writer", &["writing"]);
        let s = p.snapshot();
        let say = |id: &str| s.achievements.iter().find(|a| a.id == id).map(|a| format!("{}: {}", a.name, a.desc)).unwrap();
        assert_eq!(say("edit_10h"), "Wordsmith: Write for 10 hours");
        assert_eq!(say("export_10"), "Good week: Spend 30 minutes on your hobbies on 7 different days");
        assert_eq!(s.pets.iter().find(|x| x.id == "byte").unwrap().how, "Earn “In the zone” (write for 20 hours)");
    }

    /// Changing your hobbies never takes anything away, or renames what you've earned.
    #[test]
    fn changing_hobbies_keeps_what_you_earned() {
        let mut p = fresh("switch", &["writing"]);
        p.tick_active("writing", 11 * 3600);
        p.set_hobbies(&["videos".into()]);
        p.tick_active("editing", 60);
        let s = p.snapshot();
        let a = s.achievements.iter().find(|a| a.id == "edit_10h").unwrap();
        assert!(a.unlocked && a.name == "Wordsmith");
        assert!(!s.achievements.iter().find(|a| a.id == "edit_50h").unwrap().unlocked);
    }

    #[test]
    fn makers_keep_their_goals() {
        let p = fresh("maker", &["videos", "music", "art", "code", "games"]);
        for (a, v) in ACHIEVEMENTS.iter().zip(p.snapshot().achievements) {
            assert_eq!((a.name, a.desc), (v.name.as_str(), v.desc.as_str()));
        }
    }
}
