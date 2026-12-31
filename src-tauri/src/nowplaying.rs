//! Which song is on, whatever app is in front.
//!
//! Music players tell the whole Mac when a song starts, pauses or stops. Spotify, Apple Music
//! and EKO all use the same little note, so listening is enough: nothing is polled, nothing is
//! asked of the player, and it needs no permission. The song is kept in memory only.

use std::sync::Mutex;
use std::time::{Duration, Instant};

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub struct Playing {
    pub app: String,
    pub song: String,
    pub artist: String,
}

static NOW: Mutex<Option<(Playing, Instant)>> = Mutex::new(None);
/// A player that crashed never says "stopped". No song lasts this long.
const STALE: Duration = Duration::from_secs(25 * 60);

/// What's playing right now, if a player said so.
pub fn now() -> Option<Playing> {
    let n = NOW.lock().ok()?;
    n.as_ref().filter(|(_, at)| at.elapsed() < STALE).map(|(p, _)| p.clone())
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn heard(app: &str, state: &str, song: &str, artist: &str) {
    let Ok(mut n) = NOW.lock() else { return };
    if std::env::var_os("DESKPET_DEBUG").is_some() {
        println!("HEARD {app} | {state} | {song} | {artist}");
    }
    let tidy = |s: &str| s.trim().chars().take(80).collect::<String>();
    if state == "Playing" && !song.trim().is_empty() {
        *n = Some((Playing { app: app.into(), song: tidy(song), artist: tidy(artist) }, Instant::now()));
    } else if n.as_ref().map_or(false, |(p, _)| p.app == app) {
        *n = None; // (only its own song: pausing one player doesn't stop another)
    }
}

#[cfg(target_os = "macos")]
const PLAYERS: [(&std::ffi::CStr, &str); 3] = [
    (c"com.reactivepixels.eko.playbackState", "EKO"),
    (c"com.spotify.client.PlaybackStateChanged", "Spotify"),
    (c"com.apple.Music.playerInfo", "Music"),
];

/// Start listening. Call once, on the main thread (that's where the notes are delivered).
#[cfg(target_os = "macos")]
pub fn listen() {
    use std::ffi::{c_char, c_void, CStr};
    type Ref = *const c_void;
    const UTF8: u32 = 0x0800_0100;
    type Callback = extern "C" fn(Ref, *mut c_void, Ref, Ref, Ref);
    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFNotificationCenterGetDistributedCenter() -> Ref;
        fn CFNotificationCenterAddObserver(center: Ref, observer: Ref, cb: Callback, name: Ref, object: Ref, behavior: isize);
        fn CFStringCreateWithCString(alloc: Ref, s: *const c_char, enc: u32) -> Ref;
        fn CFStringGetCString(s: Ref, buf: *mut c_char, size: isize, enc: u32) -> bool;
        fn CFDictionaryGetValue(d: Ref, k: Ref) -> Ref;
        fn CFGetTypeID(r: Ref) -> usize;
        fn CFStringGetTypeID() -> usize;
        fn CFRelease(r: Ref);
    }
    unsafe fn text(s: Ref) -> String {
        if s.is_null() || CFGetTypeID(s) != CFStringGetTypeID() {
            return String::new();
        }
        let mut buf = [0 as c_char; 1024];
        if !CFStringGetCString(s, buf.as_mut_ptr(), buf.len() as isize, UTF8) {
            return String::new();
        }
        CStr::from_ptr(buf.as_ptr()).to_string_lossy().into_owned()
    }
    unsafe fn field(d: Ref, k: &CStr) -> String {
        let key = CFStringCreateWithCString(std::ptr::null(), k.as_ptr(), UTF8);
        if key.is_null() {
            return String::new();
        }
        let v = text(CFDictionaryGetValue(d, key));
        CFRelease(key);
        v
    }
    extern "C" fn note(_: Ref, _: *mut c_void, name: Ref, _: Ref, info: Ref) {
        if info.is_null() {
            return;
        }
        unsafe {
            let name = text(name);
            if let Some((_, app)) = PLAYERS.iter().find(|(n, _)| n.to_str() == Ok(name.as_str())) {
                heard(app, &field(info, c"Player State"), &field(info, c"Name"), &field(info, c"Artist"));
            }
        }
    }
    unsafe {
        let center = CFNotificationCenterGetDistributedCenter();
        for (name, _) in PLAYERS {
            let n = CFStringCreateWithCString(std::ptr::null(), name.as_ptr(), UTF8);
            if !n.is_null() {
                CFNotificationCenterAddObserver(center, PLAYERS.as_ptr() as Ref, note, n, std::ptr::null(), 4); // 4: right away
                CFRelease(n);
            }
        }
    }
}
#[cfg(not(target_os = "macos"))]
pub fn listen() {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn follows_the_player_that_is_playing() {
        heard("EKO", "Playing", " Midnight City ", "M83");
        assert_eq!(now(), Some(Playing { app: "EKO".into(), song: "Midnight City".into(), artist: "M83".into() }));
        heard("Spotify", "Paused", "Something", "Else"); // another player pausing changes nothing
        assert!(now().is_some());
        heard("EKO", "Paused", "Midnight City", "M83");
        assert_eq!(now(), None);
        heard("Music", "Playing", "", ""); // no name, nothing to say
        assert_eq!(now(), None);
    }
}
