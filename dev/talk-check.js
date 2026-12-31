// Dev tool: node dev/talk-check.js [a b] lets two pets meet again and again: reads out a few talks, then counts
// how long it takes until anyone hears the same line twice.
global.window = global; const fs = require("fs"), at = (f) => fs.readFileSync(__dirname + "/../src/" + f + ".js", "utf8"), store = {};
global.localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = String(v); } };
global.Moves = { isPerson: (id) => "kaze ren nova rook lune sunny hazel byte shiro raiden momo".split(" ").includes(id) };
eval(at("lines")); eval(at("voice")); eval(at("friends")); eval(at("talks")); const ids = Object.keys(JSON.parse(JSON.stringify(Friends.STORIES))).join("|").split("|"), all = [...new Set(ids.concat("lune kaze cat shiba koala bear sheep panda pig penguin hamster redpanda axolotl slime unicorn".split(" ")))];
const [a, b] = process.argv.slice(2).length > 1 ? process.argv.slice(2) : ["lune", "kaze"], real = Date.now; let skip = 0; Date.now = () => real() + skip;
for (let i = 0; i < 9; i++) { skip += 5 * 3600e3; console.log(Talks.chat(a, b).lines.map(([w, t]) => `${w === "h" ? a : b}: ${t}`).join("\n") + "\n"); }
for (const id of all) { const w = Talks.WHO[Voice.voiceOf(id)]; if (!w || !Talks.MOOD[w.m]) console.log("NO PERSONALITY", id); }
let bad = 0, seq = []; for (let i = 0; i < 1200; i++) { skip += 1800e3; const h = "lune", pool = all.filter((x) => x !== h), g = pool[Math.floor(Math.random() * pool.length)], c = Talks.chat(h, g); for (const [w, t] of c.lines) if (!t || /undefined|\{|\}|\.\.(?!\.)/.test(t)) { bad++; console.log("ODD:", t); } seq.push([c.id, c.lines.map((l) => l[1]).join("|")]); }
const fam = {}; seq.forEach((q) => { fam[q[0]] = (fam[q[0]] || 0) + 1; }); console.log(JSON.stringify(fam)); const last = {}; let gaps = []; seq.forEach(([id, s], i) => { if (last[s] != null) gaps.push(i - last[s]); last[s] = i; }); gaps.sort((x, y) => x - y);
console.log(`1200 talks for one pet: ${new Set(seq.map((s) => s[1])).size} different ones, ${bad} odd lines, repeats come back after ${gaps[0] ?? "never"} talks at the soonest, ${gaps[gaps.length >> 1] ?? "-"} usually`);
const n = all.map((id) => Talks.idle(id).length); console.log(`thoughts to itself: ${Math.min(...n)}-${Math.max(...n)} per pet, plus its own old ones`); console.log(Talks.idle("lune").slice(0, 14).join("\n"));

// no two pets ever share a line of their own, and nobody has a gap (lines.js)
{ const L = window.Lines, seen = {}; let n = 0, bad = 0;
  for (const v of L.voices) for (const r of new Set([...Object.values(L.FOR), "re", "fear"])) { const l = L.row(v, r); n += l.length; if (l.length < 2) { bad++; console.log("few lines:", v, r); }
    for (const t of l) { const k = t.toLowerCase(); if (seen[k]) { bad++; console.log("shared:", v, seen[k], t); } seen[k] = v; if (t.length > 95) { bad++; console.log("too long:", v, t); } } }
  console.log(`own lines: ${n} for ${L.voices.length} pets, ${bad} problems`); }
