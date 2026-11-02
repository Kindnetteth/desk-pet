//! Where is the Dock, really?
//!
//! macOS reports the Dock's *thickness* (the usable screen area stops above it),
//! but the Dock is usually much narrower than the screen, so a pet that treats
//! "top of the Dock" as the floor floats in mid-air at the screen edges. We
//! estimate the Dock's length from the user's own Dock prefs (icon size, pinned
//! items) plus the apps currently running. No permissions needed.

use serde::Serialize;

#[derive(Serialize, Clone, Debug)]
pub struct DockInfo {
    /// "bottom" | "left" | "right"
    pub edge: String,
    /// estimated length along its edge, in points
    pub length: f64,
    pub autohide: bool,
    pub tiles: u32,
}

#[cfg(target_os = "macos")]
pub fn dock_info() -> Option<DockInfo> {
    use std::collections::HashSet;
    use std::process::Command;

    let out = Command::new("defaults")
        .args(["export", "com.apple.dock", "-"])
        .output()
        .ok()?;
    let xml = String::from_utf8_lossy(&out.stdout).to_string();

    // top-level keys in `defaults export` are indented with exactly one tab
    let section = |key: &str| -> String {
        let tag = format!("\n\t<key>{key}</key>");
        match xml.find(&tag) {
            Some(i) => {
                let rest = &xml[i + tag.len()..];
                let end = rest.find("\n\t<key>").unwrap_or(rest.len());
                rest[..end].to_string()
            }
            None => String::new(),
        }
    };
    let first_value = |key: &str| -> String {
        let s = section(key);
        let s = s.trim();
        // <string>left</string> / <integer>44</integer> / <real>44.5</real> / <true/>
        if s.starts_with("<true") {
            return "true".into();
        }
        if s.starts_with("<false") {
            return "false".into();
        }
        match (s.find('>'), s.rfind("</")) {
            (Some(a), Some(b)) if b > a => s[a + 1..b].to_string(),
            _ => String::new(),
        }
    };
    let count_tiles = |key: &str| section(key).matches("<key>tile-data</key>").count() as u32;
    let bundle_ids = |key: &str| -> Vec<String> {
        let s = section(key);
        let mut ids = vec![];
        let mut rest = s.as_str();
        while let Some(i) = rest.find("<key>bundle-identifier</key>") {
            rest = &rest[i + 28..];
            if let (Some(a), Some(b)) = (rest.find("<string>"), rest.find("</string>")) {
                if a < b {
                    ids.push(rest[a + 8..b].to_string());
                }
            }
        }
        ids
    };

    let edge = match first_value("orientation").as_str() {
        "left" => "left",
        "right" => "right",
        _ => "bottom",
    }
    .to_string();
    let tile: f64 = first_value("tilesize").parse().unwrap_or(48.0);
    let autohide = first_value("autohide") == "true";
    let show_recents = first_value("show-recents") != "false";

    let pinned: HashSet<String> = bundle_ids("persistent-apps").into_iter().collect();
    let pinned_count = count_tiles("persistent-apps");
    let others = count_tiles("persistent-others");

    // running "regular" apps that aren't pinned also get a Dock tile
    let mut running_extra = 0u32;
    if let Ok(o) = Command::new("lsappinfo").arg("list").output() {
        let text = String::from_utf8_lossy(&o.stdout);
        let mut current: Option<String> = None;
        let mut seen = HashSet::new();
        for line in text.lines() {
            let l = line.trim();
            if let Some(rest) = l.strip_prefix("bundleID=\"") {
                current = rest.split('"').next().map(|s| s.to_string());
            } else if l.contains("type=\"Foreground\"") {
                if let Some(id) = current.take() {
                    if id != "com.apple.finder" && !pinned.contains(&id) && seen.insert(id) {
                        running_extra += 1;
                    }
                }
            }
        }
    }
    let recents = if show_recents {
        count_tiles("recent-apps").min(3)
    } else {
        0
    };
    let extra = running_extra.max(recents);

    let tiles = 1 + pinned_count + extra + others + 1; // Finder + pinned + running + folders + Trash
    let separators = 1 + u32::from(extra > 0);
    // measured on a real Dock: each tile ≈ icon size + 2pt, dividers ≈ 20pt, ~8pt of padding
    let length = tiles as f64 * (tile + 2.0) + separators as f64 * 20.0 + 8.0;

    Some(DockInfo {
        edge,
        length,
        autohide,
        tiles,
    })
}

#[cfg(not(target_os = "macos"))]
pub fn dock_info() -> Option<DockInfo> {
    None // Windows/Linux taskbars span the whole edge, so the work area is exact.
}
