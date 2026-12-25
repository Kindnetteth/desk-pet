// Dev tool: node dev/smooth-check.js plays every action of every pet and lists what an eye would trip over:
// drawings that flash for a frame or two, sudden tilts, floating while standing, and sliding backwards.
global.window = global; const fs = require("fs"), at = (f) => fs.readFileSync(__dirname + "/../src/" + f, "utf8");
eval(at("pixel.js").match(/const GAITS = \{[\s\S]*?\};/)[0].replace("const GAITS", "global.GAITS")); global.localStorage = { getItem: () => null, setItem() {} };
global.PixelPet = { gait: (i) => GAITS[i] || "bound" }; for (const f of ["acts", "fx", "moves", "life"]) eval(at(f + ".js"));
const found = {}, hit = (k, id, act, i) => { const o = ((found[k] ||= {})[act] ||= { n: 0, who: new Set(), at: i }); o.n++; o.who.add(id); };
let plays = 0; const BACK = new Set();
for (const id in Life.ACTS) for (const act in Life.ACTS[id]) for (let s = 0; s < 5; s++) { plays++; const S = 144, t = Moves.make({ scene: "life", id, act, seed: s * 977 + 3, S, lo: 72, hi: 1440, floor: 900, dock: null, x: 750, d: 1 }), T = t.a; let run = 1;
  for (let i = 1; i < t.n; i++) { const m = T.m[i], pm = T.m[i - 1], ground = 900, hov = ["ghost", "owl"].includes(id) || Moves.K[id] && /float|hover/.test(JSON.stringify(Moves.K[id]));
    if (m !== pm || T.d[i] !== T.d[i - 1]) { if (run < 3 && i > 3 && pm !== "gone" && !pm.startsWith("k:spin")) hit("flash (under 3 frames) of " + pm.replace(/k:.*/, "clip"), id, act, i); run = 1; } else run++;
    const dr = Math.abs(T.r[i] - T.r[i - 1]); if (dr > 14 && dr < 300 && m !== "gone") hit("tilt jumps " + Math.round(dr / 5) * 5, id, act, i);
    if (["stand", "sit", "front", "sleep", "bow", "crouch"].includes(m) && ground - T.f[i] > 7 && !hov && Math.abs(T.r[i]) < 20) hit("floating while " + m, id, act, i);
    const dx = T.x[i] - T.x[i - 1]; if (Math.abs(dx) > 0.8 && Math.sign(dx) !== T.d[i] && ["walk", "run"].includes(m) && !BACK.has(act)) hit("slides backwards", id, act, i);
    if (Math.abs(dx) > 1.2 && ["sit", "front", "stand"].includes(m) && Math.abs(T.r[i]) < 5 && ground - T.f[i] < 3) hit("glides while " + m, id, act, i); } }
console.log(plays + " plays"); for (const k of Object.keys(found).sort()) console.log(k + "\n" + Object.entries(found[k]).map(([a, o]) => `   ${a} x${o.n} (${[...o.who].slice(0, 6).join(" ")}) at ${o.at}`).join("\n"));
