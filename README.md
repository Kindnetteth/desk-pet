# 🌱 Desk Pet

A tiny pet that lives in the corner of your screen and keeps track of what you work on.

- **Click** → today's recap (time per project: Premiere edits, FL beats, Godot games, thumbnails…)
- **Drag** → pick it up · **fling it** and it flies, bonks off the screen edges and lands · **Move your mouse back and forth over it** → pets · **Right-click** → menu · click anywhere else to close a popup
- **Knows what you're doing**: bops along when you're making music, focuses while you edit or code, curls up for a movie or show, and naps when you walk away. It can tell movies, shows, anime, YouTube/Twitch, music and reading apart, so it stops assuming everything is work
- **Understands messy filenames**: `Dune.Part.Two.2024.2160p.WEB-DL.x265-GROUP.mkv` becomes *Dune Part Two*, `Andor.S02E03.1080p` becomes *Andor* episode 3, and `[Group] Frieren - 12` becomes *Frieren* episode 12. Watching time doesn't count as a work stretch, so no break nudges in the middle of a film
- **Notices when you finish something**, wherever you save it (any home folder or external drive), and knows what it is: a song or beat after FL Studio, a video or short after Premiere, a thumbnail or logo after Photoshop. It notices a second version of the same thing too. Only brand-new files that match what you were just doing count: files you copy or move around, sample packs (Splice & co.), code projects and build folders are ignored, and the mp3 + wav of one bounce count once
- **Says hi** when you open a project for the first time today ("Back to Pong after 6 days! 👀")
- **Break nudge** after 90 min non-stop
- **✨ AI recap** (optional): a short, smart summary of your day or week
- **Levels, bonds & achievements**: you level up by working (creative time ×2), exporting, focusing, streaks, petting and playing. Every pet also has its own **bond level** that grows while it's out. 25 pets: 8 starters + 17 to unlock, from easy (corgi at level 3) to hard (robot: 40 hours of game dev, owl: 100 hours) to a secret one and a legendary unicorn
- **Friends visit**: now and then one of your other pets walks in from the edge of the screen (or pops in with a poof on the Dock). Every friend has its own bits (the dragon challenges you to a race, the penguin wants tea, the raccoon brings you something from your trash), they talk about your day and what you're doing right now, then race (someone actually wins), nap, dance, sit together or swap gifts. Friends remember past visits: rematches, "long time no see", the gift they gave you last time. Right-click → Invite a friend to call one over
- **Wardrobe & seasons**: earn hats (beanie, cap, party hat, wizard hat, crown…) through achievements. Pets dress for the job (headphones in FL Studio, a director's beret in Premiere, a hard hat in Godot), and seasons change the look: a leaf in fall, snow and a beanie in winter, a witch hat on Halloween, a Santa hat for the holidays, a maple leaf on Canada Day
- **Smart & alive**: each personality moves differently (hyper pets zoom, sleepy ones nap), gets tired and naps, checks out windows you open, runs over to greet you when you're back, shy pets keep their distance, and if you wiggle your mouse near it, it plays chase
- **Focus timer**: right-click → ⏱ Focus. Your pet guards a 25-minute session and cheers when you're done
- **Notices you**: turns to look at you when your mouse comes near, reacts when you open your creative apps, nudges you to sleep after 1 am
- **Menu-bar icon** matches your pet; optional random pet on every start
- **Has a personality**: every pet has its own voice (sassy cat, zen frog, dramatic dragon, chaotic duck…) and talks when it has a reason: your first hello of the day, an hour locked in on a project, beating yesterday, your streak, a window getting yanked out from under it. Chattiness: Quiet / Normal / Chatty. It stays quiet while you're deep in work or in a focus session.
- **Grows closer to you**: as your bond levels up it gets warmer, says what it actually feels, and melts when you pet it for a while. It remembers your time together: anniversaries (a week, a month, 100 days…), what you worked on yesterday, and each pet has a favorite thing to watch you do. It has its own little habits too: zoomies, stretches, looking around, turning its back on you (cats)

## Install

**Mac:** double-click `Build Desk Pet (Mac).command`. It installs anything missing (Rust, Node), builds the app, puts it in /Applications and starts it.
If macOS says it can't open the file: right-click it → Open.

**Windows:** double-click `Build Desk Pet (Windows).bat` (needs Rust, Node.js and Visual Studio C++ Build Tools — it links you to them).

## Light by design

- Checks the front app + idle time every 5 seconds. No screenshots, no constant AI.
- Folder watching uses the OS's native file events — zero cost while nothing changes.
- One small JSON file per day. About 0.5% CPU while the pet sits still, a short burst while it walks (every step moves a real window). Around 150 MB of memory, most of it the system web view that draws the pet.

## Settings

Right-click the pet → **Settings** (or menu-bar icon → Settings…). Pick from 8 pixel-art pets (cat, black cat, shiba, fox, dragon, bunny, penguin, frog), rename it, choose how adventurous it is (Chill / Curious / Explorer), size, which screen it lives on (with more than one display), light/dark mode, export folders, break reminders, open at login, and your optional Claude API key. Changes apply instantly.

## Roaming

- **Ground & Dock:** walks along the real bottom of the screen and jumps up onto the Dock right where it starts (exact if you allow Accessibility in Settings; estimated otherwise).
- **Windows (Curious & Explorer, Mac):** jumps onto window tops that aren't covered by other windows. Move the window and it gets startled and leaps off. Maximise/full-screen it → it jumps off. Close/minimise it → it falls (and may land on the window below).
- **Walls (Explorer):** grabs the side of the screen and climbs, head up, then climbs down or jumps off.
- Holds still while you're editing or coding, turns to look at you when your mouse comes near, naps when you're away. Drag it anywhere: it lands on whatever is underneath.

## Privacy

Everything is stored locally (`~/Library/Application Support/DeskPet` on Mac, `%APPDATA%\DeskPet` on Windows).
Browser and chat window titles are never recorded — just the app name.
Movie, show and song titles are read from the window title in the moment (so the pet can react), cleaned up, and never saved.
The AI recap is the only thing that leaves your computer, only when you click it, and it only sends the short text summary (app/project names + times).

**It does not record your screen.** On Mac, project names need the **Screen Recording** permission (System Settings → Privacy & Security). macOS requires it to read window titles; the pet never captures your screen. Without it you still get per-app tracking.
