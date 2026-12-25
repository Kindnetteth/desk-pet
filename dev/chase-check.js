// Dev tool: node dev/chase-check.js runs thousands of chases and looks for jumps in the motion.
global.window = global; const fs = require("fs"), at = (f) => fs.readFileSync(__dirname + "/../src/" + f, "utf8");
eval(at("pixel.js").match(/const GAITS = \{[\s\S]*?\};/)[0].replace("const GAITS", "global.GAITS"));
global.PixelPet = { gait: (i) => GAITS[i] || "bound" }; eval(at("acts.js")); eval(at("moves.js"));
const ids = Object.keys(Moves.K), first = {}, rows = [], len = []; let bad = 0, tot = 0, c = 0;
for (const a of ids) for (const b of ids) { if (a === b) continue; for (let s = 0; s < 4; s++) {
  const S = [144, 96, 192, 144][s], W = s === 3 ? 900 : 1440, hx = 300, gx = hx + S * 1.05;
  const t = Moves.tag({ seed: s * 977 + ids.indexOf(a) * 131 + ids.indexOf(b) * 17, S, lo: S / 2, hi: W - S / 2, floor: 900, dock: s % 2 ? { x: W / 2 - 280, y: 830, w: 560 } : null, a: { id: a, x: hx }, b: { id: b, x: gx }, chaser: "a", home: { a: hx, b: gx } });
  tot++; len.push(t.n / 60); const F = (first[a] = first[a] || [0, 0]); F[1]++; if (t.catches) { c++; F[0]++; }
  const no = (m) => { bad++; if (rows.length < 14) rows.push(`${a}/${b} s${s} ${m}`); };
  for (const k of ["a", "b"]) { const T = t[k]; if (T.x.length !== t.n) no("lengths differ");
    if (Math.abs(T.x[t.n - 1] - (k === "a" ? hx : gx)) > 1) no("not back home");
    for (let i = 1; i < t.n; i++) { if (T.m[i] === "gone" || T.m[i - 1] === "gone") continue; const dx = Math.abs(T.x[i] - T.x[i - 1]) * 144 / S, df = Math.abs(T.f[i] - T.f[i - 1]) * 144 / S;
      if (dx > 24 || df > 30) no(`${k}@${i} jumps ${dx | 0},${df | 0} ${T.m[i - 1]}>${T.m[i]}`); if (T.f[i] < 900 - S * 3.4 || T.f[i] > 901) no("off the floor " + T.f[i]); } } } }
len.sort((x, y) => x - y);
console.log(`${tot} chases, ${bad} problems, caught ${Math.round((c / tot) * 100)}%, ${len[0].toFixed(1)}-${len[len.length - 1].toFixed(1)}s, usually ${len[len.length >> 1].toFixed(1)}s`);
console.log(rows.join("\n")); console.log(Object.entries(first).map(([k, [x, y]]) => [k, Math.round((x / y) * 100)]).sort((x, y) => y[1] - x[1]).map((x) => x.join(" ")).join(", "));
if (Moves.dbg) { const m = {}; for (const d of Moves.dbg) { const k = d.replace(/^\S+ /, ""); m[k] = (m[k] || 0) + 1; } console.log(Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 12).map((x) => x.join(": ")).join("\n")); }

// every solo, entrance, exit and hello, for every pet and pair
{ let nn = 0; const out = [], secs = {}, KINDS = ["five", "fist", "hug", "pat", "nuzzle", "sniff", "laugh", "bow", "wave", "rival", "bounce", "own"];
  const look = (name, o, ends) => { let t; try { t = Moves.make(o); } catch (e) { bad++; return out.push(name + " crashed: " + e.message); } nn++; const S = o.S; (secs[o.scene] = secs[o.scene] || []).push(t.n / 60); if (t.n / 60 > 13) { bad++; out.push(name + " too long " + (t.n / 60).toFixed(1)); }
    for (const k of ["a", "b"]) { const T = t[k]; if (!T) continue; if (T.q.length !== T.x.length || T.x.length !== t.n) { bad++; out.push(name + " lengths"); } if (ends[k] != null && Math.abs(T.x[t.n - 1] - ends[k]) > 1.5) { bad++; out.push(`${name} ${k} ends ${Math.round(T.x[t.n - 1] - ends[k])}px off`); }
      for (let i = 1; i < t.n; i++) { if ([T.x[i], T.f[i], T.q[i], T.r[i]].some((v) => !Number.isFinite(v))) { bad++; out.push(name + " NaN@" + i); break; } if (T.m[i].startsWith("k:") && !Acts.get(T.m[i].slice(2))) { bad++; out.push(name + " no clip " + T.m[i]); break; } if (T.m[i] === "gone" || T.m[i - 1] === "gone") continue; const dx = Math.abs(T.x[i] - T.x[i - 1]) * 144 / S, df = Math.abs(T.f[i] - T.f[i - 1]) * 144 / S; if (dx > 25 || df > 31) { bad++; out.push(`${name} ${k}@${i}/${t.n} jumps ${dx | 0},${df | 0} ${T.m[i - 1]}>${T.m[i]}`); break; } } } };
  for (const S of [96, 144, 192]) for (const id of ids) { const W = 1512, base = { S, lo: S / 2, hi: W - S / 2, floor: 900, dock: null, seed: S + ids.indexOf(id) };
    look("solo " + id + S, { ...base, scene: "solo", id, x: 260 }, { a: 260 }); look("soloR " + id + S, { ...base, scene: "solo", id, x: 1300 }, { a: 1300 });
    for (const s of [-1, 1]) { const hx = s < 0 ? 400 : 1100, vx = hx + s * S * 1.05, st = s < 0 ? -S * 0.6 : W + S * 0.6; look("enter " + id + S, { ...base, scene: "enter", b: { id, x: st }, home: { a: hx, b: vx } }, { b: vx }); look("exit " + id + S, { ...base, scene: "exit", b: { id, x: vx }, to: st, home: { a: hx, b: vx } }, {}); }
    for (const id2 of ids) if (id2 !== id) { const kind = KINDS[nn % KINDS.length]; look(`${kind} ${id}/${id2}${S}`, { ...base, scene: "meet", kind, a: { id, x: 400 }, b: { id: id2, x: 400 - S * 1.05 } }, { a: 400, b: 400 - S * 1.05 }); } }
  console.log(`${nn} scenes checked, ${out.length} problems. Longest: ` + Object.entries(secs).map(([k, v]) => `${k} ${Math.max(...v).toFixed(1)}s`).join(", ")); console.log(out.slice(0, 25).join("\n")); }
