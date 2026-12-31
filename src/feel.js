// Desk Pet: how a pet shows what it feels, right where it stands.
//
// No two temperaments cheer the same way: a cat closes its eyes and looks pleased with itself,
// a corgi spins, a unicorn bows. Each feeling has a few versions and the last ones sit out.
//
//   Feel.play({ kind, id, S, d, host, sprite, face, alive })   kind: win · love · sad · small
//
// Everything stays inside the pet's own window, so it works while a bubble is open too.
window.Feel = (() => {
  const MOODS = { sassy: "dry", clever: "dry", sneaky: "dry", noir: "dry", ninja: "dry", gamer: "dry", derp: "loud", dramatic: "loud", hype: "loud", snacky: "loud", chaos: "loud", foodie: "loud", hero: "loud", idol: "loud",
    sweet: "soft", cozy: "soft", shy: "soft", fluffy: "soft", smiley: "soft", mystic: "odd", blob: "odd", robot: "odd", witch: "odd", proper: "grand", majestic: "grand", wise: "grand", captain: "grand", vampire: "grand", zen: "calm", chill: "calm", sleepy: "calm", bamboo: "calm", drowsy: "calm" };
  const ease = (q) => q * q * (3 - 2 * q), bump = (q, a = 0.25, b = 0.3) => ease(Math.min(1, q / a, (1 - q) / b));
  // ---- small parts. r leans, sq squashes (under 1) or stretches (over 1), up lifts
  const hold = function* (P, A, sec, m, e, { r = 0, sq = 1, a, b, shake = 0 } = {}) { const n = Math.round(sec * 60 * (A.slow || 1)); r *= A.big || 1; sq = 1 + (sq - 1) * (A.big || 1); for (let i = 0; i < n; i++) { const k = bump(i / n, a, b); A.sq = 1 + (sq - 1) * k; A.sv = 0; P.rec(A, m, 0, r * k + (shake ? Math.sin(i * 1.3) * shake * k : 0), e); yield; } A.sq = 1; };
  const nod = function* (P, A, n = 1, m = "stand", e = "closed") { for (let k = 0; k < n; k++) yield* hold(P, A, 0.36, m, e, { r: 7 * A.d, sq: 0.96, a: 0.4, b: 0.5 }); };
  const around = function* (P, A, n, each = 0.09) { for (let k = 0; k < n * 4; k++) { if (k % 2) A.d = -A.d; yield* P.wait(A, each, k % 2 ? "front" : "stand", "happy"); } };
  const jump = function* (P, A, h, sec, e = "happy") { yield* hold(P, A, 0.16, "crouch", e, { sq: 0.86, a: 0.9, b: 0.1 }); const n = Math.round(sec * 60); for (let i = 1; i <= n; i++) { const q = i / n; A.lift = 4 * q * (1 - q) * P.S * h; A.sq = 1 + 0.12 * (1 - 2 * q) * (q < 0.5 ? 1 : 0); P.rec(A, "air", 0, 0, e); yield; } A.lift = null; A.up = 0; yield* hold(P, A, 0.2, "crouch", e, { sq: 0.8, a: 0.12, b: 0.85 }); };
  const wiggle = function* (P, A, sec, deg = 4, m = "front", e = "happy") { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { const k = bump(i / n); A.sq = 1 - 0.05 * k * Math.abs(Math.sin(i / 5)); P.rec(A, m, 0, Math.sin(i / 5) * deg * k, e); yield; } A.sq = 1; };
  const jog = function* (P, A, sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (i === n >> 1) A.d = -A.d; P.rec(A, "run", (i >> 2) % 4, 0, "happy"); yield; } A.d = -A.d; };
  const puffUp = function* (P, A, sec = 0.9) { yield* hold(P, A, sec, "front", "closed", { sq: 1.09, a: 0.3, b: 0.35 }); };
  const seq = (...parts) => function* (P, A) { for (const g of parts) yield* g(P, A); };
  const H = (...x) => (P, A) => hold(P, A, ...x);

  // the same temper, but never the same pet: how long it takes over things, and how big it makes them
  const PACE = { cat: [1.1, 0.8], fox: [0.85, 1], raccoon: [0.75, 1.2], shiba: [0.9, 1.3], dragon: [1.1, 1.4], corgi: [0.7, 1.25], hamster: [0.6, 0.9], duck: [0.72, 1.5], pig: [1, 1.1], bunny: [0.75, 0.9], redpanda: [1.1, 1], ghost: [1.25, 0.7], sheep: [1, 1.2], axolotl: [0.85, 1.35],
    blackcat: [1.3, 0.8], slime: [1, 1.5], robot: [0.8, 0.75], penguin: [1, 0.8], unicorn: [1.15, 1.25], owl: [1.35, 0.9], frog: [1.1, 0.9], capybara: [1.35, 0.6], bear: [1.2, 1.2], panda: [1.05, 1.35], koala: [1.5, 1] };
  const ANIMAL = {
    win: {
      dry: [seq(H(0.35, "front", "open"), H(1, "front", "closed", { sq: 1.06 }), H(0.4, "front", "happy")), seq((P, A) => { A.d = -A.d; return hold(P, A, 0.9, "sit", "closed"); }, (P, A) => { A.d = -A.d; return hold(P, A, 0.7, "sit", "happy"); }), seq((P, A) => nod(P, A, 2), H(0.6, "front", "happy")), seq(H(0.7, "bow", "closed"), H(0.7, "sit", "happy"))],
      loud: [seq((P, A) => around(P, A, 3), H(0.6, "front", "happy")), seq((P, A) => jump(P, A, 0.2, 0.42), (P, A) => wiggle(P, A, 0.8, 6)), seq((P, A) => jog(P, A, 0.8), (P, A) => jump(P, A, 0.16, 0.36), H(0.4, "front", "happy")), seq(H(0.4, "bow", "happy", { shake: 3 }), (P, A) => around(P, A, 1.5), H(0.5, "bow", "happy"))],
      soft: [(P, A) => wiggle(P, A, 1.3, 4), seq(H(0.6, "front", "happy", { r: -9 }), H(0.6, "front", "happy", { r: 9 })), seq(H(0.45, "front", "surprised"), H(1, "front", "closed", { sq: 0.93 }), H(0.3, "front", "happy")), seq(H(0.5, "bow", "happy"), (P, A) => wiggle(P, A, 0.8, 3))],
      odd: [seq(H(0.5, "stand", "open", { sq: 0.78 }), H(0.6, "stand", "surprised", { sq: 1.14 }), H(0.5, "front", "happy")), seq(H(1.1, "front", "open", { r: 20, a: 0.35, b: 0.15 }), H(0.4, "front", "happy", { shake: 3 })), seq(H(1, "front", "open"), (P, A) => jump(P, A, 0.07, 0.2, "open"), H(0.5, "front", "open")), (P, A) => around(P, A, 1.5, 0.2)],
      grand: [seq((P, A) => puffUp(P, A), H(0.9, "bow", "closed"), H(0.5, "front", "happy")), seq(H(0.9, "stand", "closed", { sq: 1.08, r: 0 }), (P, A) => nod(P, A, 1), H(0.4, "front", "happy")), seq((P, A) => { A.d = -A.d; return hold(P, A, 0.6, "stand", "closed", { sq: 1.05 }); }, (P, A) => { A.d = -A.d; return hold(P, A, 0.8, "stand", "closed", { sq: 1.05 }); }, H(0.5, "front", "happy"))],
      calm: [H(1.7, "front", "closed", { sq: 0.93 }), seq((P, A) => nod(P, A, 1, "sit"), H(0.9, "sit", "happy")), seq(H(1.2, "sleep", "happy"), H(0.5, "front", "happy")), seq(H(0.8, "bow", "closed"), H(0.7, "sit", "closed"))],
    },
    // being petted: into your hand, in its own way
    love: {
      dry: [seq(H(0.5, "front", "open"), H(1.4, "front", "closed", { sq: 0.9, a: 0.5 })), H(1.7, "front", "closed", { r: 9 }), H(1.8, "sit", "closed", { shake: 0.7 })],
      loud: [(P, A) => wiggle(P, A, 1.5, 6), seq(H(0.9, "sleep", "happy", { shake: 2 }), (P, A) => wiggle(P, A, 0.6, 5)), seq((P, A) => around(P, A, 1), H(0.8, "front", "closed", { r: -8 }))],
      soft: [H(1.8, "front", "closed", { sq: 0.88, a: 0.4 }), seq(H(0.8, "front", "closed", { r: 10 }), H(0.9, "front", "closed", { r: -8 })), H(1.7, "front", "closed", { shake: 0.8 })],
      odd: [H(1.7, "front", "closed", { sq: 0.72, a: 0.5 }), H(1.6, "front", "happy", { r: 16 }), seq(H(0.6, "front", "surprised", { sq: 1.1 }), H(1.1, "front", "closed", { sq: 0.86 }))],
      grand: [seq((P, A) => puffUp(P, A, 1), H(0.8, "front", "closed", { r: 6 })), H(1.8, "front", "closed", { r: 8, sq: 0.95 }), H(1.6, "sit", "closed")],
      calm: [H(2.2, "sleep", "closed"), H(2, "front", "closed", { sq: 0.86, a: 0.6 }), H(2, "sit", "closed", { r: 6 })],
    },
    sad: {
      dry: [seq((P, A) => { A.d = -A.d; return hold(P, A, 1.6, "sit", "closed"); }, (P, A) => { A.d = -A.d; return hold(P, A, 0.4, "sit", "open"); }), H(1.4, "sit", "focus")],
      loud: [seq(H(0.4, "front", "surprised"), H(1.3, "sleep", "dizzy"), H(0.4, "front", "open")), seq(H(1.2, "front", "closed", { sq: 0.84 }), H(0.4, "stand", "closed", { shake: 5 }))],
      soft: [H(1.6, "front", "closed", { sq: 0.86 }), seq((P, A) => { A.d = -A.d; return hold(P, A, 1.1, "sit", "closed"); }, (P, A) => { A.d = -A.d; return hold(P, A, 0.5, "front", "open"); })],
      odd: [seq(H(1.4, "front", "dizzy", { sq: 0.68, a: 0.5 }), H(0.4, "front", "open", { sq: 1.08 })), H(1.4, "front", "closed", { r: 24, a: 0.6 })],
      grand: [seq(H(0.5, "front", "open"), H(1.2, "front", "closed", { sq: 0.94 }), (P, A) => nod(P, A, 1)), (P, A) => { A.d = -A.d; return hold(P, A, 1.5, "stand", "closed"); }],
      calm: [H(1.6, "sleep", "closed"), (P, A) => nod(P, A, 1, "sit")],
    },
    // noticing something: small, over in a second
    small: {
      dry: [H(0.9, "front", "closed"), (P, A) => nod(P, A, 1), H(0.8, "sit", "open", { r: -4 })], loud: [(P, A) => wiggle(P, A, 0.7, 5), H(0.8, "bow", "happy"), (P, A) => around(P, A, 0.75)],
      soft: [H(1, "front", "happy", { r: 8 }), H(0.9, "front", "closed", { sq: 0.94 })], odd: [H(1, "front", "open", { r: 15 }), H(0.8, "front", "surprised", { sq: 1.08 })],
      grand: [(P, A) => puffUp(P, A, 0.9), (P, A) => nod(P, A, 1)], calm: [H(1.3, "front", "closed"), (P, A) => nod(P, A, 1, "sit")],
    },
  };
  // the characters act it out (acts.js)
  const PERSON = {
    kaze: { win: ["kaze.fold", "kaze.scarf", "kaze.sheath"], love: ["talk.shy", "kaze.scarf", "talk.shy shrug"], sad: ["kaze.zen"], small: ["kaze.scarf"] },
    ren: { win: ["ren.win", "ren.flex", "pump joy"], love: ["joy", "giggle", "ren.win"], sad: ["tap pump", "ren.charge"], small: ["pump", "wave"] },
    nova: { win: ["nova.salute", "nova.hips", "nova.point"], love: ["talk.shy nova.salute", "giggle"], sad: ["think", "shrug"], small: ["nova.scan"] },
    rook: { win: ["rook.tip", "rook.coin", "rook.note"], love: ["rook.collar", "talk.shy rook.tip"], sad: ["shrug", "rook.collar"], small: ["rook.tip"] },
    lune: { win: ["lune.laugh", "lune.hair", "lune.curtsy", "lune.flourish"], love: ["pout talk.shy", "lune.hair", "giggle", "talk.shy lune.curtsy"], sad: ["pout", "lune.sigh"], small: ["lune.hair", "lune.sigh"] },
    sunny: { win: ["sunny.peace", "sunny.pose", "joy sunny.peace"], love: ["sunny.heart", "giggle", "joy"], sad: ["pout giggle", "tap"], small: ["wave", "sunny.peace", "giggle"] },
    shiro: { win: ["shiro.lift", "shiro.sleeves", "shiro.circle"], love: ["talk.shy", "shiro.blow", "giggle"], sad: ["shiro.blow", "shiro.sleeves"], small: ["shiro.mask"] },
    raiden: { win: ["raiden.nape", "raiden.sheath", "raiden.arc"], love: ["raiden.nape", "talk.shy", "raiden.static"], sad: ["yawn", "shrug raiden.nape"], small: ["raiden.nape", "yawn"] },
    momo: { win: ["momo.win", "momo.jabs", "momo.win momo.bun"], love: ["giggle", "talk.shy", "momo.bun"], sad: ["pout momo.bun", "momo.hungry"], small: ["momo.win", "giggle"] },
    hazel: { win: ["hazel.twirl", "giggle", "hazel.cast"], love: ["giggle", "talk.shy hazel.twirl"], sad: ["hazel.fizzle", "shrug"], small: ["think", "wave", "giggle"] },
    byte: { win: ["byte.win", "byte.gg", "pump"], love: ["talk.shy", "shrug byte.gg"], sad: ["byte.rage", "shrug"], small: ["yawn", "shrug"] },
  };

  const last = {};
  const choose = (key, n) => { const L = last[key] || (last[key] = []); let i; do i = Math.floor(Math.random() * n); while (n > 1 && L.includes(i)); L.push(i); while (L.length > Math.max(1, Math.floor(n / 2))) L.shift(); return i; };
  const moodOf = (id) => MOODS[window.Voice.voiceOf(id)] || "soft";
  // n picks one version (for looking at them); left out, a fresh one is chosen
  function make({ id, kind, S, d = 1, n }) {
    const P = window.Moves.stage({ S, seed: 1 + Math.floor(Math.random() * 1e6), lo: -S, hi: S, floor: 0, dock: null }), A = P.mk("a", id, 0, d), who = PERSON[id], [slow, big] = PACE[id] || [1, 1]; A.slow = slow; A.big = big;
    const L = who ? who[kind] || who.small : ANIMAL[kind][moodOf(id)], g = L[(n ?? choose(id + kind, L.length)) % L.length];
    P.run([A, (function* () { if (who) for (const c of g.split(" ")) yield* P.clip(A, c); else yield* g(P, A); A.d = d; A.lift = null; A.up = 0; A.sq = 1; yield* P.wait(A, 0.05, "front"); })()]);
    return { n: A.t.x.length, a: A.t, fx: P.fx, of: L.length };
  }
  async function play({ id, kind, S, d, host, sprite, face, alive, n }) {
    const t = make({ id, kind, S, d, n }), clear = () => { host.style.translate = ""; host.style.rotate = ""; host.style.scale = ""; };
    try {
      return await window.Moves.play(t, "a", Date.now() + 20, (q) => {
        face(q.d); sprite.set({ mode: q.m, phase: q.p, eyes: q.e });
        host.style.translate = Math.abs(q.f) > 0.5 ? `0 ${Math.max(q.f, -S * 0.2).toFixed(1)}px` : ""; host.style.rotate = q.r ? q.r.toFixed(1) + "deg" : ""; host.style.scale = q.q && q.q !== 1 ? `${(2 - q.q).toFixed(3)} ${q.q.toFixed(3)}` : "";
      }, () => {}, alive);
    } finally { clear(); }
  }
  return { make, play, moodOf, ANIMAL, PERSON };
})();
