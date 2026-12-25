//! What you're into. You pick it once (or skip it), and the goals follow: every friend, outfit and
//! color can be earned with any hobby, because the hour goals and the "finish something" goals
//! are handed out to the hobbies you have.

/// (id, the kinds of activity it covers, badge names for the first and the big goal, "… for 10 hours")
type Hobby = (&'static str, &'static [&'static str], &'static str, &'static str, &'static str);
pub const HOBBIES: &[Hobby] = &[
    ("videos", &["editing"], "Editor brain", "Final cut", "Edit video"),
    ("music", &["music"], "Beat maker", "Platinum record", "Make music"),
    ("art", &["design"], "Color wizard", "Pixel perfect", "Make art or designs"),
    ("code", &["coding"], "Game dev grind", "It compiles", "Code or build games"),
    ("games", &["gaming"], "Player one", "Final boss", "Play games"),
    ("writing", &["writing"], "Wordsmith", "Bestseller", "Write"),
    ("school", &["learning", "writing", "reading", "office"], "Study buddy", "Honor roll", "Study"),
    ("work", &["office", "writing", "chatting"], "Desk hero", "Corner office", "Get work done"),
    ("reading", &["reading"], "Bookworm", "Living library", "Read"),
    ("shows", &["watching"], "Movie night", "Film critic", "Watch shows and movies"),
];

/// The eight hour goals: (badge, the hobby it was made for, its hours, big one?)
const SLOTS: [(&str, &str, u64, bool); 8] = [
    ("edit_10h", "videos", 10, false),
    ("music_10h", "music", 10, false),
    ("code_10h", "code", 10, false),
    ("design_5h", "art", 5, false),
    ("edit_50h", "videos", 50, true),
    ("music_100h", "music", 100, true),
    ("code_50h", "code", 50, true),
    ("design_25h", "art", 25, true),
];
const SPARE: [&str; 4] = ["Warming up", "In the zone", "Second nature", "On fire"];
const SPARE_BIG: [&str; 4] = ["Devoted", "Expert", "Master", "Living legend"];

/// What an hour goal asks of you.
#[derive(Clone, PartialEq, Debug)]
pub struct Goal {
    pub name: String,
    pub desc: String,
    pub cats: Vec<&'static str>,
    pub secs: u64,
}

fn find(id: &str) -> Option<&'static Hobby> {
    HOBBIES.iter().find(|h| h.0 == id)
}
/// only the ones we know, each once, in the order picked
pub fn known(picked: &[String]) -> Vec<&'static str> {
    let mut out: Vec<&'static str> = vec![];
    for h in picked.iter().filter_map(|p| find(p)) {
        if !out.contains(&h.0) {
            out.push(h.0);
        }
    }
    out
}
/// Every kind of activity your hobbies cover. Empty: you didn't pick any, so everything counts.
pub fn cats(picked: &[&'static str]) -> Vec<&'static str> {
    let mut out = vec![];
    for c in picked.iter().filter_map(|p| find(p)).flat_map(|h| h.1) {
        if !out.contains(c) {
            out.push(*c);
        }
    }
    out
}

/// What this badge asks of someone with these hobbies (None: it isn't an hour goal).
/// A badge made for one of your hobbies stays what it is. The others go to your other hobbies, in
/// the order you picked them, and any left over ask for a bit more of whatever you like doing.
pub fn goal(ach: &str, picked: &[&'static str]) -> Option<Goal> {
    let big = SLOTS.iter().find(|s| s.0 == ach)?.3;
    let mut others = picked.iter().filter(|p| !SLOTS.iter().any(|s| s.1 == **p));
    let mut spare = 0usize;
    for (id, made_for, hours, _) in SLOTS.iter().filter(|s| s.3 == big) {
        let g = if let Some(h) = picked.contains(made_for).then(|| find(made_for)).flatten() {
            hobby_goal(h, *hours, big)
        } else if let Some(h) = others.next().and_then(|p| find(p)) {
            hobby_goal(h, if big { 50 } else { 10 }, big)
        } else {
            let any = picked.is_empty();
            // (all your time counts when you didn't pick a hobby, so it goes faster)
            let hours = (if big { [60, 75, 90, 100] } else { [15, 20, 25, 30] })[spare] * if any { 2 } else { 1 };
            let what = match picked {
                [] => format!("Spend {hours} hours with Desk Pet"),
                [one] => find(one).map(|h| format!("{} for {hours} hours", h.4)).unwrap_or_default(),
                _ => format!("Spend {hours} hours on your hobbies"),
            };
            spare += 1;
            Goal { name: (if big { SPARE_BIG } else { SPARE })[spare - 1].into(), desc: what, cats: cats(picked), secs: hours * 3600 }
        };
        if *id == ach {
            return Some(g);
        }
    }
    None
}
fn hobby_goal(h: &Hobby, hours: u64, big: bool) -> Goal {
    Goal { name: (if big { h.3 } else { h.2 }).into(), desc: format!("{} for {hours} hours", h.4), cats: h.1.to_vec(), secs: hours * 3600 }
}

/// Do these hobbies leave files behind? (a song, a video, a picture)
pub fn makes_files(picked: &[&'static str]) -> bool {
    picked.iter().any(|p| matches!(*p, "videos" | "music" | "art"))
}

/// Said in a sentence, for the AI recap.
pub fn in_words(picked: &[&'static str]) -> String {
    let l: Vec<&str> = picked
        .iter()
        .map(|p| match *p {
            "videos" => "making videos",
            "music" => "making music",
            "art" => "art and design",
            "code" => "coding and making games",
            "games" => "playing games",
            "writing" => "writing",
            "school" => "studying",
            "work" => "office work",
            "reading" => "reading",
            _ => "shows and movies",
        })
        .collect();
    l.join(", ")
}
