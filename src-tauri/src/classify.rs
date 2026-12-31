//! Turns raw app names + window titles into something human:
//! a category ("editing", "music"...) and a project name ("MyVideo", "Pong").

use std::path::Path;

/// Get a clean app name from the process path.
/// macOS: ".../Adobe Premiere Pro 2025.app/Contents/MacOS/..." -> "Adobe Premiere Pro 2025"
/// Windows: "C:\...\FL64.exe" -> "FL64"
pub fn app_name_from_path(path: &Path) -> String {
    for comp in path.components() {
        let s = comp.as_os_str().to_string_lossy();
        if let Some(stripped) = s.strip_suffix(".app") {
            return stripped.to_string();
        }
    }
    path.file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "Unknown".into())
}

/// Friendlier display names for common apps.
pub fn pretty_app(app: &str) -> String {
    let l = app.to_lowercase();
    let map: &[(&str, &str)] = &[
        ("premiere", "Premiere Pro"),
        ("after effects", "After Effects"),
        ("afterfx", "After Effects"),
        ("audition", "Audition"),
        ("photoshop", "Photoshop"),
        ("illustrator", "Illustrator"),
        ("fl64", "FL Studio"),
        ("ableton", "Ableton"),
        ("logic pro", "Logic Pro"),
        ("garageband", "GarageBand"),
        ("final cut", "Final Cut Pro"),
        ("lightroom", "Lightroom"),
        ("media encoder", "Media Encoder"),
        ("bitwig", "Bitwig"),
        ("fl studio", "FL Studio"),
        ("godot", "Godot"),
        ("code", "VS Code"),
        ("chrome", "Chrome"),
        ("msedge", "Edge"),
        ("firefox", "Firefox"),
        ("davinci", "DaVinci Resolve"),
        ("resolve", "DaVinci Resolve"),
        ("obs64", "OBS"),
        ("gamemaker", "GameMaker"),
        ("clipstudio", "Clip Studio Paint"),
        ("devenv", "Visual Studio"),
        ("iina", "IINA"),
        ("vlc", "VLC"),
        ("quicktime", "QuickTime Player"),
        ("infuse", "Infuse"),
        ("plex", "Plex"),
        ("mpv", "mpv"),
        ("movist", "Movist"),
        ("elmedia", "Elmedia"),
        ("spotify", "Spotify"),
        ("tidal", "TIDAL"),
        ("soundcloud", "SoundCloud"),
        ("audible", "Audible"),
        ("deezer", "Deezer"),
        ("kindle", "Kindle"),
        ("netflix", "Netflix"),
        ("disney+", "Disney+"),
        ("prime video", "Prime Video"),
        ("hulu", "Hulu"),
        ("crunchyroll", "Crunchyroll"),
    ];
    for (needle, nice) in map {
        if *needle == "code" {
            if l == "code" || l == "visual studio code" {
                return nice.to_string();
            }
            continue;
        }
        if l.contains(needle) {
            return nice.to_string();
        }
    }
    app.to_string()
}

pub fn is_terminal(app: &str) -> bool {
    let l = app.to_lowercase();
    ["terminal", "iterm", "warp", "alacritty", "kitty", "wezterm", "ghostty", "hyper", "powershell", "cmd", "windowsterminal"]
        .iter()
        .any(|t| l == *t || l.starts_with(t) || l.contains(&format!("{t} ")))
}

/// Does the app name mention this? Short names ("arc", "edge", "code", "obs") must be a
/// whole word (a version number on the end is fine: "iTerm2"), so "Archive Utility"
/// isn't a browser and "Obsidian" isn't OBS.
fn mentions(l: &str, w: &str) -> bool {
    if w.len() > 5 || w.contains(' ') {
        l.contains(w)
    } else {
        l.split(|c: char| !c.is_alphanumeric())
            .any(|p| p.strip_prefix(w).map_or(false, |rest| rest.chars().all(|c| c.is_ascii_digit())))
    }
}

/// Claude, ChatGPT…: chatting by default, but the tracker counts them as coding
/// while you're also in your editor or terminal.
pub fn is_ai_assistant(app: &str) -> bool {
    let l = app.to_lowercase();
    mentions(&l, "claude") || mentions(&l, "chatgpt")
}

/// AI coding helpers whose window title never names the project.
pub fn is_code_helper(app: &str) -> bool {
    let l = app.to_lowercase();
    is_ai_assistant(app) || mentions(&l, "opencode") || mentions(&l, "codex")
}

const LEARNING: &[&str] = &[
    "anki", "duolingo", "quizlet", "khan academy", "brilliant", "babbel", "busuu", "geogebra", "zotero", "mendeley", "moodle",
    "blackboard", "wolfram", "mathematica", "remnote", "coursera", "udemy",
];
const OFFICE: &[&str] = &[
    "excel", "numbers", "powerpoint", "keynote", "calendar", "fantastical", "reminders", "things", "todoist", "ticktick", "omnifocus",
    "trello", "asana", "jira", "clickup", "airtable", "quickbooks", "salesforce", "tableau", "power bi", "microsoft project", "libreoffice",
    "openoffice",
];
/// apps where a window is a document you're writing
const DOCUMENTS: &[&str] = &["word", "winword", "pages", "scrivener", "ulysses", "ia writer", "final draft", "typora", "textedit"];
/// and the ones for notes, which are nobody's business: their titles are never kept
const NOTES: &[&str] = &["notes", "obsidian", "notion", "bear", "onenote", "evernote", "craft", "logseq", "joplin", "simplenote", "goodnotes", "notability", "day one"];

/// Sites that are really an app: what you're doing there, from the tab's title. Only when the
/// site signs its name ("My essay - Google Docs"), never because a page mentions it.
pub fn web_category(title: &str) -> Option<&'static str> {
    let l = title.to_lowercase();
    let parts: Vec<&str> = l.split(|c| c == '|' || c == '—' || c == '–' || c == '•' || c == '·').flat_map(|p| p.split(" - ")).map(|p| p.trim()).collect();
    if parts.iter().any(|p| p.ends_with(" search") || *p == "youtube" || *p == "reddit") {
        return None;
    }
    parts.iter().find_map(|p| match *p {
        "google docs" | "overleaf" | "online latex editor overleaf" | "notion" | "word" | "microsoft word online" | "substack" | "medium" => Some("writing"),
        "google sheets" | "google slides" | "google calendar" | "google forms" | "airtable" | "trello" | "asana" | "jira" | "clickup" | "excel" | "powerpoint" => {
            Some("office")
        }
        "duolingo" | "khan academy" | "quizlet" | "coursera" | "udemy" | "brilliant" | "google classroom" | "edx" | "codecademy" => Some("learning"),
        "figma" | "canva" | "photopea" | "tinkercad" | "pixlr" | "adobe express" => Some("design"),
        "github" | "gitlab" | "replit" | "codepen" | "codesandbox" | "stackblitz" => Some("coding"),
        "bandlab" | "soundtrap" | "chrome music lab" => Some("music"),
        "chess.com" | "lichess.org" | "roblox" | "poki" | "coolmath games" => Some("gaming"),
        "wattpad" | "archive of our own" | "goodreads" | "kindle" | "kindle cloud reader" | "webtoon" | "royal road" => Some("reading"),
        _ => None,
    })
}

