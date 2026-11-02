# 🌱 Desk Pet

A tiny pet that lives in the corner of your screen and keeps track of what you work on.

- **Click** → today's recap (time per project: Premiere edits, FL beats, Godot games, thumbnails…)
- **Drag** → move it anywhere · **Double-click** → love · **Right-click** → menu
- **Reacts to what you're doing**: bops along when you're making music, focus face while editing/coding, naps when you walk away
- **Celebrates finished exports wherever you save them** (any home folder or external drive) — but only when the file matches what you were just doing: a video after Premiere, a song after FL Studio, an image after Photoshop
- **Says hi** when you open a project for the first time today ("Back to Pong after 6 days! 👀")
- **Break nudge** after 90 min non-stop
- **✨ AI recap** (optional): a short, smart summary of your day or week
- **Levels, bonds & achievements**: you level up by working (creative time ×2), exporting, focusing, streaks, petting and playing. Every pet also has its own **bond level** that grows while it's out. 25 pets: 8 starters + 17 to unlock, from easy (corgi at level 3) to hard (robot: 40 hours of game dev, owl: 100 hours) to a secret one and a legendary unicorn
- **Friends visit**: now and then one of your other pets walks in from the edge of the screen (or pops in with a poof on the Dock). They greet each other, chat about your day (real stuff: what you worked on, exports, your streak) and their own stuff, race, nap or dance together, then head home. Pets who visit a lot become besties, and some pairs have their own running jokes. Right-click → 👋 Invite to call one over
- **Wardrobe & seasons**: earn hats (beanie, cap, party hat, wizard hat, crown…) through achievements. Pets dress for the job (headphones in FL Studio, a director's beret in Premiere, a hard hat in Godot), and seasons change the look: a leaf in fall, snow and a beanie in winter, a witch hat on Halloween, a Santa hat for the holidays, a maple leaf on Canada Day
- **Smart & alive**: each personality moves differently (hyper pets zoom, sleepy ones nap), gets tired and naps, checks out windows you open, runs over to greet you when you're back, shy pets keep their distance, and if you wiggle your mouse near it, it plays chase
- **Focus timer**: right-click → ⏱ Focus. Your pet guards a 25-minute session and cheers when you're done
- **Notices you**: turns to look at you when your mouse comes near, reacts when you open your creative apps, nudges you to sleep after 1 am
- **Menu-bar icon** matches your pet; optional random pet on every start
- **Has a personality**: every pet has its own voice (sassy cat, zen frog, dramatic dragon, chaotic duck…) and talks when it has a reason: your first hello of the day, an hour locked in on a project, beating yesterday, your streak, a window getting yanked out from under it. Chattiness: Quiet / Normal / Chatty. It stays quiet while you're deep in work or in a focus session.

## Install

**Mac:** double-click `Build Desk Pet (Mac).command`. It installs anything missing (Rust, Node), builds the app, puts it in /Applications and starts it.
If macOS says it can't open the file: right-click it → Open.

**Windows:** double-click `Build Desk Pet (Windows).bat` (needs Rust, Node.js and Visual Studio C++ Build Tools — it links you to them).

## Light by design

- Checks the front app + idle time every 5 seconds. No screenshots, no constant AI.
- Folder watching uses the OS's native file events — zero cost while nothing changes.
- One small JSON file per day. Expect ~15–40 MB of RAM and ~0% CPU.

## Settings

Right-click the pet → **Settings** (or menu-bar icon → Settings…). Pick from 8 pixel-art pets (cat, black cat, shiba, fox, dragon, bunny, penguin, frog), rename it, choose how adventurous it is (Chill / Curious / Explorer), size, light/dark mode, export folders, break reminders, open at login, and your optional Claude API key. Changes apply instantly.

## Roaming

- **Ground & Dock:** walks along the real bottom of the screen and jumps up onto the Dock right where it starts (exact if you allow Accessibility in Settings; estimated otherwise).
- **Windows (Curious & Explorer, Mac):** jumps onto window tops that aren't covered by other windows. Move the window and it gets startled and leaps off. Maximise/full-screen it → it jumps off. Close/minimise it → it falls (and may land on the window below).
- **Walls (Explorer):** grabs the side of the screen and climbs, head up, then climbs down or jumps off.
- Holds still while you're editing or coding, turns to look at you when your mouse comes near, naps when you're away. Drag it anywhere: it lands on whatever is underneath.

## Privacy

Everything is stored locally (`~/Library/Application Support/DeskPet` on Mac, `%APPDATA%\DeskPet` on Windows).
Browser and chat window titles are never recorded — just the app name.
The AI recap is the only thing that leaves your computer, only when you click it, and it only sends the short text summary (app/project names + times).

**It does not record your screen.** On Mac, project names need the **Screen Recording** permission (System Settings → Privacy & Security). macOS requires it to read window titles; the pet never captures your screen. Without it you still get per-app tracking.
