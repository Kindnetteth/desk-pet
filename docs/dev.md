# How Desk Pet is built

Notes for anyone changing the code.

## Dev tools

`dev/gallery.html` shows every pet in every pose with any outfit: serve the repo root (`python3 -m http.server`) and open `/dev/gallery.html?items=head:cap,head:crown`.

How characters move is split into small files:
- `src/acts.js`: acting. A clip is a few key poses; easing, knees, squash and trailing hair are worked out for you.
- `src/fx.js`: effects any pet can use (`portal`, `portal-dark`, `beam`, `bats`, `rune`, `aura`, `flame`, `burst`…). `Fx.add()` makes a new one.
- `src/moves.js`: scenes. `SOLO`, `ENTER` and `EXIT` hold each character's routine, `meet()` the greetings for two.
- `src/life.js`: what each pet does by itself. `ACTS` lists its actions with how often they come up (1 = rare), `HABITS` how much it runs, pauses and sits. Recent actions sit out, so nothing repeats soon.
- `src/talks.js`: who everyone is (`WHO`: tastes, fears, dreams, news) and how conversations are built from that and remembered.
- `src/cover.js` + `src-tauri/src/cover.rs`: a still picture that holds the pet's place while its window changes size (macOS only), so a half-drawn frame never shows.
- `src/hands.js` + `src-tauri/src/handoff.rs`: what's in its paws. New downloads and screenshots, files dropped on it, and dragging them out again.
- `src/friends.js`: what each pair of pets remembers, and the stories only they have (`STORIES`).

See them with `dev/poses.html?own=1&pets=kaze`, `dev/scene.html?scene=solo&a=kaze`, `dev/scene.html?scene=meet&kind=five&a=ren&b=nova`, and whole visits with `dev/visit.html?act=full&me=kaze,cat&friend=ren&n=2`. Single frames up close: `dev/moment.html?at=raiden.show:151,164,248`.

`dev/scene.html?scene=life&a=lune&act=waltz` shows one action, `node dev/life-check.js` plays all of them, `node dev/talk-check.js lune kaze` reads out conversations and counts repeats. A debug run (`DESKPET_DEBUG=1`) takes commands from `/tmp/deskpet-cmd`: `trick waltz`, `be lune`, `at 0.5`, `quiet`, and `rec 10`, which logs every change on screen.

`dev/edges.html` lists animals whose drawing runs into the edge of the picture (a tail cut off flat); add `?pet=dragon` to see every pose.

Reactions (win, petted, sad, small) live in `src/feel.js`, things two friends do together in `src/together.js` (check both with `node dev/together-check.js`), and the mini games in `src/games.js`. Games follow how you're doing so you win about half (`node dev/games-check.js`).

**Nothing happens without a reason.** `pet.js` notices moments (`happened("back")`) and things that are true for a while (`standing()`); `src/life.js` says which actions and held poses answer each reason, per pet (`REASONS`, `WHY`, `PAWS`, `POSES`). Things that get thrown or kicked have real weight: `P.toss(A, "star", { vx, vy, … })` in `src/moves.js`, pictures in `PROPS` in `src/fx.js`.
 Chases and signature moves live in `src/moves.js`: each pet has one line with its speed, acceleration, jump and dodges. `dev/chase.html?a=kaze&b=fox&dock=1` plays one, `dev/poses.html` shows every running / rolling / posing frame, `dev/visit.html` runs a whole visit and counts flickers, and `node dev/chase-check.js` tests thousands of chases.

`dev/smooth-pets/` holds an experimental smooth (non-pixel) pet renderer. It isn't used by the app.

## Releases and updates

`./release.sh 1.1.0 "What's new"` tests, builds, signs, packs and publishes a Mac release (`--dry` does everything except publish). Every installed copy looks at the newest release twice a day (`src-tauri/src/update.rs`), checks its signature, and switches over while nobody is at the computer. The update key lives in `~/.tauri/deskpet.key` on the releasing Mac, never in the project: without it, installed copies can't be updated.
