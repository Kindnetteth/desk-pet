// Desk Pet: chases and signature moves.
//
// A whole chase is worked out up front as two tracks (where each pet is, which pose, every
// 60th of a second) from a seed. Your pet's window and the friend's window each work out the
// same chase from the same seed and play their own half against the clock, so they stay in
// step without talking to each other. Nothing here touches the screen: play() hands each
// frame to whoever is drawing.
//
// Scenes read like scripts: each pet follows its own list of steps (run there, play this clip,
// wait for the other one), written with the small moves in stage() below. To add one, write a
// function in SOLO, ENTER, EXIT or MEET; to add acting or effects see acts.js and fx.js.
//
//   Moves.make({ scene: "tag"|"meet"|"enter"|"exit"|"solo", ... })   any of them, by name
//   Moves.tag({ seed, S, lo, hi, floor, dock, a: {id, x}, b: {id, x}, chaser: "a"|"b", home: {a, b} })
//   Moves.solo({ seed, S, lo, hi, floor, dock, id, x })     a pet showing off on its own
//   Moves.play(track, t0, draw, fx, alive)                  -> resolves true if it got to the end
window.Moves = (() => {
  const HZ = 60, DT = 1 / HZ, REF = 144;
  // v: top speed (px/s at normal size)  a: how fast it gets there  j: jump  dodge: leaps it has in it
  const K = {
    fox: [600, 2300, 1.15, 3], cat: [590, 2500, 1.2, 3], blackcat: [595, 2500, 1.25, 3], unicorn: [615, 1700, 1.1, 2], shiba: [575, 2000, 1, 2],
    bunny: [580, 2700, 1.3, 3], dragon: [540, 1700, 1.15, 2], raccoon: [530, 2100, 1, 2], redpanda: [500, 1900, 1.05, 2], corgi: [505, 2100, 0.85, 1],
    hamster: [480, 2600, 0.85, 2], frog: [500, 2500, 1.35, 3], robot: [470, 1300, 0.9, 1], owl: [530, 1600, 1.2, 2], ghost: [510, 1500, 1.2, 2],
    duck: [410, 2000, 1, 2], bear: [440, 1200, 0.85, 1], pig: [410, 1700, 0.85, 1], sheep: [400, 1600, 0.95, 1], axolotl: [390, 1700, 0.9, 1],
    penguin: [360, 1500, 0.8, 1], panda: [365, 1200, 0.8, 1], capybara: [345, 1100, 0.8, 1], slime: [370, 1800, 1.1, 2], koala: [310, 1000, 0.8, 1],
    kaze: [640, 3000, 1.35, 4], ren: [570, 2100, 1.15, 2], nova: [505, 1900, 1, 2], rook: [480, 1800, 1, 2], lune: [545, 1500, 1.25, 3],
    sunny: [500, 2000, 1.1, 2], hazel: [585, 1500, 1.2, 2], byte: [605, 1700, 1.15, 2], shiro: [500, 1400, 1.05, 2], raiden: [625, 3200, 1.05, 2], momo: [560, 2200, 1.2, 2],
  };
  const KIND = { kaze: "ninja", ren: "hero", nova: "captain", rook: "noir", lune: "glide", sunny: "skip", hazel: "broom", byte: "board", shiro: "wisp", raiden: "storm", momo: "rocket" };
  const SPIN = { kaze: 1, ren: 1, sunny: 1, byte: 1, momo: 1 };           // flips in the air
  const SLIDE = { kaze: 1, ren: 1, rook: 1, raiden: 1 };                    // skids on one leg
  const HOVER = { broom: 0.17, glide: 0.07, wisp: 0.08, float: 0.1 };        // never touches the ground
  // how tall each animal is standing, facing you, sitting and asleep, and how far out its nose is (64 = a pet's square)
  const BODY = { cat: [48, 58, 52, 28, 28], blackcat: [48, 58, 52, 28, 26], shiba: [46, 56, 52, 28, 28], fox: [50, 62, 54, 30, 28], dragon: [52, 62, 56, 30, 28], bunny: [56, 64, 56, 22, 20], penguin: [44, 44, 44, 42, 22], frog: [32, 32, 32, 30, 18], corgi: [44, 62, 56, 30, 28], redpanda: [48, 58, 52, 28, 28],
    hamster: [38, 52, 50, 24, 24], capybara: [44, 54, 50, 26, 28], bear: [44, 54, 50, 26, 28], ghost: [48, 48, 48, 44, 22], duck: [44, 48, 44, 32, 22], panda: [44, 54, 50, 26, 28], sheep: [46, 56, 50, 26, 26], pig: [46, 58, 50, 26, 30], koala: [46, 54, 52, 28, 28], raccoon: [48, 58, 52, 28, 26],
    axolotl: [44, 56, 54, 30, 26], unicorn: [56, 64, 58, 34, 28], owl: [46, 46, 46, 42, 22], slime: [30, 30, 30, 20, 20], robot: [56, 56, 56, 50, 22] };
  const OVER = new Set(["bang", "question", "bulb", "zz", "sweat", "dots", "gloom", "heart", "note", "anger"]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sgn = (v) => (v < 0 ? -1 : 1);
  const rng = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function world(o) {
    const { S } = o, u = S / REF, rand = rng(o.seed | 0), fx = [];
    const gy = (x) => (o.dock && x > o.dock.x - S * 0.1 && x < o.dock.x + o.dock.w + S * 0.1 ? o.dock.y : o.floor);
    const gait = (id) => (window.PixelPet ? window.PixelPet.gait(id) : "bound");
    const mk = (who, id, x, d) => { const [v, a, j, dodge] = K[id] || [480, 1900, 1, 2]; const kind = KIND[id] || gait(id);
      return { who, id, kind, top: v * u, acc: a * u, j, leaps: dodge, dodge, person: !!KIND[id], x, v: 0, up: 0, lift: null, sq: 1, sv: 0, f: gy(x), vy: 0, g: 2900 * u * (kind === "glide" || kind === "wisp" || kind === "float" ? 0.62 : 1), air: null, roll: 0, gone: 0, boost: 0, cd: 0, dist: 0, d, hold: null, eyes: "open", trail: [],
        t: { x: [], f: [], m: [], p: [], d: [], r: [], e: [], q: [] } }; };
    let n = 0;
    const puff = (A, name, pose) => { const k = S / 64, B = BODY[A.id]; let x = A.x, f = A.f - A.up;
      if (B) { const m = pose || A.t.m[A.t.m.length - 1] || "stand", top = B[{ front: 1, sit: 2, sleep: 3 }[m] || 0]; // (an animal's own head and nose, not a guess)
        if (OVER.has(name)) f += (58 - top) * k; else if (name === "steam") f += (24 - top) * k; else if (name === "achoo" || name === "ember") { f += (44 - top) * k; x += A.d * (B[4] - 18) * k; } }
      fx.push({ i: n, who: A.who, name, x, f, d: A.d }); };
    // leap so it comes down at `to`, going at least `h` high
    const leap = (A, to, h, style) => {
      to = clamp(to, o.lo, o.hi);
      const rise = Math.max(h, (A.f - gy(to)) + S * 0.22), vy = Math.sqrt(2 * A.g * rise), T = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * A.g * (gy(to) - A.f)))) / A.g;
      A.vy = -vy; A.v = clamp((to - A.x) / T, -1.55 * A.top, 1.55 * A.top); A.air = { t: 0, T, style }; if (Math.abs(A.v) > 20) A.d = sgn(A.v); A.sq = 1.13; puff(A, "dust");
    };
    // Two bodies: this close side by side is touching, and this much higher is properly over it.
    const near = S * 0.66, clearOf = (B) => S * (B.person ? 0.84 : 0.7), stopping = (B) => (B.v * B.v) / (2.7 * B.acc) * sgn(B.v || 1);
    // Jump over B and come down well past it, or not at all: the whole arc is tried out first (B ducks and brakes meanwhile).
    const over = (A, B, style = "flip", max = 1.75) => {
      if (A.air || A.roll > 0 || B.air || B.roll > 0 || A.gone > 0 || B.gone > 0 || Math.abs(B.x - A.x) < near) return false;
      const d = sgn(B.x - A.x), end = clamp(B.x + stopping(B), o.lo, o.hi), to = end + d * S * 1.15; if (to < o.lo || to > o.hi || (to - A.x) * d < S) return false;
      for (let h = 0.95; h <= max; h += 0.1) {
        const rise = Math.max(S * h, A.f - gy(to) + S * 0.22), vy = Math.sqrt(2 * A.g * rise), T = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * A.g * (gy(to) - A.f)))) / A.g, v = (to - A.x) / T; if (Math.abs(v) > 1.5 * A.top) continue;
        let x = A.x, f = A.f, y = -vy, bx = B.x, bv = B.v, ok = true;
        for (let i = 0; i < HZ * 2; i++) { x += v * DT; y += A.g * DT; f += y * DT; const a = B.acc * 1.35 * DT; bv += clamp(-bv, -a, a); bx = clamp(bx + bv * DT, o.lo, o.hi); if (y > 0 && f >= gy(x)) { ok = Math.abs(x - bx) > S * 0.9; break; } if (Math.abs(x - bx) < near && gy(bx) - f < clearOf(B)) { ok = false; break; } }
        if (ok) { leap(A, to, S * h, style); B.duck = 1; return true; }
      }
      return false;
    };
    // the one being jumped over: head down, skidding to a stop, then a look round to see where they went
    const duck = (B, A) => {
      const a = B.acc * 1.35 * DT; B.v += clamp(-B.v, -a, a); B.x = clamp(B.x + B.v * DT, o.lo, o.hi); settle(B); if (B.cd > 0) B.cd -= DT;
      if (Math.abs(B.v) > 150 * u && n % 4 === 0) puff(B, "dust");
      if (B.duck === 1 && !A.air) B.duck = 1 + DT; // (they've landed)
      if (B.duck > 1) { B.duck += DT; if (B.duck > 1.1) B.d = sgn(A.x - B.x); if (B.duck > 1.24) B.duck = 0; return rec(B, "stand", 0, 0, "surprised"); }
      return rec(B, Math.abs(B.v) > 200 * u && SLIDE[B.id] ? "slide" : "crouch", 0, 0, "surprised");
    };
    // nobody ever stands inside somebody else: whoever's behind keeps its distance
    const apart = (B, A) => { // B gives way to A
      if (A.gone > 0 || B.gone > 0) return false; const dx = B.x - A.x; if (Math.abs(dx) >= near || Math.abs(A.f - B.f) >= clearOf(A.f > B.f ? A : B)) return false;
      const d = sgn(dx), want = clamp(A.x + d * near, o.lo, o.hi), k = 13 * u; B.x += clamp(want - B.x, -k, k); if (B.v * d < 0) B.v = Math.abs(A.v) > 1 && A.v * B.v > 0 ? sgn(B.v) * Math.min(Math.abs(A.v), Math.abs(B.v)) : 0;
      return true;
    };
    // feet find the ground, scrambling up an edge it didn't quite clear
    const settle = (A) => { const d = gy(A.x) - A.f; A.f += d < 0 && d > -22 * u ? d : clamp(d, -13 * u, 13 * u); };
    // one 60th of a second of running (or braking) toward direction `dir`; top = speed to aim for
    const step = (A, dir, top) => {
      A.cd -= DT; if (A.boost > 0) A.boost -= DT;
      const hov = HOVER[A.kind];
      if (A.gone > 0) { A.gone -= DT; if (A.gone <= 0) puff(A, "smoke"); return rec(A, "gone"); }
      if (A.air) {
        const q = A.air; q.t += DT; A.x = clamp(A.x + A.v * DT, o.lo, o.hi); A.vy += A.g * DT; A.f += A.vy * DT;
        if (A.vy > 0 && A.f >= gy(A.x)) {
          settle(A); A.air = null; A.sq = 0.82; puff(A, "land");
          if (A.kind === "ninja" || (q.style === "flip" && SPIN[A.id] && A.kind !== "board")) { A.roll = 0.34; A.v = A.d * Math.max(Math.abs(A.v), A.top * 0.7); }
          return rec(A, A.roll ? "tuck" : hov || A.kind === "board" ? "run" : "crouch", 0);
        }
        const spin = SPIN[A.id] && (q.style === "flip" || A.kind === "ninja");
        if (spin && q.t > q.T * 0.14 && q.t < q.T * 0.9) return rec(A, "tuck", Math.floor(((q.t / q.T - 0.14) / 0.76) * 8 * (q.T > 0.75 ? 2 : 1)) % 8);
        return rec(A, hov || A.kind === "board" ? "run" : "air", 0, A.person ? 0 : clamp(Math.atan2(A.vy, Math.abs(A.v) + 260 * u) * 40, -18, 18));
      }
      if (A.roll > 0) { A.roll -= DT; A.x = clamp(A.x + A.v * DT, o.lo, o.hi); settle(A); const ph = Math.floor((1 - A.roll / 0.34) * 8); if (A.roll <= 0) A.roll = 0; return rec(A, "tuck", clamp(ph, 0, 7)); }
      // one at a time over a step, and never up or down onto somebody: hold back while the other one's in the air close by, or right where I'd land
      const M = A.mind; if (M && dir && (M.air ? Math.abs(M.x - A.x) < S * 2.6 : !A.home && (M.x - A.x) * dir > 0 && Math.abs(M.x - A.x) < S * 2.1)) { const L = A.x + sgn(A.v || dir) * (S * 0.42 + Math.abs(A.v) * 0.2); if (Math.abs(gy(L) - gy(A.x)) > 6) { dir = 0; if (Math.abs(A.v) < 20 * u) { A.v = 0; A.held = n; settle(A); return rec(A, "stand"); } } }
      const want = dir * top * (A.boost > 0 ? 1.4 : 1), turning = dir && A.v * dir < -40 * u, brake = !dir;
      const a = A.acc * (turning || brake ? 1.35 : 1) * DT; A.v += clamp(want - A.v, -a, a);
      // a step up or down (the Dock): jump it
      const look = A.x + sgn(A.v) * (S * 0.3 + Math.abs(A.v) * 0.12), dy = gy(look) - gy(A.x);
      if (Math.abs(dy) > 6 && Math.abs(A.v) > 60 * u && !hov) { const s0 = sgn(A.v), far = Math.max(S * 0.9, Math.abs(A.v) * 0.42), aim = A.aim != null && (A.aim - A.x) * s0 > S * 0.4 && Math.abs(A.aim - A.x) < far * 1.4; // (going somewhere close by: it comes down right there)
        leap(A, aim ? A.aim : A.x + s0 * far, Math.max(S * 0.3, -dy + S * 0.25), A.aim == null && rand() < 0.7 ? "flip" : "hop"); return rec(A, "crouch"); }
      A.x += A.v * DT; if (A.x < o.lo || A.x > o.hi) { A.x = clamp(A.x, o.lo, o.hi); A.v = 0; }
      A.dist += Math.abs(A.v) * DT; settle(A);
      const sp = Math.abs(A.v);
      if ((turning || brake) && sp > 150 * u && !hov) { if (n % 4 === 0) puff(A, "dust"); A.d = sgn(A.v); return rec(A, SLIDE[A.id] ? "slide" : A.kind === "board" ? "run" : A.person ? "crouch" : "stand", 0, A.person ? 0 : -9); }
      if (sp > 25 * u) A.d = sgn(A.v); else if (dir) A.d = dir;
      const run = sp > 210 * u; if (run && sp > A.top * 0.92 && !hov && n % 14 === 0) puff(A, "dust");
      if (A.ghosts && sp > 260 * u && n % 5 === 0) puff(A, "ghost");
      if (A.kind === "wisp" && run && n % 9 === 0) puff(A, "wisp"); // (little flames, left hanging in the air)
      if (A.boost > 0 && n % 5 === 0) puff(A, "spark");
      return rec(A, sp < 12 * u && !hov ? "stand" : run ? "run" : "walk", A.person ? Math.floor(A.dist / (S * (run ? 0.14 : 0.06))) % 8 : Math.floor(A.dist / (S * (run ? 0.19 : 0.1))) % 4);
    };
    // write down this frame, with each animal's own way of moving on top (hop, waddle, hover)
    const rec = (A, m, p = 0, r = 0, e) => {
      const T = A.t; let up = 0; const sp = Math.abs(A.v), hov = HOVER[A.kind];
      if (!A.air && (m === "run" || m === "walk") && sp > 12 * u) {
        if (A.kind === "hop" || A.kind === "bounce") { const q = (A.dist / (S * (m === "run" ? 1.15 : 0.55))) % 1; up += Math.sin(Math.PI * q) * S * (A.kind === "hop" ? (m === "run" ? 0.34 : 0.17) : 0.16); if (A.kind === "hop" && m === "run") m = q > 0.12 && q < 0.88 ? "air" : "crouch"; }
        if (A.kind === "waddle") r = Math.sin(A.dist / (S * 0.09)) * (m === "run" ? 7 : 4);
        if (A.kind === "lumber") r = Math.sin(A.dist / (S * 0.16)) * 3;
        if (A.kind === "skip" && m === "run") up += Math.abs(Math.sin((A.dist / (S * 0.48)) * Math.PI)) * S * 0.09;
      }
      if (hov && (m === "run" || A.kind === "float") && m !== "gone") up += S * (hov + Math.sin(n / 11) * 0.025) * (A.kind === "float" ? 1 : clamp(sp / (200 * u), 0.3, 1));
      if (A.lift != null) A.up = A.lift; else if (m !== "front" && m !== "air" || A.air || sp > 1) A.up += clamp(up - A.up, -(up ? 13 : 9) * u, (hov ? 10 : 13) * u); const f = A.f - A.up; if (A.kind === "hop" && !A.air && m === "stand" && A.up > 6 * u) m = "air";
      T.x.push(Math.round((A.x + (A.ox || 0)) * 10) / 10); T.f.push(Math.round(f * 10) / 10); T.m.push(m); T.p.push(p); T.d.push(A.d); T.r.push(Math.round(r)); T.e.push(e || A.eyes);
      if (m[1] === ":") A.sq = 1, A.sv = 0; else { A.sv = (A.sv + (1 - A.sq) * 0.13) * 0.8; A.sq += A.sv; } T.q.push(Math.round(A.sq * 100) / 100); // (a soft spring: stretch taking off, squash landing)
      A.trail.push(A.x); if (A.trail.length > 9) A.trail.shift();
    };
    const pose = (A, m, sec, e, p = 0) => { for (let i = 0; i < sec * HZ; i++) rec(A, m, typeof p === "function" ? p(i) : p, 0, e); };
    // each one's own trick for catching up (or getting away)
    const special = (A, R, fleeing) => {
      A.cd = 1.1 + rand() * 0.9;
      // chasing: never further than just behind where the other one will be (0 = too close for tricks)
      const reach = (sec, far) => { if (fleeing) return far; const d = sgn(R.x - A.x), gap = (R.x + R.v * sec - A.x) * d - S * 1.05; return gap < S * 0.7 ? 0 : Math.min(far, gap); };
      const lunge = (far, h, style) => { const k = reach(0.55, far); if (!k) { A.boost = 0.4; return; } leap(A, A.x + A.d * k, h, style); };
      if (A.kind === "ninja") {
        if (!A.vanished && rand() < 0.45 && Math.abs(clamp(R.x + R.v * 0.3 + sgn(R.x - A.x) * S * 1.7, o.lo, o.hi) - (R.x + R.v * 0.3)) > S * 1.5) { // smoke bomb: gone, and back on the other side
          A.vanished = 1; puff(A, "smoke"); A.gone = 0.3; const side = sgn(R.x - A.x);
          A.x = clamp(R.x + R.v * 0.3 + side * S * (fleeing ? 2 : 1.7), o.lo, o.hi); A.d = fleeing ? side : -side; A.v = fleeing ? side * A.top * 0.5 : 0; A.f = gy(A.x); return; }
        return lunge(Math.max(S * 1.5, Math.abs(A.v) * 0.55), S * 0.7, "flip");
      }
      if (A.kind === "wisp" && !A.vanished && rand() < 0.5 && reach(0.35, S * 1.8)) { // apart into flames, and together again a little further on
        A.vanished = 1; puff(A, "wisps-out"); A.gone = 0.35; A.x = clamp(A.x + A.d * reach(0.35, S * 1.8), o.lo, o.hi); A.f = gy(A.x); return; }
      if (A.kind === "storm" && !A.vanished && rand() < 0.6) { // one blink, and it's further along
        const x0 = A.x, x1 = clamp(x0 + A.d * reach(0.05, S * 1.6), o.lo, o.hi); if (Math.abs(x1 - x0) < S * 0.8) { A.boost = 0.3; return; }
        A.vanished = 1; puff(A, "ghost"); fx.push({ i: n, who: A.who, name: "zip", x: x0, f: A.f, d: A.d, len: (Math.abs(x1 - x0) / S) * 64 }); A.gone = 0.05; A.x = x1; A.f = gy(x1); return; }
      if (A.kind === "rocket" && !A.vanished) { // one punch at the floor, and the floor does the rest
        if (reach(0.55, S)) { A.vanished = 1; puff(A, "quake"); return lunge(Math.max(S * 1.9, Math.abs(A.v) * 0.6), S * 0.75, "flip"); } A.boost = 0.45; return; }
      if (A.person || rand() < 0.4) { A.boost = 0.45; return; }
      if (!fleeing && !HOVER[A.kind]) return lunge(S * 2.6, S * 0.42 * A.j, "pounce"); // a pounce that comes down right on its heels
      A.boost = 0.4;
    };
    return { now: () => n, S, u, rand, fx, gy, mk, near, over, duck, apart, leap, step, rec, pose, puff, special, settle, tick: () => { n++; }, at: () => n };
  }

  function tag(o) {
    const w = world(o), { S, u, rand } = w;
    const A = w.mk("a", o.a.id, o.a.x, sgn(o.b.x - o.a.x)), B = w.mk("b", o.b.id, o.b.x, sgn(o.a.x - o.b.x));
    let C = o.chaser === "b" ? B : A, R = C === A ? B : A, winner = null;
    const act = (P, name, i) => { const c = window.Acts && P.person && window.Acts.get(name); if (!c) return false; const f = Math.min(c.n - 1, Math.floor((i / HZ) * window.Acts.FPS)); for (const q of c.cues) if (Math.round(q.t * HZ) === i) w.puff(P, q.name); P.lift = c.frames[f].up * S / 64; w.rec(P, "k:" + name, f, 0, c.frames[f].e); P.lift = null; return true; };
    const both = (sec, fc, fr) => { for (let i = 0; i < Math.round(sec * HZ); i++) { fc(i); fr(i); w.tick(); } };
    const legs = rand() < 0.6 ? 2 : 1;
    let catches = 0, home = o.home;
    for (let leg = 0; leg < legs; leg++) {
      // wind-up: the chaser crouches, the runner gets the idea and bolts
      C.eyes = "focus"; R.eyes = "surprised"; C.d = sgn(R.x - C.x); C.v = R.v = 0; let dir = -sgn(C.x - R.x);
      const room = (d) => (d > 0 ? o.hi - R.x : R.x - o.lo); if (room(dir) < S * 1.2 && room(-dir) > S * 2) { dir = -dir; }
      both(0.42, () => w.rec(C, "crouch"), (i) => { R.d = i < 14 ? sgn(C.x - R.x) : dir; w.rec(R, i > 16 && !HOVER[R.kind] ? "crouch" : "stand"); });
      R.eyes = "open"; R.leaps = R.dodge; C.duck = R.duck = 0; C.mind = R; R.mind = C;
      if (sgn(C.x - R.x) === dir && !w.over(R, C)) dir = -dir; // over its head and away
      let t = 0, caught = false; const edge = clamp((C.top / R.top - 1) * 1.6, -0.8, 0.8), cap = 4.4 + rand() * 1.6, tire = clamp(0.35 - edge, 0.05, 1.1); let nextLeap = 1.7;
      while (t < cap || R.air || C.air || C.duck) {
        t += DT;
        // ---- the one running away
        const gap = Math.abs(R.x - C.x), toC = sgn(C.x - R.x); let rTop = R.top * (1 - 0.03 * t);
        if (!R.air && !R.roll && !R.gone && !C.duck) {
          const stop = (R.v * R.v) / (2.7 * R.acc) + S * 0.25;
          if (room(dir) < stop) dir = -dir; // out of floor: turn around
          const closing = toC === dir ? Math.abs(R.v) + Math.max(0, -C.v * dir) : 0;
          if (t > nextLeap && R.leaps < R.dodge) { R.leaps++; nextLeap = t + 1.7; }
          if (R.leaps > 0 && C.gone <= 0) {
            if (toC === dir && gap < S * 1.05 + closing * 0.24) { if (w.over(R, C)) { R.leaps--; nextLeap = t + 1.7; } } // straight over its head
            else if (toC !== dir && gap < S * 1.15 && R.cd <= 0) { if (rand() < 0.4 && room(-dir) > S * 2.6 && w.over(R, C)) { R.leaps--; R.cd = 0.9; dir = -dir; } else w.special(R, C, true); }
          }
          if (toC !== dir && gap > S * 3.4) rTop *= 0.72; // (so far ahead it can afford to look back)
        }
        // ---- the one doing the chasing, a beat behind what it sees
        const seen = R.air ? R.x + R.v * (R.air.T - R.air.t) * 0.7 : R.trail[0] + R.v * 0.1, cd = Math.abs(seen - C.x) < S * 0.12 ? C.d : sgn(seen - C.x);
        if (C.duck) w.duck(C, R);
        else {
          if (!C.air && !C.roll && !C.gone && !R.air && t > 0.5 && C.cd <= 0 && cd === C.d && sgn(R.x - C.x) === cd && R.v * cd > 0 && room(cd) > S * 1.6 + Math.abs(R.v) * 0.7 && gap > S * 1.5 && gap < S * 3.4) w.special(C, R, false);
          if (t > 0.3) w.step(C, cd, C.top * (1 - tire * Math.max(0, t - 2.2) * 0.12)); else w.rec(C, "crouch");
        }
        w.step(R, dir, rTop); w.tick();
        // close enough to touch, both with their feet down: that's a tag
        const onFeet = !C.air && !R.air && !C.roll && !R.roll && C.gone <= 0 && R.gone <= 0 && !C.duck;
        const reachIt = Math.max(C.held || -9, R.held || -9) > w.now() - 3 && Math.abs(R.v) < 40 * u ? S * 1.7 : w.near * 1.12; // (cornered at the edge of the Dock: a stretch will do)
        if (t > 0.7 && onFeet && Math.abs(R.x - C.x) < reachIt && Math.abs(C.f - R.f) < S * 0.7) { caught = true; break; }
        w.apart(C, R);
      }
      if (caught) {
        catches++; winner = C.who;
        // got you! the runner tumbles on, the chaser pulls up with a hop
        const d = sgn(R.x - C.x), up0 = R.up, over = clamp(R.x + d * S * 1.15, o.lo, o.hi), x0 = R.x, cx = Math.abs(over - C.x) < S * 1.05 ? clamp(over - d * S * 1.05, o.lo, o.hi) : C.x, c0 = C.x;
        R.v = C.v = 0; R.air = C.air = null; R.roll = C.roll = 0; w.puff(R, "land"); w.puff(R, "bang"); R.d = d; C.d = d;
        both(0.62, (i) => { const q = Math.min(1, i / 24); C.x = c0 + (cx - c0) * (1 - (1 - q) ** 2); w.settle(C); w.rec(C, "crouch", 0, 0, "happy"); },
          (i) => { const q = Math.min(1, i / 30), e = 1 - (1 - q) ** 2; R.x = x0 + (over - x0) * e; w.settle(R); R.up = Math.max(up0 * Math.max(0, 1 - i / 9), Math.abs(Math.sin(q * Math.PI * 2)) * S * 0.16 * (1 - q)); w.rec(R, SPIN[R.id] && q < 1 ? "tuck" : "crouch", Math.floor(e * 15) % 8, SPIN[R.id] ? 0 : Math.sin(q * Math.PI * 3) * 14 * (1 - q), "dizzy"); });
        R.up = 0; C.d = sgn(R.x - C.x); R.d = -C.d;
        if (leg + 1 < legs) { both(0.4, () => { w.settle(C); w.rec(C, "stand", 0, 0, "happy"); }, () => { w.settle(R); w.rec(R, "stand", 0, 0, "focus"); }); [C, R] = [R, C]; }
      } else { winner = R.who; break; }
    }
    // it's over: somebody's puffed out, somebody's delighted
    const W = winner === "a" ? A : B, L = W === A ? B : A;
    for (let i = 0; i < 50; i++) { for (const P of [W, L]) w.step(P, 0, 0); w.tick(); w.apart(C, R); }
    for (const P of [W, L]) { P.v = 0; P.air = null; P.roll = 0; P.gone = 0; w.settle(P); }
    W.d = sgn(L.x - W.x); L.d = -W.d; w.puff(W, "spark");
    both(W.person ? 1.7 : 1.1, (i) => { if (act(W, WIN[W.id], i)) return; const h = W.person ? 0 : Math.abs(Math.sin((i / 28) * Math.PI)) * S * 0.16; w.settle(W); W.up = h; w.rec(W, W.person ? "cheer" : h > S * 0.05 ? "air" : "front", Math.floor(i / 9) % 2, 0, "happy"); },
      (i) => { if (i === 8 || i === 32) w.puff(L, "puff"); w.settle(L); w.rec(L, "sit", 0, 0, "closed"); });
    // and back next to each other
    if (o.home) {
      A.eyes = B.eyes = "open"; const goal = { a: o.home.a, b: o.home.b }, pace = 230 * u, still = (P) => !P.air && !P.roll;
      let order = sgn(goal.b - goal.a); A.mind = B; B.mind = null; A.home = 1; // (heading home)
      const walk = (P, x) => { const left = x - P.x; P.aim = x; if (Math.abs(left) < 5 && still(P)) { P.v = 0; P.x = x; w.settle(P); w.rec(P, "stand"); return true; } if (P.kind === "ninja" || P.air) P.roll = P.air ? P.roll : 0; w.step(P, sgn(left), Math.min(pace, Math.abs(left) * 5 + 30 * u)); return false; };
      // on each other's side? One hops over the other, instead of walking through them
      for (let go = 0; go < 2 && sgn(B.x - A.x) !== order; go++) {
        const d = sgn(L.x - W.x), roomPast = (P, Q) => (sgn(Q.x - P.x) > 0 ? o.hi - Q.x : Q.x - o.lo) > S * 1.2, J = roomPast(W, L) ? W : L, K = J === W ? L : W, from = clamp(K.x + sgn(J.x - K.x) * S * 1.35, o.lo, o.hi);
        if (Math.abs(J.x - K.x) > S * 1.4) for (let i = 0; i < HZ * 6; i++) { K.d = sgn(J.x - K.x); w.rec(K, "stand"); const there = walk(J, from); w.tick(); w.apart(J, K); if (there) break; }
        J.d = sgn(K.x - J.x); K.d = -J.d; J.v = K.v = 0; J.aim = K.aim = null; J.mind = K.mind = null; both(0.24, () => w.rec(J, "crouch", 0, 0, "focus"), () => w.rec(K, "stand", 0, 0, "surprised"));
        K.duck = 0; if (!w.over(J, K, "flip", 2.1) && !w.over(K, J, "flip", 2.1)) break; const [X, Y] = J.air ? [J, K] : [K, J];
        while (X.air || X.roll > 0 || Y.duck) { w.step(X, 0, 0); if (Y.duck) w.duck(Y, X); else w.rec(Y, "stand", 0, 0, "happy"); w.tick(); w.apart(Y, X); }
      }
      // (no room for that: then this is their side now. Whoever plays this looks at track.home)
      if (sgn(B.x - A.x) !== order) { [goal.a, goal.b] = [goal.b, goal.a]; order = -order; }
      for (let i = 0; i < 60 * 9; i++) { let busy = false; for (const P of [A, B]) { const Q = P === A ? B : A, dir = sgn(goal[P.who] - P.x), gap = (Q.x - P.x) * dir;
          if (gap > 0 && gap < S * 0.98 && Math.abs(goal[P.who] - P.x) >= 5 && still(P)) { P.v *= 0.8; P.x = clamp(P.x + P.v * DT, o.lo, o.hi); w.settle(P); w.rec(P, "stand"); busy = true; } // (after you)
          else if (walk(P, goal[P.who])) P.d = P === A ? order : -order; else busy = true; } w.tick(); if (!busy) break; w.apart(A, B); }
      for (const P of [A, B]) { P.x = goal[P.who]; P.f = w.gy(P.x); P.d = P === A ? order : -order; w.rec(P, "stand"); } w.tick(); home = goal;
    }
    return { n: A.t.x.length, a: A.t, b: B.t, fx: w.fx, winner, catches, home };
  }

  // showing off alone: a dash out with its own trick in the middle, a skid, a pose
  function romp(o) {
    const w = world(o), { S, u, rand } = w, A = w.mk("a", o.id, o.x, 1);
    const dir = o.hi - o.x > o.x - o.lo ? 1 : -1, far = clamp(o.x + dir * S * (3.2 + rand() * 1.4), o.lo, o.hi); A.d = dir; A.eyes = "focus";
    const go = (to) => { let tricks = 0; for (let i = 0; i < HZ * 4; i++) {
      const left = to - A.x, d = sgn(left), stop = (A.v * A.v) / (2.7 * A.acc);
      if (!A.air && !A.roll && (left * sgn(A.v || d) < 0 || Math.abs(left) < stop + 4)) { w.step(A, 0, 0); w.tick(); if (Math.abs(A.v) < 8) break; continue; }
      if (!A.air && !A.roll && tricks < 2 && Math.abs(A.v) > A.top * 0.7 && Math.abs(left) > S * 1.9) { tricks++; if (SPIN[A.id] || !A.person) w.leap(A, A.x + d * S * 1.35, S * 0.75 * A.j, "flip"); else A.boost = 0.5; }
      w.step(A, d, A.top); w.tick(); } A.v = 0; };
    for (let i = 0; i < 20; i++) { w.rec(A, "crouch"); w.tick(); }
    go(far);
    if (A.kind === "ninja") { // and back in a puff of smoke
      w.puff(A, "smoke"); A.gone = 0.35; A.x = o.x; A.f = w.gy(A.x); while (A.gone > 0) { w.step(A, 0, 0); w.tick(); }
    } else { for (let i = 0; i < 12; i++) { w.rec(A, "stand"); w.tick(); } go(o.x); A.x = o.x; }
    while (A.air || A.roll) { w.step(A, 0, 0); w.tick(); }
    A.f = w.gy(A.x); w.puff(A, "spark");
    for (let i = 0; i < 80; i++) { w.rec(A, A.person ? "cheer" : "front", Math.floor(i / 10) % 2, 0, "happy"); w.tick(); }
    return { n: A.t.x.length, a: A.t, fx: w.fx };
  }

  // ================================================================ scenes, written as scripts
  function stage(o) {
    const w = world(o), { S, u, rand } = w, P = { ...w, w };
    const clipOf = (name) => window.Acts && window.Acts.get(name);
    // Something real, with weight: it flies, falls, bounces, rolls and comes to rest, all worked
    // out ahead so both windows agree and the pet knows where to go and pick it up.
    //   toss(A, "star", { x, y (from the feet, y up), vx, vy, g, bounce, stick, delay, rest })   in the characters' pixels
    //   -> { x: where it ends up, land: frame it settles, take() } take() = picked up (or caught) now
    const live = []; P.props = live;
    P.toss = (A, kind, { x = 14, y = 30, vx = 0, vy = 0, g = 620, bounce = 0.45, drag = 0.75, stick = 0, delay = 0, rest = 1.6, d = A.d } = {}) => {
      const R = (window.Fx && window.Fx.SIZE && window.Fx.SIZE[kind]) || 3, i0 = w.now(), pts = [], lo = o.lo - S * 0.45, hi = o.hi + S * 0.45, floor = (X) => w.gy(X) - R * u;
      let X = A.x + d * x * u, Y = Math.min(A.f - A.up - y * u, floor(A.x)), VX = d * vx * u, VY = -vy * u, rot = 0, spin = d * (Math.abs(vx) / 16 + 3), settled = -1, stuck = false; const hits = [];
      for (let i = 0; i < Math.round(delay * HZ); i++) pts.push([X, Y, 0]);
      for (let i = 0; i < HZ * 7 && settled < 0; i++) {
        VY += g * u * DT; X += VX * DT; Y += VY * DT; rot += spin * DT;
        if (X < lo || X > hi) { X = clamp(X, lo, hi); VX *= -0.45; spin *= -0.6; if (stick) hits.push([pts.length, "spark"]); }
        const fl = floor(X);
        if (Y >= fl) { Y = fl;
          if (stick && rand() < stick && Math.abs(VX) > 60 * u) { settled = pts.length; stuck = true; hits.push([pts.length, "spark"]); } // (digs in where it hits)
          else if (VY > 70 * u) { if (VY > 150 * u) hits.push([pts.length, stick ? "spark" : "dust"]); VY *= -bounce; VX *= drag; spin *= 0.8; }
          else { VY = 0; VX *= 0.94; spin = (VX / (R * u)) * 0.9; if (Math.abs(VX) < 7 * u) settled = pts.length; } }
        pts.push([Math.round(X * 10) / 10, Math.round(Y * 10) / 10, Math.round(rot * 100) / 100]);
      }
      if (settled < 0) settled = pts.length;
      const p = { kind, x: X, land: i0 + settled, end: i0 + settled + Math.round(rest * HZ) };
      const cue = { i: i0, who: A.who, name: "prop", kind, x: X, f: Y, d, pts, n: p.end - i0, stuck, fade: true };
      p.take = () => { if (w.now() < p.end) { p.end = w.now(); cue.n = p.end - i0; cue.fade = false; for (const h of p.fx) if (h.i > p.end) h.i = 1e9; } };
      p.fx = hits.map(([i, name]) => { const q = { i: i0 + i, who: A.who, name, x: pts[Math.min(i, pts.length - 1)][0], f: pts[Math.min(i, pts.length - 1)][1] + R * u, d }; w.fx.push(q); return q; });
      w.fx.push(cue); p.cue = cue; live.push(p); return p;
    };
    // walk over to it, bend down, and it's yours
    P.fetch = function* (A, p, e = "focus") { for (let i = 0; i < HZ * 6 && w.now() < p.land; i++) { A.d = sgn(p.x - A.x); w.rec(A, "stand", 0, 0, e); yield; } p.end = Math.max(p.end, w.now() + HZ * 8); if (p.cue) p.cue.n = 1e9; if (Math.abs(p.x - A.x) > S * 0.3) yield* P.go(A, p.x - sgn(p.x - A.x) * S * 0.14, { px: 170 }); A.d = sgn(p.x - A.x); yield* P.wait(A, 0.2, "crouch", e); p.take(); yield* P.wait(A, 0.16, "crouch", "happy"); };
    P.settle = function* (A, m = "stand") { for (let i = 0; i < HZ * 4 && live.some((p) => w.now() < p.end); i++) { w.rec(A, m, 0, 0, "open"); yield; } };
    // what a clip lets go of (acts.js names it, this gives it weight)
    const THROWS = {
      shuriken: (A) => P.toss(A, "star", { x: 14, y: 30, vx: 430 + rand() * 110, vy: 10 + rand() * 40, g: 480, bounce: 0.4, stick: 0.55, rest: 1.8 }),
      coin: (A) => { const p = P.toss(A, "coin", { x: 12, y: 34, vx: 0, vy: 260, g: 626, rest: 1 }); P.later.push([w.now() + 50, p.take]); return p; }, // (up, and back into the hand)
      pad: (A) => { const p = P.toss(A, "pad", { x: 2, y: 34, vx: 0, vy: 250, g: 625, rest: 1 }); P.later.push([w.now() + 48, p.take]); return p; },
      pebble: (A, at) => P.toss(A, "pebble", { x: 12, y: 2, vx: 110 + rand() * 80, vy: 150 + rand() * 90, g: 640, bounce: 0.42, delay: at, rest: 1.4 }),
    };
    P.later = []; P.last = null;
    // play a clip on the spot; each(A, 0..1) can move the pet meanwhile
    P.clip = function* (A, name, each, len) {
      const c = clipOf(name); if (!c || !A.person) return yield* P.gesture(A);
      const N = Math.round((len || c.sec) * HZ);
      for (let i = 0; i < N; i++) { const f = Math.min(c.n - 1, Math.floor((((i / HZ) * window.Acts.FPS) * c.sec) / (len || c.sec))), up = (c.frames[f].up * S) / 64;
        for (const q of c.cues) { const at = Math.round((q.t / c.sec) * N); if (q.name === "pebble") { if (i === 0) P.last = THROWS.pebble(A, at / HZ); } else if (at === i) { if (THROWS[q.name]) P.last = THROWS[q.name](A); else w.puff(A, q.name); } } // (a pebble is already lying there before the kick)
        A.lift = up; if (each) each(A, i / N, up); A.f = A.fly ? A.f : w.gy(A.x); w.rec(A, "k:" + name, f, A.rot || 0, c.frames[f].e); yield; }
      A.lift = null; A.up = 0;
    };
    // what an animal does where a person would act: a happy hop or two
    P.gesture = function* (A, n = 2, h = 0.17) { for (let k = 0; k < n; k++) { for (let i = 0; i < 7; i++) { w.rec(A, "crouch"); yield; } A.sq = 1.1; for (let i = 0; i < 20; i++) { A.lift = Math.sin((i / 20) * Math.PI) * S * h * A.j; w.rec(A, "air", 0, 0, "happy"); yield; } A.lift = 0; A.sq = 0.86; w.puff(A, "dust"); w.rec(A, "stand", 0, 0, "happy"); yield; A.lift = null; } };
    P.wait = function* (A, sec, m = "stand", e, p = 0) { for (let i = 0; i < sec * HZ; i++) { w.rec(A, m, p, 0, e); yield; } };
    P.until = function* (A, ok, m = "stand", e) { for (let i = 0; i < HZ * 8 && !ok(); i++) { w.rec(A, m, 0, 0, e); yield; } };
    P.go = function* (A, x, { top = 1, through = false, px } = {}) {
      const T = px ? px * u : A.top * top;
      for (let i = 0; i < HZ * 9; i++) { const left = x - A.x, busy = A.air || A.roll > 0, stop = (A.v * A.v) / (2.7 * A.acc);
        if (!busy) { if (through ? Math.abs(left) < Math.abs(A.v) * DT + 2 || left * sgn(A.v || left) < 0 : Math.abs(left) < 3 && Math.abs(A.v) < 60 * u) break;
          if (!through && (left * sgn(A.v || left) < 0 || Math.abs(left) < stop + 3)) { w.step(A, 0, 0); yield; if (Math.abs(A.v) < 8 && Math.abs(x - A.x) < S * 0.25) break; if (Math.abs(A.v) >= 8) continue; } }
        w.step(A, sgn(left), T); yield; }
      if (through) return; A.v = 0; let k = 0;
      while (Math.abs(x - A.x) > 0.6) { const st = clamp(x - A.x, -2.4 * u, 2.4 * u); A.x += st; A.dist += Math.abs(st); if (Math.abs(x - A.x) > 6) A.d = sgn(st); w.settle(A); w.rec(A, "walk", Math.floor(A.dist / (S * (A.person ? 0.06 : 0.1))) % (A.person ? 8 : 4)); yield; if (++k > 200) break; }
    };
    P.leap = function* (A, to, h, style = "flip") { w.leap(A, to, h, style); do { w.step(A, 0, 0); yield; } while (A.air || A.roll > 0); };
    // glide x and height along a curve: at(q) -> { x, up, r, m, p, e }
    P.path = function* (A, sec, at) { const n = Math.round(sec * HZ); for (let i = 0; i < n; i++) { const g = at((i + 1) / n, i); if (g.x != null) { if (Math.abs(g.x - A.x) > 1.5 && !g.keep) A.d = sgn(g.x - A.x); A.x = g.x; } A.f = w.gy(A.x); A.lift = g.up || 0; A.ox = 0; if (g.mid && g.r) { const a = (g.r * Math.PI) / 180, h = g.mid > 1 ? (g.mid * S) / 64 : S * 0.42; A.ox = -A.d * h * Math.sin(a); A.lift += h * (1 - Math.cos(a)) ; } if (g.fx) w.puff(A, g.fx); w.rec(A, g.m || "run", g.p || 0, g.r || 0, g.e); yield; } A.v = 0; A.ox = 0; A.lift = null; A.up = (at(1).up || 0); };
    P.gone = function* (A, sec, x, up = 0) { A.v = 0; for (let i = 0; i < sec * HZ; i++) { if (i === 1 && x != null) { A.x = x; A.f = w.gy(x); A.up = up; A.lift = up; } w.rec(A, "gone"); yield; } A.lift = null; };
    // an effect left at a place on the floor, with anything extra it needs to know
    P.mark = (A, name, x, extra) => w.fx.push({ i: w.now(), who: A.who, name, x, f: w.gy(x), d: A.d, ...extra });
    P.top = (A, m) => (BODY[A.id] || [58, 58, 58, 58])[{ front: 1, sit: 2, sleep: 3 }[m] || 0];
    // here, then there: two frames of nothing but speed lines, and a skid to a stop
    P.dash = function* (A, x) { const x0 = A.x, D = sgn(x - x0), skid = Math.min(S * 0.42, Math.abs(x - x0) * 0.4); A.d = D; A.v = 0; yield* P.wait(A, 0.13, "crouch", "focus"); w.puff(A, "ghost"); w.puff(A, "dust"); P.mark(A, "streak", x0, { len: (Math.abs(x - x0) / S) * 64 }); yield* P.gone(A, 2 / HZ, x - D * skid); w.puff(A, "dust");
      yield* P.path(A, 0.26, (q) => ({ x: x - D * skid * (1 - q) ** 2.4, keep: 1, m: SLIDE[A.id] ? "slide" : "crouch", e: "focus" })); yield* P.wait(A, 0.09, "crouch", "focus"); };
    // Raiden's: no run-up at all. Two frames of nothing, and lightning where he went
    P.blink = function* (A, x) { x = clamp(x, o.lo, o.hi); const x0 = A.x; if (Math.abs(x - x0) < 4) return; A.d = sgn(x - x0); A.v = 0; w.puff(A, "ghost"); P.mark(A, "zip", x0, { len: (Math.abs(x - x0) / S) * 64 }); yield* P.gone(A, 2 / HZ, x); w.puff(A, "dust"); };
    P.stepBack = function* (A, x) { const x0 = A.x; if (Math.abs(x - x0) < 2) return; yield* P.path(A, 0.34, (q) => ({ x: x0 + (x - x0) * q, keep: 1, up: Math.sin(q * Math.PI) * S * 0.1, m: A.person ? "stand" : "air", e: "happy" })); w.puff(A, "dust"); A.up = 0; };
    // run every script side by side until the last one is done
    P.run = (...list) => { const L = list.map(([A, g]) => ({ A, g, done: false })); for (let i = 0; i < HZ * 24; i++) { let busy = false; for (const q of L) { if (!q.done && q.g.next().done) q.done = true; else if (!q.done) busy = true; if (q.done) { const A = q.A; if (A.air || A.roll > 0) w.step(A, 0, 0); else { A.v = 0; w.rec(A, "stand"); } } } w.tick(); for (const q of P.later) if (q[0] === w.now()) q[1](); if (!busy) break; } };
    return P;
  }
  const WIN = { kaze: "kaze.fold", ren: "ren.win", nova: "nova.salute", rook: "rook.tip", lune: "lune.curtsy", sunny: "sunny.pose", hazel: "hazel.twirl", byte: "byte.gg", shiro: "shiro.lift", raiden: "raiden.nape", momo: "momo.win" };
  const spin = (q, turns = 1) => Math.floor(q * 8 * turns) % 8;

  // ---- each character's own routine. A: the pet, home: where it started, far: where it can go, d: which way
  const SOLO = {
    *kaze(P, A, home, far, d) { // hand signs, gone in smoke, drops out of the air, and a blur back home
      const { S } = P; yield* P.clip(A, "kaze.seals"); P.puff(A, "smoke"); yield* P.gone(A, 0.4, far, S * 1.5); P.puff(A, "smoke");
      yield* P.path(A, 0.44, (q) => ({ up: S * 1.5 * (1 - q * q), m: "tuck", p: spin(q, 2) })); yield* P.clip(A, "kaze.land");
      yield* P.dash(A, home + d * S * 1.15); yield* P.dash(A, home); A.d = -d; yield* P.clip(A, "kaze.fold"); },
    *ren(P, A, home, far, d) { // powers up, sprints, up into a flip and down fist first
      const { S } = P; yield* P.clip(A, "ren.charge"); A.boost = 0.6; yield* P.go(A, far - d * S * 1.5, { through: true });
      const x0 = A.x, x1 = x0 + d * S * 0.75; P.puff(A, "land"); yield* P.path(A, 0.46, (q) => ({ x: x0 + (x1 - x0) * q, up: S * 1.35 * (1 - (1 - q) ** 2), m: "tuck", p: spin(q, 2) }));
      const c = window.Acts.get("ren.punch"); yield* P.path(A, 0.42, (q) => { const k = q < 0.74 ? 0 : (q - 0.74) / 0.26; return { x: x1 + d * S * 0.85 * k, up: S * (1.35 + Math.sin(Math.min(1, q / 0.74) * Math.PI) * 0.05) * (1 - k), m: "k:ren.punch", p: Math.floor(q * (c.n - 1)), e: "focus" }; });
      A.up = 0; P.puff(A, "impact"); P.puff(A, "burst"); P.puff(A, "shock"); P.puff(A, "land"); yield* P.wait(A, 0.16, "crouch", "focus"); A.v = d * A.top * 0.6; while (Math.abs(A.v) > 20) { P.step(A, 0, 0); yield; } yield* P.wait(A, 0.18, "crouch", "focus"); yield* P.go(A, home); yield* P.clip(A, "ren.win"); },
    *nova(P, A, home, far) { yield* P.clip(A, "nova.point"); yield* P.go(A, far); P.puff(A, "beam"); yield* P.wait(A, 0.26, "stand", "closed"); yield* P.gone(A, 0.55, home); P.puff(A, "beam"); yield* P.gone(A, 0.2); yield* P.wait(A, 0.36, "stand", "closed"); yield* P.clip(A, "nova.salute"); },
    *rook(P, A, home, far, d) { // on a case. Something moved!
      const { S } = P, x0 = A.x; A.d = d; for (let k = 0; k < 3; k++) { const a = x0 + d * S * 0.375 * k; yield* P.clip(A, "rook.sneak", (B, q) => { B.x = a + d * S * 0.375 * q; }); }
      yield* P.clip(A, "rook.look"); P.puff(A, "bang"); yield* P.clip(A, "startle"); yield* P.go(A, home); A.d = d; yield* P.clip(A, "rook.tip"); },
    *lune(P, A, home, far, d) { // comes apart into bats, gathers high up, glides down
      const { S } = P; yield* P.clip(A, "lune.rise"); P.puff(A, "bats"); yield* P.gone(A, 0.7, far, S * 1.35); P.puff(A, "bats-in"); yield* P.gone(A, 0.5, far, S * 1.35);
      A.d = -d; yield* P.path(A, 0.35, (q, i) => ({ up: S * (1.35 + Math.sin(i / 8) * 0.02), p: 0 })); const x0 = A.x; yield* P.path(A, 1.15, (q, i) => { const e = q * q * (3 - 2 * q); return { x: x0 + (home - x0) * e, up: S * 1.35 * (1 - e) ** 1.5, p: (i >> 2) % 8, r: 14 * Math.sin(q * Math.PI) }; }); A.up = 0; yield* P.clip(A, "lune.curtsy"); },
    *sunny(P, A, home, far, d) { yield* P.go(A, home + d * P.S * 1.7); for (let k = 0; k < 5; k++) { A.d = -A.d; yield* P.wait(A, 0.075, k % 2 ? "front" : "stand", "happy"); } yield* P.clip(A, "sunny.dance"); yield* P.go(A, home + d * P.S * 0.9, { through: true }); yield* P.leap(A, home + d * P.S * 0.35, P.S * 0.5); yield* P.go(A, home); A.d = d; yield* P.clip(A, "sunny.pose"); },
    *hazel(P, A, home, far, d) { // casts, hops on, loops the loop
      const { S } = P; yield* P.clip(A, "hazel.cast"); yield* P.path(A, 0.25, (q) => ({ up: S * 0.17 * Math.sin((q * Math.PI) / 2) })); yield* P.go(A, home + d * S * 1.5, { through: true });
      const cx = A.x, R = S * 0.8, T = clamp((R * 6.283) / Math.max(200, Math.abs(A.v)), 0.8, 1.15); yield* P.path(A, T, (q, i) => { const a = q * 6.283; return { x: cx + d * (Math.sin(a) * R + q * S * 0.7), keep: 1, up: S * 0.17 + R * (1 - Math.cos(a)), r: -q * 360, mid: 1, p: (i >> 2) % 8, fx: i % 6 === 0 ? "spark" : null, e: "happy" }; });
      A.v = d * A.top * 0.6; A.up = S * 0.17; yield* P.go(A, home); yield* P.clip(A, "land"); A.d = d; yield* P.clip(A, "hazel.twirl"); },
    *byte(P, A, home, far, d) { // a 360 ollie, into one portal and out of another
      const { S } = P; yield* P.clip(A, "ready"); yield* P.go(A, home + d * S * 1.3, { through: true }); const x0 = A.x; P.puff(A, "dust"); yield* P.path(A, 0.72, (q) => ({ x: x0 + d * S * 1.35 * q, keep: 1, up: S * 1.05 * 4 * q * (1 - q), r: -360 * q * q * (3 - 2 * q), mid: 1, e: "focus" })); A.up = 0; A.sq = 0.84; P.puff(A, "land"); A.v = d * A.top * 0.7;
      const px = clamp(A.x + d * S * 0.85, Math.min(home, far), Math.max(home, far)); w_at(P, A, "portal", px); yield* P.go(A, px, { through: true }); yield* P.gone(A, 0.35, home - d * S * 0.1); P.puff(A, "portal"); yield* P.gone(A, 0.3); A.d = d; A.v = d * 160 * P.u; yield* P.go(A, home); P.puff(A, "glitch"); yield* P.clip(A, "byte.gg"); },
  };
  // Shiro calls the flames, comes apart into them, gathers somewhere else, and lets go for a second
  SOLO.shiro = function* (P, A, home, far, d) {
    const { S } = P, x1 = home + d * Math.min(Math.abs(far - home), S * 2.4); yield* P.clip(A, "shiro.circle"); P.puff(A, "wisps-out"); yield* P.gone(A, 0.55, x1, S * 0.9); P.puff(A, "wisps-in"); yield* P.gone(A, 0.5, x1, S * 0.9);
    A.d = -d; yield* P.path(A, 0.9, (q) => ({ up: S * 0.9 * (1 - q * q * (3 - 2 * q)), m: "k:shiro.float", p: Math.floor(q * 14) })); A.up = 0; A.lift = null; yield* P.go(A, home); A.d = d; yield* P.clip(A, "shiro.release"); yield* P.clip(A, "shiro.sleeves"); };
  // Raiden yawns, drops into a stance, and is in three places before the first thunder; it lands when the sword clicks home
  // Momo: punches the floor, flies, and comes down fist first
  const thump = (P, A) => { A.up = 0; A.lift = null; for (const f of ["quake", "shock", "land"]) P.puff(A, f); };
  const fly = function* (P, A, x1, h) { const { S } = P, x0 = A.x; yield* P.path(A, 0.52, (q) => ({ x: x0 + (x1 - x0) * q * 0.86, up: h * (1 - (1 - q) ** 2), m: "tuck", p: spin(q, 2) })); const x2 = A.x; yield* P.wait(A, 0.05, "air", "focus"); yield* P.path(A, 0.21, (q) => ({ x: x2 + (x1 - x2) * q, keep: 1, up: h * (1 - q * q) + S * 0.02, m: "k:momo.slam", p: 10, e: "focus" })); thump(P, A); yield* P.wait(A, 0.3, "k:momo.slam", "focus", 14); };
  SOLO.momo = function* (P, A, home, far, d) { const x1 = home + d * Math.min(Math.abs(far - home), P.S * 2.5); A.d = d; yield* P.clip(A, "momo.slam", null, 0.62); yield* fly(P, A, x1, P.S * 1.4); yield* P.clip(A, "momo.win"); yield* P.clip(A, "momo.hungry"); yield* P.go(A, home); A.d = d; yield* P.clip(A, "momo.bun"); };
  SOLO.raiden = function* (P, A, home, far, d) {
    const { S } = P, x1 = home + d * Math.min(Math.abs(far - home), S * 2.8), mid = home + d * S * 1.35; yield* P.clip(A, "yawn", null, 1.6); A.d = d; yield* P.clip(A, "raiden.draw");
    yield* P.blink(A, x1); yield* P.clip(A, "raiden.slash", null, 0.14); yield* P.blink(A, home + d * S * 0.3); yield* P.clip(A, "raiden.slash", null, 0.14); yield* P.blink(A, x1);
    yield* P.clip(A, "raiden.sheath", (B, q) => { if (!B.cut && q >= 0.625) { B.cut = 1; P.mark(B, "bolt", mid); P.mark(B, "shock", mid); P.mark(B, "stormcuts", mid); } }); yield* P.clip(A, "raiden.nape"); yield* P.blink(A, home); A.d = d; yield* P.wait(A, 0.3, "front", "closed"); };
  const w_at = (P, A, name, x) => { const x0 = A.x; A.x = x; P.puff(A, name); A.x = x0; }; // (an effect somewhere else)

  function solo(o) {
    if (!SOLO[o.id] || !window.Acts) return romp(o);
    const P = stage(o), { S } = P, A = P.mk("a", o.id, o.x, 1), d = o.hi - o.x > o.x - o.lo ? 1 : -1, far = clamp(o.x + d * S * (3.2 + P.rand() * 0.9), o.lo, o.hi); A.d = d;
    P.run([A, SOLO[o.id](P, A, o.x, far, d)]); return { n: A.t.x.length, a: A.t, fx: P.fx };
  }

  // ---- how a friend turns up (from: off screen, to: beside your pet) and how it goes
  const ENTER = {
    *kaze(P, A, from, to) { const { S } = P; yield* P.gone(A, 0.5, to, S * 1.6); P.puff(A, "smoke"); yield* P.path(A, 0.42, (q) => ({ up: S * 1.6 * (1 - q * q), m: "tuck", p: spin(q, 2) })); yield* P.clip(A, "kaze.land"); },
    *ren(P, A, from, to, d) { yield* P.go(A, to - d * P.S * 1.9, { through: true }); yield* P.leap(A, to - d * P.S * 0.5, P.S * 0.7); yield* P.go(A, to); A.d = d; },
    *nova(P, A, from, to, d) { yield* P.gone(A, 0.35, to); P.puff(A, "beam"); yield* P.gone(A, 0.22); A.d = d; yield* P.wait(A, 0.42, "stand", "closed"); },
    *rook(P, A, from, to, d) { yield* P.go(A, to - d * P.S * 0.76, { px: 150 }); const a = A.x; for (let k = 0; k < 2; k++) yield* P.clip(A, "rook.sneak", (B, q) => { B.x = a + (to - a) * ((k + q) / 2); }); },
    *lune(P, A, from, to, d) { yield* P.gone(A, 0.35, to, P.S * 0.5); P.puff(A, "bats-in"); yield* P.gone(A, 0.62); A.d = d; yield* P.path(A, 0.6, (q) => ({ up: P.S * 0.5 * (1 - q) ** 2, m: "front", e: "closed" })); A.up = 0; },
    *sunny(P, A, from, to, d) { yield* P.go(A, to); for (let k = 0; k < 4; k++) { A.d = -A.d; yield* P.wait(A, 0.08, k % 2 ? "stand" : "front", "happy"); } A.d = d; },
    *hazel(P, A, from, to, d) { const { S } = P, x0 = A.x; yield* P.path(A, clamp(Math.abs(to - x0) / (430 * P.u), 0.9, 2.4), (q, i) => { const e = 1 - (1 - q) ** 1.7; return { x: x0 + (to - x0) * e, up: S * (0.1 + 1.5 * (1 - q) ** 1.6), r: 10 * (1 - q), p: (i >> 2) % 8, fx: i % 9 === 0 ? "spark" : null }; }); A.d = d; yield* P.clip(A, "land"); },
    *byte(P, A, from, to, d) { yield* P.gone(A, 0.2, to - d * P.S * 0.1); P.puff(A, "portal"); yield* P.gone(A, 0.36); A.d = d; A.v = d * 170 * P.u; yield* P.go(A, to); },
  };
  const EXIT = {
    *kaze(P, A) { yield* P.clip(A, "bow"); P.puff(A, "smoke"); yield* P.gone(A, 0.5); },
    *nova(P, A) { yield* P.clip(A, "nova.salute", null, 1.3); P.puff(A, "beam"); yield* P.wait(A, 0.26, "stand", "closed"); yield* P.gone(A, 0.6); },
    *lune(P, A) { yield* P.clip(A, "lune.curtsy", null, 1.4); P.puff(A, "bats"); yield* P.gone(A, 0.8); },
    *hazel(P, A, to, d) { const { S } = P, x0 = A.x; yield* P.clip(A, "wave"); A.d = d; yield* P.path(A, 0.4, (q) => ({ up: S * 0.2 * q })); yield* P.path(A, clamp(Math.abs(to - x0) / (430 * P.u), 0.8, 2.2), (q, i) => ({ x: x0 + (to - x0) * q ** 1.6, up: S * (0.2 + 1.5 * q ** 1.6), r: -9 * q, p: (i >> 2) % 8, fx: i % 9 === 0 ? "spark" : null })); },
    *byte(P, A, to, d) { yield* P.clip(A, "wave"); A.d = d; w_at(P, A, "portal", A.x + d * P.S * 0.62); yield* P.wait(A, 0.3); yield* P.go(A, A.x + d * P.S * 0.62, { through: true }); yield* P.gone(A, 0.8); },
    *rook(P, A, to) { yield* P.clip(A, "rook.tip"); yield* P.go(A, to, { px: 170, through: true }); },
  };
  ENTER.shiro = function* (P, A, from, to, d) { yield* P.gone(A, 0.35, to, P.S * 0.4); P.puff(A, "wisps-in"); yield* P.gone(A, 0.52); A.d = d; yield* P.path(A, 0.6, (q) => ({ up: P.S * 0.4 * (1 - q) ** 2, m: "front", e: "closed" })); A.up = 0; };
  EXIT.shiro = function* (P, A) { yield* P.clip(A, "bow"); P.puff(A, "wisps-out"); yield* P.gone(A, 0.8); };
  // (the bolt comes down, and he's what it leaves behind)
  ENTER.raiden = function* (P, A, from, to, d) { yield* P.gone(A, 0.4, to); P.puff(A, "bolt"); P.puff(A, "shock"); yield* P.gone(A, 0.1); A.d = d; P.puff(A, "land"); yield* P.wait(A, 0.5, "crouch", "focus"); yield* P.clip(A, "raiden.nape"); };
  EXIT.raiden = function* (P, A) { yield* P.clip(A, "raiden.nape", null, 1.1); yield* P.wait(A, 0.2, "crouch", "focus"); P.puff(A, "bolt"); yield* P.wait(A, 0.06, "crouch", "focus"); yield* P.gone(A, 0.7); };
  ENTER.momo = function* (P, A, from, to, d) { yield* P.gone(A, 0.3, to, P.S * 1.9); A.d = d; yield* P.path(A, 0.34, (q) => ({ up: P.S * 1.9 * (1 - q * q), m: "k:momo.slam", p: 10, e: "focus" })); thump(P, A); yield* P.wait(A, 0.4, "k:momo.slam", "focus", 14); yield* P.clip(A, "momo.win"); };
  EXIT.momo = function* (P, A) { yield* P.clip(A, "momo.slam", null, 0.62); yield* P.path(A, 0.4, (q) => ({ up: P.S * 2 * q, m: "tuck", p: spin(q, 2) })); P.puff(A, "spark"); yield* P.gone(A, 0.7); };
  function enter(o) {
    const lo = Math.min(o.lo, o.b.x), hi = Math.max(o.hi, o.b.x), P = stage({ ...o, lo, hi, dock: null }), to = o.home.b, d = sgn(o.home.a - to), A = P.mk("b", o.b.id, o.b.x, sgn(to - o.b.x)), f = window.Acts && ENTER[A.id];
    P.run([A, (function* () { if (f) yield* f(P, A, A.x, to, d); else { yield* P.go(A, to, A.top > 500 * P.u ? {} : { px: 215 }); A.d = d; yield* P.gesture(A, 1); } A.x = to; A.d = d; yield* P.wait(A, 0.1); })()]);
    return { n: A.t.x.length, b: A.t, fx: P.fx };
  }
  function exit(o) {
    const to = o.to, P = stage({ ...o, lo: Math.min(o.lo, to), hi: Math.max(o.hi, to), dock: null }), A = P.mk("b", o.b.id, o.b.x, sgn(o.home.a - o.b.x)), d = sgn(to - A.x), f = window.Acts && EXIT[A.id];
    P.run([A, (function* () { if (f) yield* f(P, A, to, d); else { yield* (A.person ? P.clip(A, "wave") : P.gesture(A, 1)); yield* P.go(A, to, A.top > 500 * P.u ? { through: true } : { px: 215, through: true }); } yield* P.gone(A, 0.1); })()]);
    return { n: A.t.x.length, b: A.t, fx: P.fx };
  }

  // ---- two pets together: how they say hello depends on who they are to each other
  const APART = { five: 0.6, fist: 0.6, hug: 0.42, pat: 0.62, nuzzle: 0.52, sniff: 0.62, laugh: 0.9 };
  function meet(o) {
    const P = stage({ ...o, dock: null }), { S } = P, A = P.mk("a", o.a.id, o.a.x, sgn(o.b.x - o.a.x)), B = P.mk("b", o.b.id, o.b.x, sgn(o.a.x - o.b.x)), side = sgn(B.x - A.x), mid = (A.x + B.x) / 2, kind = o.kind, gap = APART[kind] ? APART[kind] * S : Math.abs(B.x - A.x), at = { a: 0, b: 0 };
    const together = function* (M) { at[M.who]++; const n = at[M.who]; yield* P.until(M, () => at.a >= n && at.b >= n); };
    const nuzzle = function* (M) { for (let i = 0; i < 80; i++) { if (i % 34 === 6) P.puff(M, "heart"); P.rec(M, "stand", 0, Math.round(Math.sin((i / 80) * Math.PI * 4) * 7), "happy"); yield; } };
    const part = function* (M, N, s) {
      const home = M.x, face = sgn(N.x - M.x);
      if (kind === "rival") { // eyes locked, one pass at each other, and it's a draw
        yield* (M.person ? P.clip(M, "glare") : P.wait(M, 1, "crouch", "focus")); yield* together(M); const to = N === B ? o.b.x : o.a.x; M.ghosts = 1; if (M.who === "a") w_at(P, M, "slash", mid); yield* P.leap(M, clamp(to, o.lo, o.hi), S * (M.who === "a" ? 0.28 : 0.72), "flip"); M.ghosts = 0; M.v = 0;
        yield* P.wait(M, 0.55, "crouch", "focus"); yield* together(M); yield* P.go(M, home, { px: 190 }); M.d = face; yield* together(M); yield* (M.person ? P.clip(M, "bow") : P.gesture(M, 1)); return; }
      const x = mid + s * gap / 2;
      if (kind === "sniff") { // new here: creep up, sniff, jump back, decide it's fine
        yield* P.go(M, x, { px: M.who === "a" ? 70 : 90 }); M.d = face; yield* together(M); for (let i = 0; i < 46; i++) { P.rec(M, "crouch", 0, Math.round(Math.sin(i / 4) * 2), i > 30 ? "surprised" : "open"); yield; } if (M.who === "b") yield* P.wait(M, 0.12, "crouch"); yield* P.stepBack(M, home); M.d = face; yield* together(M); yield* P.gesture(M, 1); return; }
      if (APART[kind]) { yield* P.go(M, x, { px: kind === "hug" || kind === "five" ? 260 : 150 }); M.d = face; yield* together(M); }
      if (kind === "nuzzle") yield* nuzzle(M);
      else if (kind === "pat") yield* (M.person && !N.person ? P.clip(M, "pat") : N.person && !M.person ? nuzzle(M) : P.gesture(M));
      else if (kind === "bounce") { if (s > 0) yield* P.wait(M, 0.16); yield* (M.person ? P.clip(M, "wave") : P.gesture(M, 3)); }
      else if (kind === "own") { if (M.who === "a") yield* P.wait(M, 0.5, "stand"); yield* P.clip(M, WIN[M.id]); }
      else yield* P.clip(M, kind);
      if (kind === "hug" && M.who === "a") P.puff(M, "hearts");
      if (APART[kind]) yield* P.stepBack(M, home); M.x = home; M.d = face;
    };
    P.run([A, part(A, B, -side)], [B, part(B, A, side)]);
    A.x = o.a.x; B.x = o.b.x; A.d = side; B.d = -side; for (const M of [A, B]) { M.v = 0; M.up = 0; M.air = null; M.f = P.gy(M.x); P.rec(M, "stand"); } P.tick();
    return { n: A.t.x.length, a: A.t, b: B.t, fx: P.fx };
  }
  // The last pass over every scene: nothing may flash by for a frame or two (a leg pose between two
  // others, a turn there and back), and an animal leans into a tilt instead of snapping to it.
  function tidy(T) {
    if (!T) return; const n = T.m.length, key = (i) => T.m[i] + T.d[i];
    for (let i = 1; i < n; ) { let j = i + 1; while (j < n && key(j) === key(i)) j++;
      if (j - i < 4 && j < n && i > 3 && T.m[i] !== "gone" && T.m[i - 1] !== "gone" && T.m[i][1] !== ":" && T.m[i - 1][1] !== ":" && T.m[i] !== "tuck") for (let k = i; k < j; k++) { T.m[k] = T.m[i - 1]; T.d[k] = T.d[i - 1]; T.p[k] = T.p[i - 1]; T.e[k] = T.e[i - 1]; }
      i = j; }
    for (let i = 1; i < n; i++) { const dr = T.r[i] - T.r[i - 1]; if (Math.abs(dr) > 7 && Math.abs(T.r[i]) < 30 && Math.abs(T.r[i - 1]) < 30 && T.m[i] !== "gone" && T.m[i - 1] !== "gone") T.r[i] = T.r[i - 1] + Math.sign(dr) * 7; }
  }
  const make = (o) => { const t = scene(o); tidy(t.a); tidy(t.b); return t; };
  const scene = (o) => (o.scene === "life" ? window.Life.make(o) : o.scene === "together" ? window.Together.make(o) : ({ tag, solo, enter, exit, meet }[o.scene] || tag)(o));

  // have every frame drawn before the start, a few at a time, so the first run never stutters
  // (out of sight, timers crawl: then draw them all at once instead of waiting)
  async function warm(id, T, extra = {}) {
    const seen = new Set();
    for (let i = 0; i < T.m.length; i++) { if (T.m[i] === "gone") continue; const k = T.m[i] + "|" + T.p[i] + "|" + T.e[i]; if (seen.has(k)) continue; seen.add(k);
      for (const tail of T.m[i][1] === ":" || ((T.m[i] === "run" || T.m[i] === "walk") && KIND[id]) ? [0] : [0, 1]) window.PixelPet.render(id, { mode: T.m[i], phase: T.p[i], tail, eyes: T.e[i], hat: "", wear: "", flip: false, ...extra });
      if (seen.size % 2 === 0 && !document.hidden) await new Promise((r) => setTimeout(r, 0)); }
  }
  // t0 is on the shared clock (Date.now()). draw({x, f, m, p, d, r, e, q}) every frame; fx({name, x, f, d})
  function play(track, who, t0, draw, fx, alive) {
    const T = track[who], n = T.x.length, cues = track.fx.filter((q) => q.who === who).sort((a, b) => a.i - b.i); let c = 0;
    return new Promise((res) => {
      let timer = 0, raf = 0;
      const frame = () => {
        clearTimeout(timer); cancelAnimationFrame(raf);
        if (!alive()) return res(false);
        const q = ((Date.now() - t0) / 1000) * HZ, i = Math.floor(q);
        if (i >= n) { draw({ x: T.x[n - 1], f: T.f[n - 1], m: T.m[n - 1], p: T.p[n - 1], d: T.d[n - 1], r: 0, e: "open", q: 1 }); return res(true); }
        if (i >= 0) {
          const j = Math.min(n - 1, i + 1), k = Math.abs(T.x[j] - T.x[i]) > 60 ? 0 : q - i;
          while (c < cues.length && cues[c].i <= i) { if (i - cues[c].i < 12) fx(cues[c]); c++; }
          draw({ x: T.x[i] + (T.x[j] - T.x[i]) * k, f: T.f[i] + (T.f[j] - T.f[i]) * k, m: T.m[i], p: T.p[i], d: T.d[i], r: T.r[i], e: T.e[i], q: T.q[i] });
        }
        raf = requestAnimationFrame(frame); timer = setTimeout(frame, 60); // (a hidden window gets no frames: keep the clock going)
      };
      frame();
    });
  }
  return { stage, romp, SOLO, fly, isPerson: (id) => !!KIND[id], tag, solo, enter, exit, meet, make, WIN, play, warm, K, SPIN };
})();
