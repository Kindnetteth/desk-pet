// Desk Pet: what each pet does when nobody asks it to.
//
// Every pet has its own list of actions. Most are common, some are uncommon, a few are rare
// enough to be a treat. Which one comes next is never plain luck: a pet remembers what it did
// (on this computer), so an action sits out until most of the others have had a turn, and each
// one has loose parts (how far, how often, which way, what comes after) so it isn't a replay.
//
//   Life.next(id, { room })   the name of the next action (room: false = only ones done on the spot)
//   Life.make({ id, act, … }) that action as a scene for Moves.play
//   Life.HABITS[id]           how it gets around: how much it likes running, where it likes to be
//
// To add one: ACTS.<pet> = { name: [how often, "spot" | "room", function* (P, A, home, far, d) {…}] }
// P holds the small steps (clip, go, leap, path, wait, gone, puff: see stage() in moves.js).
window.Life = (() => {
  const C = 10, U = 4, R = 1, spin = (q, n = 1) => Math.floor(q * 8 * n) % 8, sgn = (v) => (v < 0 ? -1 : 1);
  const at = (P, A, name, x) => { const x0 = A.x; A.x = x; P.puff(A, name); A.x = x0; };
  const one = (P, l) => l[Math.floor(P.rand() * l.length)], some = (P, a, b) => a + Math.floor(P.rand() * (b - a + 1)), rnd = (P, a, b) => a + P.rand() * (b - a);
  // (just a gesture: good as an answer to something, odd out of nowhere)
  const clips = (w, ...names) => [w, "spot", function* (P, A) { for (const n of names) yield* P.clip(A, Array.isArray(n) ? one(P, n) : n); }, "gesture"];
  const NOTHING = new Set(["alone", "bored", "fresh", "morning", "late"]), gesture = (id, act) => !!((ACTS[id] || {})[act] || [])[3];
  const mirror = function* (P, A) { if (P.rand() < 0.5) A.d = -A.d; yield* P.wait(A, 0.12); };
  // a real turn on the toes: side, front, other side, front, with hair and skirt flying
  const twirl = function* (P, A, turns, sec, move) { const d = A.d, N = turns * 4; for (let i = 0; i < Math.round(sec * 60); i++) { const q = i / (sec * 60), k = Math.floor(q * N) % 4; A.d = k === 0 ? d : k === 2 ? -d : A.d; if (move) move(q); A.f = P.gy(A.x); P.rec(A, k % 2 ? "k:spin.f" : "k:spin.s", Math.floor(q * N * 4) % 7, 0, "happy"); yield; } A.d = d; A.lift = null; A.up = 0; };
  const stroll = function* (P, A, x) { yield* P.go(A, x, { px: rnd(P, 95, 130) }); };
  const slow = function* (P, A, x, px) { yield* P.go(A, x, { px }); };
  const land = (P, A) => { A.up = 0; A.lift = null; A.sq = 0.85; P.puff(A, "land"); };

  const ACTS = {
    kaze: {
      show: [U, "room", (...a) => window.Moves.SOLO.kaze(...a)],
      throw: [C, "room", function* (P, A, home, far, d) { // real stars: they stick in the floor or clatter along it, and a good ninja picks them up again
        A.d = d; yield* P.clip(A, "kaze.throw"); const L = P.props.filter((p) => p.kind === "star").sort((a, b) => Math.abs(a.x - A.x) - Math.abs(b.x - A.x)); if (P.rand() < 0.8) { for (const p of L) yield* P.fetch(A, p); } else { yield* P.settle(A); } }],
      seals: clips(5, "kaze.seals"),
      roofs: [8, "room", function* (P, A, home, far, d) { const { S } = P; A.ghosts = 1; yield* P.clip(A, "ready"); yield* P.go(A, home + d * S * 0.8, { through: true }); const n = some(P, 1, 2); for (let k = 0; k < n; k++) yield* P.leap(A, A.x + d * S * rnd(P, 1, 1.4), S * rnd(P, 0.6, 1.1)); yield* P.go(A, far); A.ghosts = 0; yield* P.clip(A, one(P, ["peer", "kaze.scarf"])); yield* P.dash(A, home); }],
      hide: [7, "room", function* (P, A, home, far, d) { const { S } = P, n = some(P, 2, 3); for (let k = 0; k < n; k++) { P.puff(A, "smoke"); yield* P.gone(A, rnd(P, 0.4, 0.8), home + (far - home) * P.rand()); P.puff(A, "smoke"); A.d = P.rand() < 0.5 ? 1 : -1; yield* P.wait(A, rnd(P, 0.35, 0.7), "crouch", "focus"); } P.puff(A, "smoke"); yield* P.gone(A, 0.7, home); P.puff(A, "smoke"); A.d = d; yield* P.clip(A, "kaze.fold"); }],
      // everything holds its breath, it's already on the other side, and nothing happens until the sword clicks home
      cut: [3, "room", function* (P, A, home, far, d) { const { S } = P, x0 = A.x, x1 = home + d * S * 2.3; A.d = d; P.mark(A, "leaf", x0 + d * S * 1.15, { at: 0.685 }); yield* P.clip(A, "kaze.draw"); P.puff(A, "ghost"); P.puff(A, "dust"); P.mark(A, "slashline", x0, { len: 147 }); yield* P.gone(A, 2 / 60, x1); P.puff(A, "dust");
        yield* P.clip(A, "kaze.sheath", (B, q) => { if (!B.cut && q >= 0.575) { B.cut = 1; P.mark(B, "cuts", x0 + d * S * 1.15); } }); yield* P.clip(A, "kaze.scarf"); yield* P.dash(A, home); }],
      clones: [R, "room", function* (P, A, home, far, d) { const { S } = P; yield* P.clip(A, "kaze.seals"); for (const s of [-1, 1]) { at(P, A, "smoke", home + s * S * 0.95); at(P, A, "clone", home + s * S * 0.95); } P.puff(A, "smoke"); yield* P.clip(A, one(P, ["kaze.scarf"])); yield* P.wait(A, 0.3); }],
    },
    ren: {
      show: [U, "room", (...a) => window.Moves.SOLO.ren(...a)],
      train: clips(C, "ren.combo", ["pump", "dusty", "ren.combo"]), win: clips(6, "ren.win"), 
      laps: [8, "room", function* (P, A, home, far, d) { yield* P.clip(A, "ready"); const n = some(P, 1, 2); for (let k = 0; k < n; k++) { P.puff(A, "speed"); yield* P.go(A, far); yield* P.go(A, home); } A.d = d; yield* P.wait(A, 0.3, "crouch", "closed"); P.puff(A, "sweat"); yield* P.wait(A, 0.8, "crouch", "happy"); yield* P.clip(A, "pump"); }],
      oops: [6, "room", function* (P, A, home, far, d) { yield* P.clip(A, "ready"); yield* P.go(A, home + d * P.S * rnd(P, 1.4, 2.2), { through: true }); const v = A.v; A.v = 0; yield* P.clip(A, "trip", (B, q) => { if (q < 0.16) B.x = Math.max(P.lo, Math.min(P.hi, B.x + (v / 60) * (1 - q * 6))); }); A.v = 0; yield* stroll(P, A, home); }],
      dive: [5, "room", function* (P, A, home, far, d) { yield* P.go(A, home + d * P.S, { through: true }); yield* P.leap(A, home + d * P.S * 2.4, P.S * 0.95); yield* P.go(A, far); yield* P.clip(A, one(P, ["ren.flex", "ren.win"])); yield* P.go(A, home); }],
      super: [R, "spot", function* (P, A) { yield* P.clip(A, "tap"); yield* P.clip(A, "ren.super"); yield* P.clip(A, "yawn"); }],
      kick: [5, "room", function* (P, A, home, far, d) { A.d = d; yield* P.clip(A, "kick"); const p = P.last; for (let i = 0; i < 240 && p && P.now() < p.land; i++) { P.rec(A, "stand", 0, 0, "open"); yield; } yield* P.clip(A, one(P, ["shrug", "talk.meh"])); }],
    },
    nova: {
      show: [U, "room", (...a) => window.Moves.SOLO.nova(...a)],
      salute: clips(6, "nova.salute"), 
      patrol: [8, "room", function* (P, A, home, far, d) { yield* stroll(P, A, home + d * P.S * rnd(P, 1, 1.8)); yield* P.clip(A, "nova.scan"); yield* stroll(P, A, home); yield* P.clip(A, one(P, ["nova.salute"])); }],
      lowgrav: [7, "room", function* (P, A, home, far, d) { const { S } = P, n = some(P, 2, 3); for (let k = 0; k < n; k++) { const x0 = A.x, x1 = k === n - 1 ? home : home + d * S * 0.85 * (k + 1) * (k < n - 1 ? 1 : 0); P.puff(A, "dust"); if (Math.abs(x1 - x0) > 2) A.d = sgn(x1 - x0); const c = window.Acts.get("nova.float"); yield* P.path(A, 1.15, (q) => ({ x: x0 + (x1 - x0) * q, up: S * 0.62 * 4 * q * (1 - q), m: "k:nova.float", p: Math.floor(q * (c.n - 1)), e: "happy" })); land(P, A); yield* P.wait(A, 0.12, "crouch"); } A.d = d; yield* P.clip(A, "nova.hips"); }],
      hop: [5, "room", function* (P, A, home, far, d) { P.puff(A, "beam"); yield* P.wait(A, 0.22, "stand", "closed"); yield* P.gone(A, 0.4, far); P.puff(A, "beam"); yield* P.gone(A, 0.25); A.d = -d; yield* P.clip(A, "peer"); P.puff(A, "beam"); yield* P.wait(A, 0.22, "stand", "closed"); yield* P.gone(A, 0.4, home); P.puff(A, "beam"); yield* P.gone(A, 0.25); A.d = d; yield* P.clip(A, "shrug"); }],
      wish: [2, "spot", function* (P, A) { P.puff(A, "starfall"); yield* P.wait(A, 1.2, "front"); yield* P.clip(A, "nova.salute"); }],
      stars: [R, "spot", function* (P, A) { P.puff(A, "moon"); yield* P.wait(A, 0.6, "front"); const c = window.Acts.get("nova.float"); yield* P.path(A, 3, (q) => ({ up: P.S * 0.55 * Math.sin(Math.min(1, q * 1.02) * Math.PI), m: "k:nova.float", p: Math.floor(((q * 3) % 1) * (c.n - 1)), e: "happy" })); land(P, A); yield* P.clip(A, "nova.salute"); }],
    },
    rook: {
      show: [U, "room", (...a) => window.Moves.SOLO.rook(...a)],
      coin: [C, "room", function* (P, A, home, far, d) { A.d = d; if (P.rand() < 0.7) return yield* P.clip(A, "rook.coin"); // (three times out of ten it gets away from Rook)
        yield* P.clip(A, "peer", null, 0.6); const p = P.toss(A, "coin", { x: 12, y: 34, vx: 45 + P.rand() * 40, vy: 230, g: 626, bounce: 0.5, rest: 4 }); yield* P.wait(A, 0.5); yield* P.clip(A, "startle"); yield* P.fetch(A, p, "surprised"); yield* P.clip(A, "rook.collar"); }],
      tip: clips(6, "rook.tip"), deduce: clips(8, "rook.look", "think", "rook.note"),
      tracks: [9, "room", function* (P, A, home, far, d) { const n = some(P, 2, 4), x0 = A.x; for (let k = 0; k < n; k++) { const a = x0 + d * P.S * 0.375 * k; yield* P.clip(A, "rook.sneak", (B, q) => { B.x = a + d * P.S * 0.375 * q; }); } yield* P.clip(A, "rook.look"); yield* P.clip(A, one(P, ["rook.note", "think", "shrug"])); yield* stroll(P, A, home); }],
      tail: [6, "room", function* (P, A, home, far, d) { for (let k = 0; k < 2; k++) { yield* stroll(P, A, home + d * P.S * (0.7 + k * 0.7)); A.d = -d; yield* P.wait(A, rnd(P, 0.4, 0.8), "stand", "focus"); A.d = d; } P.puff(A, "bang"); yield* P.clip(A, "startle"); yield* P.go(A, home); yield* P.clip(A, "rook.collar"); }],
      rain: [R, "spot", function* (P, A) { P.puff(A, "rain"); yield* P.wait(A, 0.4, "front"); yield* P.clip(A, "rook.collar"); yield* P.clip(A, "rook.tip"); }],
    },
    lune: {
      show: [U, "room", (...a) => window.Moves.SOLO.lune(...a)],
      laugh: clips(9, "lune.laugh"), hair: clips(C, "lune.hair", ["lune.laugh", "pout"]), bat: clips(9, "lune.bat"), flourish: clips(8, "lune.flourish"),
      waltz: [9, "room", function* (P, A, home, far, d) { const { S } = P; yield* P.clip(A, "lune.curtsy", null, 1.3); P.puff(A, "petalfall"); const w = S * rnd(P, 1.1, 1.6), x0 = home; A.d = d; const n = some(P, 1, 2);
        for (let k = 0; k < n; k++) for (const [a, b] of [[0, 1], [1, 0]]) { yield* twirl(P, A, 2, 1.15, (q) => { const e = q * q * (3 - 2 * q); A.x = x0 + d * w * (a + (b - a) * e); A.lift = Math.abs(Math.sin(q * Math.PI * 2)) * S * 0.09; }); } A.x = x0; yield* P.clip(A, "lune.flourish"); }],
      glide: [8, "room", function* (P, A, home, far, d) { const { S } = P, x0 = A.x, x1 = home + d * S * rnd(P, 1.6, 2.6); yield* P.clip(A, "lune.hair"); for (const [a, b] of [[x0, x1], [x1, x0]]) { yield* P.path(A, 1.25, (q, i) => { const e = q * q * (3 - 2 * q); return { x: a + (b - a) * e, up: S * (0.12 + 0.5 * Math.sin(q * Math.PI)), p: (i >> 2) % 8, r: 9 * Math.cos(q * Math.PI) * -1 }; }); yield* P.path(A, 0.45, (q) => ({ up: S * 0.12 * (1 - q), m: "k:lune.float", p: Math.floor(q * 10), e: "open" })); } land(P, A); yield* P.clip(A, one(P, ["lune.laugh", "lune.curtsy"])); }],
      mist: [6, "room", function* (P, A, home, far, d) { P.puff(A, "bats"); yield* P.gone(A, 0.9, home + d * P.S * rnd(P, 1, 2.2)); P.puff(A, "bats-in"); yield* P.gone(A, 0.55); A.d = -d; yield* P.clip(A, "lune.hair"); P.puff(A, "bats"); yield* P.gone(A, 0.8, home); P.puff(A, "bats-in"); yield* P.gone(A, 0.55); A.d = d; yield* P.clip(A, "lune.laugh"); }],
      moon: [R, "spot", function* (P, A) { const { S } = P, c = window.Acts.get("lune.float"); yield* P.clip(A, "lune.sigh"); P.puff(A, "moon"); yield* P.path(A, 4.1, (q, i) => ({ up: S * 0.62 * Math.min(1, Math.sin(q * Math.PI) * 1.7) ** 1.4 + Math.sin(i / 14) * S * 0.02 * Math.sin(q * Math.PI), m: "k:lune.float", p: Math.floor(((q * 1.7) % 1) * (c.n - 1)), e: q < 0.35 || q > 0.85 ? "closed" : "open" })); A.up = 0; yield* P.clip(A, "lune.curtsy"); }],
    },
    sunny: {
      show: [U, "room", (...a) => window.Moves.SOLO.sunny(...a)],
      peace: clips(8, "sunny.peace"), heart: clips(8, "sunny.heart"), dance: clips(8, "sunny.dance", ["sunny.pose", "sunny.peace"]),
      spins: [7, "room", function* (P, A, home, far, d) { const w = P.S * rnd(P, 0.8, 1.3); yield* twirl(P, A, 2, 1, (q) => { A.x = home + d * w * q; }); P.puff(A, "sparkle"); yield* P.clip(A, "sunny.peace"); yield* P.go(A, home); }],
      skips: [8, "room", function* (P, A, home, far, d) { yield* P.go(A, home + d * P.S * rnd(P, 1.6, 2.8)); yield* P.clip(A, one(P, ["wave", "sunny.heart", "sunny.peace"])); yield* P.go(A, home); P.puff(A, "notes"); }],
      cartwheel: [6, "room", function* (P, A, home, far, d) { const { S } = P, x0 = A.x, x1 = home + d * S * 1.9; yield* P.clip(A, "ready"); yield* P.path(A, 0.85, (q) => ({ x: x0 + (x1 - x0) * q, up: Math.sin(q * Math.PI) * S * 0.12, r: 360 * q, mid: 1, m: "k:spin.f", p: 2, e: "happy" })); land(P, A); yield* P.clip(A, "joy"); yield* P.go(A, home); }],
      concert: [R, "spot", function* (P, A) { P.puff(A, "spotlight"); yield* P.clip(A, "sunny.sing"); P.puff(A, "confetti"); yield* P.clip(A, "sunny.dance"); P.puff(A, "confetti"); yield* P.clip(A, "sunny.heart"); }],
    },
    hazel: {
      show: [U, "room", (...a) => window.Moves.SOLO.hazel(...a)],
      brew: clips(C, "hazel.stir"), fizzle: clips(9, "hazel.fizzle"), twirl: clips(7, "hazel.twirl"), 
      errand: [8, "room", function* (P, A, home, far, d) { const { S } = P; yield* P.path(A, 0.3, (q) => ({ up: S * 0.17 * Math.sin((q * Math.PI) / 2) })); yield* P.go(A, far); yield* P.clip(A, "land"); yield* P.clip(A, one(P, ["peer", "think", "dusty"])); yield* P.path(A, 0.3, (q) => ({ up: S * 0.17 * Math.sin((q * Math.PI) / 2) })); yield* P.go(A, home); yield* P.clip(A, "land"); }],
      bumpy: [6, "room", function* (P, A, home, far, d) { const { S } = P, x0 = A.x, x1 = home + d * S * 1.9; yield* P.path(A, 1.3, (q, i) => ({ x: x0 + (x1 - x0) * q, up: S * (0.2 + 0.4 * Math.abs(Math.sin(q * 10)) * q), r: Math.sin(q * 18) * 14, p: (i >> 1) % 8, e: "surprised", fx: i % 10 === 0 ? "puff" : null })); const h = A.up; yield* P.path(A, 0.2, (q) => ({ up: h * (1 - q * q), m: "air", e: "surprised" })); land(P, A); yield* P.wait(A, 0.6, "sit", "dizzy"); yield* P.clip(A, "dusty"); yield* stroll(P, A, home); }],
      wish: [3, "spot", function* (P, A) { P.puff(A, "rune"); yield* P.clip(A, "hazel.wish"); yield* P.clip(A, "giggle"); }],
      levitate: [R, "spot", function* (P, A) { const { S } = P, c = window.Acts.get("hazel.wish"); yield* P.clip(A, "hazel.cast"); P.puff(A, "rune"); P.puff(A, "starfall"); yield* P.path(A, 2.6, (q) => ({ up: S * 0.5 * Math.sin(q * Math.PI), m: "k:hazel.wish", p: Math.floor(q * (c.n - 1)), e: "happy" })); land(P, A); yield* P.clip(A, "hazel.twirl"); }],
    },
    shiro: {
      show: [U, "room", (...a) => window.Moves.SOLO.shiro(...a)],
      light: clips(C, "shiro.lift"), circle: clips(6, "shiro.circle"),
      // one of the flames has wandered off again
      stray: [8, "room", function* (P, A, home, far, d) { const x = home + d * P.S * rnd(P, 1.5, 2.2); A.d = d; P.puff(A, "question"); at(P, A, "stray", x + d * P.S * 0.26); yield* P.clip(A, "peer"); yield* slow(P, A, x - d * P.S * 0.1, 130); yield* P.clip(A, "shiro.coax"); yield* slow(P, A, home, 110); A.d = d; }],
      drift: [8, "room", function* (P, A, home, far, d) { yield* P.go(A, home + d * P.S * rnd(P, 1.4, 2.6)); yield* P.clip(A, one(P, ["shiro.sleeves", "peer", "shiro.mask"])); yield* P.go(A, home); }],
      vanish: [6, "room", function* (P, A, home, far, d) { P.puff(A, "wisps-out"); yield* P.gone(A, 0.85, home + d * P.S * rnd(P, 1, 2)); P.puff(A, "wisps-in"); yield* P.gone(A, 0.5); A.d = -d; yield* P.clip(A, "shiro.lift"); P.puff(A, "wisps-out"); yield* P.gone(A, 0.8, home); P.puff(A, "wisps-in"); yield* P.gone(A, 0.5); A.d = d; }],
      lights: [4, "spot", function* (P, A) { yield* P.clip(A, "shiro.lift"); P.puff(A, "lights"); yield* P.wait(A, 1.4, "front", "open"); yield* P.wait(A, 1.8, "front", "happy"); }],
      tails: [R, "spot", function* (P, A) { yield* P.clip(A, "shiro.release"); yield* P.clip(A, "shiro.mask"); }],
    },
    raiden: {
      show: [U, "room", (...a) => window.Moves.SOLO.raiden(...a)],
      // there and back before the yawn is over
      flash: [C, "room", function* (P, A, home, far, d) { const x = home + d * P.S * rnd(P, 1.6, 2.8); A.d = d; yield* P.clip(A, "raiden.nape", null, 1); yield* P.blink(A, x); yield* P.wait(A, rnd(P, 0.1, 0.2), "crouch", "focus"); yield* P.blink(A, home); A.d = d; yield* P.clip(A, one(P, ["yawn", "shrug", "raiden.nape"])); }],
      cut: [5, "room", function* (P, A, home, far, d) { const { S } = P, x0 = A.x, x1 = home + d * S * 2.3; A.d = d; P.mark(A, "leaf", x0 + d * S * 1.15, { at: 0.659 }); yield* P.clip(A, "raiden.draw"); yield* P.blink(A, x1); yield* P.clip(A, "raiden.sheath", (B, q) => { if (!B.cut && q >= 0.625) { B.cut = 1; P.mark(B, "stormcuts", x0 + d * S * 1.15); } }); yield* P.wait(A, 0.3); yield* slow(P, A, home, 120); A.d = d; }],
      arc: clips(7, "raiden.arc"), count: clips(5, "raiden.count"), shock: clips(5, "raiden.static", ["dusty", "shrug", "talk.meh"]),
      // sets off somewhere, falls asleep on the way, and makes up the time
      late: [7, "room", function* (P, A, home, far, d) { yield* slow(P, A, home + d * P.S * rnd(P, 0.7, 1.1), 90); yield* P.clip(A, "doze"); yield* P.blink(A, home + d * P.S * rnd(P, 2, 2.8)); yield* P.clip(A, "peer"); yield* P.clip(A, "shrug"); yield* P.blink(A, home); A.d = d; }],
      split: [R, "spot", function* (P, A) { yield* P.clip(A, "raiden.count"); yield* P.clip(A, "raiden.up", (B, q) => { if (!B.cut && q >= 0.4) { B.cut = 1; P.puff(B, "boltsplit"); P.puff(B, "shock"); } }); yield* P.clip(A, "raiden.sheath"); yield* P.clip(A, "yawn"); }],
    },
    momo: {
      show: [U, "room", (...a) => window.Moves.SOLO.momo(...a)],
      // over there by way of the ceiling, and a normal walk back
      launch: [7, "room", function* (P, A, home, far, d) { A.d = d; yield* P.clip(A, "momo.slam", null, 0.62); yield* window.Moves.fly(P, A, home + d * P.S * rnd(P, 1.5, 2.4), P.S * rnd(P, 1, 1.4)); yield* P.clip(A, one(P, ["momo.win", "momo.hips", "dusty"])); yield* P.go(A, home); A.d = d; }],
      combo: clips(8, "momo.jabs", ["momo.win", "talk.wow"]),
      snack: [C, "spot", function* (P, A) { yield* P.clip(A, "momo.hungry"); yield* P.clip(A, "momo.bun"); if (P.rand() < 0.4) { yield* P.clip(A, "momo.hungry"); yield* P.clip(A, "momo.bun"); } }],
      train: [6, "spot", function* (P, A) { yield* P.clip(A, "momo.squat"); yield* P.clip(A, one(P, ["momo.win", "momo.hungry"])); }],
      // a very good punch. Too good: now the glove won't come out of the floor
      stuck: [5, "room", function* (P, A, home, far, d) { const { S } = P; A.d = d; yield* P.clip(A, "momo.slam"); yield* P.clip(A, "momo.stuck"); const x0 = A.x, x1 = home - d * Math.min(S * 0.9, Math.max(0, d > 0 ? home - P.lo : P.hi - home)); P.puff(A, "dirt"); yield* P.path(A, 0.42, (q) => ({ x: x0 + (x1 - x0) * q, keep: 1, up: Math.sin(q * Math.PI) * S * 0.5, m: "tuck", p: 7 - spin(q) })); land(P, A); yield* P.wait(A, 0.7, "sit", "dizzy"); yield* P.clip(A, "dusty"); yield* stroll(P, A, home); A.d = d; }],
      boulder: [R, "spot", function* (P, A) { yield* P.clip(A, "momo.smash"); yield* P.clip(A, "dusty"); yield* P.clip(A, "momo.win"); }],
    },
    byte: {
      show: [U, "room", (...a) => window.Moves.SOLO.byte(...a)],
      win: clips(9, "byte.play", "byte.win"), lose: clips(8, "byte.play", "byte.rage"), 
      lag: [9, "room", function* (P, A, home, far, d) { const { S } = P; yield* stroll(P, A, home + d * S * 0.5); for (let k = 0; k < 2; k++) { P.puff(A, "glitch"); yield* P.wait(A, rnd(P, 0.3, 0.7), "walk", "open", 2); const x = A.x; yield* P.gone(A, 0.05, x + d * S * 0.42); P.puff(A, "glitch"); yield* P.wait(A, 0.15, "walk", "open", 5); yield* P.gone(A, 0.05, x); } P.puff(A, "question"); yield* P.wait(A, 0.7, "front", "surprised"); yield* P.clip(A, "shrug"); yield* stroll(P, A, home); }],
      lines: [9, "room", function* (P, A, home, far, d) { const { S } = P, n = some(P, 1, 3); yield* P.clip(A, "ready"); for (const [to, dir] of [[far, d], [home, -d]]) { yield* P.go(A, A.x + dir * S * 0.6, { through: true }); for (let k = 0; k < n && Math.abs(to - A.x) > S * 1.7; k++) { const x0 = A.x, h = rnd(P, 0.35, 0.8), full = P.rand() < 0.5; P.puff(A, "dust"); yield* P.path(A, 0.46 + h * 0.3, (q) => ({ x: x0 + dir * S * 1.1 * q, keep: 1, up: S * h * 4 * q * (1 - q), r: full && h > 0.55 ? -360 * q : Math.sin(q * Math.PI) * -18, mid: 1, e: "focus" })); land(P, A); A.v = dir * A.top * 0.7; } yield* P.go(A, to); } yield* P.clip(A, one(P, ["byte.gg", "pump", "shrug"])); }],
      loop: [R, "spot", function* (P, A) { const { S } = P, H = S * 1.9; yield* P.clip(A, "peer"); P.puff(A, "portal"); yield* P.wait(A, 0.35, "front", "surprised"); for (let k = 0; k < 4; k++) { yield* P.gone(A, 0.04, A.x, H); yield* P.path(A, 0.4 - k * 0.04, (q) => ({ up: H * (1 - q * q), m: "tuck", p: spin(q, 2), fx: q > 0.98 ? "portal" : null })); } A.up = 0; yield* P.gone(A, 0.5, A.x); P.puff(A, "glitch"); land(P, A); yield* P.wait(A, 0.9, "sit", "dizzy"); yield* P.clip(A, "byte.gg"); }],
    },
  };

  // ---------------------------------------------------------------- the animals
  // the same idea with paws: small building blocks, mixed differently for every animal
  const hopUp = function* (P, A, h, sec = 0.36, e = "happy") { for (let i = 0; i < 6; i++) { P.rec(A, "crouch", 0, 0, e); yield; } A.sq = 1.12; const n = Math.round(sec * 60); for (let i = 1; i <= n; i++) { A.lift = Math.sin((i / n) * Math.PI) * P.S * h; P.rec(A, "air", 0, 0, e); yield; } land(P, A); P.rec(A, "stand", 0, 0, e); yield; };
  const G = {
    // its own ball: a nudge, it bounces away and rolls, and off the pet goes after it
    ball: [C, "room", function* (P, A, home, far, d) { A.d = d; const n = some(P, 1, 3); let p = P.toss(A, "ball", { x: 33, y: 4, vx: 90 + P.rand() * 60, vy: 150 + P.rand() * 80, g: 600, bounce: 0.58, delay: 0.75, rest: 6 });
      yield* P.wait(A, 0.45, "crouch", "focus"); yield* wiggle(P, A, 0.3);
      for (let k = 0; k < n; k++) { yield* P.wait(A, 0.18, "stand", "happy"); yield* P.go(A, p.x - sgn(p.x - A.x) * P.S * 0.5); for (let i = 0; i < 360 && P.now() < p.land; i++) { A.d = sgn(p.x - A.x); P.rec(A, "crouch", 0, Math.sin(i / 2.4) * 3, "focus"); yield; }
        if (k < n - 1) { const x = p.x; yield* P.go(A, x + (x > A.x ? -1 : 1) * P.S * 0.46, { px: 140 }); p.take(); A.d = P.rand() < 0.5 && Math.abs(x - home) > P.S ? sgn(home - x) : sgn(x - A.x) || d; p = P.toss(A, "ball", { x: 29, y: 4, vx: 70 + P.rand() * 70, vy: 130 + P.rand() * 90, g: 600, bounce: 0.58, rest: 6 }); } }
      yield* P.leap(A, p.x - sgn(p.x - A.x) * P.S * 0.12, P.S * 0.34, "hop"); A.v = 0; p.take(); yield* P.wait(A, 0.9, "sit", "happy"); }],
    tail: [C, "spot", function* (P, A) { const n = some(P, 6, 10), x0 = A.x, r = P.S * 0.13; let D = A.d; yield* P.wait(A, 0.5, "sit", "focus"); // round and round in a tight circle, faster and faster
      for (let k = 0; k <= n; k++) { const a = k ? x0 - D * r : x0, b = k === n ? x0 : x0 + D * r; A.d = D; yield* P.path(A, Math.max(0.17, 0.3 - k * 0.02) * (k && k < n ? 1 : 0.6), (q, i) => ({ x: a + (b - a) * (0.5 - Math.cos(q * Math.PI) / 2), keep: 1, m: "run", p: (i >> 2) % 4, e: "focus" })); if (k % 3 === 1) P.puff(A, "dust"); D = -D; }
      yield* P.wait(A, 0.9, "sit", "dizzy"); yield* P.wait(A, 0.5, "front", "happy"); }],
    bug: [C, "room", function* (P, A, home, far, d) { A.d = d; P.puff(A, "bug"); yield* P.wait(A, 0.35, "stand", "surprised"); yield* wiggle(P, A, 0.6); yield* P.leap(A, A.x + d * P.S * 0.42, P.S * 0.32, "hop"); yield* P.wait(A, 0.5, "crouch", "focus"); yield* P.wait(A, 0.5, "front", one(P, ["surprised", "open"])); yield* stroll(P, A, home); }],
    butterfly: [U, "room", function* (P, A, home, far, d) { A.d = d; P.puff(A, "butterfly"); yield* P.wait(A, 0.6, "sit", "surprised"); for (let k = 0; k < 2; k++) { yield* P.go(A, home + d * P.S * 0.45 * (k + 1)); yield* hopUp(P, A, 0.3 + P.rand() * 0.15); } yield* P.wait(A, 0.7, "sit", "happy"); yield* stroll(P, A, home); }],
    zoom: [8, "room", function* (P, A, home, far, d) { yield* wiggle(P, A, 0.5); A.d = d; P.puff(A, "speed"); const n = some(P, 1, 2); for (let k = 0; k < n; k++) { yield* P.go(A, far); yield* P.go(A, home); } yield* P.wait(A, 0.8, one(P, ["bow", "front", "sit"]), "happy"); }],
    stalk: [8, "room", function* (P, A, home, far, d) { A.d = d; for (let k = 0; k < 3; k++) { yield* P.go(A, A.x + d * P.S * 0.22, { px: 42 }); yield* P.wait(A, rnd(P, 0.3, 0.6), "crouch", "focus"); } yield* wiggle(P, A, 0.55); yield* P.leap(A, A.x + d * P.S * 1.1, P.S * 0.4, "pounce"); yield* P.wait(A, 0.35, "crouch", "focus"); yield* P.wait(A, 0.6, "front", "happy"); yield* stroll(P, A, home); }],
    binky: [C, "spot", function* (P, A) { const n = some(P, 2, 4); for (let k = 0; k < n; k++) { yield* P.path(A, 0.46, (q) => ({ up: Math.sin(q * Math.PI) * P.S * 0.42, r: Math.sin(q * Math.PI * 2) * 22 * (k % 2 ? 1 : -1), m: "air", e: "happy" })); land(P, A); if (P.rand() < 0.5) A.d = -A.d; yield* P.wait(A, 0.1, "crouch", "happy"); } yield* P.wait(A, 0.5, "front", "happy"); }],
    dig: [8, "spot", function* (P, A) { const n = some(P, 7, 11); yield* P.wait(A, 0.4, "bow", "focus"); for (let k = 0; k < n; k++) { P.puff(A, "dirt"); for (let i = 0; i < 9; i++) { P.rec(A, "bow", 0, i < 5 ? 3 : -1, "focus"); yield; } } yield* P.wait(A, 0.35, "stand", "surprised"); if (P.rand() < 0.7) { const p = P.toss(A, "bone", { x: 28, y: 6, vx: 22 + P.rand() * 24, vy: 200, g: 620, bounce: 0.4, rest: 3 }); yield* P.fetch(A, p, "happy"); } else P.puff(A, "question", "front"); yield* P.wait(A, 1, "front", "happy"); }],
    roll: [7, "room", function* (P, A, home, far, d) { const n = some(P, 1, 2), x0 = A.x, mid = P.top(A, "sit") / 2; A.d = d; yield* P.wait(A, 0.3, "crouch", "happy"); yield* P.path(A, 0.62 * n + 0.1, (q) => ({ x: x0 + d * P.S * 0.95 * n * q, r: 360 * n * q, mid, m: "sit", e: "happy" })); land(P, A); yield* P.wait(A, 0.7, "sit", one(P, ["dizzy", "happy"])); yield* stroll(P, A, home); }],
    flop: [7, "spot", function* (P, A) { yield* P.wait(A, 0.7, "sit", "closed"); P.puff(A, "zz", "sleep"); yield* P.wait(A, rnd(P, 1.8, 3), "sleep", "closed"); P.puff(A, "bang", "stand"); yield* hopUp(P, A, 0.16, 0.26, "surprised"); yield* P.wait(A, 0.6, "front", "open"); }],
    sniff: [9, "room", function* (P, A, home, far, d) { const n = some(P, 2, 3); for (let k = 0; k < n; k++) { yield* stroll(P, A, home + d * P.S * 0.55 * (k + 1)); for (let i = 0; i < 42; i++) { P.rec(A, "bow", 0, Math.round(Math.sin(i / 3) * 2), "focus"); yield; } } P.puff(A, one(P, ["question", "bulb", "heart"]), "front"); yield* P.wait(A, 0.8, "front", one(P, ["happy", "open"])); yield* stroll(P, A, home); }],
    shake: [7, "spot", function* (P, A) { yield* P.wait(A, 0.3, "stand", "closed"); yield* shaking(P, A, "shaken"); yield* P.wait(A, 0.6, "front", "happy"); }],
    // a puddle to jump in, and then out of it again, dripping
    splash: [8, "room", function* (P, A, home, far, d) { const x = home + d * P.S * 0.85; A.d = d; P.mark(A, "puddle", x); yield* P.wait(A, 0.5, "stand", "surprised"); yield* P.wait(A, 0.3, "crouch", "focus"); yield* P.leap(A, x, P.S * 0.5, "hop"); A.v = 0; P.mark(A, "splash", x);
      const n = some(P, 1, 3); yield* P.wait(A, 0.22, "crouch", "happy"); for (let k = 0; k < n; k++) { yield* hopUp(P, A, 0.26, 0.42); P.mark(A, "splash", x); yield* P.wait(A, 0.16, "crouch", "happy"); }
      yield* P.leap(A, home, P.S * 0.34, "hop"); A.v = 0; yield* P.wait(A, 0.25, "stand", "closed"); yield* shaking(P, A, "shakewet"); yield* P.wait(A, 0.6, "front", "happy"); }],
    stretch: [C, "spot", function* (P, A) { yield* P.wait(A, rnd(P, 0.8, 1.3), "bow", "closed"); yield* P.path(A, 0.5, () => ({ m: "stand", r: -5, e: "closed" })); yield* P.wait(A, 0.7, one(P, ["sit", "front"]), "happy"); }],
    wheel: [8, "spot", function* (P, A) { yield* P.wait(A, 0.2, "crouch", "happy"); P.puff(A, "wheel"); for (let i = 0; i < 116; i++) { P.rec(A, "run", (i >> 2) % 4, 0, "focus"); yield; } P.puff(A, "sweat", "sit"); yield* P.wait(A, 1.2, "sit", "closed"); yield* P.wait(A, 0.5, "front", "happy"); }],
    loot: [8, "room", function* (P, A, home, far, d) { A.d = d; yield* slow(P, A, home + d * P.S * 1.3, 60); A.d = -d; yield* P.wait(A, 0.6, "crouch", "focus"); A.d = d; P.puff(A, "dirt"); yield* P.wait(A, 0.35, "bow", "focus"); const p = P.toss(A, "coin", { x: 28, y: 6, vx: 14, vy: 190, g: 620, bounce: 0.4, rest: 3 }); yield* P.fetch(A, p, "surprised"); A.d = -d; yield* P.go(A, home); yield* P.wait(A, 0.8, "sit", "happy"); }],
    belly: [9, "room", function* (P, A, home, far, d) { yield* P.go(A, home + d * P.S * 0.9, { through: true }); const x0 = A.x, w = P.S * rnd(P, 1.1, 1.8), h = P.top(A, "stand") / 2, low = (k) => -(h - 15) * k * (P.S / 64); A.d = d; A.v = 0; // tips over and goes, flat on its front
      yield* P.path(A, 0.16, (q) => ({ x: x0 + d * w * 0.16 * q, keep: 1, r: 82 * q, mid: h, up: low(q) + Math.sin(q * Math.PI) * P.S * 0.08, m: "stand", e: "happy" })); P.puff(A, "dust");
      yield* P.path(A, 1.05, (q, i) => ({ x: x0 + d * w * (0.16 + 0.84 * (1 - (1 - q) ** 2)), keep: 1, r: 82, mid: h, up: low(1), m: "stand", e: "happy", fx: i % 9 === 0 && q < 0.7 ? "dust" : null })); yield* P.path(A, 0.24, (q) => ({ r: 82 * (1 - q), mid: h, up: low(1 - q) + Math.sin(q * Math.PI) * P.S * 0.12, m: "stand", e: "happy" })); A.ox = 0; land(P, A); yield* P.wait(A, 0.4, "front", "happy"); yield* stroll(P, A, home); }],
    leaps: [9, "room", function* (P, A, home, far, d) { const n = some(P, 2, 3), w = Math.min(Math.abs(far - home) / n, P.S * 1.1); for (const s of [d, -d]) for (let k = 0; k < n; k++) { yield* P.wait(A, rnd(P, 0.15, 0.4), "crouch", "focus"); yield* P.leap(A, A.x + s * w, P.S * rnd(P, 0.5, 0.95), "hop"); } yield* P.go(A, home); yield* P.wait(A, 0.4, "sit", "happy"); }],
    ember: [8, "spot", function* (P, A) { yield* P.path(A, 0.5, (q) => ({ m: "stand", r: -8 * q, e: "closed" })); P.puff(A, one(P, ["ember", "ember", "achoo"])); yield* P.path(A, 0.6, () => ({ m: "stand", r: 6, e: "focus" })); yield* P.wait(A, 0.9, "front", one(P, ["happy", "surprised"])); }],
    fly: [8, "room", function* (P, A, home, far, d) { const x0 = A.x, x1 = home + d * P.S * rnd(P, 1.4, 2.4); for (const [a, b] of [[x0, x1], [x1, x0]]) { yield* P.wait(A, 0.2, "crouch", "focus"); yield* P.path(A, 1.1, (q) => ({ x: a + (b - a) * q * q * (3 - 2 * q), up: P.S * 0.8 * Math.sin(q * Math.PI), m: "air", r: -8 * Math.cos(q * Math.PI), e: "focus" })); land(P, A); yield* P.wait(A, 0.4, "stand"); } }],
    boo: [8, "room", function* (P, A, home, far, d) { P.puff(A, "smoke"); yield* P.gone(A, 0.9, home + d * P.S * rnd(P, 0.8, 1.8)); P.puff(A, "smoke"); P.puff(A, "bang", "front"); yield* P.wait(A, 0.8, "front", "surprised"); yield* P.wait(A, 0.6, "front", "happy"); yield* stroll(P, A, home); }],
    reboot: [8, "spot", function* (P, A) { P.puff(A, "glitch"); yield* P.path(A, 0.5, (q) => ({ m: "stand", r: Math.round(Math.sin(q * 40) * 4), e: "dizzy" })); P.puff(A, "reboot"); yield* P.wait(A, 1.5, "sit", "closed"); P.puff(A, "bulb"); yield* hopUp(P, A, 0.12); yield* P.wait(A, 0.4, "front", "happy"); }],
    gallop: [8, "room", function* (P, A, home, far, d) { yield* P.path(A, 0.5, (q) => ({ m: "stand", r: -16 * Math.sin(q * Math.PI), e: "happy" })); let i = 0; const g = P.go(A, far), b = P.go(A, home); for (const r of [g, b]) while (!r.next().done) { if (i++ % 5 === 0) P.puff(A, "rainbow"); yield; } P.puff(A, "sparkle"); yield* P.wait(A, 0.8, "front", "happy"); }],
    calm: [C, "spot", function* (P, A) { yield* P.wait(A, 0.6, "sit"); P.puff(A, A.id === "capybara" ? "steam" : one(P, ["butterfly", "petalfall"])); yield* P.wait(A, rnd(P, 2, 3.2), "sit", "closed"); yield* P.wait(A, 0.6, "front", "happy"); }],
    split: [8, "spot", function* (P, A) { for (const h of [0.14, 0.26, 0.46]) { yield* hopUp(P, A, h, 0.3 + h * 0.4); A.sq = 0.62; } P.puff(A, "goo"); for (let i = 0; i < 40; i++) { P.rec(A, "stand", 0, Math.round(Math.sin(i / 3) * (5 - i / 8)), "happy"); yield; } }],
    halfway: [9, "room", function* (P, A, home, far, d) { yield* slow(P, A, home + d * P.S * 0.7, 55); yield* P.wait(A, 0.5, "stand", "closed"); P.puff(A, "zz", "sleep"); yield* P.wait(A, 2, "sleep", "closed"); yield* P.wait(A, 0.5, "sit"); yield* slow(P, A, home, 55); }],
    fence: [7, "room", function* (P, A, home, far, d) { const n = some(P, 2, 3); for (let k = 0; k < n; k++) { yield* stroll(P, A, A.x + d * P.S * 0.35); yield* P.leap(A, A.x + d * P.S * 0.5, P.S * 0.42, "hop"); } P.puff(A, "zz", "sit"); yield* P.wait(A, 1.4, "sit", "closed"); yield* stroll(P, A, home); }],
    snub: [8, "spot", function* (P, A) { yield* P.wait(A, 0.5, "front"); A.d = -A.d; yield* P.wait(A, 1.2, "sit", "closed"); A.d = -A.d; yield* P.wait(A, 0.35, "sit", "open"); A.d = -A.d; yield* P.wait(A, 0.8, "sit", "closed"); }],
    honk: [8, "spot", function* (P, A) { const n = some(P, 2, 4); for (let k = 0; k < n; k++) { P.puff(A, "bang"); yield* P.path(A, 0.24, (q) => ({ m: "stand", r: -10 * Math.sin(q * Math.PI), up: Math.sin(q * Math.PI) * P.S * 0.07, e: "surprised" })); A.up = 0; yield* P.wait(A, 0.14, "stand", "open"); if (P.rand() < 0.4) A.d = -A.d; } yield* P.wait(A, 0.4, "front", "happy"); }],
  };
  const wiggle = function* (P, A, sec) { for (let i = 0; i < sec * 60; i++) { P.rec(A, "crouch", 0, Math.round(Math.sin(i / 2.4) * 3), "focus"); yield; } };
  const twist = function* (P, A, n) { for (let k = 0; k < n; k++) { const d = A.d; yield* P.path(A, 0.24, (q) => { if (q >= 0.5) A.d = -d; return { up: Math.sin(q * Math.PI) * P.S * 0.1, m: "stand", e: "happy" }; }); A.lift = null; A.up = 0; } }; // (a little jump, and it's facing the other way)
  const shaking = function* (P, A, what) { P.puff(A, what); for (let i = 0; i < 48; i++) { P.rec(A, "stand", 0, Math.round(Math.sin(i * 1.05) * 6 * Math.min(1, i / 8, (48 - i) / 14)), "closed"); yield; } };
  // ...and one thing nobody else does. Its signature: this is how you know who it is with your eyes half shut
  const shuffle = function* (P, A, x, px) { yield* P.go(A, x, { px }); };
  const OWN = {
    // pushes something slowly off an edge only it can see, looking right at you
    cat: ["knock", "room", function* (P, A, home, far, d) { A.d = d; const p = P.toss(A, "coin", { x: 24, y: 4, vx: 0, vy: 0, rest: 9 }); yield* P.wait(A, 0.9, "sit", "open"); let x = p.x, q = p;
      for (let k = 0; k < 2; k++) { q.take(); q = P.toss(A, "coin", { x: 24 + k * 7, y: 4, vx: 26, vy: 20, rest: 9 }); yield* P.wait(A, 0.22, "crouch", "focus"); yield* P.wait(A, 0.8, "front", "open"); }
      q.take(); q = P.toss(A, "coin", { x: 38, y: 5, vx: 190, vy: 150, g: 620, bounce: 0.5, rest: 1.6 }); yield* P.wait(A, 0.3, "crouch", "focus"); yield* P.wait(A, 0.5, "front", "surprised"); A.d = -d; yield* P.wait(A, 1.5, "sit", "closed"); }],
    // sees something that isn't there. Then it's gone, and so is the cat
    blackcat: ["omen", "spot", function* (P, A) { A.d = -A.d; yield* P.wait(A, 1.6, "sit", "open"); yield* P.wait(A, 0.5, "stand", "surprised"); P.puff(A, "gloom"); yield* P.wait(A, 0.9, "crouch", "focus"); P.puff(A, "smoke"); yield* P.gone(A, 0.8, A.x); P.puff(A, "smoke"); A.d = -A.d; yield* P.wait(A, 1.6, "sit", "closed"); }],
    // throws its own stick, brings it back, forgets why
    shiba: ["fetch", "room", function* (P, A, home, far, d) { A.d = d; yield* hopUp(P, A, 0.16, 0.26); const p = P.toss(A, "bone", { x: 28, y: 10, vx: 210, vy: 190, g: 600, bounce: 0.4, rest: 4 }); yield* P.fetch(A, p, "happy"); yield* P.go(A, home); const q = P.toss(A, "bone", { x: 26, y: 6, vx: 6, vy: 0, rest: 3 }); yield* P.wait(A, 0.7, "bow", "happy"); yield* P.wait(A, 1, "sit", "open"); P.puff(A, "question", "front"); yield* P.wait(A, 1, "front", "open"); }],
    // out one way, back the other, and nobody saw a thing
    fox: ["scheme", "room", function* (P, A, home, far, d) { A.d = d; yield* P.wait(A, 0.6, "sit", "focus"); P.puff(A, "dots", "sit"); yield* P.wait(A, 1.1, "sit", "closed"); P.puff(A, "bulb", "sit"); yield* P.wait(A, 0.6, "sit", "surprised"); yield* P.go(A, home + d * P.S * 0.8, { px: 70 }); A.d = -d; yield* P.wait(A, 0.5, "crouch", "focus"); A.d = d; yield* P.wait(A, 0.4, "crouch", "focus"); yield* P.leap(A, home + d * P.S * 1.7, P.S * 0.45, "pounce"); yield* P.go(A, home); yield* P.wait(A, 0.9, "sit", "happy"); }],
    // its hoard: three coins, and it lies down on every one
    dragon: ["hoard", "spot", function* (P, A) { const L = []; for (let k = 0; k < 3; k++) { P.puff(A, "dirt"); L.push(P.toss(A, "coin", { x: 20 + k * 2, y: 8, vx: -10 - k * 16, vy: 170 + k * 12, g: 620, bounce: 0.35, rest: 6 })); yield* P.wait(A, 0.42, "bow", "focus"); } yield* P.wait(A, 0.7, "stand", "happy"); A.sq = 0.8; yield* P.wait(A, 2, "sleep", "closed"); P.puff(A, "sparkle"); for (const p of L) p.take(); yield* P.wait(A, 0.8, "front", "happy"); }],
    // thump, thump. Freeze. All clear
    bunny: ["thump", "spot", function* (P, A) { for (const n of [2, 3]) { for (let k = 0; k < n; k++) { yield* P.path(A, 0.15, (q) => ({ up: Math.sin(q * Math.PI) * P.S * 0.05, m: "stand", e: "focus" })); A.up = 0; A.sq = 0.92; P.puff(A, "dust"); yield* P.wait(A, 0.07, "crouch", "focus"); } yield* P.wait(A, 0.8, "front", "surprised"); A.d = -A.d; } yield* P.wait(A, 0.6, "sit", "happy"); }],
    // finds the perfect pebble and presents it, like penguins do
    penguin: ["present", "room", function* (P, A, home, far, d) { A.d = d; const p = P.toss(A, "pebble", { x: 86, y: 4, vx: 0, vy: 0, rest: 9 }); yield* P.wait(A, 0.5, "stand", "surprised"); yield* P.fetch(A, p, "happy"); yield* shuffle(P, A, home, 85); P.toss(A, "pebble", { x: 22, y: 6, vx: 8, vy: 30, rest: 3.2 }); yield* P.wait(A, 1.1, "bow", "closed"); P.puff(A, "heart", "front"); yield* P.wait(A, 1.4, "front", "happy"); }],
    // sits, and sits, and SNAP
    frog: ["snap", "spot", function* (P, A) { P.puff(A, "bug"); yield* P.wait(A, 1.7, "sit", "closed"); yield* P.wait(A, 0.3, "crouch", "focus"); yield* P.path(A, 0.42, (q) => ({ up: Math.sin(q * Math.PI) * P.S * 0.62, m: "air", e: "surprised" })); land(P, A); yield* P.wait(A, 0.5, "crouch", "closed"); A.sq = 1.1; yield* P.wait(A, 1.2, "sit", "happy"); }],
    // full speed, then the legs go four ways
    corgi: ["sploot", "room", function* (P, A, home, far, d) { yield* wiggle(P, A, 0.4); yield* P.go(A, home + d * P.S * 1.1, { through: true }); const x0 = A.x; yield* P.path(A, 0.7, (q, i) => ({ x: x0 + d * P.S * 0.6 * (1 - (1 - q) ** 2), keep: 1, m: "sleep", e: "happy", fx: i % 7 === 0 ? "dust" : null })); A.v = 0; A.sq = 0.82; yield* P.wait(A, 1.8, "sleep", "happy"); yield* hopUp(P, A, 0.14, 0.24); yield* P.go(A, home); }],
    // arms up, as big as it gets. It isn't very big
    redpanda: ["bigbear", "spot", function* (P, A) { yield* P.wait(A, 0.4, "stand", "surprised"); const h = P.top(A, "front") / 2; yield* P.path(A, 1.3, (q, i) => ({ m: "front", up: 0, r: Math.sin(i / 4) * 3, mid: h, e: "focus" })); for (let k = 0; k < 2; k++) { A.sq = 1.13; yield* P.wait(A, 0.5, "front", "focus"); } yield* P.path(A, 0.3, (q) => ({ m: "sit", r: -26 * Math.sin(q * Math.PI), e: "surprised" })); yield* P.wait(A, 1.2, "sit", "closed"); }],
    // one for now, one for later, one for much later
    hamster: ["stuff", "spot", function* (P, A) { for (let k = 0; k < 4; k++) { const p = P.toss(A, "pebble", { x: 20, y: 12, vx: 4, vy: 60, rest: 4 }); yield* P.wait(A, 0.34, "sit", "surprised"); p.take(); for (let i = 0; i < 20; i++) { A.sq = 1 - 0.04 * (k + 1) + Math.sin(i / 1.6) * 0.03; P.rec(A, "sit", 0, 0, "closed"); yield; } } A.sq = 0.82; yield* P.wait(A, 0.9, "front", "surprised"); P.puff(A, "crumbs", "front"); yield* hopUp(P, A, 0.1, 0.2); yield* P.wait(A, 0.8, "sit", "happy"); }],
    // something lands on its head. This changes nothing
    capybara: ["unmoved", "spot", function* (P, A) { yield* P.wait(A, 0.8, "sit", "closed"); const top = P.top(A, "sit") + 4, p = P.toss(A, "ball", { x: 7, y: top + 40, vx: 0, vy: 0, g: 420, rest: 5 }); for (let i = 0; i < 26; i++) { P.rec(A, "sit", 0, 0, "closed"); yield; } p.take(); P.toss(A, "ball", { x: 7, y: top, vx: 46, vy: 105, g: 420, bounce: 0.5, rest: 1.8 }); A.sq = 0.93; yield* P.wait(A, 0.9, "sit", "open"); yield* P.wait(A, 2.2, "sit", "closed"); }],
    // the itch no tree can hide from
    bear: ["scratch", "spot", function* (P, A) { yield* P.wait(A, 0.4, "front", "focus"); for (let i = 0; i < 130; i++) { A.sq = 1.03 + Math.sin(i / 5) * 0.06; P.rec(A, "front", 0, Math.sin(i / 5 + 1) * 4, i < 70 ? "focus" : "closed"); yield; } A.sq = 1; yield* P.wait(A, 0.6, "front", "happy"); yield* P.wait(A, 1.2, "sleep", "closed"); }],
    // peeks. Too much. Peeks again
    ghost: ["peek", "room", function* (P, A, home, far, d) { const { S } = P; for (const x of [home + d * S * 0.9, home + d * S * 0.3]) { yield* P.gone(A, 0.7, x); A.d = -A.d; yield* P.wait(A, 0.75, "front", "surprised"); } yield* P.gone(A, 0.9, home); P.puff(A, "heart", "front"); yield* P.wait(A, 1.2, "front", "closed"); yield* P.wait(A, 0.5, "front", "happy"); }],
    // very sure of where it's going. It isn't there
    duck: ["march", "room", function* (P, A, home, far, d) { for (const [k, x] of [[0, home + d * P.S * 1.2], [1, home + d * P.S * 0.3], [2, home + d * P.S * 0.9]]) { yield* P.go(A, x, { px: 150 }); if (k < 2) { P.puff(A, "question", "front"); yield* P.wait(A, 0.55, "front", "open"); } } P.puff(A, "bang"); yield* P.path(A, 0.3, (q) => ({ m: "stand", r: -12 * Math.sin(q * Math.PI), e: "surprised" })); yield* P.go(A, home); }],
    // tries to sit. Keeps going
    panda: ["topple", "room", function* (P, A, home, far, d) { A.d = d; yield* P.wait(A, 0.6, "sit", "happy"); const x0 = A.x, w = Math.min(P.S * 0.5, Math.max(0, d > 0 ? x0 - P.lo : P.hi - x0)), mid = P.top(A, "sit") / 2; yield* P.path(A, 0.5, (q) => ({ m: "sit", r: -14 * Math.sin(q * Math.PI), e: "surprised" })); yield* P.path(A, 1, (q) => ({ x: x0 - d * w * q, keep: 1, r: -360 * q, mid, m: "sit", e: "surprised" })); land(P, A); yield* P.wait(A, 1.3, "sit", "open"); yield* P.wait(A, 1.1, "sit", "closed"); yield* shuffle(P, A, home, 60); }],
    // so fluffy it comes down late
    sheep: ["cloud", "spot", function* (P, A) { yield* P.wait(A, 0.3, "crouch", "happy"); for (const h of [0.3, 0.55]) { yield* P.path(A, 1 + h, (q) => ({ up: Math.sin(q * Math.PI) * P.S * h, r: Math.sin(q * Math.PI * 2) * 5, m: "air", e: "closed" })); A.up = 0; A.sq = 0.88; yield* P.wait(A, 0.3, "stand", "happy"); } yield* P.wait(A, 0.9, "sit", "happy"); }],
    // nose down, tail up: there's something good under here
    pig: ["truffle", "room", function* (P, A, home, far, d) { A.d = d; const x0 = A.x; yield* P.path(A, 1.9, (q, i) => ({ x: x0 + d * P.S * 1.1 * q, m: "bow", r: Math.sin(i / 3) * 3, p: (i >> 3) % 4, e: "focus" })); A.v = 0; P.puff(A, "bang"); yield* P.wait(A, 0.35, "bow", "surprised"); for (let k = 0; k < 3; k++) { P.puff(A, "dirt"); yield* P.wait(A, 0.2, "bow", "focus"); } const p = P.toss(A, "ball", { x: 24, y: 6, vx: 10, vy: 190, g: 620, bounce: 0.35, rest: 3 }); yield* P.fetch(A, p, "happy"); P.puff(A, "crumbs"); yield* P.wait(A, 1.2, "sit", "closed"); P.puff(A, "heart", "front"); yield* P.wait(A, 0.6, "front", "happy"); yield* stroll(P, A, home); }],
    // nods off, catches itself, nods off, gives in
    koala: ["tip", "spot", function* (P, A) { yield* P.wait(A, 0.7, "sit", "open"); P.puff(A, "zz", "sit"); for (const [t, r] of [[1.1, 9], [1.4, 13]]) { yield* P.path(A, t, (q) => ({ m: "sit", r: r * q * q * A.d, e: "closed" })); yield* P.path(A, 0.16, (q) => ({ m: "sit", r: r * (1 - q) * A.d, e: "surprised" })); yield* P.wait(A, 0.35, "sit", "open"); } yield* P.path(A, 0.9, (q) => ({ m: "sit", r: 12 * q * q * A.d, e: "closed" })); land(P, A); A.sq = 0.8; P.puff(A, "zz", "sleep"); yield* P.wait(A, 2, "sleep", "closed"); yield* P.wait(A, 0.6, "sit", "open"); }],
    // washes everything first. Even money
    raccoon: ["wash", "room", function* (P, A, home, far, d) { A.d = d; const x = home + d * P.S * 0.6; P.mark(A, "puddle", x); yield* P.wait(A, 0.4, "stand", "focus"); for (let k = 0; k < 3; k++) { for (let i = 0; i < 26; i++) { P.rec(A, "bow", 0, Math.sin(i / 1.8) * 3, "focus"); yield; } P.mark(A, "splash", x); } const p = P.toss(A, "coin", { x: 24, y: 20, vx: 0, vy: 150, g: 560, rest: 2 }); yield* P.wait(A, 0.8, "sit", "surprised"); p.take(); A.d = -d; yield* P.wait(A, 0.4, "crouch", "focus"); A.d = d; yield* P.wait(A, 0.9, "sit", "happy"); }],
    // swims through the air as if it were water
    axolotl: ["float", "room", function* (P, A, home, far, d) { const { S } = P, x0 = A.x; for (const [a, b, s] of [[0, 1.1, d], [1.1, 0, -d]]) { A.d = s; yield* P.path(A, 1.9, (q, i) => ({ x: x0 + d * S * (a + (b - a) * q * q * (3 - 2 * q)), keep: 1, up: S * (0.34 + 0.09 * Math.sin(i / 11)) * Math.min(1, q * 5, (1 - q) * 5), r: Math.sin(i / 11 + 1) * 7, m: "air", e: "happy", fx: i % 34 === 0 ? "heart" : null })); A.up = 0; } yield* P.wait(A, 0.9, "front", "happy"); }],
    // high steps, chin up, and a bow for the crowd
    unicorn: ["parade", "room", function* (P, A, home, far, d) { for (const s of [d, -d]) { A.d = s; for (let k = 0; k < 4; k++) { const x0 = A.x; yield* P.path(A, 0.34, (q) => ({ x: x0 + s * P.S * 0.32 * q, keep: 1, up: Math.sin(q * Math.PI) * P.S * 0.13, r: -7 * Math.sin(q * Math.PI), m: "walk", p: k % 4, e: "closed" })); A.up = 0; if (k % 2) P.puff(A, "sparkle"); } yield* P.wait(A, 0.25, "stand", "closed"); } yield* P.wait(A, 1.2, "bow", "closed"); yield* P.wait(A, 0.6, "front", "happy"); }],
    // the head goes round. All of it. Then a long, slow blink
    owl: ["swivel", "spot", function* (P, A) { for (const t of [0.7, 0.5, 0.9]) { yield* P.wait(A, t, "stand", "open"); yield* P.wait(A, 0.12, "front", "open"); A.d = -A.d; } for (let i = 0; i < 60; i++) { P.rec(A, "front", 0, 22 * Math.sin((Math.min(1, i / 24) * Math.PI) / 2) * A.d, i > 34 && i < 50 ? "closed" : "surprised"); yield; } yield* P.wait(A, 0.4, "front", "open"); A.sq = 0.92; yield* P.wait(A, 1.1, "front", "closed"); }],
    // lets itself go, oozes over there, pulls itself together
    slime: ["melt", "room", function* (P, A, home, far, d) { const x0 = A.x; for (const [a, b] of [[0, 0.8], [0.8, 0]]) { A.d = Math.sign(b - a) * d; for (let i = 0; i < 84; i++) { const q = i / 84, k = Math.min(1, q * 4, (1 - q) * 4); A.x = x0 + d * P.S * (a + (b - a) * q * q * (3 - 2 * q)); A.sq = 1 - 0.58 * k; P.rec(A, "stand", 0, 0, "closed"); yield; } A.sq = 1.2; yield* P.wait(A, 0.5, "stand", "surprised"); } P.puff(A, "goo"); yield* P.wait(A, 0.6, "front", "happy"); }],
    // measures the floor. Twice. Dances about the result
    robot: ["survey", "room", function* (P, A, home, far, d) { A.d = d; for (let k = 0; k < 3; k++) { yield* P.go(A, home + d * P.S * 0.42 * (k + 1), { px: 80 }); P.puff(A, k < 2 ? "dots" : "bulb", "stand"); yield* P.wait(A, 0.5, "stand", "focus"); } for (let i = 0; i < 72; i++) { A.sq = i % 24 < 12 ? 1.06 : 0.94; P.rec(A, "front", 0, i % 48 < 24 ? 8 : -8, "happy"); yield; } A.sq = 1; yield* P.go(A, home, { px: 90 }); }],
  };
  const OWN_WHY = { cat: "bored alone opened working", blackcat: "late alone opened", shiba: "fresh bored back", fox: "bored alone opened", dragon: "finished saved late", bunny: "mouse opened thrown", penguin: "back finished won", frog: "alone bored music", corgi: "fresh back finished", redpanda: "mouse opened lost", hamster: "alone bored saved",
    capybara: "alone bored thrown mouse", bear: "morning alone bored", ghost: "back mouse opened", duck: "bored opened fresh", panda: "thrown bored morning", sheep: "fresh music finished", pig: "alone bored morning", koala: "late alone bored", raccoon: "late saved bored", axolotl: "music fresh alone", unicorn: "finished won back", owl: "mouse opened late", slime: "lost bored morning", robot: "opened alone finished" };
  const MIX = {
    cat: "ball stalk bug snub stretch tail flop butterfly zoom", blackcat: "stalk snub stretch bug boo:3 flop butterfly", shiba: "ball tail zoom sniff dig roll shake butterfly", fox: "ball stalk leaps:5 bug sniff loot:4 tail butterfly",
    dragon: "ball ember fly stretch flop zoom butterfly", bunny: "ball binky zoom sniff dig:4 flop butterfly", penguin: "ball belly splash:5 shake butterfly", frog: "leaps bug calm splash flop",
    corgi: "ball zoom tail dig shake roll sniff butterfly", redpanda: "stretch flop roll sniff stalk butterfly", hamster: "ball wheel loot sniff zoom dig:4", capybara: "calm flop stretch halfway:4 shake splash:4",
    bear: "ball flop stretch sniff roll halfway:5", ghost: "boo calm:5 fly butterfly bug", duck: "honk splash shake tail zoom bug", panda: "ball roll flop halfway:5 stretch calm",
    sheep: "fence flop stretch shake butterfly", pig: "ball roll sniff dig shake flop loot:4", koala: "halfway flop stretch calm butterfly", raccoon: "ball loot stalk dig sniff boo:2 tail",
    axolotl: "roll splash calm ball butterfly", unicorn: "gallop fly:3 stretch shake butterfly", owl: "fly calm snub:4 flop shake bug", slime: "ball split roll bug flop", robot: "reboot ball sniff shake butterfly",
  };
  for (const id in MIX) { ACTS[id] = {}; for (const k of MIX[id].split(" ")) { const [n, w] = k.split(":"), g = G[n]; if (g) ACTS[id][n] = [Math.min(6, w ? +w : g[0]), g[1], g[2]]; } const o = OWN[id]; if (o) ACTS[id][o[0]] = [14, o[1], o[2]]; } // (its own thing comes up most)

  // ---------------------------------------------------------------- why it does things
  // Nothing happens out of nowhere: every action has a cause, and every pet answers the same cause
  // its own way. The pet notices what's going on (pet.js, "reasons") and asks for something that fits.
  const REASONS = {
    back: "When you come back", music: "When music is playing", finished: "When you finish something", saved: "When you save after a long while", won: "When it beats you at a game", lost: "When it loses a game",
    opened: "When something new opens", mouse: "When your mouse shoots past", thrown: "After you throw it", left: "When a friend goes home", morning: "In the morning", late: "Late at night", fresh: "When it's full of energy", alone: "When you've been still for a while", bored: "When nothing has happened in ages",
    working: "While you work", watching: "While you watch something", gaming: "While you play a game",
  };
  const w = (t) => Object.fromEntries(t.trim().split(/\s*\n\s*/).map((l) => { const [k, v] = l.split(":"); return [k.trim(), v.trim().split(" ")]; }));
  const WHY = {
    kaze: w(`show: fresh alone\n throw: alone won bored\n seals: opened music back\n roofs: fresh saved\n hide: mouse opened thrown\n cut: finished won\n clones: finished`),
    ren: w(`show: fresh finished\n train: alone fresh lost\n win: finished won saved\n laps: fresh morning back\n oops: fresh mouse thrown\n dive: fresh opened\n super: finished alone\n kick: bored lost left`),
    nova: w(`show: fresh alone\n salute: back saved finished\n patrol: alone bored opened morning\n lowgrav: fresh music thrown\n hop: fresh finished won mouse\n wish: late\n stars: late`),
    rook: w(`show: alone fresh\n coin: bored won saved\n tip: back finished\n deduce: opened alone\n tracks: alone mouse\n tail: mouse left\n rain: late lost`),
    lune: w(`show: fresh finished\n laugh: won saved mouse\n hair: back bored thrown\n bat: late alone\n flourish: finished back\n waltz: music\n glide: late fresh\n mist: mouse opened\n moon: late`),
    sunny: w(`show: fresh\n peace: back saved opened\n heart: back finished\n dance: music\n spins: music fresh won\n skips: morning fresh bored\n cartwheel: finished fresh thrown\n concert: music alone`),
    hazel: w(`show: fresh alone\n brew: alone bored\n fizzle: lost mouse\n twirl: saved music back won\n errand: opened fresh morning\n bumpy: fresh thrown\n wish: late\n levitate: late finished`),
    shiro: w(`show: fresh finished\n light: alone back saved\n circle: late music won\n stray: alone mouse bored\n drift: morning fresh\n vanish: mouse opened left thrown\n lights: late lost\n tails: finished won`),
    raiden: w(`show: finished fresh\n flash: mouse alone back opened\n cut: finished won saved\n arc: alone late music saved\n count: late lost bored\n shock: thrown mouse left\n late: morning bored\n split: finished late`),
    momo: w(`show: finished fresh\n launch: fresh opened mouse\n combo: won finished saved music thrown\n snack: alone back bored left\n train: morning alone bored\n stuck: fresh lost\n boulder: finished won`),
    byte: w(`show: fresh\n win: won finished back saved\n lose: lost bored\n lag: opened thrown mouse\n lines: fresh music morning\n loop: alone finished`),
  };
  const PAWS = w(`tail: bored fresh won
    ball: bored alone fresh won
    bug: alone bored mouse
    butterfly: morning alone music
    zoom: fresh back late finished
    stalk: mouse opened
    binky: finished back won saved
    dig: bored alone
    roll: saved fresh finished won
    flop: late lost
    sniff: opened left back
    shake: thrown
    splash: morning fresh music thrown finished
    stretch: morning thrown back
    wheel: fresh alone finished
    loot: late alone
    belly: fresh finished back won
    leaps: fresh saved finished
    ember: finished lost won
    fly: fresh opened finished
    boo: mouse late back
    reboot: thrown morning
    gallop: fresh finished back
    calm: alone late music
    split: saved thrown won finished
    halfway: bored fresh
    fence: bored alone finished
    snub: lost left
    honk: opened mouse back`);
  const why = (id, act) => (OWN[id] && OWN[id][0] === act ? OWN_WHY[id].split(" ") : (WHY[id] || PAWS)[act]) || ["bored"];

  // ---------------------------------------------------------------- poses: ways of standing, not things to do
  // It gets into one, holds it (breathing, blinking) for as long as it suits the moment, and gets
  // out of it again.   name: [clip, hold from, hold to, get out at, "still" | "loop", reasons, what to call it]
  const EVERY = { think: ["think", 0.45, 1.4, 2.6, "still", "working opened alone", "Thinking"], doze: ["doze", 0.5, 1.9, 2.05, "still", "late alone", "Nodding off"] };
  const POSES = {
    kaze: { fold: ["kaze.fold", 0.5, 1.05, 1.5, "still", "working watching won gaming", "Arms crossed"], zen: ["kaze.zen", 1.15, 2, 2.1, "still", "alone late", "Meditating"] },
    ren: { flexed: ["ren.flex", 1.05, 1.45, 1.5, "still", "won gaming", "Hero pose"], think: ["think", 0.45, 1.4, 2.6, "still", "working", "Thinking hard"], tap: ["tap", 0.3, 1.45, 1.5, "loop", "alone watching", "Tapping a foot"] },
    nova: { hips: ["nova.hips", 0.5, 1.2, 1.8, "still", "working gaming morning won", "Hands on hips"], think: EVERY.think },
    rook: { collar: ["rook.collar", 0.55, 1.2, 1.7, "still", "late working left", "Collar up"], think: ["think", 0.45, 1.4, 2.6, "still", "opened alone watching", "On a case"] },
    lune: { tea: ["lune.tea", 0.3, 2.5, 2.5, "loop", "working watching alone", "Tea time"], sigh: ["lune.sigh", 0.6, 1.7, 1.8, "still", "bored alone", "Chin in hand"], pout: ["pout", 0.3, 0.8, 1.3, "still", "lost left", "Pouting"], doze: EVERY.doze },
    sunny: { sing: ["sunny.sing", 0.3, 1.8, 2.1, "loop", "music", "Singing"], think: ["think", 0.45, 1.4, 2.6, "still", "working watching", "Wondering"] },
    hazel: { think: ["think", 0.45, 1.4, 2.6, "still", "working opened", "Pondering"], doze: EVERY.doze },
    shiro: { sleeves: ["shiro.sleeves", 0.5, 1.85, 1.95, "still", "working watching morning gaming", "Hands in sleeves"], zen: ["kaze.zen", 1.15, 2, 2.1, "still", "alone late music", "Meditating"] },
    raiden: { lean: ["raiden.lean", 0.5, 1.95, 2.05, "still", "working watching music alone gaming", "Hands behind head"], doze: EVERY.doze },
    momo: { hips: ["momo.hips", 0.5, 1.95, 2.05, "still", "working gaming won morning watching", "Fists on hips"], think: ["think", 0.45, 1.4, 2.6, "still", "opened alone", "Thinking about lunch"] },
    byte: { play: ["byte.play", 0.32, 1.52, 1.6, "loop", "working watching gaming alone bored", "Playing"], doze: EVERY.doze },
  };
  // what suits this moment? kind "act" or "pose"; null when nothing does
  function pose(id, reason) { const L = Object.entries(POSES[id] || {}).filter(([, p]) => p[5].split(" ").includes(reason)); if (!L.length) return null; const m = load(), k = id + "|pose", fresh = L.filter(([n]) => n !== m[k]), [n] = (fresh.length ? fresh : L)[Math.floor(Math.random() * (fresh.length || L.length))]; m[k] = n; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} return n; }

  // ---------------------------------------------------------------- what comes next
  const KEY = "dp-deck", load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }, mem = {};
  function next(id, { room = true, reason } = {}) {
    const all = ACTS[id]; if (!all) return null;
    const m = load(), seen = m[id] || mem[id] || [], names = Object.keys(all).filter((n) => (room || all[n][1] === "spot") && (!reason || why(id, n).includes(reason))); if (!names.length) return null;
    // the most recent ones sit out: about two thirds of the common ones, and a rare one for much longer
    const often = names.filter((n) => all[n][0] > 2), out = Math.max(1, Math.floor(often.length * 0.65));
    const last = (n) => { const i = seen.lastIndexOf(n); return i < 0 ? Infinity : seen.length - i; };
    const pool = names.filter((n) => last(n) > (all[n][0] <= 2 ? 24 : reason ? Math.min(out, 4) : out)), L = pool.length ? pool : reason && names.length > 1 ? names.filter((n) => last(n) > 1) : names;
    // with nothing going on, it's the little scenes with a beginning and an end that come up, not gestures at nobody
    const w = (n) => all[n][0] * (NOTHING.has(reason) && all[n][3] ? 0.2 : 1);
    let r = Math.random() * L.reduce((a, n) => a + w(n), 0), got = L[0]; for (const n of L) if ((r -= w(n)) <= 0) { got = n; break; }
    m[id] = mem[id] = [...seen, got].slice(-60); try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {}
    return got;
  }
  // a small celebration anyone can do: a jump for joy (what it sets off is up to you: o.party)
  const PACE = { cat: 1.1, blackcat: 1.2, shiba: 0.85, fox: 0.95, dragon: 1, bunny: 0.8, penguin: 1.05, frog: 1.2, corgi: 0.7, redpanda: 1.15, hamster: 0.65, capybara: 1.4, bear: 1.3, ghost: 1.1, duck: 0.75, panda: 1.3, sheep: 1.1, pig: 1, koala: 1.45, raccoon: 0.85, axolotl: 1, unicorn: 1.05, owl: 1.25, slime: 1, robot: 0.95 };
  const PARTY = [0, "spot", function* (P, A) { if (A.person) return yield* P.clip(A, "joy"); yield* hopUp(P, A, 0.34, 0.42); yield* hopUp(P, A, 0.2, 0.32); yield* P.wait(A, 0.9, "front", "happy"); }];
  function make(o) {
    const P = window.Moves.stage(o), { S } = P, A = P.mk("a", o.id, o.x, 1), fits = (d) => (d > 0 ? o.hi - o.x : o.x - o.lo), more = fits(1) > fits(-1) ? 1 : -1, d = fits(-more) > S * 3.4 && P.rand() < 0.5 ? -more : more; // (either way, if there's room)
    // everyone at their own pace: a corgi's pause is over before a koala's has started
    if (!A.person) { const k = PACE[o.id] || 1, w = P.wait; P.wait = (B, t, ...r) => w(B, t * k, ...r); }
    P.lo = o.lo; P.hi = o.hi; const far = o.x + d * Math.min(fits(d), S * (2.6 + P.rand() * 1.5)), a = o.act === "party" ? PARTY : (ACTS[o.id] || {})[o.act] || Object.values(ACTS[o.id])[0]; A.d = a[1] === "spot" ? o.d || d : d;
    P.run([A, (function* () { yield* a[2](P, A, o.x, far, d); if (Math.abs(A.x - o.x) > 2) yield* P.go(A, o.x, { px: 120 }); A.x = o.x; A.up = 0; A.lift = null; A.f = P.gy(A.x); yield* P.wait(A, 0.08); yield* P.settle(A); })()]);
    if (o.party) P.fx.push({ i: 16, who: "a", name: o.party, x: o.x, f: P.gy(o.x), d: 1 });
    return { n: A.t.x.length, a: A.t, fx: P.fx };
  }

  // ---------------------------------------------------------------- how each one gets around
  // run: how much it likes running (0 never, 1 whenever it can) · pause: stops along the way
  // to look around or catch its breath · seat: how it likes to rest
  const HABITS = {
    cat: [0.25, 0.3, "sit sit front"], blackcat: [0.2, 0.4, "sit sit stand"], shiba: [0.7, 0.3, "front sit"], fox: [0.5, 0.35, "sit stand"], dragon: [0.4, 0.2, "front stand"], bunny: [0.55, 0.5, "sit front"], penguin: [0.12, 0.25, "stand front"], frog: [0.25, 0.5, "sit sit"],
    corgi: [0.85, 0.15, "front front sit"], redpanda: [0.15, 0.4, "sit sleep"], hamster: [0.75, 0.45, "sit front"], capybara: [0, 0.5, "sit sit"], bear: [0.05, 0.45, "sit sleep"], ghost: [0.15, 0.4, "stand sit"], duck: [0.6, 0.35, "stand front"], panda: [0.02, 0.5, "sit sit"],
    sheep: [0.12, 0.35, "stand sit"], pig: [0.2, 0.45, "sit front"], koala: [0, 0.6, "sit sleep"], raccoon: [0.55, 0.5, "sit stand"], axolotl: [0.15, 0.25, "front front"], unicorn: [0.5, 0.15, "stand front"], owl: [0.08, 0.4, "stand sit"], slime: [0.2, 0.2, "stand front"], robot: [0.2, 0.3, "stand stand"],
    ren: [0.8, 0.1, "stand front"], nova: [0.2, 0.2, "stand stand front"], rook: [0.05, 0.55, "stand sit"], kaze: [0.65, 0.2, "stand sit"], lune: [0.15, 0.2, "front stand sit"], sunny: [0.6, 0.25, "front front"], hazel: [0.45, 0.3, "sit front"], byte: [0.6, 0.2, "sit stand"], shiro: [0.12, 0.35, "sit stand front"], raiden: [0.3, 0.55, "sit sit stand"], momo: [0.75, 0.15, "stand front"],
  };
  const habit = (id) => { const h = HABITS[id] || [0.3, 0.3, "sit front"]; return { run: h[0], pause: h[1], seat: h[2].split(" ") }; };
  return { gesture, next, make, ACTS, HABITS, habit, REASONS, why, POSES, pose };
})();
