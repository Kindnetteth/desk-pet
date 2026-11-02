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

pub fn category(app: &str) -> &'static str {
    let l = app.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| l.contains(w));
    if has(&[
        "premiere",
        "final cut",
        "davinci",
        "resolve",
        "after effects",
        "capcut",
        "imovie",
        "media encoder",
        "handbrake",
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
    ]) {
        "coding"
    } else if has(&[
        "steam",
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
        "safari", "chrome", "firefox", "arc", "edge", "brave", "opera",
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

    // Godot: "scene.tscn - Pong - Godot Engine"  or  "Pong - Godot Engine"
    if lower_app.contains("godot") || title.contains("Godot Engine") {
        let parts: Vec<&str> = title.split(" - ").map(|s| s.trim()).collect();
        if let Some(pos) = parts.iter().position(|p| p.starts_with("Godot")) {
            if pos >= 1 {
                return clean(parts[pos - 1]);
            }
        }
    }

    // VS Code / Cursor: "file.rs — folder — Visual Studio Code"
    if title.contains(" — ") {
        let parts: Vec<&str> = title.split(" — ").map(|s| s.trim()).collect();
        if parts.len() >= 3 {
            return clean(parts[parts.len() - 2]);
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
        let first_is_app = !app_word.is_empty() && parts[0].to_lowercase().contains(&app_word);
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

fn clean(s: &str) -> String {
    let s = s
        .trim()
        .trim_matches(|c| c == '*' || c == '•' || c == '"')
        .trim();
    let s = s.split(" @ ").next().unwrap_or(s); // Photoshop "thumb.psd @ 66%"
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
    fn app_path() {
        let p = std::path::Path::new("/Applications/Adobe Premiere Pro 2025/Adobe Premiere Pro 2025.app/Contents/MacOS/Adobe Premiere Pro 2025");
        assert_eq!(app_name_from_path(p), "Adobe Premiere Pro 2025");
        assert_eq!(category("Adobe Premiere Pro 2025"), "editing");
    }
}