pub fn category(app: &str) -> &'static str {
    let l = app.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| mentions(&l, w));
    if has(&[
        "premiere",
        "final cut",
        "davinci",
        "resolve",
        "after effects",
        "afterfx",
        "capcut",
        "imovie",
        "media encoder",
        "handbrake",
        "obs",
        "obs64",
        "filmora",
        "vegas",
        "camtasia",
        "screenflow",
        "descript",
        "shotcut",
        "kdenlive",
        "streamlabs",
        "clipchamp",
    ]) {
        "editing"
    } else if has(&[
        "fl studio",
        "fl64",
        "logic",
        "ableton",
        "garageband",
        "kontakt",
        "reaper",
        "bitwig",
        "audacity",
        "studio one",
        "pro tools",
        "serato",
        "rekordbox",
        "audition",
        "cubase",
        "maschine",
        "minimeters",
        "mbox",
        "melodyne",
        "izotope",
        "splice",
        "loopcloud",
        "renoise",
        "bandlab",
        "nuendo",
        "ardour",
        "vcv rack",
        "musescore",
        "sibelius",
        "dorico",
        "guitar pro",
        "traktor",
        "djay",
        "virtualdj",
    ]) {
        "music"
    } else if has(&[
        "photoshop",
        "illustrator",
        "figma",
        "canva",
        "affinity",
        "pixelmator",
        "lightroom",
        "gimp",
        "krita",
        "procreate",
        "blender",
        "aseprite",
        "clip studio",
        "clipstudio",
        "paintdotnet",
        "substance",
        "cinema 4d",
        "zbrush",
        "houdini",
        "maya",
        "sketchup",
        "autocad",
        "fusion 360",
        "autodesk fusion",
        "solidworks",
        "freecad",
        "rhinoceros",
        "revit",
        "capture one",
        "darktable",
        "inkscape",
        "photomator",
        "coreldraw",
        "bambu studio",
        "prusaslicer",
    ]) {
        "design"
    } else if has(&[
        "godot",
        "unity",
        "unreal",
        "code",
        "xcode",
        "terminal",
        "iterm",
        "warp",
        "cursor",
        "zed",
        "android studio",
        "intellij",
        "pycharm",
        "webstorm",
        "sublime",
        "gamemaker",
        "visual studio",
        "devenv",
        "opencode",
        "codex",
        "github desktop",
        "sourcetree",
        "gitkraken",
        "windsurf",
        "nova",
        "bbedit",
        "rider",
        "clion",
        "goland",
        "neovide",
        "macvim",
        "emacs",
        "postman",
        "tableplus",
    ]) {
        "coding"
    } else if has(&[
        "steam",
        "steamwebhelper",
        "retroarch",
        "minecraft",
        "roblox",
        "parsec",
        "league",
        "epic games",
        "battle.net",
        "openemu",
        "geforce now",
        "stardew",
        "terraria",
        "the sims",
        "fortnite",
        "valorant",
        "genshin",
    ]) {
        "gaming"
    } else if has(LEARNING) {
        "learning"
    } else if has(OFFICE) {
        "office"
    } else if has(DOCUMENTS) || has(NOTES) {
        "writing"
    } else if has(&["spotify", "music", "evermusic", "vox", "tidal", "soundcloud", "podcasts", "audible", "deezer", "qobuz", "eko"]) {
        // listening, not making
        "listening"
    } else if has(&[
        "iina",
        "vlc",
        "quicktime",
        "infuse",
        "plex",
        "mpv",
        "movist",
        "elmedia",
        "kmplayer",
        "potplayer",
        "netflix",
        "prime video",
        "disney+",
        "hulu",
        "hbo max",
        "paramount+",
        "peacock",
        "crunchyroll",
        "apple tv",
        "youtube",
        "twitch",
    ]) {
        // watching, not making
        "watching"
    } else if has(&["kindle", "books", "calibre", "adobe reader", "acrobat", "foxit", "reeder", "netnewswire", "instapaper", "readwise", "kobo", "news"]) {
        "reading"
    } else if has(&[
        "claude", "chatgpt", "discord", "messages", "slack", "whatsapp", "telegram", "mail", "outlook", "zoom", "teams",
        "facetime",
    ]) {
        "chatting"
    } else if has(&[
        "safari", "chrome", "firefox", "arc", "edge", "msedge", "brave", "opera",
    ]) {
        "browsing"
    } else {
        "other"
    }
}

/// What an app calls itself in its own Info.plist, for the ones we don't know by name. Only the
/// kinds that are clear: "music" or "video" could be making or just playing.
#[cfg(target_os = "macos")]
pub fn says_it_is(path: &Path) -> Option<&'static str> {
    let app = path.ancestors().find(|p| p.extension().map_or(false, |e| e == "app"))?;
    let out = std::process::Command::new("/usr/bin/plutil")
        .args(["-extract", "LSApplicationCategoryType", "raw", "-o", "-"])
        .arg(app.join("Contents/Info.plist"))
        .output()
        .ok()?;
    kind_of(String::from_utf8_lossy(&out.stdout).trim())
}
#[cfg(not(target_os = "macos"))]
pub fn says_it_is(_: &Path) -> Option<&'static str> {
    None
}
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn kind_of(uti: &str) -> Option<&'static str> {
    let k = uti.strip_prefix("public.app-category.")?;
    match k {
        "graphics-design" | "photography" => Some("design"),
        "education" => Some("learning"),
        "business" | "finance" => Some("office"),
        "news" => Some("reading"),
        "books" => Some("reading"),
        "social-networking" => Some("chatting"),
        _ if k.ends_with("games") => Some("gaming"),
        _ => None,
    }
}

/// macOS helpers that pop up for a second (the lock screen, password prompts,
/// permission dialogs, notification alerts): never what you're "doing".
pub fn is_system_noise(app: &str) -> bool {
    const NOISE: &[&str] = &[
        "loginwindow",
        "securityagent",
        "usernotificationcenter",
        "universalaccessauthwarn",
        "coreservicesuiagent",
        "screensaverengine",
        "systemuiserver",
        "controlcenter",
        "notificationcenter",
        "dock",
        "windowmanager",
        "screencaptureui",
        "coreautha",
        "talagent",
        "spotlight",
        "authenticationservicesagent",
        "installer",
        "softwareupdatenotificationmanager",
    ];
    let l = app.trim().to_lowercase().replace(' ', "");
    NOISE.contains(&l.as_str())
}

/// Dialogs, plugin windows and pop-ups ("Export Audio...", "Save", "Pro-Q 4/Vocals",
/// "Please Confirm..."): a window your project opened, not a project of its own.
/// The tracker keeps counting that time toward the project you were in.
pub fn side_window(app: &str, title: &str) -> bool {
    side_window_in(app, title, true)
}

/// `whole_title`: a live window title (vs. a project name saved earlier, which
/// no longer has the " - Ableton Live 12" part on the end).
fn side_window_in(app: &str, title: &str, whole_title: bool) -> bool {
    let t = title.trim().trim_start_matches('*').trim();
    if t.is_empty() {
        return false;
    }
    let l = t.to_lowercase();
    let la = app.to_lowercase();
    if l.ends_with("...") || l.ends_with('…') || l.ends_with('?') {
        return true;
    }
    let has_sep = t.contains(" - ") || t.contains(" — ") || t.contains(" – ");
    if !has_sep {
        const EXACT: &[&str] = &[
            "save", "save as", "open", "export", "import", "settings", "preferences", "options", "menu", "about",
            "print", "confirm", "warning", "error", "alert", "info", "information", "untitled", "new", "loading",
            "browser", "mixer", "plug-ins", "plugins", "plugin", "piano roll", "channel rack", "playlist",
            "export audio/video", "render", "render queue", "project settings", "editor settings", "find",
            "replace", "dialog", "audio settings", "midi settings", "output", "debugger", "inspector", "console",
            "library", "track fx editor", "clip fx editor", "untitled project", "untitled set", "new project", "welcome", "start", "home", "progress",
        ];
        if EXACT.contains(&l.as_str()) {
            return true;
        }
        const PREFIX: &[&str] = &[
            "export ", "render ", "encoding ", "preferences", "settings", "save ", "import ", "bounce ", "please ", "warning",
            "error", "confirm", "loading", "untitled", "new ", "open ", "choose ", "select ",
        ];
        if PREFIX.iter().any(|p| l.starts_with(p)) {
            return true;
        }
    }
    if la.contains("photoshop") && !t.contains('.') || la.contains("photoshop") && l.starts_with("camera raw") {
        // adjustment and layer-style windows: "Curves 5", "Layer Style", "Normal 2"
        const PS: &[&str] = &[
            "curves", "levels", "normal", "layer style", "missing profile", "camera raw", "glow", "outer glow", "inner glow", "drop shadow",
            "hue/saturation", "color balance", "brightness/contrast", "vibrance", "exposure", "gradient map", "color picker", "canvas size",
            "image size", "before & after", "gaussian blur", "motion blur", "liquify", "neural filters", "new layer", "new document", "export as",
        ];
        let base = l.trim_end_matches(|c: char| c.is_ascii_digit() || c == '.' || c == ' ');
        if PS.contains(&base) {
            return true;
        }
    }
    if la.contains("steam") && (l == "steam" || l.starts_with("sign in")) {
        return true;
    }
    if category(app) == "music" {
        // a plugin on a track: "Pro-Q 4/15-Cymatics", "ValhallaVintageVerb/Vox Sides"
        if !has_sep && t.contains('/') {
            return true;
        }
        // Ableton's main window always says "Ableton Live"; anything else is a plugin
        // window, a meter, a dialog...
        // (on a Mac it may only say "MySet [MySet Project]")
        if whole_title && la.contains("ableton") && !l.contains("ableton") && !l.ends_with(" project]") {
            return true;
        }
        // FL Studio's main window has "FL Studio" (or the .flp) in it
        if whole_title && (la.contains("fl studio") || la.contains("fl64")) && !l.contains("fl studio") && !l.contains(".flp") {
            return true;
        }
    }
    false
}

