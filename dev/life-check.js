// Dev tool: node dev/life-check.js plays every action of every pet many times and looks for jumps, pets that
// don't come home, missing clips or effects; then lives through a few hundred picks to see how often things repeat.
global.window = global; const fs = require("fs"), at = (f) => fs.readFileSync(__dirname + "/../src/" + f, "utf8");
eval(at("pixel.js").match(/const GAITS = \{[\s\S]*?\};/)[0].replace("const GAITS", "global.GAITS"));
const store = {}; global.localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } };
const ICON = "heart z note bang spark dust puff star".split(" "), PLAIN = [...ICON, "land", "smoke", "ghost", "clone"];
global.PixelPet = { gait: (i) => GAITS[i] || "bound" }; for (const f of ["acts", "fx", "moves", "life"]) eval(at(f + ".js"));
let n = 0, bad = 0, long = []; const out = [], no = (m) => { bad++; if (out.length < 30) out.push(m); };
for (const id in Life.ACTS) for (const act in Life.ACTS[id]) for (const S of [96, 128, 160]) for (let s = 0; s < 6; s++) {
  const W = s % 2 ? 1512 : 1000, x = [200, W - 200, W / 2][s % 3], o = { scene: "life", id, act, seed: s * 7919 + S, S, lo: s === 4 ? x - S * 3 : S / 2, hi: s === 4 ? x + S * 0.2 : s === 5 ? x + S * 3 : W - S / 2, floor: 900, dock: null, x };
  let t; try { t = Moves.make(o); } catch (e) { no(`${id}.${act} crashed: ${e.message}`); break; } n++; const T = t.a, nm = `${id}.${act} S${S} s${s}`; long.push([t.n / 60, nm]);
  if (t.n / 60 > 13) no(nm + " lasts " + (t.n / 60).toFixed(1)); if (Math.abs(T.x[t.n - 1] - x) > 1.5) no(nm + " not home");
  for (const q of t.fx) if (!Fx.DEF[q.name] && !PLAIN.includes(q.name)) no(nm + " no effect " + q.name);
  for (let i = 1; i < t.n; i++) { if (![T.x[i], T.f[i], T.q[i], T.r[i]].every(Number.isFinite)) { no(nm + " NaN"); break; } if (T.m[i].startsWith("k:") && !Acts.get(T.m[i].slice(2))) { no(nm + " no clip " + T.m[i]); break; }
    if (T.x[i] < o.lo - S * 0.35 || T.x[i] > o.hi + S * 0.35) { no(`${nm} leaves its floor by ${Math.round(Math.max(o.lo - T.x[i], T.x[i] - o.hi))}`); break; }
    if (T.m[i] === "gone" || T.m[i - 1] === "gone") continue; const dx = Math.abs(T.x[i] - T.x[i - 1]) * 144 / S, df = Math.abs(T.f[i] - T.f[i - 1]) * 144 / S; if (dx > (act === "cut" ? 60 : 26) || df > 32) { no(`${nm} jumps ${dx | 0},${df | 0} at ${i}/${t.n} ${T.m[i - 1]}>${T.m[i]}`); break; } } }
for (const n in Acts.CLIPS) { const c = Acts.get(n); for (let i = 0; i < c.n; i++) { const g = Acts.pose(n, i), sh = g.view === "side" ? [32 + Math.sin(g.lean) * 9.4, 55 - Math.cos(g.lean) * 9.4] : null, L = sh ? g.arms.map((a, k) => Math.hypot(a[0] - sh[0] - (k ? -1.4 : 1.6), a[1] - sh[1])) : [["l", 26.4], ["r", 37.6]].map(([k, x]) => Math.hypot(g.cheer[k][1][0] - x, g.cheer[k][1][1] - 46)); if (Math.max(...L) > 8.7) { no(`${n} frame ${i}: an arm ${Math.max(...L).toFixed(1)} long`); break; } } }
long.sort((a, b) => b[0] - a[0]); console.log(`${n} actions played, ${bad} problems. Longest ${long[0][0].toFixed(1)}s ${long[0][1]}`); console.log(out.join("\n"));
const rows = []; for (const id in Life.ACTS) { const seq = Array.from({ length: 400 }, () => Life.next(id)); let gap = 99; const cnt = {}; seq.forEach((a, i) => { cnt[a] = (cnt[a] || 0) + 1; const j = seq.lastIndexOf(a, i - 1); if (i && j >= 0) gap = Math.min(gap, i - j); }); const rare = Object.keys(Life.ACTS[id]).filter((k) => Life.ACTS[id][k][0] <= 2); rows.push(`${id} ${Object.keys(Life.ACTS[id]).length} actions, at least ${gap - 1} others in between, rare ${Math.round(rare.reduce((a, k) => a + (cnt[k] || 0), 0) / 4)}%`); }
console.log(rows.join("\n"));
