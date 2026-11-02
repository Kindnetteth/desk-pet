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
    ]) {
        "gaming"
    } else if has(&["spotify", "music", "tidal", "soundcloud", "podcasts", "vlc", "iina", "quicktime", "netflix", "youtube"]) {
        // listening / watching, not making
        "listening"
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
];

/// Best guess at the "project" from a window title.
pub fn project(app: &str, title: &str) -> String {
    let title = title.trim().trim_start_matches('*').trim();
    if title.is_empty() {
        return String::new();
    }
    let cat = category(app);
    // Browsers / chat: the title is a web page or a person — not a project. Keep it private.
    if cat == "browsing" || cat == "chatting" || cat == "listening" || cat == "other" {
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
    let lt = title.to_lowercase();
    for ext in PROJECT_EXTS {
        if let Some(idx) = lt.find(ext) {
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
    let mut out: String = s.chars().take(48).collect();
    if out.eq_ignore_ascii_case("untitled") {
        out.clear();
    }
    out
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
        assert_eq!(category("Obsidian"), "other");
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
}