/// A project name as it should show in a recap. Old data might still hold a
/// dialog or plugin window ("Export Audio..."), or Godot's running game
/// ("Breakout (DEBUG)"): fix those up (or drop them) on the way out.
pub fn tidy_project(app: &str, name: &str) -> String {
    if name.is_empty() || side_window_in(app, name, false) {
        return String::new();
    }
    clean(name)
}

const PROJECT_EXTS: &[&str] = &[
    ".prproj",
    ".aep",
    ".flp",
    ".als",
    ".logicx",
    ".psd",
    ".psb",
    ".ai",
    ".drp",
    ".fcpbundle",
    ".blend",
    ".tscn",
    ".gd",
    ".godot",
    ".fig",
    ".band",
    ".rpp",
    ".kra",
    ".sesx",
    ".cpr",
    ".aseprite",
    ".yyp",
    ".c4d",
    ".png",
    ".jpg",
    ".mp4",
    ".mov",
    ".docx",
    ".doc",
    ".pages",
    ".scriv",
    ".rtf",
    ".txt",
    ".md",
    ".xlsx",
    ".numbers",
    ".pptx",
    ".key",
    ".fdx",
];

/// Best guess at the "project" from a window title.
pub fn project(app: &str, title: &str) -> String {
    let title = title.trim().trim_start_matches('*').trim();
    let title = title.strip_suffix("— Edited").unwrap_or(title).trim(); // (a Mac document with changes)
    if title.is_empty() {
        return String::new();
    }
    let cat = category(app);
    // Browsers / chat: the title is a web page or a person — not a project. Keep it private.
    if cat == "browsing"
        || cat == "chatting"
        || cat == "listening"
        || cat == "watching"
        || cat == "reading"
        || cat == "other"
        || cat == "learning"
        || cat == "writing" && NOTES.iter().any(|w| mentions(&app.to_lowercase(), w))
        || cat == "office" && !["excel", "numbers", "powerpoint", "keynote"].iter().any(|w| mentions(&app.to_lowercase(), w))
    {
        return String::new();
    }
    if side_window(app, title) {
        return String::new();
    }
    let lower_app = app.to_lowercase();
    // Terminals put the running command in the title ("rustc ◂ build.sh") — not a project.
    if [
        "terminal",
        "iterm",
        "warp",
        "alacritty",
        "kitty",
        "wezterm",
        "ghostty",
        "hyper",
        "powershell",
        "cmd",
        "windowsterminal",
    ]
    .iter()
    .any(|t| lower_app.contains(t))
    {
        return String::new();
    }

    // OBS: "OBS 30.2 - Profile: Untitled - Scenes: Untitled" — settings, not a project.
    if mentions(&lower_app, "obs") || mentions(&lower_app, "obs64") {
        return String::new();
    }

    // Godot: "scene.tscn - Pong - Godot Engine"  or  "Pong - Godot Engine"
    if lower_app.contains("godot") || title.contains("Godot Engine") {
        let parts: Vec<&str> = title.split(" - ").map(|s| s.trim()).collect();
        if let Some(pos) = parts.iter().position(|p| p.starts_with("Godot")) {
            if pos >= 1 {
                return clean(parts[pos - 1]);
            }
        }
    }

    // Unity: "Scene - Project - Windows, Mac, Linux - Unity 2022.3.10f1 <Metal>" (2020–2022),
    // "Project - Scene - … - Unity 6 (6000.0.23f1) <DX11>" (Unity 6), or
    // "Unity 2019.4.1f1 Personal - Scene.unity - Project - PC, Mac & Linux Standalone <DX11>"
    if mentions(&lower_app, "unity") {
        let parts: Vec<&str> = title.split(" - ").map(|s| s.trim()).collect();
        if let Some(u) = parts.iter().position(|p| p.starts_with("Unity ")) {
            let v = parts[u];
            let unity6 = v.starts_with("Unity 6") || v.contains("(6000") || v.starts_with("Unity 2023");
            let pick = if u == 0 {
                parts.len().checked_sub(2).filter(|&i| i > 0)
            } else if unity6 {
                Some(0)
            } else {
                u.checked_sub(2)
            };
            if let Some(i) = pick {
                return clean(parts[i]);
            }
        }
    }

    // VS Code / Cursor: "file.rs — folder — Visual Studio Code", or just "folder — Visual Studio Code"
    if title.contains(" — ") {
        let parts: Vec<&str> = title.split(" — ").map(|s| s.trim()).collect();
        if parts.len() >= 3 {
            return clean(parts[parts.len() - 2]);
        }
        if parts.len() == 2 && parts[1].to_lowercase().contains(&lower_app) && !looks_like_file(parts[0]) {
            return clean(parts[0]);
        }
    }

    // Any token that looks like a project file -> its name without extension
    // (searched in the title itself: a lowercased copy can be longer, and cutting there crashes)
    for ext in PROJECT_EXTS {
        if let Some(idx) = find_ci(title, ext) {
            let before = &title[..idx];
            // walk back to the start of the file name (stop at path separators / separators)
            let start = before
                .rfind(|c: char| c == '/' || c == '\\' || c == '[' || c == '(' || c == '"')
                .map(|i| i + 1)
                .unwrap_or(0);
            let mut name = before[start..].trim().to_string();
            // titles like "Adobe Premiere Pro 2025 - MyVid" -> strip leading app part
            if let Some(i) = name.rfind(" - ") {
                name = name[i + 3..].to_string();
            }
            let n = clean(&name);
            if !n.is_empty() {
                return n;
            }
        }
    }

    // "Something - App"  or  "App - Something"
    let parts: Vec<&str> = title
        .split(" - ")
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect();
    if parts.len() >= 2 {
        let app_word = lower_app
            .split_whitespace()
            .next()
            .unwrap_or("")
            .to_string();
        // "FL Studio 2024 - beat" → the app comes first; "flip beat - FL Studio 2024" → it doesn't
        let first = parts[0].to_lowercase();
        let first_is_app = first.contains(&lower_app)
            || (!app_word.is_empty() && first.split_whitespace().next() == Some(app_word.as_str()));
        let pick = if first_is_app {
            parts[parts.len() - 1]
        } else {
            parts[0]
        };
        return clean(pick);
    }
    // Single title that isn't just the app name
    if !title.to_lowercase().contains(&lower_app) && title.len() <= 60 {
        return clean(title);
    }
    String::new()
}

fn looks_like_file(s: &str) -> bool {
    s.rsplit_once('.').map_or(false, |(name, ext)| {
        !name.is_empty() && (1..=5).contains(&ext.len()) && ext.chars().all(|c| c.is_ascii_alphanumeric())
    })
}

fn clean(s: &str) -> String {
    let s = s
        .trim()
        .trim_matches(|c| c == '*' || c == '•' || c == '●' || c == '"')
        .trim();
    let s = s.split(" @ ").next().unwrap_or(s); // Photoshop "thumb.psd @ 66%"
    let s = match s.rfind(" [") {
        Some(i) if i > 0 && s.ends_with(']') => s[..i].trim(), // Ableton "MySet [MySet Project]"
        _ => s,
    };
    // Godot's running game window: "Breakout (DEBUG)" is still Breakout
    let s = s.strip_suffix("(DEBUG)").map(|x| x.trim()).unwrap_or(s);
    let mut out: String = s.chars().take(48).collect();
    if out.eq_ignore_ascii_case("untitled") {
        out.clear();
    }
    out
}

// ---------------------------------------------------------------- live screen context
// Little things the pet can notice from the front window's title. Nothing here
// is stored; it's only used in the moment ("you just saved", "you're in a call").

/// The file you're working on, if the title shows one ("main.rs — pong — VS Code" → "main.rs").
pub fn file_in_title(title: &str) -> String {
    for part in title.split(|c| c == '—' || c == '–' || c == '|').flat_map(|p| p.split(" - ")) {
        let c = clean(part);
        if looks_like_file(&c) && !c.contains('/') && !c.contains("://") && c.len() <= 40 {
            return c;
        }
    }
    String::new()
}

/// Unsaved changes, going by the usual title markers: "● file" (VS Code),
/// "*file" or "file *" (many editors, Photoshop), "— Edited" (Mac apps).
pub fn title_edited(title: &str) -> bool {
    let t = title.trim();
    t.starts_with('●') || t.starts_with('•') || t.starts_with('*') || t.ends_with(" *") || t.ends_with('*') && t.contains(" @ ")
        || t.contains("— Edited") || t.contains("- Edited") || t.contains("(Edited)")
}

/// In a call or meeting right now? (Only a yes/no ever leaves this function.)
pub fn in_call(app: &str, title: &str) -> bool {
    let a = app.to_lowercase();
    let t = title.to_lowercase();
    if a.contains("zoom") && !t.is_empty() && !t.contains("zoom workplace") && t != "zoom" { return true; }
    if a.contains("facetime") && !t.is_empty() && t != "facetime" { return true; }
    if (a.contains("teams") || a.contains("webex")) && (t.contains("meeting") || t.contains("call")) { return true; }
    if a.contains("slack") && t.contains("huddle") { return true; }
    if a.contains("discord") && (t.contains("voice") || t.contains("stage")) { return true; }
    // a meeting tab in the browser
    t.starts_with("meet - ") || t.contains("google meet") || t.contains("| microsoft teams") && t.contains("meeting")
}

/// What Spotify is playing, when it's the front window ("Song • Artist" / "Artist - Song").
pub fn spotify_song(app: &str, title: &str) -> String {
    if !app.to_lowercase().contains("spotify") { return String::new(); }
    let t = title.trim();
    let l = t.to_lowercase();
    if t.is_empty() || l.starts_with("spotify") { return String::new(); } // paused / home screen
    t.chars().take(60).collect()
}

// ---------------------------------------------------------------- media
// What's playing, not just which app is open. This is all in-memory: a title is
// read from the front window, cleaned up for the pet, and never stored.

#[derive(Clone, Debug, Default, PartialEq, serde::Serialize)]
pub struct Media {
    /// movie | episode | video | clip | stream | song | podcast
    pub kind: String,
    /// what a person would call it ("Dune Part Two", "Andor")
    pub title: String,
    /// for episodes: the show name
    pub show: String,
    /// for songs: the artist
    pub artist: String,
    pub year: u32,
    pub season: u32,
    pub episode: u32,
}

pub fn is_video_app(app: &str) -> bool {
    let l = app.to_lowercase();
    [
        "iina", "vlc", "quicktime", "infuse", "plex", "mpv", "movist", "elmedia", "kmplayer",
        "potplayer", "netflix", "prime video", "disney+", "hulu", "hbo max", "paramount+",
        "peacock", "crunchyroll", "apple tv", "youtube", "twitch",
    ]
    .iter()
    .any(|w| mentions(&l, w))
}

pub fn is_audio_app(app: &str) -> bool {
    let l = app.to_lowercase();
    ["spotify", "music", "tidal", "soundcloud", "podcasts", "audible", "deezer", "qobuz", "eko"]
        .iter()
        .any(|w| mentions(&l, w))
}

/// The kind of moment this is: what the pet should assume you're doing.
pub fn scene(category: &str, media: Option<&Media>, in_call: bool) -> &'static str {
    if in_call {
        return "meeting";
    }
    match category {
        "editing" | "music" | "design" | "coding" | "writing" | "office" | "learning" => "work",
        "watching" => "watching",
        "listening" => "listening",
        "gaming" => "gaming",
        "reading" => "reading",
        "browsing" | "chatting" | "other" => match media.map(|m| m.kind.as_str()) {
            Some("movie") | Some("episode") | Some("video") | Some("clip") | Some("stream") => "watching",
            Some("song") | Some("podcast") => "listening",
            _ => match category {
                "browsing" => "browsing",
                "chatting" => "chatting",
                _ => "other",
            },
        },
        _ => "other",
    }
}

#[cfg(test)]
pub fn is_leisure(scene: &str) -> bool {
    matches!(scene, "watching" | "listening" | "gaming" | "reading" | "browsing" | "chatting")
}

fn is_app_or_site(s: &str) -> bool {
    let l = s.trim().to_lowercase();
    if l.is_empty() {
        return false;
    }
    [
        "iina", "vlc", "quicktime", "infuse", "plex", "mpv", "movist", "elmedia", "netflix",
        "youtube", "twitch", "disney+", "prime video", "hulu", "hbo max", "paramount+", "peacock",
        "crunchyroll", "apple tv", "spotify", "music", "tidal", "soundcloud", "podcasts",
        "audible", "deezer", "qobuz", "eko", "google chrome", "chrome", "safari", "firefox", "arc",
        "microsoft edge", "brave", "opera",
    ]
    .iter()
    .any(|w| {
        if l == *w {
            return true;
        }
        // "Spotify Premium", "Apple TV+", "Google Chrome Helper": an app name plus
        // a suffix. Not "Brave.2012" or "The Music Man" — those are real titles.
        match l.strip_prefix(w) {
            Some(rest) => rest.starts_with(' ') || rest.starts_with('+'),
            None => false,
        }
    })
}

fn strip_title_tail(raw: &str) -> String {
    let mut s = raw.trim().to_string();
    loop {
        let mut changed = false;
        for sep in [" | ", " — ", " – ", " - "] {
            if let Some((a, b)) = s.rsplit_once(sep) {
                if is_app_or_site(b) {
                    s = a.trim().to_string();
                    changed = true;
                    break;
                }
            }
        }
        if !changed {
            break;
        }
    }
    // trailing "(IINA)" / "[IINA]"
    if let Some(i) = s.rfind('(') {
        if s.ends_with(')') && is_app_or_site(&s[i + 1..s.len() - 1]) {
            s = s[..i].trim().to_string();
        }
    }
    if let Some(i) = s.rfind('[') {
        if s.ends_with(']') && is_app_or_site(&s[i + 1..s.len() - 1]) {
            s = s[..i].trim().to_string();
        }
    }
    s
}

fn strip_title_prefix(raw: &str) -> String {
    let mut s = raw.trim().to_string();
    loop {
        let mut changed = false;
        for sep in [" | ", " — ", " – ", " - "] {
            if let Some((a, b)) = s.split_once(sep) {
                if is_app_or_site(a) {
                    s = b.trim().to_string();
                    changed = true;
                    break;
                }
            }
        }
        if !changed {
            break;
        }
    }
    s
}

fn strip_web_noise(s: &str) -> String {
    let mut t = s.trim().to_string();
    let low = t.to_lowercase();
    for p in [
        "watch ",
        "stream ",
        "youtube: ",
        "prime video: ",
        "prime video - ",
        "netflix: ",
    ] {
        if low.starts_with(p) {
            t = t[p.len()..].trim().to_string();
            break;
        }
    }
    t
}

fn last_path_component(s: &str) -> String {
    s.rsplit(|c| c == '/' || c == '\\')
        .next()
        .unwrap_or(s)
        .trim()
        .to_string()
}

fn strip_media_ext(s: &str) -> String {
    const EXTS: &[&str] = &[
        "mkv", "mp4", "m4v", "mov", "avi", "webm", "mpg", "mpeg", "wmv", "flv", "ts", "m2ts",
        "mp3", "wav", "flac", "m4a", "aac", "ogg", "opus",
    ];
    if let Some((base, ext)) = s.rsplit_once('.') {
        if EXTS.contains(&ext.to_lowercase().as_str()) {
            return base.to_string();
        }
    }
    s.to_string()
}

fn is_technical_group(s: &str) -> bool {
    let t = s.trim().to_lowercase();
    if t.is_empty() {
        return true;
    }
    let digits: String = t.chars().filter(|c| c.is_ascii_digit()).collect();
    if digits.len() == 4 {
        if let Ok(y) = digits.parse::<u32>() {
            if (1900..=2099).contains(&y) {
                return true;
            }
        }
    }
    t.chars().all(|c| {
        c.is_ascii_digit() || matches!(c, 'p' | 'k' | 'x' | ' ' | '.' | '-' | '+' | '/' | '@' | 'h' | 'z' | 'f' | 's')
    }) || t.contains("1080")
        || t.contains("2160")
        || t.contains("720")
        || t.contains("480")
        || t.contains("web")
        || t.contains("blu")
        || t.contains("hdr")
        || t.contains("x26")
        || t.contains("h26")
        || t.contains("hevc")
        || t.contains("avc")
}

fn strip_groups(s: &str) -> String {
    let mut out = String::new();
    let mut chars = s.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '[' {
            for d in chars.by_ref() {
                if d == ']' {
                    break;
                }
            }
        } else if c == '(' {
            let mut inside = String::new();
            let mut closed = false;
            for d in chars.by_ref() {
                if d == ')' {
                    closed = true;
                    break;
                }
                inside.push(d);
            }
            if closed && !is_technical_group(&inside) {
                out.push('(');
                out.push_str(&inside);
                out.push(')');
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn collapse(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn read_num(s: &str, from: usize) -> Option<(u32, usize)> {
    let b = s.as_bytes();
    let mut i = from.min(b.len());
    while i < b.len() && !b[i].is_ascii_digit() {
        i += 1;
    }
    if i >= b.len() {
        return None;
    }
    let mut n = 0u32;
    while i < b.len() && b[i].is_ascii_digit() {
        n = n.saturating_mul(10).saturating_add((b[i] - b'0') as u32);
        i += 1;
    }
    Some((n, i))
}

fn find_ci(hay: &str, needle: &str) -> Option<usize> {
    let h = hay.as_bytes();
    let n = needle.as_bytes();
    if n.is_empty() || h.len() < n.len() {
        return None;
    }
    (0..=h.len() - n.len()).find(|&i| {
        h[i..i + n.len()]
            .iter()
            .zip(n)
            .all(|(a, b)| a.eq_ignore_ascii_case(b))
    })
}

/// Find "S02E03", "1x02", "Season 2 Episode 3", "Episode 3", or an anime-style "Show - 12".
fn parse_episode(s: &str) -> Option<(usize, usize, u32, u32)> {
    let b = s.as_bytes();

    // S02E03
    let mut i = 0;
    while i + 3 < b.len() {
        if (b[i] == b's' || b[i] == b'S') && b[i + 1].is_ascii_digit() {
            let mut j = i + 1;
            let mut season = 0u32;
            while j < b.len() && b[j].is_ascii_digit() {
                season = season.saturating_mul(10).saturating_add((b[j] - b'0') as u32);
                j += 1;
            }
            let mut k = j;
            while k < b.len() && matches!(b[k], b' ' | b'.' | b'_' | b'-') {
                k += 1;
            }
            if k < b.len()
                && (b[k] == b'e' || b[k] == b'E')
                && k + 1 < b.len()
                && b[k + 1].is_ascii_digit()
            {
                let mut l = k + 1;
                let mut ep = 0u32;
                while l < b.len() && b[l].is_ascii_digit() {
                    ep = ep.saturating_mul(10).saturating_add((b[l] - b'0') as u32);
                    l += 1;
                }
                if season <= 99 && ep <= 999 {
                    return Some((i, l, season, ep));
                }
            }
        }
        i += 1;
    }

    // 1x02 (but not 1920x1080)
    for i in 1..b.len().saturating_sub(1) {
        if (b[i] == b'x' || b[i] == b'X') && b[i - 1].is_ascii_digit() && b[i + 1].is_ascii_digit() {
            let mut start = i - 1;
            let mut season = (b[start] - b'0') as u32;
            let mut mul = 10u32;
            while start > 0 && b[start - 1].is_ascii_digit() {
                start -= 1;
                season = season.saturating_add(((b[start] - b'0') as u32).saturating_mul(mul));
                mul = mul.saturating_mul(10);
            }
            let mut end = i + 1;
            let mut ep = 0u32;
            while end < b.len() && b[end].is_ascii_digit() {
                ep = ep.saturating_mul(10).saturating_add((b[end] - b'0') as u32);
                end += 1;
            }
            if season <= 99 && ep <= 999 {
                return Some((start, end, season, ep));
            }
        }
    }

    // Season 2 Episode 3
    if let Some(p) = find_ci(s, "season ") {
        if let Some((season, d1)) = read_num(s, p + 7) {
            if let Some(ep_pos) = find_ci(&s[d1..], "episode ") {
                if let Some((ep, end)) = read_num(s, d1 + ep_pos + 8) {
                    if season <= 99 && ep <= 999 {
                        return Some((p, end, season, ep));
                    }
                }
            }
        }
    }

    // Episode 3
    if let Some(p) = find_ci(s, "episode ") {
        if let Some((ep, end)) = read_num(s, p + 8) {
            if ep <= 999 {
                return Some((p, end, 0, ep));
            }
        }
    }

    // [Group] Show - 12 (1080p)
    if s.contains('[') {
        if let Some(pos) = s.rfind(" - ") {
            let after = &s[pos + 3..];
            let ab = after.as_bytes();
            let mut end = 0;
            while end < ab.len() && ab[end].is_ascii_digit() {
                end += 1;
            }
            if (1..=3).contains(&end) {
                if let Ok(ep) = after[..end].parse::<u32>() {
                    let rest = after[end..].trim_start();
                    if rest.is_empty() || rest.starts_with('(') || rest.starts_with('[') {
                        return Some((pos, pos + 3 + end, 0, ep));
                    }
                }
            }
        }
    }

    None
}

fn is_release_tag(t: &str) -> bool {
    if t.is_empty() {
        return false;
    }
    if t.ends_with('p') {
        let n = &t[..t.len() - 1];
        if n.chars().all(|c| c.is_ascii_digit())
            && matches!(n, "360" | "480" | "576" | "720" | "1080" | "1440" | "2160" | "4320")
        {
            return true;
        }
    }
    if t.starts_with("x264-")
        || t.starts_with("x265-")
        || t.starts_with("h264-")
        || t.starts_with("h265-")
        || t.starts_with("hevc-")
    {
        return true;
    }
    matches!(
        t,
        "4k" | "8k"
            | "uhd"
            | "fhd"
            | "qhd"
            | "hd"
            | "sd"
            | "webdl"
            | "webrip"
            | "web-dl"
            | "bluray"
            | "blu-ray"
            | "brrip"
            | "bdrip"
            | "dvdrip"
            | "hdtv"
            | "hdrip"
            | "remux"
            | "hdcam"
            | "dvdscr"
            | "x264"
            | "x265"
            | "h264"
            | "h265"
            | "hevc"
            | "avc"
            | "av1"
            | "vp9"
            | "xvid"
            | "divx"
            | "10bit"
            | "8bit"
            | "hdr"
            | "hdr10"
            | "dv"
            | "sdr"
            | "aac"
            | "ac3"
            | "eac3"
            | "dd"
            | "ddp"
            | "ddp5"
            | "dts"
            | "truehd"
            | "atmos"
            | "flac"
            | "opus"
            | "mp3"
            | "proper"
            | "repack"
            | "internal"
            | "multi"
            | "dual"
            | "subs"
            | "subbed"
            | "dubbed"
            | "complete"
    )
}

fn cut_tags(s: &str) -> String {
    let toks: Vec<&str> = s.split_whitespace().collect();
    let mut cut = toks.len();
    for (i, t) in toks.iter().enumerate() {
        let tl = t.to_lowercase();
        let tl = tl.trim_matches(|c: char| c == '-' || c == ',' || c == ';' || c == '+');
        if (tl == "h" || tl == "x")
            && i + 1 < toks.len()
            && matches!(toks[i + 1], "264" | "265")
        {
            cut = i;
            break;
        }
        if (tl.starts_with("264-") || tl.starts_with("265-"))
            && i > 0
            && matches!(toks[i - 1], "h" | "x")
        {
            cut = i - 1;
            break;
        }
        if is_release_tag(tl) {
            cut = i;
            break;
        }
    }
    toks[..cut].join(" ")
}

fn title_case(s: &str) -> String {
    let small = ["a", "an", "the", "and", "or", "of", "in", "on", "at", "to", "for", "with", "from", "by"];
    s.split_whitespace()
        .enumerate()
        .map(|(i, w)| {
            let lw = w.to_lowercase();
            if i > 0 && small.contains(&lw.as_str()) {
                return lw;
            }
            let mut out = String::new();
            let mut upper = true;
            for c in w.chars() {
                if c.is_alphabetic() {
                    if upper {
                        out.extend(c.to_uppercase());
                    } else {
                        out.extend(c.to_lowercase());
                    }
                    upper = false;
                } else {
                    out.push(c);
                    upper = !c.is_alphanumeric();
                }
            }
            out
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn tidy(s: &str) -> String {
    let mut t = collapse(s);
    t = t
        .trim_matches(|c: char| {
            c == '-' || c == '–' || c == ':' || c == ',' || c == ';' || c == '|' || c == '/' || c == '.'
        })
        .to_string();
    let has_letters = t.chars().any(|c| c.is_alphabetic());
    let all_upper = t.chars().all(|c| !c.is_alphabetic() || c.is_uppercase());
    if has_letters && (all_upper || t == t.to_lowercase()) {
        t = title_case(&t);
    }
    t
}

fn split_year(s: &str) -> (String, u32) {
    let toks: Vec<&str> = s.split_whitespace().collect();
    let mut year_at = None;
    for (i, t) in toks.iter().enumerate() {
        let digits: String = t.chars().filter(|c| c.is_ascii_digit()).collect();
        if digits.len() == 4 {
            if let Ok(y) = digits.parse::<u32>() {
                if (1900..=2099).contains(&y) {
                    year_at = Some((i, y));
                }
            }
        }
    }
    if let Some((i, year)) = year_at {
        // A movie actually called "1917" or "2012" keeps its name.
        if i > 0 {
            return (toks[..i].join(" "), year);
        }
    }
    (s.to_string(), 0)
}

fn clean_release(raw: &str) -> (String, u32) {
    let s = strip_title_tail(raw);
    let s = strip_title_prefix(&s);
    let s = last_path_component(&s);
    let s = strip_media_ext(&s);
    let s = strip_groups(&s);
    let s: String = s
        .chars()
        .map(|c| if c == '.' || c == '_' { ' ' } else { c })
        .collect();
    let s = collapse(&s);
    let (s, year) = split_year(&s);
    let s = cut_tags(&s);
    (tidy(&s), year)
}

fn browser_site(title: &str) -> Option<&'static str> {
    let t = title.to_lowercase();
    if t.contains("youtube") {
        return Some("clip");
    }
    if t.contains("twitch") {
        return Some("stream");
    }
    if [
        "netflix",
        "disney+",
        "prime video",
        "hulu",
        "hbo max",
        "paramount+",
        "peacock",
        "crunchyroll",
        "plex",
        "apple tv",
        "vimeo",
    ]
    .iter()
    .any(|s| t.contains(s))
    {
        return Some("video");
    }
    None
}

/// The native app itself tells us the kind when it isn't a plain video player.
fn native_site(app: &str) -> Option<&'static str> {
    let a = app.to_lowercase();
    if a.contains("youtube") {
        return Some("clip");
    }
    if a.contains("twitch") {
        return Some("stream");
    }
    if [
        "netflix",
        "disney+",
        "prime video",
        "hulu",
        "hbo max",
        "paramount+",
        "peacock",
        "crunchyroll",
        "plex",
        "apple tv",
        "vimeo",
    ]
    .iter()
    .any(|s| a.contains(s))
    {
        return Some("video");
    }
    None
}

fn split_music(s: &str) -> (String, String) {
    for sep in [" • ", " — ", " – ", " - "] {
        if let Some((a, b)) = s.split_once(sep) {
            return (a.trim().to_string(), b.trim().to_string());
        }
    }
    (s.trim().to_string(), String::new())
}

/// What's playing in this app, if it's a media app (or a browser showing a known
/// video site). Returns None when there's nothing useful to say, so the pet
/// can fall back to generic lines instead of making something up.
pub fn media(app: &str, title: &str) -> Option<Media> {
    let a = app.to_lowercase();
    let raw_title = title.trim();
    if raw_title.is_empty() {
        return None;
    }
    let audio = is_audio_app(&a);
    let video = is_video_app(&a);
    let site = if category(app) == "browsing" {
        browser_site(raw_title)
    } else {
        native_site(&a)
    };
    if !audio && !video && site.is_none() {
        return None;
    }

    let raw = strip_title_tail(raw_title);
    let raw = strip_title_prefix(&raw);
    let raw = last_path_component(&raw);
    let raw = strip_media_ext(&raw);
    let raw = raw.trim().to_string();
    if raw.is_empty() || is_app_or_site(&raw) {
        return None;
    }

    if audio {
        let low = raw.to_lowercase();
        if low == "spotify"
            || low.starts_with("spotify premium")
            || low == "music"
            || low == "tidal"
            || low == "soundcloud"
        {
            return None;
        }
        let (song, artist) = split_music(&raw);
        let song = tidy(&song);
        if song.is_empty() {
            return None;
        }
        let kind = if a.contains("podcast") || a.contains("audible") {
            "podcast"
        } else {
            "song"
        };
        return Some(Media {
            kind: kind.into(),
            title: song,
            artist: tidy(&artist),
            ..Default::default()
        });
    }

    let raw = strip_web_noise(&raw);
    if let Some((start, end, season, ep)) = parse_episode(&raw) {
        let show = clean_release(&raw[..start]).0;
        let show = if show.is_empty() {
            clean_release(&raw).0
        } else {
            show
        };
        let ep_title = clean_release(&raw[end..]).0;
        // after "S03E01" comes the episode title, or just the year / release tags
        let ep_title = if ep_title.chars().all(|c| c.is_ascii_digit()) {
            String::new()
        } else {
            ep_title
        };
        let title = if ep_title.is_empty() {
            show.clone()
        } else {
            ep_title
        };
        let title: String = title.chars().take(64).collect();
        let show: String = show.chars().take(48).collect();
        let year = clean_release(&raw).1;
        return Some(Media {
            kind: "episode".into(),
            title,
            show,
            year,
            season,
            episode: ep,
            ..Default::default()
        });
    }

    let (title, year) = clean_release(&raw);
    // "12" is an episode number, not a movie. "1917" is a movie.
    if title.is_empty()
        || (!title.chars().any(|c| c.is_alphabetic()) && title.chars().count() < 4)
    {
        return None;
    }
    let title: String = title.chars().take(64).collect();
    let kind = match site {
        Some("clip") => "clip",
        Some("stream") => "stream",
        Some("video") => {
            if year > 0 {
                "movie"
            } else {
                "video"
            }
        }
        _ => "movie",
    };
    Some(Media {
        kind: kind.into(),
        title,
        year,
        ..Default::default()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn premiere() {
        assert_eq!(
            project(
                "Adobe Premiere Pro 2025",
                "Adobe Premiere Pro 2025 - /Users/me/Videos/MyVid.prproj *"
            ),
            "MyVid"
        );
    }
    #[test]
    fn godot() {
        assert_eq!(project("Godot", "main.tscn - Pong - Godot Engine"), "Pong");
        assert_eq!(project("Godot", "Pong - Godot Engine"), "Pong");
    }
    #[test]
    fn fl() {
        assert_eq!(
            project("FL Studio 21", "beat 3.flp - FL Studio 21"),
            "beat 3"
        );
    }
    #[test]
    fn photoshop() {
        assert_eq!(
            project("Adobe Photoshop 2025", "thumbnail_v2.psd @ 66.7% (RGB/8)"),
            "thumbnail_v2"
        );
    }
    #[test]
    fn vscode() {
        assert_eq!(
            project("Code", "main.rs — desk-pet — Visual Studio Code"),
            "desk-pet"
        );
    }
    #[test]
    fn terminal_not_project() {
        assert_eq!(
            project("Terminal", "rustc ◂ Build Desk Pet (Mac).command — 80×24"),
            ""
        );
    }
    #[test]
    fn browser_private() {
        assert_eq!(project("Google Chrome", "YouTube - Google Chrome"), "");
    }
    #[test]
    fn fl_project_with_fl_in_its_name() {
        assert_eq!(project("FL Studio 2024", "flip beat - FL Studio 2024"), "flip beat");
        assert_eq!(project("FL Studio 2024", "FL Studio 2024 - reflection"), "reflection");
        assert_eq!(project("FL64", "flute loop - FL Studio 21"), "flute loop");
    }
    #[test]
    fn windows_after_effects() {
        assert_eq!(category("AfterFX"), "editing");
        assert_eq!(pretty_app("AfterFX"), "After Effects");
        assert_eq!(project("AfterFX", "Adobe After Effects 2025 - C:\\Videos\\intro.aep *"), "intro");
    }
    #[test]
    fn creator_apps() {
        assert_eq!(category("OBS"), "editing");
        assert_eq!(category("obs64"), "editing");
        assert_eq!(category("Obsidian"), "writing"); // (and not OBS)
        assert_eq!(category("Aseprite"), "design");
        assert_eq!(category("CLIPStudioPaint"), "design");
        assert_eq!(category("GameMaker"), "coding");
        assert_eq!(category("devenv"), "coding");
        assert_eq!(category("Adobe Audition 2025"), "music");
        assert_eq!(category("Cubase 14"), "music");
        assert_eq!(project("OBS", "OBS 30.2.3 - Profile: Untitled - Scenes: Untitled"), "");
        assert_eq!(project("Aseprite", "hero_walk.aseprite - Aseprite v1.3.7"), "hero_walk");
    }
    #[test]
    fn short_names_match_whole_words() {
        assert_eq!(category("Archive Utility"), "other");
        assert_eq!(category("Arc"), "browsing");
        assert_eq!(category("msedge"), "browsing");
        assert_eq!(category("Microsoft Edge"), "browsing");
        assert_eq!(category("Code"), "coding");
        assert_eq!(category("Xcode"), "coding");
        assert_eq!(category("Godot_v4.3-stable_win64"), "coding");
        assert_eq!(category("steamwebhelper"), "gaming");
        assert_eq!(category("zoom.us"), "chatting");
        assert_eq!(category("Logic Pro"), "music");
        assert_eq!(category("Music"), "listening");
        assert_eq!(category("iTerm2"), "coding");
        assert_eq!(category("Maya2025"), "design");
    }
    #[test]
    fn unity() {
        let p = "Unity";
        assert_eq!(project(p, "SampleScene - Space Dodge - Windows, Mac, Linux - Unity 2022.3.10f1 <Metal>"), "Space Dodge");
        assert_eq!(project(p, "Space Dodge - SampleScene - Windows, Mac, Linux - Unity 6 (6000.0.23f1) <DX11>"), "Space Dodge");
        assert_eq!(project(p, "Unity 2019.4.1f1 Personal - SampleScene.unity - Space Dodge - PC, Mac & Linux Standalone <DX11>"), "Space Dodge");
        assert_eq!(project("Unity Hub", "Unity Hub"), "");
    }
    #[test]
    fn vscode_folder_only() {
        assert_eq!(project("Code", "desk-pet — Visual Studio Code"), "desk-pet");
        assert_eq!(project("Code", "● main.rs — desk-pet — Visual Studio Code"), "desk-pet");
        assert_eq!(project("Code", "main.rs — Visual Studio Code"), "");
        assert_eq!(project("Cursor", "pong — Cursor"), "pong");
    }
    #[test]
    fn ableton_and_blender() {
        assert_eq!(project("Ableton Live 12 Suite", "MySet [MySet Project] - Ableton Live 12 Suite"), "MySet");
        assert_eq!(project("Blender", "Blender [/Users/me/art/scene.blend]"), "scene");
    }
    #[test]
    fn ai_assistants() {
        assert!(is_ai_assistant("Claude"));
        assert!(is_ai_assistant("ChatGPT"));
        assert!(!is_ai_assistant("Code"));
        assert_eq!(category("Claude"), "chatting");
        assert_eq!(project("Claude", "Fix the tracker"), "");
    }
    #[test]
    fn app_path() {
        let p = std::path::Path::new("/Applications/Adobe Premiere Pro 2025/Adobe Premiere Pro 2025.app/Contents/MacOS/Adobe Premiere Pro 2025");
        assert_eq!(app_name_from_path(p), "Adobe Premiere Pro 2025");
        assert_eq!(category("Adobe Premiere Pro 2025"), "editing");
    }

    #[test]
    fn screen_context() {
        assert_eq!(file_in_title("● main.rs — pong — Visual Studio Code"), "main.rs");
        assert_eq!(file_in_title("thumb_v3.psd @ 66.7% (Layer 1, RGB/8) *"), "thumb_v3.psd");
        assert_eq!(file_in_title("Slack | general"), "");
        assert!(title_edited("● main.rs — pong"));
        assert!(title_edited("Notes.txt — Edited"));
        assert!(!title_edited("main.rs — pong"));
        assert!(in_call("zoom.us", "Zoom Meeting"));
        assert!(!in_call("zoom.us", "Zoom Workplace"));
        assert!(in_call("Google Chrome", "Meet - abc-defg-hij"));
        assert!(!in_call("Google Chrome", "YouTube"));
        assert_eq!(spotify_song("Spotify", "Spotify Premium"), "");
        assert_eq!(spotify_song("Spotify", "Blinding Lights • The Weeknd"), "Blinding Lights • The Weeknd");
    }

    #[test]
    fn watching_and_listening_are_different() {
        assert_eq!(category("IINA"), "watching");
        assert_eq!(category("VLC"), "watching");
        assert_eq!(category("QuickTime Player"), "watching");
        assert_eq!(category("Netflix"), "watching");
        assert_eq!(category("Spotify"), "listening");
        assert_eq!(category("Music"), "listening");
        assert_eq!(category("Apple Music"), "listening");
        assert_eq!(category("YouTube Music"), "listening");
        assert_eq!(category("EKO"), "listening");
        assert_eq!(category("rekordbox"), "music"); // (has "eko" in it, but it's for making)
        assert_eq!(media("EKO", "EKO"), None);
        assert_eq!(media("EKO", "EKO Mini"), None);
        assert_eq!(project("EKO", "EKO"), "");
        assert_eq!(project("Code", "main.rs — Better EKO — Visual Studio Code"), "Better EKO"); // building it is still work
        assert_eq!(category("Kindle"), "reading");
        assert_eq!(pretty_app("IINA"), "IINA");
        assert_eq!(pretty_app("VLC"), "VLC");
        assert_eq!(pretty_app("QuickTime Player"), "QuickTime Player");
        assert_eq!(project("IINA", "Dune.Part.Two.2024.2160p.mkv — IINA"), "");
    }

    #[test]
    fn release_names_become_movies() {
        let m = media(
            "IINA",
            "Dune.Part.Two.2024.2160p.WEB-DL.DDP5.1.Atmos.H.265-FLUX.mkv — IINA",
        )
        .unwrap();
        assert_eq!(m.kind, "movie");
        assert_eq!(m.title, "Dune Part Two");
        assert_eq!(m.year, 2024);

        let m = media("IINA", "Spider-Man.Across.the.Spider-Verse.2023.1080p.BluRay.x264-GROUP.mkv").unwrap();
        assert_eq!(m.kind, "movie");
        assert_eq!(m.title, "Spider-Man Across the Spider-Verse");
        assert_eq!(m.year, 2023);

        // A number can be the whole title.
        let m = media("IINA", "1917.2019.1080p.BluRay.x264-GROUP.mkv").unwrap();
        assert_eq!(m.title, "1917");
        assert_eq!(m.year, 2019);

        // Plain, human file names still work.
        let m = media("VLC", "Some Movie.mkv - VLC media player").unwrap();
        assert_eq!(m.title, "Some Movie");
    }

    #[test]
    fn release_names_become_episodes() {
        let m = media("IINA", "Andor.S02E03.1080p.WEB.H264-GROUP.mkv").unwrap();
        assert_eq!(m.kind, "episode");
        assert_eq!(m.show, "Andor");
        assert_eq!(m.title, "Andor");
        assert_eq!((m.season, m.episode), (2, 3));

        let m = media("IINA", "The.Bear.S03E01.2024.1080p.WEB-DL.mkv").unwrap();
        assert_eq!(m.kind, "episode");
        assert_eq!(m.show, "The Bear");
        assert_eq!(m.title, "The Bear");
        assert_eq!((m.season, m.episode), (3, 1));
        assert_eq!(m.year, 2024);

        // anime: [Group] Show - 12 (1080p)
        let m = media("IINA", "[SubsPlease] Frieren - 12 (1080p) [ABCD1234].mkv").unwrap();
        assert_eq!(m.kind, "episode");
        assert_eq!(m.show, "Frieren");
        assert_eq!(m.episode, 12);

        // title after the marker
        let m = media("IINA", "The.Bear.S03E01.Reckoning.1080p.WEB-DL.mkv").unwrap();
        assert_eq!(m.title, "Reckoning");
    }

    #[test]
    fn browser_media_is_recognised_without_touching_titles_elsewhere() {
        let m = media("Google Chrome", "Dune: Part Two | Netflix").unwrap();
        assert_eq!(m.kind, "video"); // streaming title without an episode marker
        assert_eq!(m.title, "Dune: Part Two");

        let m = media("Google Chrome", "How to make a desk pet - YouTube").unwrap();
        assert_eq!(m.kind, "clip");
        assert_eq!(m.title, "How to make a desk pet");

        // The native YouTube / Twitch apps aren't movie players either.
        let m = media("YouTube", "How to make a desk pet - YouTube").unwrap();
        assert_eq!(m.kind, "clip");
        assert_eq!(m.title, "How to make a desk pet");
        let m = media("Twitch", "some_streamer - Twitch").unwrap();
        assert_eq!(m.kind, "stream");
        assert_eq!(m.title, "Some Streamer");

        assert_eq!(media("Google Chrome", "GitHub - desk-pet"), None);
        assert_eq!(media("IINA", "IINA"), None);

        // A real movie whose name happens to look like an app/site must survive.
        let m = media("IINA", "Brave.2012.1080p.BluRay.x264-GROUP.mkv").unwrap();
        assert_eq!(m.title, "Brave");
        assert_eq!(m.year, 2012);
        let m = media("IINA", "The.Music.Man.1962.1080p.mkv").unwrap();
        assert_eq!(m.title, "The Music Man");
    }

    #[test]
    fn music_and_scenes() {
        let m = media("Spotify", "Blinding Lights • The Weeknd").unwrap();
        assert_eq!(m.kind, "song");
        assert_eq!(m.title, "Blinding Lights");
        assert_eq!(m.artist, "The Weeknd");

        assert_eq!(media("Spotify", "Spotify Premium"), None);
        assert_eq!(media("Music", "Music"), None);

        assert_eq!(scene("editing", None, false), "work");
        assert_eq!(scene("iina_fake", None, false), "other");
        assert_eq!(scene("watching", None, false), "watching");
        assert_eq!(scene("listening", None, false), "listening");
        assert_eq!(scene("gaming", None, false), "gaming");
        assert_eq!(scene("browsing", Some(&m), false), "listening");
        assert_eq!(scene("browsing", None, false), "browsing");
        assert_eq!(scene("coding", None, true), "meeting");
        assert!(is_leisure("watching"));
        assert!(!is_leisure("work"));
    }

    #[test]
    fn plugin_windows_and_dialogs_are_not_projects() {
        let live = "Ableton Live 12 Suite";
        assert_eq!(project(live, "TRASH [TRASH Project] - Ableton Live 12 Suite"), "TRASH");
        for t in ["Pro-Q 4/15-Cymatics", "ValhallaVintageVerb/10-Audio", "Export Audio/Video", "Export Audio...", "Save", "Settings", "menu", "MiniMeters", "Ozone 12/Main"] {
            assert_eq!(project(live, t), "", "{t}");
            assert!(side_window(live, t), "{t}");
        }
        assert_eq!(project(live, "TRASH [TRASH Project]"), "TRASH");
        assert_eq!(tidy_project("Premiere Pro", "Track Fx Editor"), "");
        assert_eq!(tidy_project("Premiere Pro", "Encoding TUTORIAL_ROUGH_CUT"), "");
        assert_eq!(project("Godot", "Please Confirm..."), "");
        assert_eq!(project("Godot", "Breakout (DEBUG)"), "Breakout");
        assert_eq!(project("Godot", "Open World - Godot Engine"), "Open World");
        assert_eq!(tidy_project(live, "Pro-Q 4/Vox Sides"), "");
        assert_eq!(tidy_project(live, "Export Audio..."), "");
        assert_eq!(tidy_project("Godot", "Breakout (DEBUG)"), "Breakout");
        assert_eq!(tidy_project(live, "rando ah song v2"), "rando ah song v2");
    }
    #[test]
    fn more_apps_sorted() {
        assert_eq!(category("OpenCode"), "coding");
        assert_eq!(category("GitHub Desktop"), "coding");
        assert_eq!(category("MiniMeters"), "music");
        assert_eq!(category("MBOX Control"), "music");
        assert_eq!(category("Evermusic"), "listening");
        assert_eq!(category("Microsoft Flight Simulator"), "other");
        assert!(is_system_noise("loginwindow"));
        assert!(is_system_noise("SecurityAgent"));
        assert!(is_system_noise("UserNotificationCenter"));
        assert!(!is_system_noise("Finder"));
    }

    // Window titles can hold anything. No title may ever crash the app, whatever letters it has.
    #[test]
    fn apps_say_what_they_are_and_dialogs_are_not_projects() {
        assert_eq!((kind_of("public.app-category.games"), kind_of("public.app-category.puzzle-games")), (Some("gaming"), Some("gaming")));
        assert_eq!((kind_of("public.app-category.music"), kind_of("")), (None, None));
        for w in ["Curves 5", "Camera Raw 17.0", "Layer Style", "Normal 2", "Before & After"] {
            assert_eq!(tidy_project("Photoshop", w), "", "{w}");
        }
        for w in ["SUMMER THUMBNAIL", "Big Update V2", "Curves of Paris"] {
            assert_eq!(tidy_project("Photoshop", w), w);
        }
        assert_eq!(tidy_project("Steam Helper", "Steam"), "");
    }
    #[test]
    fn odd_titles_never_crash() {
        let bits = ["İ", "ẞ", "K", "é", "🎬", "日本語", "ﬁ", " - ", " — ", " | ", " • ", ".prproj", ".flp", ".psd", ".mkv", ".mp4", ".blend", ".als", "S02E03", "1x02", "Season 2 Episode 3", "Episode ", "episode 7", "[Group] ", "(1080p)", "(", ")", "[", "]", "{", "2024", "1080p", "Netflix", "YouTube", "(IINA)", "/", "\\", "\"", "*", "●", " @ 66%", "Untitled", "a", "The", "Zoom Meeting", "Meet", " ", ".", "_", "12", "99999999999", "\u{200e}", "\u{0301}", "Part ", "(DEBUG)", "Twitch", "· "];
        let apps = ["Adobe Premiere Pro 2025", "FL Studio", "Photoshop", "Ableton Live 12", "IINA", "VLC", "Google Chrome", "Safari", "Spotify", "Music", "Godot", "Blender", "Code", "Terminal", "Finder", "Discord", "zoom.us", "Unknown İ App", "", "YouTube", "Netflix", "Podcasts", "Claude", "Figma", "Xcode", "Logic Pro"];
        let mut r: u64 = 0x9e3779b97f4a7c15;
        let mut next = |n: usize| { r ^= r << 13; r ^= r >> 7; r ^= r << 17; (r % n as u64) as usize };
        let mut bad: Vec<String> = vec![];
        std::panic::set_hook(Box::new(|_| {}));
        for _ in 0..60_000 {
            let app = apps[next(apps.len())];
            let t: String = (0..1 + next(7)).map(|_| bits[next(bits.len())]).collect();
            let ok = std::panic::catch_unwind(|| {
                let _ = (project(app, &t), media(app, &t), file_in_title(&t), title_edited(&t), in_call(app, &t), spotify_song(app, &t), side_window(app, &t), tidy_project(app, &t), pretty_app(&t), category(&t), is_system_noise(&t));
            }).is_ok();
            if !ok && bad.len() < 12 { bad.push(format!("{app:?} {t:?}")); }
        }
        let _ = std::panic::take_hook();
        assert!(bad.is_empty(), "crashed on:\n{}", bad.join("\n"));
    }

    #[test]
    fn everyday_apps() {
        for (app, want) in [
            ("Microsoft Word", "writing"), ("Pages", "writing"), ("Notes", "writing"), ("Notion", "writing"), ("Craft", "writing"), ("Scrivener", "writing"),
            ("Microsoft Excel", "office"), ("Numbers", "office"), ("Keynote", "office"), ("Calendar", "office"), ("Notion Calendar", "office"), ("Things3", "office"),
            ("Anki", "learning"), ("Duolingo", "learning"), ("Minecraft", "gaming"), ("The Sims 4", "gaming"), ("QuickBooks", "office"), ("Books", "reading"),
            ("1Password", "other"), ("Finder", "other"), ("WordPress", "other"), ("VMware Fusion", "other"), ("Autodesk Fusion", "design"), ("Mail", "chatting"),
        ] {
            assert_eq!(category(app), want, "{app}");
        }
    }

    #[test]
    fn sites_that_are_apps() {
        assert_eq!(web_category("Chapter 3 - Google Docs - Google Chrome"), Some("writing"));
        assert_eq!(web_category("Budget - Google Sheets"), Some("office"));
        assert_eq!(web_category("Learn Spanish | Duolingo"), Some("learning"));
        assert_eq!(web_category("Poster – Figma"), Some("design"));
        for t in ["how to use google docs - Google Search", "figma - Google Search", "Canva - tutorial - YouTube", "Why I left Notion for paper", "Gmail", ""] {
            assert_eq!(web_category(t), None, "{t}");
        }
    }

    #[test]
    fn documents_have_names_and_notes_stay_private() {
        assert_eq!(project("Microsoft Word", "Chapter 3.docx"), "Chapter 3");
        assert_eq!(project("Microsoft Word", "Chapter 3.docx - Word"), "Chapter 3");
        assert_eq!(project("Pages", "My essay"), "My essay");
        assert_eq!(project("Pages", "My essay — Edited"), "My essay");
        assert_eq!(project("Microsoft Excel", "Budget 2026.xlsx"), "Budget 2026");
        for app in ["Notes", "Notion", "Obsidian", "Day One", "Calendar", "Reminders", "Anki"] {
            assert_eq!(project(app, "something private"), "", "{app}");
        }
    }
}
