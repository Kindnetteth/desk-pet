// Desk Pet — the pet window's brain.
//
// The window is only as big as the pet (so it never blocks your clicks) and
// grows only while a speech bubble is open.
//
// Where can the pet stand? On macOS the Dock is usually narrower than the
// screen, so the "floor" is the real bottom of the screen, except where the
// Dock is: there the pet hops up and walks on top of it. The app estimates
// the Dock's size from your Dock settings. On Windows the taskbar spans the
// whole edge, so the work area is exact. In Explorer mode the pet also jumps
// up onto the window you're using and rides along its top edge.
//
// Opened in a plain browser (no Tauri) it runs a demo where the viewport
// plays the role of the screen.

const T = window.__TAURI__;
const DEMO = !T;
const invoke = DEMO ? demoInvoke : T.core.invoke;
const demoHandlers = {};
const listen = DEMO ? (n, fn) => { demoHandlers[n] = fn; } : T.event.listen;
const W = DEMO ? null : T.window;
const win = DEMO ? null : W.getCurrentWindow();
const DPI = DEMO ? null : (T.dpi || T.window);
const IS_MAC = /Mac/i.test(navigator.platform || navigator.userAgent);

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const stage = $("#stage");
const wrap = $("#pet-wrap");
const rotEl = $("#pet-rot");
const flipEl = $("#pet-flip");
const petHost = $("#pet-host");
const bubble = $("#bubble");
const bubbleBody = $("#bubble-body");
const bubbleActions = $("#bubble-actions");
const sparkles = $("#sparkles");

const DEEP = ["editing", "music", "design", "coding", "writing", "office", "learning"]; // (things you'd rather not be interrupted at)
const CAT = {
  editing:  { mood: "focus", label: "Editing" },
  music:    { mood: "music", label: "Music" },
  design:   { mood: "focus", label: "Design" },
  coding:   { mood: "focus", label: "Code / game dev" },
  gaming:   { mood: "happy", label: "Gaming" },
  browsing: { mood: "idle",  label: "Browsing" },
  chatting: { mood: "idle",  label: "Chatting" },
  listening:{ mood: "music", label: "Listening" },
  watching: { mood: "happy", label: "Watching" },
  reading:  { mood: "idle",  label: "Reading" },
  writing:  { mood: "focus", label: "Writing" },
  office:   { mood: "focus", label: "Office work" },
  learning: { mood: "focus", label: "Studying" },
  other:    { mood: "idle",  label: "Other" },
};
// What kind of moment is this? Rust decides the scene; the pet only picks a face,
// lines and behaviour from it. `look()` falls back to category for older data.
const SCENE = {
  work:      { mood: "focus", label: "Working" },
  watching:  { mood: "happy", label: "Watching" },
  listening: { mood: "music", label: "Listening" },
  gaming:    { mood: "happy", label: "Gaming" },
  meeting:   { mood: "idle",  label: "In a call" },
  reading:   { mood: "idle",  label: "Reading" },
  browsing:  { mood: "idle",  label: "Browsing" },
  chatting:  { mood: "idle",  label: "Chatting" },
  other:     { mood: "idle",  label: "Other" },
  away:      { mood: "sleepy", label: "Away" },
};
// how each personality moves: energy (how often it does things), speed, nap (how
// often it naps), curious (checks out new windows), social (comes over to you), shy (keeps its distance)
const MOVE = {
  sassy:   { energy: 0.9, speed: 1,    nap: 0.15, curious: 0.5, social: 0.25 },
  mystic:  { energy: 0.75,speed: 0.9,  nap: 0.15, curious: 0.6, social: 0.2 },
  derp:    { energy: 1.5, speed: 1.3,  nap: 0.05, curious: 0.9, social: 0.7 },
  clever:  { energy: 1,   speed: 1.1,  nap: 0.1,  curious: 0.8, social: 0.4 },
  dramatic:{ energy: 1.2, speed: 1.1,  nap: 0.1,  curious: 0.7, social: 0.4 },
  sweet:   { energy: 1,   speed: 1,    nap: 0.1,  curious: 0.5, social: 0.8 },
  proper:  { energy: 0.8, speed: 0.8,  nap: 0.1,  curious: 0.4, social: 0.5 },
  zen:     { energy: 0.65,speed: 0.9,  nap: 0.2,  curious: 0.3, social: 0.3 },
  hype:    { energy: 1.6, speed: 1.4,  nap: 0.05, curious: 0.8, social: 0.9 },
  cozy:    { energy: 0.7, speed: 0.85, nap: 0.3,  curious: 0.4, social: 0.5 },
  snacky:  { energy: 1.4, speed: 1.3,  nap: 0.1,  curious: 0.9, social: 0.6 },
  chill:   { energy: 0.5, speed: 0.7,  nap: 0.35, curious: 0.2, social: 0.3 },
  sleepy:  { energy: 0.5, speed: 0.75, nap: 0.45, curious: 0.3, social: 0.4 },
  shy:     { energy: 0.9, speed: 1.1,  nap: 0.1,  curious: 0.4, social: 0, shy: true },
  chaos:   { energy: 1.7, speed: 1.45, nap: 0.05, curious: 1,   social: 0.5 },
  bamboo:  { energy: 0.6, speed: 0.75, nap: 0.35, curious: 0.3, social: 0.4 },
  fluffy:  { energy: 0.9, speed: 0.95, nap: 0.15, curious: 0.4, social: 0.6 },
  foodie:  { energy: 1.1, speed: 1,    nap: 0.2,  curious: 0.7, social: 0.6 },
  drowsy:  { energy: 0.4, speed: 0.6,  nap: 0.55, curious: 0.2, social: 0.3 },
  sneaky:  { energy: 1.3, speed: 1.25, nap: 0.1,  curious: 1,   social: 0.3 },
  smiley:  { energy: 1.1, speed: 1,    nap: 0.1,  curious: 0.6, social: 0.7 },
  majestic:{ energy: 1,   speed: 1.15, nap: 0.1,  curious: 0.6, social: 0.4 },
  wise:    { energy: 0.8, speed: 0.95, nap: 0.2,  curious: 0.5, social: 0.3 },
  blob:    { energy: 1.2, speed: 0.9,  nap: 0.15, curious: 0.7, social: 0.6 },
  robot:   { energy: 1.1, speed: 1.1,  nap: 0.05, curious: 0.9, social: 0.4 },
  hero:    { energy: 1.4, speed: 1.25, nap: 0.05, curious: 0.8, social: 0.7 },
  captain: { energy: 1,   speed: 1,    nap: 0.1,  curious: 0.6, social: 0.5 },
  noir:    { energy: 0.8, speed: 0.9,  nap: 0.2,  curious: 0.9, social: 0.3 },
  ninja:   { energy: 1.2, speed: 1.35, nap: 0.1,  curious: 0.8, social: 0.2 },
  spirit:  { energy: 0.7, speed: 0.85, nap: 0.3, curious: 0.6, social: 0.4 },
  storm:   { energy: 0.8, speed: 1.4,  nap: 0.4,  curious: 0.4, social: 0.4 },
  brawler: { energy: 1.5, speed: 1.2,  nap: 0.15, curious: 0.8, social: 0.9 },
  vampire: { energy: 0.9, speed: 1,    nap: 0.3,  curious: 0.5, social: 0.5 },
  idol:    { energy: 1.4, speed: 1.15, nap: 0.05, curious: 0.7, social: 0.9 },
  witch:   { energy: 0.9, speed: 0.95, nap: 0.2,  curious: 0.8, social: 0.4 },
  gamer:   { energy: 1.1, speed: 1.2,  nap: 0.15, curious: 0.7, social: 0.5 },
};
const prof = () => MOVE[window.Voice.voiceOf(window.PixelPet.resolve(settings.species))] || MOVE.sassy;
let napping = false, napUntil = 0, energy = 100, lastBehaveAt = performance.now();
const SIZES = { s: 96, m: 128, l: 160 }; // whole multiples of the 32px sprite = crisp pixels
const BUBBLE_W = 272;

let settings = { pet_name: "Biscuit", species: "cat", roam: true, roam_level: "curious", size: "m", theme: "system", celebrate_exports: true };
let activity = { state: "awake", category: "other", scene: "other", app: "", project: "", media: null, playing: false };
let sprite = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ================================================================== mood → pose
let tempMood = null, tempMoodTimer = null;
let rest = "stand"; // what the pet does when idle: stand, sit, or front (looking at you)

const sceneOf = () => activity.scene || (DEEP.includes(activity.category) ? "work" : activity.category || "other");
const look = () => SCENE[sceneOf()] || CAT[activity.category] || CAT.other;
const isWork = () => sceneOf() === "work";
function currentMood() {
  if (tempMood) return tempMood;
  if (activity.state === "sleepy" || napping) return "sleepy";
  // hanging out with a friend: eyes open and present, not in work mode
  if (typeof visit !== "undefined" && visit && look().mood === "focus") return "idle";
  return look().mood;
}
function applyMood() {
  const mood = currentMood();
  for (const c of [...wrap.classList]) if (c.startsWith("mood-")) wrap.classList.remove(c);
  wrap.classList.add("mood-" + mood);
  if (!sprite) return;
  let mode = walking ? (running ? "run" : "walk") : rest;
  let eyes = "open";
  switch (mood) {
    case "sleepy": if (!walking) mode = "sleep"; eyes = "closed"; break;
    case "focus": if (!walking) mode = "sit"; eyes = "focus"; break;
    case "tired": if (!walking) mode = "sit"; eyes = "focus"; break;
    case "music": case "happy": case "celebrate": eyes = "happy"; break;
    case "love": eyes = "love"; break;
    case "surprised": eyes = "surprised"; if (!walking) mode = "stand"; break;
    case "dizzy": eyes = "dizzy"; if (!walking) mode = "stand"; break;
  }
  if (typeof focusEnd !== "undefined" && focusEnd && !walking && mood !== "sleepy") { mode = "sit"; if (eyes === "open") eyes = "focus"; }
  // turn and look at you when your mouse is near, you pet it, or it's talking to you
  const lookAtYou = hovering || (!(typeof visit !== "undefined" && visit) && (bubbleOpen || (typeof nearCursor !== "undefined" && nearCursor)));
  if (!walking && !falling && mode !== "sleep" && lookAtYou) mode = "front";
  if (place && place.s === "wall") mode = walking ? "walk" : "stand"; // clinging to the wall
  if (typeof caught !== "undefined" && caught) mode = "front"; // caught in mid-air: dangling from your hand
  else if (lift) mode = "air"; // mid-pounce: the leap
  else if (landPose) mode = landPose; // touching down / skidding: feet on the ground
  else if (falling) mode = (flight && flight.pose) || "air"; // thrown or falling: its own flying style
  else if (dragging) mode = "front"; // held: looking at you, swinging from your hand
  if (((typeof scripted !== "undefined" && scripted) || feeling || posing) && !dragging && !walking && !falling && !jumping) return;
  easeInto(mode, eyes);
}
// Sitting down, lying down, getting up: through a crouch, with a little give at the end, never a snap.
let easing = null;
const RESTING = new Set(["stand", "sit", "front", "sleep"]), SAME = new Set(["front sit", "sit front"]);
const NO_LAP = new Set(["frog", "slime", "penguin", "duck", "robot", "ghost", "owl", "bunny"]); // (they look the same sitting as standing)
function easeInto(mode, eyes) {
  const from = easing ? "crouch" : sprite.state.mode, person = sprite.canvas.width > 32, pair = from + " " + mode;
  if (easing && easing.mode === mode && !walking && !bubbleOpen) { easing.eyes = eyes; return; }
  if (easing) { clearTimeout(easing.t); easing = null; }
  const plain = walking || bubbleOpen || falling || dragging || jumping || from === mode || !RESTING.has(from) || !RESTING.has(mode) || (place && place.s === "wall") || (tempMood && tempMood !== "happy")
    || (person ? !pair.includes("sit") && !pair.includes("sleep") : SAME.has(pair) || (NO_LAP.has(species()) && !pair.includes("sleep")));
  if (plain) { sprite.set({ mode, eyes, phase: walking ? legPhase : null }); return; }
  sprite.set({ mode: "crouch", eyes, phase: null });
  const me = (easing = { mode, eyes, t: setTimeout(() => {
    if (easing !== me) return; easing = null;
    if (sprite.state.mode !== "crouch" || scripted || feeling || posing || walking || falling || dragging || jumping) return; // (something else took over)
    sprite.set({ mode: me.mode, eyes: me.eyes, phase: null }); bounce("settle", 300);
  }, 120) });
}
// a short squash on the pet itself: settle (coming to rest) · perk (noticing you)
function bounce(name, ms) { wrap.classList.remove("settle", "perk"); void wrap.offsetWidth; wrap.classList.add(name); setTimeout(() => wrap.classList.remove(name), ms); }
// Breathing: a slow rise and fall in a few small steps, so it never sits there like a statue
// (and never redraws in between). Off on battery saver and whenever it's busy.
let breathIn = false;
setInterval(() => {
  if (!sprite) return;
  const calm = !document.hidden && !saver && !walking && !dragging && !falling && !jumping && !scripted && !feeling && !posing && !arena && !hovering && place && place.s !== "wall";
  breathIn = calm && !breathIn;
  sprite.canvas.style.scale = breathIn ? (sprite.state.mode === "sleep" ? "1.02 .955" : "1.008 .978") : "";
}, 1700);
function setTempMood(mood, ms) {
  tempMood = mood;
  clearTimeout(tempMoodTimer);
  if ((mood === "celebrate" || mood === "love") && settings.species === "dragon" && Math.random() < 0.6) particle("smoke", 150, facing * 14, -18);
  tempMoodTimer = setTimeout(() => { tempMood = null; applyMood(); }, ms);
  applyMood();
  if (mood === "surprised") particle("bang", 0);
}

// pixel particles (hearts, z's, notes, sparkles) that float up from the pet's head
function headPoint() {
  if (place && place.s === "wall") return { x: S / 2, y: wallDir < 0 ? S * 0.12 : S * 0.88 };
  if (sprite && sprite.state.mode === "front") return { x: S / 2, y: S * 0.22 };
  return { x: S * (facing > 0 ? 0.72 : 0.28), y: S * 0.3 };
}
function particle(name, delay = 0, dx = rand(-10, 10), dy = -rand(26, 40)) {
  setTimeout(() => {
    const scale = Math.max(2, Math.round(S / 40));
    const el = window.PixelPet.icon(name, scale);
    const h = headPoint();
    el.classList.add("pt");
    el.style.left = h.x + "px";
    el.style.top = h.y + "px";
    el.style.setProperty("--dx", dx + "px");
    el.style.setProperty("--dy", dy + "px");
    sparkles.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }, delay);
}
// how it feels, acted out its own way (feel.js): win · love · sad · small
let feeling = 0, feelN = 0, posing = 0, poseN = 0;
async function feel(kind) {
  if (!sprite || !place || place.s === "wall" || scripted || walking || dragging || falling || jumping || napping || (visit && visit.sitting)) return false;
  const me = ++feelN; feeling = me; actingN++;
  const ok = () => me === feelN && !scripted && !walking && !dragging && !falling && !jumping && !napping;
  const d = facing;
  try { await window.Feel.play({ id: species(), kind, S, d, host: petHost, sprite, face: setFacing, alive: ok }); }
  finally { if (me === feelN) { feeling = 0; if (!walking && !dragging && !falling) setFacing(d); sprite.set({ phase: null }); applyMood(); } }
  return true;
}
// little stars circling over its head (after a bonk), gone after ~2 seconds
function seeStars() {
  const h = headPoint(), ring = document.createElement("div"), r = S * 0.2;
  ring.className = "orbit";
  ring.style.left = h.x + "px";
  ring.style.top = h.y - S * 0.08 + "px";
  const stars = [0, 1, 2].map(() => ring.appendChild(window.PixelPet.icon("star", Math.max(2, Math.round(S / 48)))));
  sparkles.appendChild(ring);
  const t0 = performance.now();
  const spin = setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    if (t > 2) { clearInterval(spin); ring.remove(); return; }
    // round and round on a flat ellipse (whole pixels, so the stars stay crisp)
    stars.forEach((st, i) => { const a = t * 7 + (i / 3) * Math.PI * 2; st.style.left = Math.round(Math.cos(a) * r) + "px"; st.style.top = Math.round(Math.sin(a) * r * 0.4) + "px"; });
  }, 40);
}
function squish() {
  wrap.classList.add("squish");
  setTimeout(() => wrap.classList.remove("squish"), 360);
}
// ---------- landings that feel good (what platformers do): squash on impact,
// a puff of dust, then a braced skid leaning back with dust trailing behind,
// and a little follow-through when it stops. Never slides in its falling pose.
let landPose = null; // overrides the pose while touching down / skidding
function dust(n = 3, dir = 0, delay = 0) {
  const scale = Math.max(2, Math.round(S / 48));
  for (let i = 0; i < n; i++) setTimeout(() => {
    const side = dir || (i % 2 ? 1 : -1); // 0 = both ways (a straight drop)
    const el = window.PixelPet.icon("dust", scale);
    el.classList.add("dust");
    el.style.left = S / 2 - side * S * rand(0.08, 0.22) + "px";
    el.style.top = S * 0.93 + "px";
    el.style.setProperty("--dx", -side * rand(10, 26) * (S / 128) + "px");
    el.style.setProperty("--dy", -rand(3, 12) * (S / 128) + "px");
    sparkles.appendChild(el);
    setTimeout(() => el.remove(), 560);
  }, delay + i * 30);
}
// vy: how fast it hit (px/s, downward). Returns how hard that was (0..1).
function landImpact(vy, dir = 0) {
  const k = clamp((vy - 250) / 1300, 0.15, 1);
  wrap.style.setProperty("--land", k.toFixed(2));
  wrap.classList.remove("land", "squish"); void wrap.offsetWidth; wrap.classList.add("land");
  setTimeout(() => wrap.classList.remove("land"), 380);
  if (vy > 420) dust(Math.round(2 + k * 4), dir);
  return k;
}
// slide along the surface after a landing: lean back, kick up dust, then stop.
// step(nx) moves the pet and returns false when it can't go further.
async function skid(v, step) {
  const dir = Math.sign(v);
  setFacing(dir); // feet first, braking
  landPose = "crouch";
  applyMood();
  let t1 = performance.now(), lastDust = 0, t0 = t1;
  while (Math.abs(v) > 25) {
    await sleep(20);
    const now = performance.now(), dt = Math.min(0.04, (now - t1) / 1000);
    t1 = now;
    v *= Math.max(0, 1 - 5.5 * dt); // friction
    if (now - t0 > 140 && landPose === "crouch") { landPose = "stand"; applyMood(); }
    setGaitRot(-Math.round(clamp(Math.abs(v) / 60, 3, 13))); // leaning back against the slide
    if (now - lastDust > 70 && Math.abs(v) > 90) { lastDust = now; dust(1, dir); }
    if (grabbed() || (await step(v * dt)) === false) break;
  }
  // follow-through: tips forward a touch as it stops, then stands up straight
  setGaitRot(4);
  await sleep(90);
  setGaitRot(0);
  landPose = null;
  applyMood();
}
// ambient particles for the current mood (every few seconds: each one keeps the
// window redrawing while it floats, so they're a treat, not a constant stream)
setInterval(() => {
  if (!sprite || document.hidden || saver) return;
  const mood = currentMood();
  if (mood === "sleepy" && !walking) particle("z", 0, rand(4, 10), -rand(24, 34));
  else if (mood === "music" && Math.random() < 0.6) particle("note", 0);
}, 4500);
// bop along to music: two positions, swapped four times a second
setInterval(() => {
  const on = !document.hidden && !saver && wrap.classList.contains("mood-music") && !walking && !dragging;
  wrap.classList.toggle("bop-up", on && !wrap.classList.contains("bop-up"));
}, 250);

// ================================================================== the world: screen, Dock and windows
let S = SIZES.m;                                    // pet box size (logical px)
let frame = { x: 0, y: 0, w: 1440, h: 900 };         // whole display
let area = { x0: 0, y0: 0, x1: 1440, y1: 900 };      // where the pet may be (below the menu bar)
let dock = null;                                     // bottom Dock on this display: { x, y (top), w }
let dockExact = false;                               // true when read through Accessibility
let wins = [];                                       // normal windows, front → back
let place = null;
// where the pet is:
//   { s: "ground", x, lvl: "floor" | "dock" }   x = centre of the pet
//   { s: "ledge", id, rel }                     standing on top of a window; centre = win.x + rel
//   { s: "wall", side: "left" | "right", y }    climbing a screen edge; y = centre
//   { s: "free", x, y }                         where you dropped it (when roaming is off)
let facing = 1;
let bubbleOpen = false, bubbleAbove = true;
let walking = false, dragging = false, falling = false, hovering = false, jumping = false;
let running = false; // walking fast enough to gallop
let flight = null; // while thrown: how this pet flies (see PixelPet.flight)
let winState = { x: NaN, y: NaN, w: 0, h: 0 };
let petOff = { x: 0, y: 0 };
let lastRect = null;

const BODY = () => S * 0.34; // half-width of the visible body (the box has see-through padding)
const onDockX = (x) => !!dock && x >= dock.x && x <= dock.x + dock.w;
const feetY = (lvl) => (lvl === "dock" && dock ? dock.y : area.y1);
const winById = (id) => wins.find((w) => w.id === id);

function cut(segs, a, b) {
  const out = [];
  for (const [x0, x1] of segs) {
    if (b <= x0 || a >= x1) { out.push([x0, x1]); continue; }
    if (a > x0) out.push([x0, a]);
    if (b < x1) out.push([b, x1]);
  }
  return out;
}
// the parts of a window's top edge the pet can stand on: room above it, nothing in front covering it
function segmentsFor(w) {
  if (!w || w.stand === false) return []; // floating panels only hide what's behind them
  if (w.y - S < area.y0 - S * 0.1 || w.y > area.y1 - S * 0.6) return [];
  if (w.w >= frame.w - 4 && w.h >= frame.h - 60) return []; // (almost) full screen
  let segs = [[Math.max(w.x, area.x0), Math.min(w.x + w.w, area.x1)]];
  for (const f of wins) {
    if (f.id === w.id) break; // only windows in front of it matter
    if (f.y < w.y + 3 && f.y + f.h > w.y - S * 0.75) segs = cut(segs, f.x - 3, f.x + f.w + 3);
  }
  return segs.filter(([a, b]) => b - a >= S * 1.05);
}
const segRange = ([a, b]) => ({ min: a + S * 0.3, max: b - S * 0.3 });

function range(p = place) {
  if (p.s === "ledge") {
    const w = winById(p.id);
    const cx = w ? w.x + p.rel : 0;
    const seg = w && segmentsFor(w).find(([a, b]) => cx >= a - 1 && cx <= b + 1);
    if (!seg) return { min: p.rel, max: p.rel };
    const r = segRange(seg);
    return { min: r.min - w.x, max: r.max - w.x };
  }
  if (p.s === "wall") return { min: area.y0 + S / 2, max: area.y1 - S / 2 };
  return { min: area.x0 + S / 2, max: area.x1 - S / 2 };
}
const alongOf = (p = place) => (p.s === "ledge" ? p.rel : p.s === "wall" ? p.y : p.x);
function setAlong(v) { if (place.s === "ledge") place.rel = v; else if (place.s === "wall") place.y = v; else place.x = v; }

function petRect() {
  const p = place;
  switch (p.s) {
    case "ground": return { x: p.x - S / 2, y: feetY(p.lvl) - S };
    case "ledge": {
      const w = winById(p.id);
      return w ? { x: w.x + p.rel - S / 2, y: w.y - S } : lastRect || { x: 0, y: 0 };
    }
    case "wall": return { x: p.side === "left" ? area.x0 : area.x1 - S, y: p.y - S / 2 };
    default: return { x: p.x, y: p.y };
  }
}
// a sensible spot on the ground near x: on the Dock if over it, otherwise not poking into it
function groundAt(x) {
  x = clamp(x, area.x0 + S / 2, area.x1 - S / 2);
  if (onDockX(x)) return { s: "ground", x, lvl: "dock" };
  if (dock && x > dock.x - BODY() - 4 && x < dock.x + dock.w + BODY() + 4) {
    x = x < dock.x ? dock.x - BODY() - 6 : dock.x + dock.w + BODY() + 6;
  }
  return { s: "ground", x, lvl: "floor" };
}
// on the floor where the Dock is, or up on a Dock that has gone
const misplaced = () => !!place && place.s === "ground" && place.lvl !== groundAt(place.x).lvl;
function clampPlace() {
  if (place.s === "free") {
    place.x = clamp(place.x, area.x0, area.x1 - S);
    place.y = clamp(place.y, area.y0, area.y1 - S);
  } else if (place.s === "ground") {
    place = groundAt(place.x);
  } else {
    const r = range();
    setAlong(clamp(alongOf(), r.min, r.max));
  }
}
// what would a pet falling at x (feet currently at y) land on? the highest window top or the ground below
const moving = (w) => !!w.movedAt && performance.now() - w.movedAt < 350;
function landingBelow(cx, feet, skip) {
  let best = groundAt(cx), bestY = feetY(best.lvl);
  for (const w of wins) {
    if (w.y < feet - 2 || w.y >= bestY || w.id === skip || moving(w)) continue;
    const seg = segmentsFor(w).find(([a, b]) => cx >= a + S * 0.25 && cx <= b - S * 0.25);
    if (seg) { const r = segRange(seg); best = { s: "ledge", id: w.id, rel: clamp(cx, r.min, r.max) - w.x }; bestY = w.y; }
  }
  return best;
}
// is that spot on a window (still) there to stand on?
function ledgeOk(p) {
  const w = winById(p.id), cx = w ? w.x + p.rel : 0;
  return !!w && segmentsFor(w).some(([a, b]) => cx >= a + S * 0.15 && cx <= b - S * 0.15);
}
const feetOf = (p) => (p.s === "ledge" ? (winById(p.id) || { y: area.y1 }).y : p.s === "ground" ? feetY(p.lvl) : area.y1);
const centreOf = (p) => (p.s === "ledge" ? (winById(p.id) || { x: 0 }).x + p.rel : p.x);

function setFacing(dir) {
  if (!dir || (place && place.s === "wall")) return;
  facing = dir > 0 ? 1 : -1;
  wrap.classList.toggle("fl", facing < 0);
  flipEl.style.transform = `scaleX(${facing})`;
  if (sprite) sprite.set({ flip: facing < 0 }); // (one-sided things, like a flower over one ear, show or hide)
}
// climbing pose: head up, paws on the wall (no spinning, it just grabs on)
// dir: -1 = climbing up (head up), 1 = climbing down (head down)
let wallDir = -1;
function setWallPose(side, dir = -1) {
  rotEl.style.transition = "none";
  if (!side) { rotEl.style.transform = ""; flipEl.style.transform = `scaleX(${facing})`; wallDir = -1; if (sprite) sprite.set({ flip: facing < 0 }); return; }
  wallDir = dir;
  flipEl.style.transform = "";
  rotEl.style.transform = side === "left"
    ? (dir < 0 ? "rotate(90deg) scaleX(-1)" : "rotate(90deg)")
    : (dir < 0 ? "rotate(-90deg)" : "rotate(-90deg) scaleX(-1)");
  if (sprite) sprite.set({ flip: rotEl.style.transform.includes("scaleX(-1)") });
}

const seenWins = new Set();
let freshWin = null; // a window that just appeared: worth a look
let winsSeq = 0, winsShown = 0, winsAt = 0, winsBusy = false;
// in the air: keep looking where the windows are, without waiting for the answer
function freshen() {
  if (winsBusy || performance.now() - winsAt < 80) return;
  winsBusy = true;
  refreshWins().finally(() => { winsBusy = false; });
}
async function refreshWins() {
  if (DEMO) { wins = (window.DEMO_WINS || []).map((w) => ({ ...w })); return; }
  if (!IS_MAC) { wins = []; return; }
  const seq = ++winsSeq;
  try {
    const [list, front] = await Promise.all([invoke("window_list"), invoke("active_window").catch(() => null)]);
    if (seq < winsShown) return; // (a newer look already came back)
    winsShown = seq;
    const old = new Map(wins.map((w) => [w.id, w]));
    wins = (list || []).filter((w) => w.x < area.x1 && w.x + w.w > area.x0 && w.y < area.y1 && w.y + w.h > frame.y);
    // The app you're using is always in front, even if the window list skipped it
    // (some apps, like Photoshop, don't pass its "is this a real window?" check).
    // Without this, the pet could keep standing on a window that's now hidden behind it.
    if (front && front.w > 40 && front.h > 40) {
      const same = (w) => Math.abs(w.x - front.x) <= 4 && Math.abs(w.y - front.y) <= 4 && Math.abs(w.w - front.w) <= 4 && Math.abs(w.h - front.h) <= 4;
      if (!wins.some(same)) wins.unshift({ id: "front", x: front.x, y: front.y, w: front.w, h: front.h, stand: false });
    }
    const now = performance.now(), recent = now - winsAt < 700; // (moved since a look long ago says nothing about now)
    winsAt = now;
    for (const w of wins) {
      const o = old.get(w.id); // on the move? then it's no place to land
      if (o && recent) w.movedAt = Math.abs(o.x - w.x) > 1 || Math.abs(o.y - w.y) > 1 ? now : o.movedAt;
      if (!seenWins.has(w.id)) {
        if (seenWins.size && w.stand !== false) { freshWin = { id: w.id, at: now }; happened("opened", 12e3); }
        seenWins.add(w.id);
      }
    }
  } catch { wins = []; }
}

// Which display is the pet's home? Settings → "Show on": a display you picked, or
// (by default) whichever one you last put the pet on. Two identical monitors get
// told apart by their order, left to right ("DELL U2720Q #2").
const monFrame = (m) => { const sf = m.scaleFactor || 1; return { x: m.position.x / sf, y: m.position.y / sf, w: m.size.width / sf, h: m.size.height / sf }; };
function monKey(m, all) {
  const same = all.filter((o) => o.name === m.name).sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
  return same.length > 1 ? `${m.name} #${same.indexOf(m) + 1}` : m.name || "Display";
}
let displays = 1, monitorHint = null; // a point (logical) the pet should be near, e.g. where it was last time
async function pickMonitor() {
  let all = [];
  try { all = (await W.availableMonitors()) || []; } catch {}
  displays = all.length;
  const want = settings.display || "";
  let m = want ? all.find((o) => monKey(o, all) === want) : null;
  if (!m && monitorHint) {
    const h = monitorHint;
    m = all.find((o) => { const f = monFrame(o); return h.x >= f.x && h.x < f.x + f.w && h.y >= f.y && h.y < f.y + f.h; }) || null;
    monitorHint = null;
  }
  if (!m) try { m = await W.currentMonitor(); } catch {}
  if (!m) try { m = await W.primaryMonitor(); } catch {}
  return m;
}
const onThisScreen = (x, y) => x >= frame.x - 2 && x < frame.x + frame.w + 2 && y >= frame.y - 2 && y < frame.y + frame.h + 2;
// pop over to the home display (picked in Settings, or the display got unplugged)
async function moveHome() {
  if (bubbleOpen) closeBubbleQuiet();
  stopWalking();
  stopRide();
  setWallPose(null);
  place = groundAt(area.x0 + Math.min(260, (area.x1 - area.x0) / 3));
  clampPlace();
  await layout();
  wrap.classList.remove("popin"); void wrap.offsetWidth; wrap.classList.add("popin");
  setTimeout(() => wrap.classList.remove("popin"), 500);
  savePlace();
  scheduleBehavior(4000);
}
async function refreshMonitor() {
  if (DEMO) {
    frame = { x: 0, y: 0, w: innerWidth, h: innerHeight };
    area = { x0: 0, y0: 0, x1: innerWidth, y1: innerHeight };
    const d = window.DEMO_DOCK;
    dock = d ? { x: innerWidth / 2 - d.length / 2, y: innerHeight - d.thickness, w: d.length } : null;
    dockExact = true;
    return;
  }
  const m = await pickMonitor();
  if (!m) return;
  const sf = m.scaleFactor || 1;
  sfCache = sf;
  frame = { x: m.position.x / sf, y: m.position.y / sf, w: m.size.width / sf, h: m.size.height / sf };
  const wk = m.workArea;
  const vis = wk && wk.size && wk.size.width > 0
    ? { x: wk.position.x / sf, y: wk.position.y / sf, w: wk.size.width / sf, h: wk.size.height / sf }
    : { x: frame.x, y: frame.y + (IS_MAC ? 25 : 0), w: frame.w, h: frame.h - (IS_MAC ? 25 : 48) };
  // Windows/Linux: the taskbar spans its whole edge, so the usable area is exact
  // (all of it changes in one go at the end: while macOS is still answering, the old Dock counts)
  const set = (a, d = null, exact = false) => { area = a; dock = d; dockExact = exact; };
  const usable = { x0: vis.x, y0: vis.y, x1: vis.x + vis.w, y1: vis.y + vis.h };
  if (!IS_MAC) return set(usable);

  const tB = frame.y + frame.h - (vis.y + vis.h), tL = vis.x - frame.x, tR = frame.x + frame.w - (vis.x + vis.w);
  if (tL > 8 || tR > 8) return set(usable); // Dock on the side: stay in the usable area, never behind it
  const full = { x0: frame.x, y0: vis.y, x1: frame.x + frame.w, y1: frame.y + frame.h };
  if (tB <= 8) return set(full); // Dock hidden: the real screen bottom is the floor
  const top = vis.y + vis.h;
  let r = null;
  try { r = await invoke("dock_rect"); } catch {}
  if (r && r.w > 20 && r.x < full.x1 && r.x + r.w > full.x0) {
    return set(full, { x: r.x - 4, y: top, w: r.w + 8 }, true);
  }
  let info = null;
  try { info = await invoke("dock_info"); } catch {}
  if (info && info.edge === "bottom") {
    const L = Math.min(info.length, frame.w);
    set(full, { x: frame.x + frame.w / 2 - L / 2, y: top, w: L });
  } else {
    set(usable); // unknown Dock: stay above it
  }
}

// room above the pet inside its window, so hops, bounces and long ears never get cut off
const headPad = () => Math.round(S * 0.22);
// where the pet sits inside its window
function placeWrap(x, y) {
  const css = wrap.style, l = x + "px", t = y + "px", s = S + "px";
  if (css.left !== l) css.left = l;
  if (css.top !== t) css.top = t;
  if (css.width !== s) { css.width = s; css.height = s; }
}
// Resizing without a flicker: the window and what's drawn in it have to change in the same
// frame. The browser tells us the new size just before it draws the first frame at that size,
// so that's when the pet (and bubble) take their new spots.
let onSized = null, realWin = null; // (realWin: where the window is right now)
// In your hand or in the air, the pet is where it's drawn, not at the last spot it stood on.
const inMotion = () => dragging || falling || jumping;
const livePos = () => ({ x: winState.x + petOff.x, y: winState.y + petOff.y });
const wrapAt = () => ({ x: parseFloat(wrap.style.left) || 0, y: parseFloat(wrap.style.top) || 0 });
// its picture as it's drawn now: turned sideways on a wall, with whatever is in its paws
function still() {
  let canvas = sprite.canvas, flip = facing < 0;
  if (place && place.s === "wall" && rotEl.style.transform) {
    const c = document.createElement("canvas"), n = (c.width = c.height = canvas.width), g = c.getContext("2d"), t = rotEl.style.transform;
    g.translate(n / 2, n / 2); g.rotate((t.includes("-90") ? -1 : 1) * Math.PI / 2); if (t.includes("scaleX(-1)")) g.scale(-1, 1); g.imageSmoothingEnabled = false; g.drawImage(canvas, -n / 2, -n / 2);
    canvas = c; flip = false;
  }
  return window.Hands ? window.Hands.snap(canvas, flip) : { canvas, flip };
}
// Still landing, being petted or hopping about? A picture can only stand in for a pet that's holding still.
const calm = async () => { for (let i = 0; i < 32 && !inMotion() && (wrap.classList.contains("land") || wrap.classList.contains("squish") || petHost.style.translate || petHost.style.scale); i++) await sleep(16); };
window.addEventListener("resize", () => { if (onSized && Math.abs(innerWidth - onSized.w) < 1 && Math.abs(innerHeight - onSized.h) < 1) onSized.done(); });
async function setWin(x, y, w, h, apply) {
  if (Math.round(w) === S && Math.round(h) === S) { // just the pet
    if (arena) { petOff = { x: Math.round(x * 2) / 2 - arena.x, y: Math.round(y * 2) / 2 - arena.y }; if (DEMO || (realWin && realWin.w === arena.w)) placeWrap(petOff.x, petOff.y); return; } // (still growing: it's put there once the window has)
    if (inMotion() && winQueue.busy) { await winQueue.idle(); return setWin(x, y, w, h); } // (a popup's window is still closing)
    // On the move, the window never changes size. If a popup was open it stays that big, clear and
    // out of sight, and goes along; it shrinks once the pet has landed and holds still.
    const big = !DEMO && realWin && !bubbleOpen && (inMotion() || walking) && realWin.w >= S && realWin.h >= S && (realWin.w !== S || realWin.h !== S + headPad());
    const at = big && wrapAt(), mid = big && x - at.x + realWin.w / 2;
    if (big && (displays < 2 || (onThisScreen(x + S / 2, y + S / 2) && mid > frame.x && mid < frame.x + frame.w))) {
      petOff = at; x -= at.x; y -= at.y; w = realWin.w; h = realWin.h;
      apply = () => placeWrap(at.x, at.y);
    } else {
      y -= headPad(); h += headPad(); // (add the headroom)
      petOff = { x: 0, y: headPad() };
      apply = () => placeWrap(0, headPad());
    }
  }
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  winState = { x, y, w, h };
  const forBubble = bubbleOpen && !arena;
  if (DEMO) { Object.assign(stage.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" }); apply && apply(); return; }
  return winQueue.run(() => !realWin || realWin.w !== w || realWin.h !== h, async (resized) => {
    if (resized && forBubble && inMotion()) return; // (picked up while the popup was waiting its turn: it won't open now)
    const moved = !realWin || realWin.x !== x || realWin.y !== y;
    if (!resized) apply && apply();
    if (!resized && !moved) return;
    const was = realWin; realWin = { x, y, w, h };
    const go = async () => {
      const drawn = resized && new Promise((res) => {
        const me = { w, h, done: () => { if (onSized !== me) return; onSized = null; clearTimeout(t); apply && apply(); res(); } }, t = setTimeout(() => me.done(), 150);
        onSized = me;
      });
      try { await invoke("place_window", { x, y, w, h }); } catch (e) { console.error(e); }
      if (drawn) await drawn;
    };
    // changing size while standing still: a picture holds the pet's place until the page has caught up
    if (resized && was && sprite && !dragging && !falling && !jumping && !walking && window.Cover)
      return window.Cover.during({ ...window.Cover.spot(was, wrap, window.Hands && window.Hands.held.length ? null : sprite.canvas), S, ...still(), el: stage }, go);
    if (resized && was && window.__watch) window.__watch("bare resize " + [was.w, was.h, w, h, "drag", dragging, "fall", falling, "jump", jumping, "walk", walking].join(" "));
    return go();
  });
}
const winQueue = window.WinQueue();

// ---------------------------------------------------------------- the stage
// While a friend is over (or your pet is showing off) its window becomes one big clear strip
// along the floor, and the pet moves around inside it. Nothing is resized or moved with every
// line of a chat or step of a chase, so nothing can flicker, and it all runs smoother. Clicks
// go straight through it, except right on the pet or its speech bubble.
let scripted = 0; // a chase or a trick is playing: it decides every pose until it's done
let arena = null, passOn = false;
const setPass = (on) => { if (DEMO || passOn === on) return; passOn = on; invoke("set_passthrough", { on }).catch(() => {}); };
async function openArena() {
  if (arena) return;
  const r = lastRect || petRect();
  const y0 = Math.round(area.y0 - headPad()), y1 = Math.round(area.y1); // (the whole screen: picked up or thrown, it never leaves its window)
  const a = { x: Math.round(area.x0), y: y0, w: Math.round(area.x1 - area.x0), h: y1 - y0 };
  arena = a; if (window.__monkey) a.by = new Error().stack;
  petOff = { x: r.x - a.x, y: r.y - a.y };
  await setWin(a.x, a.y, a.w, a.h, () => placeWrap(petOff.x, petOff.y));
  (async () => {
    while (arena === a) {
      let p = null;
      try { p = await invoke("pointer"); } catch {}
      if (arena !== a) break;
      if (p && !p[2]) { // (never switch in the middle of a click or a drag)
        const x = p[0] - a.x, y = p[1] - a.y, b = bubbleOpen ? bubble.getBoundingClientRect() : null;
        const onPet = x > petOff.x && x < petOff.x + S && y > petOff.y && y < petOff.y + S;
        setPass(!(onPet || (b && x > b.left - 6 && x < b.right + 6 && y > b.top - 6 && y < b.bottom + 6)));
      }
      await sleep(50);
    }
  })();
}
// back to a pet-sized window: the next setWin / layout shrinks it
function leaveArena() { if (!arena) return; arena = null; setPass(false); }
async function closeArena() { if (!arena) return; leaveArena(); await layout(); }
// Back on its feet: settle into its spot, and put the stage away if nobody needs it anymore
// (it stays up while you carry the pet, so the window never has to change under your hand).
let showing = false;
const stageDone = () => arena && !visit && !scripted && !showing && !inMotion() && !caught;
async function rested() { if (stageDone()) await closeArena(); else await layout(); }
setInterval(() => { if (stageDone()) closeArena(); }, 1500);

// empty rows above the pet's head in its current frame (0..31)
function headroom() {
  // in the middle of a happy bounce the head is low for a moment: leave room for where it comes back to
  const now = topOf(sprite && sprite.canvas);
  return feeling ? Math.min(now, topOf(window.PixelPet.render(species(), { ...sprite.state, mode: "front", phase: 1 }))) : now;
}
function topOf(c) {
  try {
    const n = c.width, d = c.getContext("2d").getImageData(0, 0, n, n).data; // (the people are drawn at 64, the animals at 32)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 0) return (y * 32) / n;
  } catch {}
  return 4;
}
let walkHeadroom = null;
async function layout(prOverride) {
  if (!arena && (bubbleOpen || (realWin && !DEMO && realWin.h !== S + headPad()))) await calm();
  if (inMotion() || (walking && !bubbleOpen && !arena)) { const p = livePos(); return setWin(p.x, p.y, S, S); } // (never back to where it was standing)
  const pr = prOverride || (scripted && lastRect) || petRect();
  let wx = pr.x, wy = pr.y - headPad(), ww = S, wh = S + headPad();
  let bh = 0, ov = 0, bw = BUBBLE_W, bx = 0;
  if (bubbleOpen) {
    bw = bubble.offsetWidth || BUBBLE_W; // short lines get a small bubble
    bh = bubble.offsetHeight + 16; // room for the pixel border, the stepped tail and its shadow
    bubbleAbove = pr.y - area.y0 > bh + 20;
    // the sprite has headroom at the top of its box; let the bubble tuck into it
    // tuck the tail right down to the top of this pet's head (a frog is much
    // shorter than a cat with ears), measured from the sprite itself
    // (measured once per walk: the head bobs with every step, and following it would
    // resize the window on every step too)
    if (!walking || walkHeadroom == null) walkHeadroom = headroom();
    ov = bubbleAbove && place.s !== "wall" ? Math.max(0, Math.round((S * walkHeadroom) / 32 - 6)) : -6;
    // where the bubble sits: over the pet, leaning away from a visiting friend
    // (but never so far its tail can't point at the pet), kept on screen
    const shift = visit ? -visit.side * Math.min(S * 0.55, bw / 2 - 26) : 0;
    bx = clamp(pr.x + S / 2 - bw / 2 + shift, area.x0 + 12, area.x1 - bw - 12); // room for the pixel border + shadow
    // the window wraps both the pet and the bubble, so neither ever gets cut off
    wx = Math.min(pr.x, bx) - 10;
    ww = Math.max(pr.x + S, bx + bw) + 10 - wx;
    wh = S + bh - ov + (bubbleAbove ? 0 : headPad());
    wy = clamp(bubbleAbove ? pr.y - bh + ov : pr.y - headPad(), area.y0 - headPad(), area.y1 - wh);
  }
  if (arena) { wx = arena.x; wy = arena.y; ww = arena.w; wh = arena.h; }
  wx = Math.round(wx); wy = Math.round(wy); // (the pet's spot inside is measured from where the window really is)
  const off = { x: pr.x - wx, y: pr.y - wy };
  petOff = off;
  lastRect = { ...pr };
  const below = !bubbleAbove, open = bubbleOpen;
  await setWin(wx, wy, ww, wh, () => {
    placeWrap(off.x, off.y); // (always: the window is this size now, whatever comes after)
    if (!open) return;
    const bl = Math.round(bx - wx);
    bubble.style.left = bl + "px";
    bubble.style.top = (below ? off.y + S - ov + 12 : off.y - bh + ov + 8) + "px"; // (off.y includes the headroom)
    bubble.style.setProperty("--tail", clamp(off.x + S / 2 - bl, 16, bw - 16) + "px");
    bubble.classList.toggle("below", below);
  });
}

function savePlace() {
  const p = place.s === "free" ? { ...place } : { s: "ground", x: centreOf(place.s === "wall" ? { s: "ground", x: place.side === "left" ? area.x0 + S / 2 : area.x1 - S / 2 } : place) };
  p.sy = frame.y + frame.h / 2; // which display (by height), so it comes back on the same one
  try { localStorage.setItem("deskpet.place2", JSON.stringify(p)); } catch {}
}
function loadPlace() {
  try {
    const p = JSON.parse(localStorage.getItem("deskpet.place2") || "null");
    if (p && (p.s === "ground" || p.s === "free")) return p.s === "ground" ? groundAt(p.x) : p;
  } catch {}
  return null;
}

// ================================================================== movement
let walkTimer = null;
let hop = null; // a jump onto / off the Dock, in the middle of a walk

let lastWalkTick = 0;
// how each animal's body moves while it walks or runs (on top of its leg animation):
// bunnies and frogs hop, slimes bounce, ghosts and owls float, penguins and ducks
// waddle, bears and friends roll along. Returns { dy: px up, rot: degrees }.
const gait = () => window.PixelPet.gait(species());
let gaitRot = 0;
// (everything follows the ground it covers, so the feet never slide: legDist is how far it has walked)
let legDist = 0, legPhase = null, hopT = 0;
const hopper = () => gait() === "hop" || gait() === "bounce";
const HOP_REST = 0.32; // the part of every hop spent on the ground, gathering
function gaitMotion(now, fast) {
  const g = gait();
  if (g === "hop" || g === "bounce") {
    const q = (hopT - HOP_REST) / (1 - HOP_REST); // only forward while it's in the air
    return { dy: q > 0 ? Math.sin(Math.PI * q) * S * (g === "hop" ? (fast ? 0.24 : 0.07) : (fast ? 0.18 : 0.11)) : 0, rot: 0 };
  }
  if (g === "float") return { dy: S * 0.07 + Math.sin(now / 240) * S * 0.04, rot: fast ? -6 : 0 };
  const step = (legDist / (S * (fast ? 0.56 : 0.2))) * Math.PI * 2; // one full step, left and right
  // a gentle side-to-side rock on short quick steps (penguins barely tilt; ducks a bit more)
  if (g === "waddle") return { dy: 0, rot: Math.round(Math.sin(step) * (species() === "duck" ? 4.5 : 3) * 10) / 10 };
  if (g === "lumber") return { dy: Math.abs(Math.sin(step / 2)) * 2, rot: Math.round(Math.sin(step / 2) * 25) / 10 };
  return { dy: 0, rot: 0 };
}
// which drawing of the walk belongs to where it is now
function stepLegs(fast) {
  const person = sprite.canvas.width > 32;
  if (hopper() && !fast) { const q = (hopT - HOP_REST) / (1 - HOP_REST); legPhase = gait() === "bounce" ? (q < 0 ? 1 : 2) : q < 0 ? 0 : q < 0.2 ? 1 : q < 0.8 ? 2 : 3; }
  else legPhase = Math.floor(legDist / (S * (person ? (fast ? 0.12 : 0.042) : fast ? 0.14 : 0.05))) % (person ? 8 : 4);
  const m = sprite.state.mode; if ((m === "walk" || m === "run") && sprite.state.phase !== legPhase) sprite.set({ phase: legPhase });
}
function setGaitRot(r) { if (r !== gaitRot) { gaitRot = r; petHost.style.rotate = r ? r + "deg" : ""; } }
// a jump layered on top of walking (pounces during chase): px above the surface
let lift = null;
function liftAt(now) {
  if (!lift) return 0;
  const t = (now - lift.t0) / lift.dur;
  if (t >= 1) { lift = null; squish(); applyMood(); return 0; }
  return 4 * lift.h * t * (1 - t);
}
// walk to `target` (an x along the current surface). opts.follow: a function that
// keeps returning a fresh target (null = stop), used for chasing your cursor.
function walkTo(target, done, opts = {}) {
  if (!place || place.s === "free") { done && done(); return; }
  if (napping) wake();
  const r0 = range();
  target = clamp(target, r0.min, r0.max);
  if (!opts.follow && Math.abs(target - alongOf()) < 2) { done && done(); return; }
  clearTimeout(walkTimer);
  settleWalk(); // a new walk replaces the old one: let its waiter move on
  walkDone = done || null;
  walking = true;
  rest = "stand";
  applyMood();
  let dir = Math.sign(target - alongOf()) || facing;
  // the characters turn round through the front instead of flipping over
  let turning = facing !== dir && !opts.follow && place.s !== "wall" && sprite && sprite.canvas.width > 32 ? performance.now() + 100 : 0;
  setFacing(dir);
  if (turning) sprite.set({ mode: "front", phase: null });
  hopT = 0; legDist = 0;
  const base = ({ chill: 34, curious: 48, explorer: 60 }[settings.roam_level] || 48) * prof().speed * (opts.speed || 1);
  const speed = place.s === "wall" ? base * 0.6 : base;
  running = place.s !== "wall" && speed > 140;
  let vel = 0; // chase: current speed (px/s), accelerating toward the target
  const top = opts.run ? opts.run * prof().speed : 0;
  let last = performance.now();
  let startedAt = last;
  let busy = false;
  const tick = () => {
    if (!walking) return;
    const now = performance.now();
    lastWalkTick = now;
    if (turning) { if (now < turning) { walkTimer = setTimeout(tick, 16); return; } turning = 0; startedAt = last = now; applyMood(); }
    if (opts.follow && !hop) {
      const t = opts.follow();
      if (t == null) { walkDone = null; stopWalking(); done && done(); return; }
      const r = range();
      target = clamp(t, r.min, r.max);
      if (Math.abs(target - alongOf()) < 5) { // caught up: wait, watching (still finishing a pounce)
        vel = 0;
        if (running || sprite.state.mode === "walk" || sprite.state.mode === "run") { running = false; if (!lift) sprite.set({ mode: "front", eyes: "happy" }); }
        if (lift || lastRect && lastRect.y !== petRect().y) { const r = petRect(); r.y -= liftAt(now); lastRect = r; setWin(r.x, r.y, S, S); }
        last = now;
        walkTimer = setTimeout(tick, lift ? 30 : 50);
        return;
      }
      dir = Math.sign(target - alongOf());
    }
    if (place.s === "wall") { if (wallDir !== dir) setWallPose(place.side, dir); } // head first, up or down
    else if (!top && facing !== dir && !hop) setFacing(dir); // never moonwalk
    energy = Math.max(0, energy - 0.02);
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    const before = alongOf(), hops = hopper() && !top && !hop && !lift && place.s !== "wall";
    if (hops) hopT = (hopT + dt / (running ? 0.42 : 0.62)) % 1;
    const airborne = hops && hopT > HOP_REST;
    let rect;
    if (hop) {
      const t = Math.min(1, (now - hop.t0) / hop.dur);
      const x = hop.fromX + (hop.toX - hop.fromX) * t;
      const c = 2 * (Math.min(hop.fromY, hop.toY) - S * 0.32) - (hop.fromY + hop.toY) / 2;
      const y = (1 - t) * (1 - t) * hop.fromY + 2 * (1 - t) * t * c + t * t * hop.toY;
      rect = { x: x - S / 2, y: y - S };
      if (t >= 1) { place = { s: "ground", x: hop.toX, lvl: hop.lvl }; hop = null; squish(); rect = petRect(); }
    } else {
      // ease in at the start and glide to a stop at the end, instead of an instant start/stop
      const left = Math.abs(target - alongOf());
      if (top) {
        // a real chase: sprint toward it, brake as you get close, skid past if you overshoot
        const want = dir * Math.min(top, left * 6 + 40);
        vel += clamp(want - vel, -2600 * dt, 2600 * dt);
        setAlong(alongOf() + vel * dt);
        const fast = Math.abs(vel) > 150;
        if (fast !== running) { running = fast; if (!lift) sprite.set({ mode: fast ? "run" : "walk", eyes: "happy" }); }
        if (Math.abs(vel) > 30 && Math.sign(vel) !== facing && !hop) setFacing(Math.sign(vel));
      } else {
        const ease = opts.follow ? 1 : Math.min(1, 0.45 + (now - startedAt) / 350) * clamp(left / 26, 0.35, 1);
        if (!hops) setAlong(alongOf() + dir * speed * ease * dt);
        else if (airborne) { const x = alongOf() + (dir * speed * dt) / (1 - HOP_REST); setAlong(opts.follow ? x : dir > 0 ? Math.min(x, target) : Math.max(x, target)); }
      }
      if (place.s === "ground" && dock) {
        // step up onto the Dock when my nose reaches it; hop down once I'm past its edge
        const nose = place.x + dir * BODY();
        if (place.lvl === "floor" && onDockX(nose)) {
          const edge = dir > 0 ? dock.x : dock.x + dock.w;
          hop = { fromX: place.x, fromY: feetY("floor"), toX: edge + dir * S * 0.34, toY: dock.y, lvl: "dock", t0: now, dur: 380 };
        } else if (place.lvl === "dock" && !onDockX(place.x)) {
          const edge = dir > 0 ? dock.x + dock.w : dock.x;
          hop = { fromX: place.x, fromY: dock.y, toX: edge + dir * (BODY() + 8), toY: feetY("floor"), lvl: "floor", t0: now, dur: 360 };
        }
        if (hop && (target - hop.toX) * dir < 0) target = hop.toX; // don't walk back after landing
      }
      const r = range();
      const v = clamp(alongOf(), r.min, r.max);
      setAlong(v);
      legDist += Math.abs(v - before);
      stepLegs(running);
      rect = hop ? { x: place.x - S / 2, y: hop.fromY - S } : petRect();
      if (lift && !hop) rect = { x: rect.x, y: rect.y - liftAt(now) };
      else if (!hop && place.s !== "wall") {
        const m = gaitMotion(now, running);
        rect = { x: rect.x, y: rect.y - m.dy };
        setGaitRot(m.rot);
      }
      if (!hop && !airborne && !opts.follow && ((dir > 0 && v >= Math.min(target, r.max)) || (dir < 0 && v <= Math.max(target, r.min)))) {
        setAlong(dir > 0 ? Math.min(target, v) : Math.max(target, v));
        lastRect = petRect();
        if (bubbleOpen) layout(); else setWin(lastRect.x, lastRect.y, S, S);
        walkDone = null;
        stopWalking();
        done && done();
        return;
      }
    }
    lastRect = rect;
    // (talking while walking: the window carries the speech bubble along)
    if (!busy) { busy = true; (bubbleOpen ? layout(rect) : setWin(rect.x, rect.y, S, S)).finally(() => (busy = false)); }
    walkTimer = setTimeout(tick, saver ? 33 : running || top || hop || lift ? 16 : 22); // (about one pixel a step, whatever the speed)
  };
  tick();
}
const walkP = (target) => new Promise((res) => walkTo(target, res));
// whoever was waiting on the current walk (an interrupted walk still "finishes",
// or a visit or a quirk waiting on it would wait forever and freeze the pet)
let walkDone = null;
function settleWalk() { const d = walkDone; walkDone = null; if (d) setTimeout(d, 0); }
function stopWalking(held = false) {
  lift = null;
  running = false;
  setGaitRot(0);
  if (!walking) return;
  walking = false;
  legPhase = null;
  settleWalk();
  if (hop) { place = { s: "ground", x: hop.toX, lvl: hop.lvl }; hop = null; }
  clearTimeout(walkTimer);
  if (held) return; // (in your hand: it's not going back to the floor first)
  savePlace();
  applyMood();
  const r = petRect();
  if (bubbleOpen) layout(); else setWin(r.x, r.y, S, S);
  lastRect = r;
}

// one big cartoon jump to a new spot. `dest` is a place; its box is where we land.
async function jumpTo(dest, opts = {}) {
  try { await jumpInner(dest, opts); } finally { jumping = false; }
}
let jumpStart = 0, fallStart = 0;
// You grabbed it in mid-air (thrown, falling or jumping): the flight stops right
// there, under your cursor, instead of fighting your drag and then snapping to
// where it would have landed.
let caught = false;
const grabbed = () => caught || dragging;
function stopMidAir(x, y) {
  place = { s: "free", x, y };
  lift = null;
  landPose = null;
  flight = null;
  setGaitRot(0);
  applyMood();
}
async function jumpInner(dest, opts) {
  if (!down) caught = false;
  jumping = true;
  jumpStart = performance.now();
  if (napping) wake();
  energy = Math.max(0, energy - 3);
  stopWalking();
  stopRide();
  if (bubbleOpen) closeBubbleQuiet();
  const from = { x: winState.x + petOff.x, y: winState.y + petOff.y };
  const wasWall = place.s === "wall";
  await setWin(from.x, from.y, S, S);
  const spot = () => { const tmp = place; place = dest; const r = petRect(); place = tmp; return r; };
  let to = spot();
  if (wasWall) { setWallPose(null); }
  setFacing(Math.sign(to.x - from.x) || facing);
  sprite && sprite.set({ mode: "crouch", eyes: "focus" }); // crouch…
  await sleep(opts.quick ? 40 : wasWall ? 120 : 260);
  sprite && sprite.set({ mode: "walk", eyes: "happy" }); // …boing!
  const rise = Math.max(S * 0.45, (from.y - to.y) * 0.15);
  const peak = Math.min(from.y, to.y) - rise;
  const c = 2 * peak - (from.y + to.y) / 2;
  const dur = clamp(380 + Math.hypot(to.x - from.x, to.y - from.y) * 0.35, 380, 900);
  const t0 = performance.now();
  for (;;) {
    await sleep(16);
    const t = Math.min(1, (performance.now() - t0) / dur);
    if (dest.s === "ledge") { // the window moved: aim for where it is now. Gone or covered: just fall
      freshen();
      if (!grabbed() && !ledgeOk(dest)) { jumping = false; return fallFrom(winState.x + petOff.x, winState.y + petOff.y); }
      to = spot();
    }
    const x = from.x + (to.x - from.x) * t;
    const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * c + t * t * to.y;
    if (grabbed()) { jumping = false; return stopMidAir(winState.x + petOff.x, winState.y + petOff.y); }
    await setWin(x, y, S, S);
    if (t >= 1) break;
  }
  place = dest;
  jumping = false;
  squish();
  applyMood();
  await rested();
  savePlace();
  if (place.s === "ledge") { startRide(); xpEvent("ride"); }
}

// the last little bit into place: never a snap
async function glide(to) {
  const from = livePos(), far = Math.hypot(to.x - from.x, to.y - from.y), dur = clamp(far * 3, 50, 180), t0 = performance.now();
  if (far > 2) for (;;) {
    await sleep(14);
    if (grabbed()) return false;
    const q = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - q) * (1 - q);
    await setWin(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e, S, S);
    if (q >= 1) break;
  }
  return !grabbed();
}
async function fallFrom(px, py) {
  try { await fallInner(px, py); } finally { falling = false; landPose = null; }
}
async function fallInner(px, py) {
  if (!down) caught = false;
  falling = true;
  fallStart = performance.now();
  if (napping) wake();
  stopWalking();
  stopRide();
  setWallPose(null);
  if (bubbleOpen) closeBubbleQuiet();
  place = { s: "free", x: px, y: py };
  setTempMood("surprised", 1600);
  if (performance.now() - winsAt > 500) await refreshWins(); else freshen(); // (no hanging in the air while it looks around)
  const over = () => landingBelow(clamp(px + S / 2, area.x0 + S / 2, area.x1 - S / 2), y + S);
  let y = py, dest = over(), v = 0, last = performance.now();
  while (y < feetOf(dest) - S) {
    await sleep(16);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    v += 2400 * dt;
    freshen(); // (windows can open, move or go while it's falling)
    dest = over();
    px += clamp(centreOf(dest) - S / 2 - px, -900 * dt, 900 * dt); // (let go half off the screen: it drifts back in on the way down)
    y = Math.min(feetOf(dest) - S, y + v * dt);
    if (grabbed()) return stopMidAir(px, winState.y + petOff.y);
    await setWin(px, y, S, S);
  }
  if (!(await glide({ x: centreOf(dest) - S / 2, y: feetOf(dest) - S }))) return stopMidAir(livePos().x, livePos().y);
  place = dest;
  // touch down: squash, dust, a beat crouched before it stands up
  landPose = "crouch";
  applyMood();
  const hard = landImpact(v);
  await sleep(70 + hard * 150);
  landPose = null;
  falling = false;
  setTempMood("happy", 1200);
  await rested();
  savePlace();
  if (place.s === "ledge") startRide();
  scheduleBehavior();
}

// ---------------------------------------------------------------- riding windows
// While standing on a window, keep checking it: if you move it, the pet gets
// startled and jumps off; it also hops off when the window goes (almost) full
// screen or something covers its spot, and falls when the window closes.
let rideTimer = null, rideBusy = false, lastMoveAt = 0, saidWhee = 0;
let rideAgain = false; // it changed while we were looking
let rideFrom = null; // where the window was when the pet got on
const watchRide = (id) => { if (IS_MAC && !DEMO) invoke("watch_ride", { id }).catch(() => {}); };
function stopRide() { clearTimeout(rideTimer); rideTimer = null; rideFrom = null; watchRide(0); }
function startRide() {
  clearTimeout(rideTimer);
  const w = place && place.s === "ledge" && winById(place.id);
  rideFrom = w ? { id: w.id, x: w.x, y: w.y } : null;
  if (w) watchRide(w.id);
  rideTimer = setTimeout(rideLoop, 60);
}
async function rideLoop() {
  rideTimer = null;
  if (!place || place.s !== "ledge") return;
  if (!rideBusy && !jumping && !falling && !dragging) {
    rideBusy = true;
    const prev = rideFrom && rideFrom.id === place.id ? rideFrom : winById(place.id);
    const prevRect = lastRect ? { ...lastRect } : null;
    await refreshWins();
    rideBusy = false;
    if (!place || place.s !== "ledge") return;
    // mid-leap or mid-fall: check again in a moment (never just stop watching the window)
    if (jumping || falling) { if (!rideTimer) rideTimer = setTimeout(rideLoop, 200); return; }
    const w = winById(place.id);
    if (!w) {
      if (prevRect) return fallFrom(prevRect.x, prevRect.y).then(() => react("startled", 1.5));
      return;
    }
    // someone moved my window! startled → jump off (like a real cat would)
    if (prev && (Math.abs(w.x - prev.x) > 2 || Math.abs(w.y - prev.y) > 2)) {
      lastMoveAt = performance.now();
      setTempMood("surprised", 900);
      return startledJump(w.x - prev.x, w.id);
    }
    const cx = w.x + place.rel;
    const seg = segmentsFor(w).find(([a, b]) => cx >= a + S * 0.15 && cx <= b - S * 0.15);
    if (!seg) return hopDown(); // maximised / full screen / covered → jump off
    const r = segRange(seg);
    place.rel = clamp(cx, r.min, r.max) - w.x;
    if (!walking) {
      const rect = petRect();
      if (bubbleOpen) layout();
      else if (!lastRect || rect.x !== lastRect.x || rect.y !== lastRect.y) { lastRect = rect; setWin(rect.x, rect.y, S, S); }
    }
  }
  const fast = performance.now() - lastMoveAt < 1500;
  rideTimer = setTimeout(rideLoop, rideAgain ? 0 : fast ? 30 : 450);
  rideAgain = false;
}

// jump off a window that's being moved, away from the direction it's going
async function startledJump(dx, id) {
  const r = lastRect || petRect();
  const away = dx > 0 ? -1 : dx < 0 ? 1 : facing;
  const cx = clamp(r.x + S / 2 + away * S * 0.9, area.x0 + S / 2, area.x1 - S / 2);
  await refreshWins();
  const below = landingBelow(cx, r.y + S + 4, id); // (never back onto the one being dragged)
  await jumpTo(below, { quick: true });
  react("startled", 1.5);
}

async function hopDown() {
  const r = lastRect || petRect();
  const cx = r.x + S / 2 + facing * S * 0.6;
  await refreshWins();
  const below = landingBelow(clamp(cx, area.x0 + S / 2, area.x1 - S / 2), r.y + S + 4);
  await jumpTo(below);
}

// find a window top to jump onto
async function tryJumpToLedge(preferId) {
  await refreshWins();
  const cur = lastRect || petRect();
  const cx = cur.x + S / 2, feet = cur.y + S;
  let best = null;
  wins.forEach((w, i) => {
    if (place.s === "ledge" && w.id === place.id) return;
    if ((preferId != null && w.id !== preferId) || moving(w)) return;
    for (const seg of segmentsFor(w)) {
      const r = segRange(seg);
      const lx = clamp(cx + rand(-60, 60), r.min, r.max);
      const dx = Math.abs(lx - cx), up = feet - w.y;
      if (up < S * 0.4 && place.s !== "ledge") continue; // only jump *up* from the ground
      const score = dx + Math.abs(up) * 0.4 + i * 30 + rand(0, 80);
      if (!best || score < best.score) best = { w, lx, dx, up, score };
    }
  });
  if (!best || best.up > 760) return false;
  if (best.dx > 340 && place.s === "ground") {
    await walkP(best.lx - Math.sign(best.lx - cx) * 200);
    if (bubbleOpen || dragging || hovering) return true;
    return tryJumpToLedge(preferId);
  }
  if (best.dx > 420) return false;
  await jumpTo({ s: "ledge", id: best.w.id, rel: best.lx - best.w.x });
  if (place.s === "ledge") react("ride", 0.5);
  return true;
}

// ---------------------------------------------------------------- walls (Explorer)
async function grabWall(side) {
  stopWalking();
  sprite && sprite.set({ mode: "sit", eyes: "focus" });
  await sleep(220);
  place = { s: "wall", side, y: area.y1 - S / 2 };
  setWallPose(side);
  xpEvent("climb");
  applyMood();
  await layout();
  react("wall", 0.5);
}
function wallToGround() {
  const side = place.side;
  setWallPose(null);
  place = groundAt(side === "left" ? area.x0 + S / 2 : area.x1 - S / 2);
  setFacing(side === "left" ? 1 : -1);
  applyMood();
  layout();
}
async function jumpOffWall() {
  if (!place || place.s !== "wall") return;
  const side = place.side;
  const r = petRect();
  const cx = side === "left" ? r.x + S * 1.6 : r.x - S * 0.6;
  await refreshWins();
  await jumpTo(landingBelow(clamp(cx, area.x0 + S / 2, area.x1 - S / 2), r.y + S + 4));
}
async function tryWall() {
  if (place.s !== "ground") return false;
  const r = range();
  const left = place.x - r.min < r.max - place.x;
  const edgeX = left ? r.min : r.max;
  if (dock && onDockX(edgeX)) return false;
  if (Math.abs(place.x - edgeX) > 2) await walkP(edgeX);
  if (bubbleOpen || dragging || hovering || place.s !== "ground" || Math.abs(place.x - edgeX) > 3) return true;
  await grabWall(left ? "left" : "right");
  const wr = range();
  await walkP(rand(wr.min, wr.max - S));
  return true;
}

// ================================================================== behaviour ("what should I do next?")
let behaveTimer = null;
function scheduleBehavior(ms) {
  clearTimeout(behaveTimer);
  if (ms == null) {
    const [a, b] = { chill: [40, 90], curious: [18, 40], explorer: [10, 24] }[settings.roam_level] || [12, 30];
    ms = rand(a, b) * 1000 / prof().energy;
    // you're deep in work → I'll keep quieter and not distract you
    let busyWork = false; try { busyWork = working(); } catch {} // (startup: defined further down)
    if (busyWork) ms *= 2.5;
    if (saver) ms *= 3; // battery saver: does things a third as often
  }
  behaveTimer = setTimeout(behave, ms);
}

// ---------- naps: pets get tired from running around (and at night)
function nap(mins) {
  if (napping || walking || jumping || falling) return;
  napping = true;
  napUntil = Date.now() + mins * 60e3;
  rest = "stand";
  applyMood();
  if (Math.random() < 0.4) speak("nap", {}, { priority: "react" });
}
function wake(quiet = true) {
  if (!napping) return;
  napping = false;
  energy = Math.max(energy, 70);
  applyMood();
  if (!quiet) { setTempMood("surprised", 900); speak("woke", {}, { priority: "react" }); }
}
// energy comes back while resting
setInterval(() => {
  if (napping) energy = Math.min(100, energy + 4);
  else if (!walking) energy = Math.min(100, energy + 0.6);
  const h = new Date().getHours();
  if (h >= 23 || h < 6) energy = Math.max(0, energy - 0.4); // night: sleepier
  if (napping && Date.now() > napUntil) { wake(); scheduleBehavior(4000); }
}, 15000);

async function behave() {
  lastBehaveAt = performance.now();
  const busy = posing || scripted || bubbleOpen || dragging || walking || falling || jumping || hovering || visit;
  if (busy || !place) return scheduleBehavior();
  if (hiddenUntil || ducked) return scheduleBehavior(20000); // out of sight: nothing to do
  if (focusEnd) return scheduleBehavior(15000); // guarding your focus session
  if (inCall()) return scheduleBehavior(20000); // you're on a call: sit still
  if (activity.state === "sleepy") {
    if (place.s === "wall") await jumpOffWall();
    return scheduleBehavior();
  }
  if (napping) return scheduleBehavior(20000);
  // you're working (editing, music, design, code): stay calm and out of the way. Off your
  // windows, no zoomies, no wandering over to your mouse; just sit, stretch, a short stroll
  if (working()) {
    if (place.s === "wall") { await jumpOffWall(); return scheduleBehavior(); }
    if (place.s === "ledge") { await hopDown(); return scheduleBehavior(); }
    if (settings.roam && place.s === "ground" && Math.random() < 0.15) {
      const r = range(), t = clamp(place.x + rand(-140, 140), r.min, r.max);
      if (Math.abs(t - place.x) > 40) { walkTo(t, () => { rest = "sit"; applyMood(); scheduleBehavior(); }); return; }
    }
    rest = pick(["sit", "sit", "stand", "sleep"].slice(0, energy < 50 ? 4 : 3));
    applyMood();
    if (performance.now() > nextAct && due("working")) await respond("working"); // (arms crossed, tea, thinking along: a pose, never a show)
    return scheduleBehavior();
  }
  const P = prof();
  // tired → nap somewhere (sleepy personalities more often)
  if (place.s !== "wall" && (energy < 25 || Math.random() < P.nap * 0.25)) {
    nap(rand(1, 3) * (energy < 25 ? 1.5 : 1));
    return scheduleBehavior(30000);
  }
  // not roaming: just fidget (sit / stand / look at you)
  if (!settings.roam || place.s === "free") {
    rest = pick(["sit", "stand", "front"]);
    applyMood();
    return scheduleBehavior();
  }
  const lvl = settings.roam_level;
  if (place.s === "wall") {
    if (lvl !== "explorer" || Math.random() < 0.3) { await jumpOffWall(); return scheduleBehavior(); }
    const r = range();
    const goDown = Math.random() < 0.4;
    await walkP(goDown ? r.max : rand(r.min, r.max));
    if (place.s === "wall" && place.y >= r.max - 1) wallToGround();
    return scheduleBehavior(rand(2500, 6000));
  }
  if (place.s === "ledge" && lvl === "chill") { await hopDown(); return scheduleBehavior(); }

  // a window just opened? go take a look
  if (lvl !== "chill" && freshWin && performance.now() - freshWin.at < 40e3 && Math.random() < P.curious) {
    const id = freshWin.id;
    freshWin = null;
    if (await tryJumpToLedge(id)) { react("curious", 1.5); return scheduleBehavior(); }
  }
  // come over and hang out near you (social pets), or keep a polite distance (shy ones)
  const c = await cursorLogical();
  if (c && place.s === "ground" && Math.random() < (P.shy ? 0.3 : P.social * 0.35)) {
    const r = range();
    const here = place.x;
    let target = P.shy ? (c.x > here ? here - rand(150, 300) : here + rand(150, 300)) : c.x + (c.x > here ? -S * 0.9 : S * 0.9);
    target = clamp(target, r.min, r.max);
    if (Math.abs(target - here) > 40) {
      walkTo(target, () => { rest = P.shy ? "sit" : "front"; applyMood(); scheduleBehavior(); });
      return;
    }
  }

  const roll = Math.random();
  if (lvl !== "chill" && roll < (lvl === "explorer" ? 0.35 : 0.15) * Math.min(1.4, P.curious + 0.4)) {
    if (await tryJumpToLedge()) return scheduleBehavior();
  }
  if (place.s === "ledge" && roll > 0.8) { await hopDown(); return scheduleBehavior(); }
  if (lvl === "explorer" && place.s === "ground" && roll > 0.82) {
    if (await tryWall()) return scheduleBehavior(rand(2000, 5000));
  }
  // something it has a reason for: it's late, there's music, you've gone quiet…
  if (performance.now() > nextAct && !pending) { const L = standing(); if (L.length && (await respond(pick(L)))) return scheduleBehavior(); }
  const H = window.Life.habit(species());
  // sometimes just sit down, or turn and look at you
  if (Math.random() < 0.3 / P.energy) {
    const seats = [...H.seat, "front"].filter((r) => r !== rest && r !== "sleep"); rest = pick(seats.length ? seats : ["sit"]);
    if (Math.random() < 0.5) setFacing(-facing);
    applyMood();
    return scheduleBehavior();
  }
  const r = range();
  const maxD = (lvl === "chill" ? 200 : lvl === "curious" ? 380 : 500) * Math.min(1.4, P.energy);
  const d = rand(60, maxD) * (Math.random() < 0.5 ? -1 : 1);
  let target = alongOf() + d;
  if (target < r.min || target > r.max) target = alongOf() - d;
  // some love to run, some never do; some go straight there, some stop halfway to look around
  const dash = Math.abs(target - alongOf()) > 160 && energy > 35 && Math.random() < H.run;
  const there = () => { if (Math.random() < 0.6) { rest = pick(H.seat.filter((r) => r !== "sleep").concat("front")); applyMood(); } scheduleBehavior(); };
  if (!dash && Math.abs(target - alongOf()) > 90 && Math.random() < H.pause) {
    const s0 = place.s;
    walkTo(alongOf() + (target - alongOf()) * rand(0.3, 0.7), async () => {
      rest = pick(["stand", "sit", "front"]); applyMood(); await sleep(rand(700, 2600));
      if (Math.random() < 0.3) { setFacing(-facing); await sleep(rand(500, 1200)); }
      if (walking || dragging || falling || jumping || scripted || bubbleOpen || visit || !place || place.s !== s0 || working()) return scheduleBehavior();
      walkTo(target, there, { speed: rand(0.85, 1.1) });
    }, { speed: rand(0.85, 1.1) });
    return;
  }
  walkTo(target, there, { speed: dash ? rand(2.9, 3.6) : rand(0.85, 1.15) });
}

// ---------- reasons: nothing happens out of nowhere
// Things that happen (you came back, a song started, it got thrown…) are noted with
// happened("back"). Things that are simply true for a while (it's late, music's on, you've gone
// quiet) come from standing(). Every action and pose in life.js says which reasons it answers,
// so each pet responds to the same moment in its own way, and with no reason it does nothing.
let pending = null, lastEvent = 0, lastBig = performance.now(), stillSince = Date.now(), cursorAt = null;
const lastWhy = {};
const WAIT = { back: 5, opened: 6, mouse: 5, saved: 8, finished: 0.5, thrown: 1, won: 0, lost: 0, left: 1, music: 4, late: 9, morning: 25, fresh: 6, alone: 4, bored: 8, working: 7, watching: 7, gaming: 7 }; // (minutes before the same reason counts again)
const due = (why) => !lastWhy[why] || Date.now() - lastWhy[why] > (WAIT[why] || 5) * 60e3 * (saver ? 2 : 1);
function happened(why, ttl = 25e3) {
  if (!due(why) || (Date.now() - lastEvent < 20e3 && !["won", "lost", "finished"].includes(why))) return;
  lastEvent = Date.now();
  const p = (pending = { why, until: Date.now() + ttl });
  (async () => { // as soon as it's free, while it still makes sense
    await sleep(rand(500, 1500));
    while (pending === p && Date.now() < p.until) { if (canAct() && (await respond(why))) break; await sleep(700); }
    if (pending === p) pending = null;
  })();
}
const canAct = () => !document.hidden && !!place && place.s !== "wall" && !scripted && !arena && !bubbleOpen && !visit && !walking && !dragging && !falling && !jumping && !hovering && !napping && !feeling && !focusEnd && !ducked && !hiddenUntil && !inCall() && activity.state === "awake";
// what's true right now, the most telling first
function standing() {
  const h = new Date().getHours(), sc = sceneOf(), L = [], quiet = Date.now() - stillSince;
  if (working()) return ["working"]; // (you're busy: a pose at most)
  if (sc === "listening" || activity.music || activity.playing && sc !== "watching" || activity.category === "music") L.push("music");
  if (sc === "watching") L.push("watching");
  if (sc === "gaming") L.push("gaming");
  if (h >= 23 || h < 5) L.push("late"); else if (h >= 6 && h < 10) L.push("morning");
  if (quiet > 100e3 && sc !== "watching" && sc !== "gaming") L.push("alone");
  if (energy > 80 && performance.now() - lastBig > 4 * 60e3 && sc !== "watching") L.push("fresh");
  if (performance.now() - lastBig > 9 * 60e3) L.push("bored");
  return L.filter(due);
}
// do something about it: true when it did
async function respond(why) {
  if (!canAct()) return false;
  const quietly = working() || ["watching", "gaming"].includes(sceneOf()), id = species(), pose = window.Life.pose(id, why); // (never in the way of a film, a game or your work)
  const act = quietly && why !== "finished" ? null : window.Life.next(id, { reason: why, room: !saver && !quietly && place.s === "ground" });
  let did = false;
  if (pose && (!act || Math.random() < 0.4)) did = await holdPose(pose);
  else if (act && place.s === "ground") {
    did = await showOff({ act, party: why === "finished" });
    // a gesture runs on into a way of standing, so it reads as a mood and not as a clip that played
    const after = did && window.Life.gesture(id, act) && (pose || window.Life.pose(id, "alone")); if (after && canAct() && species() === id) await holdPose(after);
  }
  if (!did && !act && !pose && canAct() && !["working", "watching", "gaming"].includes(why)) did = await feel(["lost", "left", "late"].includes(why) ? "sad" : ["finished", "won", "back"].includes(why) ? "win" : "small");
  if (did) { lastWhy[why] = Date.now(); nextAct = performance.now() + rand(50, 130) * 1000 / prof().energy; if (act) lastBig = performance.now(); }
  return did;
}
// get into a pose and stay in it: breathing, blinking, until the moment passes
async function holdPose(name, ms) {
  const p = (window.Life.POSES[species()] || {})[name], c = p && window.Acts.get(p[0]); if (!c || !sprite || !place || place.s === "wall") return false;
  const [, from, to, out, how] = p, F = window.Acts.FPS, me = ++poseN, end = Date.now() + (ms || rand(14, 40) * 1000), d = facing; posing = me; actingN++;
  const ok = () => me === poseN && !scripted && !arena && !walking && !dragging && !falling && !jumping && !napping && !visit && !bubbleOpen && (!!ms || (!hovering && !feeling && !tempMood)); // (ms: you asked to see it)
  const show = (t, shut) => { const f = c.frames[Math.max(0, Math.min(c.n - 1, Math.floor(t * F)))]; sprite.set({ mode: "k:" + c.name, phase: c.frames.indexOf(f), eyes: shut ? "closed" : f.e }); petHost.style.translate = f.up ? `0 ${-Math.round((f.up * S) / 64)}px` : ""; };
  try {
    for (let t = 0; t < from && ok(); t += 0.05) { show(t); await sleep(50); }
    let puffAt = Date.now() + 900, t = from, dir = 1, blink = Date.now() + rand(2000, 5000);
    while (ok() && Date.now() < end) {
      if (how === "loop") { t += 0.05; if (t >= to) t = from; show(t); await sleep(50); }
      else { t += dir * 0.05; if (t >= to || t <= from) { dir = -dir; t = clamp(t, from, to); } const shut = Date.now() > blink; if (Date.now() > blink + 140) blink = Date.now() + rand(2200, 6000); show(t, shut); await sleep(150); }
      if (Date.now() > puffAt) { puffAt = Date.now() + rand(2600, 5000); if (name === "sing") particle("note", 0); if (name === "doze") particle("z", 0); }
    }
    for (let q = out; q < c.n / F && ok(); q += 0.05) { show(q); await sleep(50); }
  } finally { if (posing === me) posing = 0; petHost.style.translate = ""; if (me === poseN && !scripted && !feeling) { if (!walking && !dragging) setFacing(d); sprite.set({ phase: null }); applyMood(); } }
  return true;
}

// ---------- watchdog: if anything ever gets stuck, un-stick it
setInterval(() => {
  const now = performance.now();
  if (walking && now - lastWalkTick > 3000) { walking = false; hop = null; settleWalk(); applyMood(); scheduleBehavior(1500); }
  if (jumping && now - jumpStart > 6000) jumping = false;
  if (falling && now - fallStart > 8000) { falling = false; landPose = null; }
  if (now - lastBehaveAt > 150e3 && !walking && !dragging) scheduleBehavior(500);
  // standing on a window but not watching it? (then moving the window would leave it floating)
  if (place && place.s === "ledge" && !rideTimer && !rideBusy && !jumping && !falling && !dragging) startRide();
}, 2500);

// ================================================================== speech bubble
let hideAt = 0; // when the open bubble closes itself (0 = stays until closed)
let hardHideAt = 0; // hovering can keep a bubble up, but never past this
let currentView = null; // "today" | "week" | "ai" | "msg" | "menu"

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function fmt(secs) {
  const m = Math.round(secs / 60); // (rounded the same way everywhere)
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

// how long a bubble stays up on its own when nobody's reading it
const AUTO_HIDE = { menu: 10000, today: 25000, week: 25000, ai: 30000, story: 40000 };
// little pixel icons for buttons, drawn in the bubble's ink colour
const btnIcon = (name, color) => window.PixelPet.icon(name, /^[mf]-/.test(name) ? 1 : 2, color || getComputedStyle(root).getPropertyValue("--ink").trim() || "#2b2235");
let bubbleSeq = 0;
let showN = 0;
async function showBubble(html, actions = [], autoHideMs = 0, opts = {}) {
  const me = ++showN, view = currentView, asked = Date.now();
  if (scripted && !visit) scripted = 0; // (talking to you comes before showing off)
  // never open in your hand, in mid-air, or while the stage is still being put away: right after that
  if (!DEMO) for (let i = 0; i < 600 && (inMotion() || caught || (arena && !visit)); i++) await sleep(16);
  if (me !== showN) return; // (something else to say by now)
  if (view === "msg" && Date.now() - asked > 3000) { if (!bubbleOpen) currentView = null; return; } // (the moment has passed)
  currentView = view;
  stopWalking();
  bubbleSeq++;
  if (!autoHideMs && actions.length) autoHideMs = AUTO_HIDE[currentView] || 0;
  hoverFrom = undefined; setHover(null);
  bubbleBody.innerHTML = html;
  if (opts.extra) bubbleBody.append(opts.extra);
  bubbleActions.innerHTML = "";
  bubbleActions.classList.toggle("menu", currentView === "menu");
  bubble.classList.toggle("compact", !!opts.compact);
  bubble.classList.toggle("tabtop", !!opts.tabs);
  for (const a of actions) {
    if (a.sep) { const d = document.createElement("div"); d.className = "sep"; bubbleActions.appendChild(d); continue; }
    const b = document.createElement("button");
    if (a.icon) b.appendChild(btnIcon(a.icon, a.cls === "primary" ? getComputedStyle(root).getPropertyValue("--card").trim() : null));
    if (a.label) b.appendChild(document.createTextNode(a.label));
    if (a.meta) { const k = document.createElement("span"); k.className = "k"; k.textContent = a.meta; b.appendChild(k); }
    if (a.aria) b.setAttribute("aria-label", a.aria);
    if (a.cls) b.className = a.cls;
    b.addEventListener("mousedown", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => { e.stopPropagation(); a.run(); });
    bubbleActions.appendChild(b);
  }
  bubble.classList.remove("hidden", "pop", "out");
  bubble.style.visibility = "hidden";
  bubbleOpen = true;
  applyMood();
  hideAt = 0; hardHideAt = 0;
  const seq = bubbleSeq;
  await layout();
  if (seq !== bubbleSeq) return; // (closed or replaced meanwhile)
  bubble.style.visibility = "";
  void bubble.offsetWidth;
  bubble.classList.add("pop");
  if (autoHideMs) {
    hideAt = Date.now() + autoHideMs;
    // reading it with the mouse on it keeps it up a while longer, but not forever
    hardHideAt = Date.now() + autoHideMs + (currentView === "msg" ? 20000 : 60000);
    // a backstop that doesn't depend on the cursor polling at all
    setTimeout(() => { if (seq === bubbleSeq && bubbleOpen && hideAt) hideBubble(); }, hardHideAt - Date.now() + 500);
  }
  watchBubble();
}
function closeBubbleQuiet() {
  bubbleSeq++;
  bubble.classList.remove("out");
  if (typeTimer) stopTyping();
  bubbleOpen = false;
  bubble.classList.add("hidden");
  currentView = null;
  hideAt = 0; hardHideAt = 0;
  applyMood();
  if (gameEnd) { const w = gameEnd; gameEnd = null; if (w !== "draw") happened(w === "pet" ? "won" : "lost", 12e3); } // (it shows how that went once the board is away)
}
let gameEnd = null;
async function hideBubble() {
  if (!bubbleOpen) return;
  // a quick fade out first (unless something else opens a bubble meanwhile)
  const seq = ++bubbleSeq;
  hideAt = 0;
  bubble.classList.remove("pop");
  bubble.classList.add("out");
  await sleep(120);
  if (seq !== bubbleSeq || !bubbleOpen) return;
  closeBubbleQuiet();
  bubble.classList.remove("out");
  await layout();
}
// Auto-close, paused while your mouse is over the bubble. Checked by polling the
// real cursor: mouseleave often never fires on this transparent, unfocused window,
// which left bubbles stuck open until you clicked ✕.
async function autoHideTick() {
  if (!bubbleOpen || !hideAt) return;
  if (hardHideAt && Date.now() >= hardHideAt) return hideBubble();
  const c = await cursorLogical();
  if (!bubbleOpen || !hideAt) return;
  const r = bubble.getBoundingClientRect();
  const x0 = winState.x + r.left, y0 = winState.y + r.top;
  if (c && c.x >= x0 && c.x <= x0 + r.width && c.y >= y0 && c.y <= y0 + r.height) {
    hideAt = Math.min(hardHideAt || Infinity, Math.max(hideAt, Date.now() + (currentView === "msg" ? 4000 : 8000)));
  } else if (Date.now() >= hideAt) hideBubble();
}

// Click anywhere else on the screen and a popup goes away, like any menu would.
// (Plain speech bubbles keep their own timer, so a line isn't lost the moment
// you click in your editor; anything with buttons, or that you opened, closes.)
let btnWasDown = false;
const closesOnOutsideClick = () => currentView !== "game" && (currentView !== "msg" || bubbleActions.children.length > 0);
async function outsideClickTick() {
  if (DEMO || !bubbleOpen || visit || dragging) { btnWasDown = false; return; }
  let d = null;
  try { d = await invoke("mouse_down"); } catch {}
  if (d == null) return;
  if (d && !btnWasDown && bubbleOpen && closesOnOutsideClick()) {
    const c = await cursorLogical();
    const inside = c && c.x >= winState.x && c.x < winState.x + winState.w && c.y >= winState.y && c.y < winState.y + winState.h;
    if (c && !inside) hideBubble();
  }
  btnWasDown = d;
}
// Hover, done by hand. The pet's window never takes focus (so it can't pull you
// out of a full-screen app), and macOS doesn't send mouse-move events to a window
// without focus: CSS :hover never fires. So while a bubble is open we follow the
// real cursor and mark whatever button is under it.
let hoverEl = null, hoverFrom;
if (DEMO) document.addEventListener("mousemove", (e) => setHover(e.target.closest && e.target.closest("#bubble button, #bubble a, #bubble .done.open")));
function setHover(el) {
  if (el === hoverEl) return;
  if (hoverEl) hoverEl.classList.remove("is-hover");
  hoverEl = el;
  if (el) el.classList.add("is-hover");
}
async function hoverTick() {
  if (DEMO) return;
  const c = await cursorLogical();
  if (!c || !bubbleOpen) return setHover(null);
  const x = c.x - winState.x, y = c.y - winState.y;
  if (x < 0 || y < 0 || x > winState.w || y > winState.h) return setHover(null);
  const el = document.elementFromPoint(x, y);
  if (hoverFrom === undefined) hoverFrom = c; // (something just opened under your mouse: nothing's picked until you move)
  if (hoverFrom && Math.hypot(c.x - hoverFrom.x, c.y - hoverFrom.y) < 3) return setHover(null);
  hoverFrom = null;
  setHover(el ? el.closest("#bubble button, #bubble a, #bubble .done.open") : null);
}
// both of those only run while a bubble is actually open
let bubbleWatch = null;
let hoverLoop = false;
function watchHover() {
  if (hoverLoop || DEMO) return;
  hoverLoop = true;
  const step = async () => {
    if (!bubbleOpen) { hoverLoop = false; setHover(null); return; }
    try { await hoverTick(); } catch {}
    setTimeout(step, 16);
  };
  step();
}
function watchBubble() {
  watchHover();
  if (bubbleWatch) return;
  let n = 0;
  const tick = async () => {
    if (!bubbleOpen) { bubbleWatch = null; btnWasDown = false; setHover(null); return; }
    // never let one failed check stop the loop (that left bubbles up for good)
    try {
      await outsideClickTick();
      if (++n % 6 === 0) await autoHideTick();
    } catch (e) { console.error("bubble watch", e); }
    bubbleWatch = setTimeout(tick, 60);
  };
  bubbleWatch = setTimeout(tick, 80);
}
if (DEMO) document.addEventListener("mousedown", (e) => { if (bubbleOpen && closesOnOutsideClick() && !bubble.contains(e.target) && !wrap.contains(e.target)) hideBubble(); });

function navActions(active) {
  const mk = (id, label, run) => ({ label, run, cls: active === id ? "on" : "" });
  return [
    mk("today", "Today", () => showRecap(1)),
    mk("week", "Week", () => showRecap(7)),
    mk("ai", "AI", () => showAi(active === "week" ? 7 : 1)),
    { icon: "m-x", aria: "Close", cls: "x", run: hideBubble },
  ];
}

async function showRecap(days) {
  currentView = days === 1 ? "today" : "week";
  let r;
  try { r = await invoke("get_recap", { days }); }
  catch (e) { return say("Couldn't read my notes: " + e); }
  await refreshProgress();
  currentView = days === 1 ? "today" : "week"; // (it may have said something meanwhile)
  const flame = progress && progress.streak > 1
    ? `<span class="streak" title="${progress.streak}-day streak">${iconHtml("m-flame", "#f0643f")}${progress.streak}</span>` : "";
  if (r.total_seconds < 60) {
    const html = `<div class="bigrow"><span class="big">0m</span>${flame}</div><div class="sum">Nothing yet. I'm watching (politely).</div>`;
    return showBubble(html, navActions(currentView), 0, { tabs: true });
  }
  if (days > 1) xpEvent("week");
  // the big number, one line that sums it up, one bar of what you did
  const cats = r.by_category || [];
  const top = cats.find((c) => !["other", "browsing", "chatting", "listening"].includes(c.name)) || cats[0];
  const verb = (top && { editing: "editing", music: "making music", design: "designing", coding: "building", gaming: "gaming", watching: "watching", reading: "reading", writing: "writing", office: "getting work done", learning: "studying", browsing: "browsing", chatting: "chatting", listening: "listening" }[top.name]) || "busy";
  let html = `<div class="bigrow"><span class="big">${fmt(r.total_seconds)}</span>${flame}</div>`;
  html += `<div class="sum">Mostly ${verb}${days > 1 ? ` · active ${r.active_days} of ${days} days` : ""}</div>`;
  html += `<div class="catbar">` + cats.map((c) =>
    `<span title="${esc((CAT[c.name] || CAT.other).label)} ${fmt(c.seconds)}" style="width:${(c.seconds / r.total_seconds) * 100}%;background:var(--${CAT[c.name] ? c.name : "other"})"></span>`
  ).join("") + `</div>`;
  // named projects, plus each app's time that had no project (Claude, Finder, a browser…)
  const inProjects = {};
  for (const p of r.by_project) inProjects[p.app] = (inProjects[p.app] || 0) + p.seconds;
  const loose = r.by_app.map((a) => ({ name: a.name, app: "", category: a.category, seconds: a.seconds - (inProjects[a.name] || 0) }));
  const list = [...r.by_project, ...loose].filter((it) => it.seconds >= 60).sort((a, b) => b.seconds - a.seconds);
  for (const it of list.slice(0, 4)) {
    const c = CAT[it.category] ? it.category : "other";
    const app = it.app && it.app !== it.name ? esc(it.app) : "";
    html += `<div class="row"><span class="dot" style="background:var(--${c})"></span><span class="name">${esc(it.name)}</span><span class="app">${app}</span><span class="t">${fmt(it.seconds)}</span></div>`;
  }
  if (days > 1) html += `<button class="storybtn">${iconHtml("m-star", "#f2a93b")}<span>See it as a picture</span></button>`;
  // the last thing you finished
  const doneEv = [...(r.events || [])].reverse().find((e) => /finished/i.test(e.kind));
  if (doneEv) {
    const file = String(doneEv.detail || "").replace(/\s*\([^)]*\)\s*$/, "");
    const more = finishedSummary(r.events);
    // click it: Finder opens with the file selected (older entries only kept the name: it's found by name)
    const fname = String(doneEv.detail || "").replace(/\s*\([^)]*\)\s*$/, "");
    const at = doneEv.path ? ` data-path="${esc(doneEv.path)}"` : ` data-name="${esc(fname)}"`;
    html += `<div class="done open"${at} role="button" title="Show the file"><span class="ok">${iconHtml("m-check", "#fff8ec")}</span><span>Finished <b>${esc(niceTitle(file))}</b></span><span class="when" title="${esc(more)}">${esc(clockOf(doneEv.time))}</span></div>`;
  }
  showBubble(html, navActions(currentView), 0, { tabs: true });
}
// ---- the week card (story.js): one picture of the last 7 days
async function showStory() {
  let w = null;
  try { w = await invoke("get_week"); } catch (e) { return say("Couldn't read my notes: " + e); }
  const pet = window.PixelPet.render(species(), { mode: "front", phase: 1, tail: 0, eyes: "happy", hat: "", wear: window.Cosmetics.wear(settings, "", species()) });
  const card = window.Story.draw(w, pet), F = window.Story.facts(w);
  currentView = "story";
  const png = async () => Array.from(new Uint8Array(await (await new Promise((r) => card.toBlob(r, "image/png"))).arrayBuffer()));
  const copy = async () => {
    const b = bubbleActions.querySelector(".primary");
    try { await invoke("copy_card", { png: await png() }); if (b) b.textContent = "Copied"; setTimeout(() => { if (b) b.textContent = "Copy"; }, 2200); }
    catch (e) { currentView = "msg"; say("I couldn't copy it. Try Save instead.", 5000); }
  };
  const save = async () => {
    try {
      await invoke("save_card", { name: `My week ${w.to}`, png: await png() });
      hideBubble();
    } catch (e) { currentView = "msg"; say("I couldn't save it: " + e, 5000); }
  };
  await showBubble(`<img class="story" style="aspect-ratio:${card.width}/${card.height}" alt="${esc(`Your week, ${window.Story.dates(w)}: ${F.total} ${F.did}. ${F.list.map((p) => p.name).join(", ")}`)}" src="${card.toDataURL()}">`,
    [{ label: "Copy", cls: "primary", run: copy }, { label: "Save", run: save }, closeX]);
}
bubbleBody.addEventListener("click", (e) => { if (e.target.closest(".storybtn")) { e.stopPropagation(); showStory(); } });
// Once a week it brings the card by itself: from Sunday evening, or early the week after if you
// were away or busy. Never while you work, and never twice.
async function bringStory(sunday = window.Story.due(new Date())) {
  if (!sunday || (settings.notices || "idle") === "off" || activity.state !== "awake" || inCall() || fullscreenHere) return;
  if (((settings.notices || "idle") === "idle" && working()) || !canAct() || swapping || notices.length || noticeBusy) return;
  let w; try { w = await invoke("get_week"); } catch { return; }
  let seen = ""; try { seen = localStorage.getItem("dp-story") || ""; } catch {}
  if (seen >= sunday || !window.Story.enough(w) || !canAct()) return;
  try { localStorage.setItem("dp-story", sunday); } catch {}
  await showStory();
}
if (!DEMO) setInterval(() => bringStory().catch(() => {}), 90e3);
// "21:14" the way your Mac writes it; "12-22 21:14" (this week) becomes the day
function clockOf(t) {
  const m = String(t || "").match(/^(?:(\d\d)-(\d\d) )?(\d\d):(\d\d)$/);
  if (!m) return String(t || "");
  const d = new Date(); d.setHours(+m[3], +m[4], 0, 0);
  if (m[1]) {
    d.setMonth(+m[1] - 1, +m[2]); if (d > new Date(Date.now() + 864e5)) d.setFullYear(d.getFullYear() - 1);
    if (d.toDateString() !== new Date().toDateString()) return d.toLocaleDateString([], { weekday: "short" });
  }
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
// show a finished file in Finder; if it was moved, its old folder opens and the pet says so
function showFile(path) {
  if (!path || DEMO) return;
  invoke("reveal_file", { path }).catch((e) => say(String(e).includes("moved") ? "That file moved, so I opened the folder it was in." : "I can't find that file anymore. Moved or deleted?", 4500));
}
bubbleBody.addEventListener("click", (e) => {
  const d = e.target.closest(".done.open");
  if (!d) return;
  e.stopPropagation();
  hideBubble();
  if (d.dataset.path) showFile(d.dataset.path);
  else if (!DEMO) invoke("reveal_named", { name: d.dataset.name || "" }).catch(() => say("I can't find that file anymore. Moved or deleted?", 4500));
});
// a 12px pixel icon as an <img>, for bubble markup
function iconHtml(name, color) {
  const c = window.PixelPet.icon(name, 1, color || getComputedStyle(root).getPropertyValue("--ink").trim());
  const w = parseInt(c.style.width) || 12, h = parseInt(c.style.height) || 12;
  return `<img class="pixel-icon" alt="" src="${c.toDataURL()}" style="width:${w}px;height:${h}px">`;
}

async function showAi(days) {
  currentView = "ai";
  showBubble(`<div class="msg thinking">${esc(settings.pet_name)} is thinking<span>.</span><span>.</span><span>.</span></div>`, []);
  setTempMood("focus", 60000);
  try {
    const text = await invoke("ai_recap", { days });
    xpEvent("ai");
    if (dragging || visit || (bubbleOpen && currentView !== "ai")) return; // (you moved on to something else)
    currentView = "ai";
    setTempMood("happy", 4000);
    showBubble(`<div class="msg">${esc(text)}</div>`, navActions("ai"), 0, { tabs: true });
  } catch (e) {
    setTempMood("surprised", 2500);
    showBubble(`<div class="msg">${esc(e)}</div>`, [
      { label: "Open settings", run: () => { hideBubble(); invoke("open_settings"); } },
      { icon: "m-x", aria: "Close", cls: "x", run: hideBubble },
    ]);
  }
}

// speech: the words type out one by one while the pet bobs along
let typeTimer = null;
function say(text, ms, extra = [], opts = {}) {
  if (ducked || hiddenUntil) return; // out of sight: not a peep
  if (currentView && currentView !== "msg" && bubbleOpen) return; // don't interrupt a recap you're reading
  if (dragging || falling || jumping) return;
  currentView = "msg";
  lastSpoke = Date.now();
  const chars = Array.from(String(text));
  if (ms == null) ms = clamp(2800 + chars.length * 75, 3500, 10000);
  const who = opts.who ? `<div class="who">${esc(opts.who)}</div>` : "";
  const html = `${who}<div class="msg talk">${chars.map((c) => `<span>${esc(c)}</span>`).join("")}</div>`;
  showBubble(html, extra, ms + chars.length * 26, { compact: true }).then(typeOut);
}
function typeOut() {
  clearInterval(typeTimer);
  const spans = bubbleBody.querySelectorAll(".talk span");
  if (!spans.length) return;
  let i = 0;
  wrap.classList.add("talking");
  typeTimer = setInterval(() => {
    for (let k = 0; k < (spans.length > 70 ? 2 : 1) && i < spans.length; k++) spans[i++].classList.add("on");
    if (i >= spans.length) stopTyping();
  }, 26);
}
function stopTyping() {
  clearInterval(typeTimer);
  typeTimer = null;
  wrap.classList.remove("talking");
  bubbleBody.querySelectorAll(".talk span:not(.on)").forEach((el) => el.classList.add("on"));
}
bubble.addEventListener("mousedown", () => { if (typeTimer) stopTyping(); });

// ================================================================== mouse: click, drag, petting
let down = null, dragStarted = false;
wrap.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return;
  // where on the pet you grabbed it, so it stays under your cursor
  const at = wrapAt(); // (where it's really drawn)
  down = { x: e.screenX, y: e.screenY, gx: e.clientX - at.x, gy: e.clientY - at.y };
  dragStarted = false;
  // grabbed in mid-air: freeze right here (the flight loop sees this next frame)
  const up = scripted && !visit && place && place.s === "ground" && livePos().y + S < feetY(place.lvl) - 8;
  if (scripted && !visit) scripted = 0;
  if (falling || jumping || lift || up) { caught = true; setTempMood("surprised", 900); applyMood(); }
});
// In your hand: everything it was doing stops, right where it is.
let osDrag = false; // (carried by the OS, where we can't see the mouse button ourselves)
async function pickUp() {
  dragging = true; caught = false; dragSamples = [];
  if (visit) { visit.moved = true; if (scripted) vEmit({ cmd: "quit" }); } // (no use chasing on your own)
  stopWalking(true);
  scripted = 0;
  stopRide();
  setWallPose(null);
  if (bubbleOpen) closeBubbleQuiet();
  setTempMood("surprised", 900);
  freshen();
  await winQueue.idle(); // (a popup that was just opening or closing: let its window finish)
}
window.addEventListener("mousemove", async (e) => {
  if (!down || dragStarted) return;
  // The mouseup can get lost (the window resizes under the click, or you let go
  // outside it). Starting a native drag with no button held makes macOS swallow
  // every click on screen until the next mouseup, so only drag while it's held.
  if (!(e.buttons & 1)) { down = null; return; }
  if (Math.hypot(e.screenX - down.x, e.screenY - down.y) > 4) {
    dragStarted = true;
    const grab = { x: down.gx, y: down.gy };
    down = null;
    if (!win) { stopWalking(); scripted = 0; if (bubbleOpen) { closeBubbleQuiet(); layout(); } setTempMood("surprised", 900); return; }
    await pickUp();
    // carry it ourselves when we can see the mouse button (Mac, Windows). macOS's
    // own window drag tries to tile/snap the pet at the screen edges and doesn't
    // report how fast you were moving; elsewhere fall back to the OS drag.
    let ok = null;
    try { ok = await invoke("pointer"); } catch {}
    if (ok && ok[2] != null) return carry(grab);
    osDrag = true;
    win.startDragging().catch(() => {});
    watchRelease();
    // didn't actually move (let go right away)? don't stay stuck in "dragging"
    setTimeout(() => { if (dragging && !dragSamples.length && !releaseTimer && !moveDebounce) { dragging = false; osDrag = false; } }, 1500);
  }
});
window.addEventListener("blur", () => { down = null; });
// a lost mouse-up while holding a caught pet: let it drop after a moment
setInterval(async () => {
  if (!caught || dragging || DEMO) return;
  let held = null;
  try { held = await invoke("mouse_down"); } catch {}
  if (held === false && caught && !dragging) { caught = false; down = null; if (!falling) fallFrom(livePos().x, livePos().y); }
}, 700);
window.addEventListener("mouseup", () => {
  if (caught && !dragStarted) {
    // caught it and let go without moving: it just drops from there
    caught = false;
    down = null;
    setTimeout(() => { if (!dragging && !falling) fallFrom(winState.x + petOff.x, winState.y + petOff.y); }, 30);
    return;
  }
  if (down && !dragStarted) onPetClick();
  down = null;
});

let lastPetClick = 0;
function onPetClick() {
  const now = performance.now(), again = now - lastPetClick < 450; lastPetClick = now;
  if (again) return; // (the second half of a double-click: once is enough)
  if (bubbleOpen || visit || napping) squish();
  if (visit) { visitPoked(true); return; }
  if (napping) { wake(false); return; }
  if (bubbleOpen && currentView === "game") return; // (mid-game: a poke is just a poke)
  if (bubbleOpen && currentView !== "msg") return hideBubble();
  showRecap(1);
}

wrap.addEventListener("contextmenu", async (e) => {
  e.preventDefault();
  if (visit) visit.aborted = "busy";
  currentView = "menu";
  await refreshProgress();
  currentView = "menu"; // (it may have said something meanwhile)
  const mood = { sleepy: "sleepy", focus: "focused", tired: "tired", music: "vibing", happy: "happy", celebrate: "hyped", love: "in love", surprised: "startled", dizzy: "dizzy" }[currentMood()] || "chill";
  const xp = progress ? `<div class="xpbar" title="${progress.into}/${progress.need} XP to level ${progress.level + 1}"><span style="width:${Math.round((progress.into / progress.need) * 100)}%"></span></div>` : "";
  const face = window.PixelPet.render(species(), { mode: "front", phase: 1, tail: 0, eyes: "happy" }).toDataURL();
  const sub = [progress ? `Level ${progress.level}` : "", mood].filter(Boolean).join(" · ");
  showBubble(`<div class="mhead"><span class="face"><img alt="" src="${face}"></span><span class="who2"><span class="nm">${esc(settings.pet_name)}</span><span class="sb">${esc(sub)}</span></span></div>${xp}`, [
    { icon: "m-chart", label: "Today", run: () => showRecap(1) },
    focusEnd ? { icon: "m-stop", label: "Stop focus", run: () => { hideBubble(); endFocus(false); } } : { icon: "m-clock", label: "Focus", meta: `${focusLen()} min`, run: () => { hideBubble(); startFocus(focusLen()); } },
    { icon: "m-game", label: "Play a game", run: () => window.Games.home(gameCtx()) },
    { icon: "m-house", label: "Invite a friend", run: async () => { await hideBubble(); if (inviting || visit) return; visitAborted = false; if (!(await startVisit(true))) say(window.Voice.flavor(species(), focusEnd ? "We're in a focus session. Friends can come over after!" : fullscreenHere ? "Friends can't come over while something's full screen." : "Nobody's free right now. Try again in a bit!")); } },
    { sep: true },
    { icon: "m-eye", label: "Hide for an hour", run: async () => { await hideBubble(); hideForAWhile(60); } },
    { icon: "m-gear", label: "Settings", run: () => { hideBubble(); invoke("open_settings"); } },
  ]);
});
// out of sight for a while (menu-bar icon → Hide / show pet brings it back sooner)
let hiddenUntil = 0, hideTimer = null; // (Infinity: until you ask for it back)
async function hideForAWhile(mins) {
  if (DEMO || !win) return;
  hiddenUntil = Date.now() + mins * 60e3;
  clearTimeout(hideTimer);
  if (Number.isFinite(mins)) hideTimer = setTimeout(showAgain, mins * 60e3);
  stopWalking();
  if (bubbleOpen) closeBubbleQuiet();
  sendFriendHome();
  try { await win.hide(); } catch {}
}
async function showAgain() {
  clearTimeout(hideTimer);
  hiddenUntil = 0;
  if (ducked || !win) return; // (still hiding from a recording: it comes back after that)
  if (place && !dragging && !falling && !jumping && !arena) await layout(); // (the window may still have a closed bubble's size)
  try { await win.show(); } catch {}
  wrap.classList.remove("popin"); void wrap.offsetWidth; wrap.classList.add("popin");
  setTimeout(() => wrap.classList.remove("popin"), 500);
  scheduleBehavior(4000);
}
// a friend's visit ends right now, without goodbyes
function sendFriendHome() {
  if (!visit || visit.aborted === "hidden") return;
  visit.aborted = "hidden"; vWaiters.forEach((r) => r(null)); vWaiters.clear(); invoke("visitor_close").catch(() => {});
}

// petting: stroke it by moving your mouse back and forth over it (no clicking:
// clicking and dragging picks it up). It reacts to every stroke, leaning into
// your hand with happy eyes, so you can tell it's working.
let strokes = 0, lastX = null, lastDir = 0, strokeTimer = null, hintTimer = null;
wrap.addEventListener("mouseenter", () => {
  hovering = true;
  if (walking) { stopWalking(); setTempMood("surprised", 900); }
  applyMood();
  // the very first time you hover: tell you how petting works
  let hinted = true;
  try { hinted = !!localStorage.getItem("dp-hint-pet"); } catch {}
  if (!hinted && !DEMO) hintTimer = setTimeout(() => {
    if (!hovering || bubbleOpen || dragging) return;
    try { localStorage.setItem("dp-hint-pet", "1"); } catch {}
    say("Psst: move your mouse back and forth over me for pets ♡ Drag me to pick me up, and fling me if you dare.", 8000);
  }, 1400);
});
wrap.addEventListener("mouseleave", () => { hovering = false; strokes = 0; lastX = null; clearTimeout(hintTimer); handOff(); setTimeout(applyMood, 1300); }); // (keeps looking after you for a moment)
// it leans into your hand and presses up against it, as far as you reach and as fast as you stroke
let press = 0;
function handOn(x, speed) {
  if (feeling || scripted || napping) return;
  const r = wrap.getBoundingClientRect(), k = clamp(((x - r.left) / r.width) * 2 - 1, -1, 1); press += (Math.min(1, speed / 12) - press) * 0.35;
  wrap.classList.add("petted"); petHost.style.rotate = (k * 6).toFixed(1) + "deg"; petHost.style.scale = `${(1 + press * 0.035).toFixed(3)} ${(1 - press * 0.07).toFixed(3)}`;
}
function handOff() {
  press = 0; if (!wrap.classList.contains("petted")) return;
  if (!feeling) { petHost.style.rotate = ""; petHost.style.scale = ""; }
  setTimeout(() => { if (!press) wrap.classList.remove("petted"); }, 220);
}
wrap.addEventListener("mousedown", handOff);
wrap.addEventListener("mousemove", (e) => {
  if (down || dragging || e.buttons) { lastX = null; return; } // holding it, not petting it
  if (lastX != null) {
    const dx = e.clientX - lastX;
    if (Math.abs(dx) > 2) {
      const dir = Math.sign(dx);
      handOn(e.clientX, Math.abs(dx));
      if (dir !== lastDir) {
        strokes++; lastDir = dir;
        if (strokes >= 2 && tempMood !== "love") setTempMood("happy", 800);
      }
    }
  }
  lastX = e.clientX;
  clearTimeout(strokeTimer);
  strokeTimer = setTimeout(() => { strokes = 0; handOff(); }, 700);
  if (strokes >= 5) {
    strokes = 0;
    handOff(); wrap.classList.remove("petted");
    onPetted();
  }
});

// The closer you two are, the more it melts: more hearts, longer love-eyes, and
// keep petting for a bit and it gets blissed out and tells you how it feels.
let petTimes = [];
function onPetted() {
  const tier = bondTier(), now = Date.now();
  petTimes = petTimes.filter((t) => now - t < 25e3).concat(now);
  setTempMood("love", 2200 + tier * 600);
  feel("love");
  if (Math.random() < 0.15 + tier * 0.08) particle("heart", 700); // (one, now and then: it means more that way)
  xpEvent("pet");
  memNow().pets = (memNow().pets || 0) + 1; saveMem();
  if (bubbleOpen || now - lastSpoke < 15e3) return;
  if (petTimes.length >= 3) {
    // a proper cuddle session
    petTimes = [];
    rest = "front";
    setTempMood("love", 5000);
    if (tier >= 2 && Math.random() < 0.6) sayClose();
    else say(window.Voice.line(species(), "cuddle"));
  } else if (Math.random() < 0.35 + tier * 0.05) {
    say(window.Voice.line(species(), "pet"));
  }
}

// ---------------------------------------------------------------- grabbing and throwing
// Drag the pet anywhere. Let go while moving and it gets *thrown*: it flies,
// bounces off the edges of the screen (bonk), and lands on whatever's below.
// The drag itself is the OS's, so the pet watches the real mouse button to know
// the instant you let go (that's what lets it keep your throw's speed).
let moveDebounce = null, dragSamples = [], releaseTimer = null;
if (!DEMO) {
  win.onMoved((e) => {
    if (!osDrag || !dragging) return; // that was the pet moving itself
    const p = e && e.payload;
    if (p) { dragSamples.push({ x: p.x / sfCache, y: p.y / sfCache, t: performance.now() }); if (dragSamples.length > 40) dragSamples.shift(); }
    watchRelease();
  });
}
function watchRelease() {
  if (releaseTimer) return;
  const tick = async () => {
    let held = null;
    try { held = await invoke("mouse_down"); } catch {}
    if (!dragging) { releaseTimer = null; return; }
    if (held === null || held === undefined) {
      // can't see the button here: guess the drag ended once it stops moving
      releaseTimer = null;
      clearTimeout(moveDebounce);
      moveDebounce = setTimeout(() => onDropped(false), 260);
      return;
    }
    if (!held) { releaseTimer = null; return onDropped(true); }
    releaseTimer = setTimeout(tick, 25);
  };
  releaseTimer = setTimeout(tick, 25);
}
// how fast you flung it (px/s): the fastest stretch of the last ~180 ms of the
// drag, not the average, since people naturally ease off right before letting go.
// Held still for a moment before letting go? Then it's a drop, not a throw.
function dragVelocity() {
  const now = performance.now();
  const recent = dragSamples.filter((s) => now - s.t < 180);
  if (recent.length < 2 || now - recent[recent.length - 1].t > 120) return { x: 0, y: 0 };
  let best = { x: 0, y: 0 }, bestSpeed = 0;
  for (let i = recent.length - 1; i > 0; i--) {
    // measure over at least ~24 ms so one jittery event can't fake a throw
    let j = i - 1;
    while (j > 0 && recent[i].t - recent[j].t < 24) j--;
    const dt = (recent[i].t - recent[j].t) / 1000;
    if (dt <= 0.008) continue;
    const vx = (recent[i].x - recent[j].x) / dt, vy = (recent[i].y - recent[j].y) / dt;
    const sp = Math.hypot(vx, vy);
    if (sp > bestSpeed) { bestSpeed = sp; best = { x: vx, y: vy }; }
  }
  const cap = (v) => clamp(v, -2600, 2600);
  return { x: cap(best.x), y: cap(best.y) };
}

// the pet's own drag: follow the cursor until you let go, then land or fly
let carrying = false, swing = 0;
async function carry(grab) {
  carrying = true;
  swing = 0;
  applyMood(); // dangling
  wrap.classList.add("held");
  try {
    while (dragging) {
      let p = null;
      try { p = await invoke("pointer"); } catch {}
      if (!p || p[2] === false) break; // let go
      const cx = p[0], cy = p[1]; // logical points
      if (performance.now() - winsAt > 350) freshen(); // (so it knows what's below when you let go)
      if (arena && displays > 1 && !onThisScreen(cx, cy)) { if (visit) visit.aborted = "drag"; leaveArena(); } // (off to another display)
      const prev = dragSamples[dragSamples.length - 1];
      dragSamples.push({ x: cx - grab.x, y: cy - grab.y, t: performance.now() });
      if (dragSamples.length > 40) dragSamples.shift();
      // dangling from your hand: it swings back when you move it, then settles
      if (prev) {
        const vx = (cx - grab.x - prev.x) / Math.max(0.008, (performance.now() - prev.t) / 1000);
        swing += (clamp(-vx * 0.012, -16, 16) - swing) * 0.25;
        setGaitRot(Math.round(swing * facing));
      }
      await setWin(cx - grab.x, cy - grab.y, S, S);
      await sleep(12);
    }
  } finally {
    carrying = false;
    wrap.classList.remove("held");
    setGaitRot(0);
  }
  if (dragging) return onDropped(true);
}

async function onDropped(released) {
  if (!dragging) return;
  clearTimeout(moveDebounce);
  moveDebounce = null;
  const v = released ? dragVelocity() : { x: 0, y: 0 };
  dragSamples = [];
  if (osDrag) { // (the OS moved the window: ask where it ended up)
    try { const sf = await win.scaleFactor(), p = await win.outerPosition(); winState.x = Math.round(p.x / sf); winState.y = Math.round(p.y / sf); realWin = realWin && { ...realWin, x: winState.x, y: winState.y }; } catch {}
    osDrag = false;
  }
  const { x: px, y: py } = livePos();
  // From here it's in the air, straight away: a gap would let something else walk it off from where it used to stand
  falling = true; fallStart = performance.now();
  dragging = false;
  caught = false;
  place = { s: "free", x: px, y: py };
  if (bubbleOpen) closeBubbleQuiet();
  if (!onThisScreen(px + S / 2, py + S / 2)) { // dropped on another display
    monitorHint = { x: px + S / 2, y: py + S / 2 };
    leaveArena();
    await refreshMonitor();
    if (grabbed()) { falling = false; return; }
    // it lives on the display picked in Settings: carried somewhere else, it pops back home
    if (settings.display && !onThisScreen(px + S / 2, py + S / 2)) { falling = false; return moveHome(); }
    winsAt = 0;
  }
  if (settings.roam && Math.hypot(v.x, v.y) > 380) return throwFrom(px, py, v.x, v.y);
  try { await landAt(px, py); } finally { falling = false; }
  react("drop");
}

async function throwFrom(px, py, vx, vy) {
  xpEvent("throw");
  try { await flyInner(px, py, vx, vy); } finally { falling = false; landPose = null; setGaitRot(0); }
}
async function flyInner(px, py, vx, vy) {
  if (!down) caught = false;
  falling = true;
  fallStart = performance.now();
  if (napping) wake();
  stopWalking();
  stopRide();
  setWallPose(null);
  place = { s: "free", x: px, y: py };
  flight = window.PixelPet.flight(species());
  setTempMood("surprised", 2500);
  if (vx) setFacing(Math.sign(vx));
  applyMood(); // the flying pose
  if (performance.now() - winsAt > 700) await refreshWins(); else freshen(); // (flies on the instant you let go)
  let edge = px < area.x0 || px + S > area.x1; // (thrown from half off the screen: back in first, without a bonk)
  let x = px, y = py, last = performance.now(), bonks = 0, bounces = 0, hardest = 0, impact = 0, flyRot = 0;
  const t0 = last;
  while (performance.now() - t0 < 6000) {
    await sleep(16);
    if (grabbed()) return stopMidAir(winState.x + petOff.x, winState.y + petOff.y);
    const now = performance.now();
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    const prevFeet = y + S;
    freshen();
    vy += 2400 * dt;
    vx *= 1 - 0.25 * dt; // a little air drag
    x += vx * dt;
    y += vy * dt;
    // the edges of the screen: bonk!
    if (edge) {
      const inX = clamp(x, area.x0, area.x1 - S), k = 1100 * dt;
      if (Math.abs(inX - x) <= k) { x = inX; edge = false; if ((x <= area.x0 && vx < 0) || (x >= area.x1 - S && vx > 0)) vx = -vx * 0.4; } else x += Math.sign(inX - x) * k;
    } else if (x < area.x0 || x + S > area.x1) {
      const side = x < area.x0 ? "left" : "right";
      x = side === "left" ? area.x0 : area.x1 - S;
      // explorers sometimes just grab on
      if (settings.roam_level === "explorer" && y + S < area.y1 - S * 0.8 && Math.random() < 0.35) {
        place = { s: "wall", side, y: clamp(y + S / 2, area.y0 + S / 2, area.y1 - S / 2) };
        setWallPose(side);
        falling = false;
        setTempMood("happy", 1200);
        await rested();
        react("wall", 1.5);
        return scheduleBehavior();
      }
      hardest = Math.max(hardest, Math.abs(vx));
      vx = -vx * 0.5;
      bonks++;
      squish();
      particle("bang", 0);
      setFacing(Math.sign(vx));
    }
    if (y < area.y0) { y = area.y0; vy = Math.abs(vy) * 0.35; } // the top of the screen
    // leapers point along the arc (nose up going up, down coming down); round
    // and floaty ones flail and wobble instead; slimes just hold their shape
    // no rocking back and forth: the body eases toward a lean and settles, like a real throw
    {
      const target = flight.tilt ? clamp(Math.atan2(vy, Math.abs(vx) + 260) * 57.3, -flight.tilt, flight.tilt)
        : flight.wobble ? clamp((vx / 900) * flight.wobble * Math.sign(facing || 1), -flight.wobble, flight.wobble) : 0;
      flyRot += (target - flyRot) * Math.min(1, dt * 7);
      setGaitRot(Math.round(flyRot));
    }
    // falling past a surface (the floor, the Dock or a window top)? land on it
    if (vy > 0) {
      const cx = clamp(x + S / 2, area.x0 + S / 2, area.x1 - S / 2);
      const dest = landingBelow(cx, prevFeet - 1);
      const floor = feetOf(dest);
      if (y + S >= floor) {
        y = floor - S;
        if (vy > 950 && bounces < 2) { landImpact(vy * 0.7, Math.sign(vx)); vy = -vy * 0.32; vx *= 0.7; bounces++; await setWin(x, y, S, S); continue; }
        impact = vy;
        place = dest;
        break;
      }
    }
    await setWin(x, y, S, S);
  }
  setGaitRot(0);
  flight = null;
  if (place.s === "free") place = landingBelow(clamp(x + S / 2, area.x0 + S / 2, area.x1 - S / 2), y + S);
  // touch down: feet on the ground (not the flying pose), squash, dust
  landPose = "crouch";
  applyMood();
  const hard = landImpact(impact || 600, Math.abs(vx) > 140 ? Math.sign(vx) : 0);
  if (Math.abs(vx) <= 140) await sleep(70 + hard * 150);
  // landed on a window top with sideways speed: skid along it, maybe right off the edge
  if (place.s === "ledge" && Math.abs(vx) > 140) {
    const w = winById(place.id);
    if (w) {
      const r = range();
      let rel = place.rel, off = false;
      await skid(vx, async (d) => {
        rel += d;
        freshen();
        if (!ledgeOk({ id: w.id, rel: clamp(rel, r.min, r.max) })) { off = true; return false; } // the window went away under it
        if (rel < r.min - S * 0.25 || rel > r.max + S * 0.25) { off = true; return false; } // over the edge!
        await setWin(w.x + rel - S / 2, w.y - S, S, S);
      });
      if (off) { landPose = null; setGaitRot(0); falling = false; return fallFrom(w.x + rel - S / 2, w.y - S); }
      place.rel = clamp(rel, r.min, r.max);
    }
  }
  // landed with some sideways speed? skid to a stop instead of freezing in place
  if (place.s === "ground" && Math.abs(vx) > 140) {
    let px2 = place.x;
    const lvl = place.lvl;
    await skid(vx, async (d) => {
      const nx = px2 + d;
      const g = groundAt(nx);
      if (g.lvl !== lvl || Math.abs(g.x - nx) > 1) return false; // the Dock or the screen edge: stop there
      px2 = nx;
      await setWin(px2 - S / 2, feetY(lvl) - S, S, S);
    });
    place = { s: "ground", x: px2, lvl };
  }
  landPose = null;
  setGaitRot(0);
  if (grabbed()) return stopMidAir(winState.x + petOff.x, winState.y + petOff.y);
  falling = false;
  // only a real smack into the wall makes it see stars (and not even every time)
  const dizzy = hardest > 1100 && Math.random() < 0.6;
  setTempMood(dizzy ? "dizzy" : bonks ? "surprised" : "happy", dizzy ? 1800 : 1200);
  if (dizzy) { seeStars(); xpEvent("dizzy"); }
  await rested();
  savePlace();
  if (place.s === "ledge") startRide();
  react(bonks ? "bonk" : "thrown", 2);
  happened("thrown", 9e3);
  scheduleBehavior();
}
async function landAt(px, py) {
  stopRide();
  setWallPose(null);
  if (!settings.roam) {
    place = { s: "free", x: px, y: py };
    clampPlace();
    if (!(await glide({ x: place.x, y: place.y }))) return;
    setTempMood("happy", 1000);
    falling = false;
    await rested();
    savePlace();
    return;
  }
  const cx = px + S / 2, feet = py + S;
  // let go right at the edge of the screen → grab the wall (Explorer)
  if (settings.roam_level === "explorer" && feet < area.y1 - S * 0.6 && (px <= area.x0 + 14 || px + S >= area.x1 - 14)) {
    const side = px <= area.x0 + 14 ? "left" : "right", y = clamp(py + S / 2, area.y0 + S / 2, area.y1 - S / 2);
    if (!(await glide({ x: side === "left" ? area.x0 : area.x1 - S, y: y - S / 2 }))) return;
    place = { s: "wall", side, y };
    setWallPose(place.side);
    setTempMood("happy", 1000);
    applyMood();
    falling = false;
    await rested();
    return scheduleBehavior();
  }
  if (performance.now() - winsAt > 700) await refreshWins();
  if (grabbed()) return;
  const dest = landingBelow(cx, feet - 24);
  if (Math.abs(feetOf(dest) - feet) <= 30) {
    if (!(await glide({ x: centreOf(dest) - S / 2, y: feetOf(dest) - S }))) return;
    place = dest;
    setTempMood("happy", 1200);
    falling = false;
    await rested();
    savePlace();
    if (place.s === "ledge") startRide();
    return scheduleBehavior();
  }
  return fallFrom(px, py);
}

// ================================================================== progress: levels, achievements, unlocks
let progress = null;
async function refreshProgress() { try { progress = await invoke("get_progress"); } catch {} return progress; }
const bondOf = (id) => (progress && progress.bonds && progress.bonds.find((b) => b.id === id)) || null;
const xpEvent = (kind) => { if (!DEMO) invoke("pet_event", { kind }).catch(() => {}); };
function petUnlocked(id) {
  const def = window.PETS[id];
  if (!def || !def.unlock) return true;
  const p = progress && progress.pets && progress.pets.find((x) => x.id === id);
  return !!(p && p.unlocked);
}
function spriteImg(id, eyes = "happy") {
  const c = window.PixelPet.render(id, { mode: "front", phase: 1, tail: 0, eyes });
  return `<img class="mini" src="${c.toDataURL()}" alt="">`;
}

// Popups wait until you're not working (unless set to "Right away"), and
// everything that piled up meanwhile comes out as one bubble, not a parade.
const notices = [];
let noticeBusy = false, noticeRetry = null;
listen("progress", (e) => { notices.push(e.payload); refreshProgress(); pumpNotices(); });
const retryNotices = (ms) => { clearTimeout(noticeRetry); noticeRetry = setTimeout(pumpNotices, ms); };
function noticeLine(n) {
  if (n.kind === "level") return n.title.replace("!", "").toLowerCase();
  if (n.kind === "achievement") return `the “${n.title}” badge`;
  if (n.kind === "bond") return `${n.title.toLowerCase()} with ${petName(n.pet)}`;
  if (n.kind === "unlock") return `New friend: ${(window.PETS[n.pet] || {}).name || n.pet}`;
  return n.title || "";
}
// what a reward looks like, and the one button that puts it to use
function rewardPic(r, px = 44) {
  if (r.type === "pet") return `<img class="rw-pic" src="${window.PixelPet.render(r.id, { mode: "front", phase: 1, tail: 0, eyes: "happy" }).toDataURL()}" alt="">`;
  if (r.type === "wear") { const c = window.PixelPet.wearIcon(r.slot, r.id, px, px, species()); return c && c.toDataURL ? `<img class="rw-pic item" src="${c.toDataURL()}" alt="">` : ""; }
  return `<img class="rw-pic" src="${window.Cosmetics.partyIcon(r.id)}" alt="">`;
}
function useReward(r) {
  hideBubble();
  if (r.type === "pet") return switchPet(r.id);
  const next = { ...settings };
  if (r.type === "party") next.celebration = r.id;
  else next.outfits = { ...(settings.outfits || {}), [settings.own_outfits === false ? "*" : species()]: { ...window.Cosmetics.outfitOf(settings, species()), [r.slot]: r.id } };
  invoke("save_settings", { settings: next }).catch(() => { settings = next; applySettings(); });
  if (r.type === "party") setTimeout(() => { settings.celebration = r.id; showOff({ act: "party", party: true }); }, 900); else setTimeout(() => feel("win"), 700);
}
const useLabel = (r) => (r.type === "pet" ? `Meet ${r.name}` : r.type === "party" ? "Try it" : "Put it on");
const closeX = { icon: "m-x", aria: "Close", cls: "x", run: () => hideBubble() };
const seeAll = { label: "See all", run: () => { hideBubble(); invoke("open_settings", { tab: "progress" }); } };
// everything a notice brings with it
function rewardsOf(n) {
  if (n.kind === "unlock") return [{ type: "pet", id: n.pet, name: (window.PETS[n.pet] || {}).name || n.pet }];
  if (n.kind === "achievement") { const a = ((progress && progress.achievements) || []).find((x) => x.name === n.title); return a ? window.Cosmetics.gives(a.id).filter((r) => r.type !== "pet" || petUnlocked(r.id)) : []; }
  if (n.kind === "level") { const l = Number((n.title.match(/\d+/) || [])[0]); return window.Cosmetics.WARDROBE.filter((w) => w.need && w.need.level === l).map((w) => ({ type: "wear", slot: w.slot, id: w.id, name: w.name })); }
  return [];
}
function pumpNotices() {
  if (noticeBusy || !notices.length) return;
  const mode = settings.notices || "idle";
  if (mode === "off") {
    // no bubble: just a little sparkle (it's all in Settings → Rewards)
    notices.length = 0;
    if (!dragging && !visit) { feel("win"); }
    return;
  }
  if (mode === "idle" && activity.state === "awake" && working()) return retryNotices(30e3);
  if (ducked || hiddenUntil || dragging || falling || jumping || visit || scripted || (bubbleOpen && currentView !== "msg")) return retryNotices(2000);
  noticeBusy = true;
  (async () => { // first the jump for joy, then what it's about
    if (notices.some((n) => n.kind !== "bond") && canAct() && place.s === "ground") { try { await showOff({ act: "party", party: true }); } catch {} }
    if (dragging || falling || visit || scripted) { noticeBusy = false; return retryNotices(2000); }
    showNotices();
    setTimeout(() => { noticeBusy = false; pumpNotices(); }, 60e3); // a minute of peace before the next one
  })();
}
function showNotices() {
  if (!notices.length) return;
  setTempMood("happy", 2600);
  currentView = "msg";
  const all = notices.splice(0), badge = all.find((n) => n.kind === "achievement"), main = all.find((n) => n.kind === "unlock") && !badge ? all.find((n) => n.kind === "unlock") : badge || all.find((n) => n.kind === "level") || all[0];
  const seen = new Set(), got = all.flatMap(rewardsOf).filter((r) => { const k = r.type + r.id; return !seen.has(k) && seen.add(k); });
  if (main.kind === "bond" && all.length === 1) {
    const n = main, def = window.PETS[n.pet] || { name: n.pet }, nm = petName(n.pet);
    feel("love");
    return showBubble(`<div class="unlock rw-head">${spriteImg(n.pet, "love")}<div style="min-width:0"><div class="kicker">You and ${esc(nm)}</div><div class="title"><span>${esc(n.title)}</span></div>
      <div class="note">${esc(n.desc)}. ${esc(window.Voice.line(n.pet, "bond") || "")}</div></div></div>`, [closeX], 6000);
  }
  const a = main.kind === "achievement" ? ((progress && progress.achievements) || []).find((x) => x.name === main.title) || {} : null, def = window.PETS[main.pet] || {};
  const lv = main.kind === "level" ? Number((main.title.match(/\d+/) || [])[0]) : 0, C = window.Cosmetics, rank = C.RANKS.find((r) => r.level === lv), gifts0 = all.some((n) => n.kind === "level") ? C.waiting(settings, (progress && progress.level) || lv) : 0;
  const head = a ? `<div class="unlock rw-head"><div class="bf t-${a.tier || "common"}"><img alt="" src="${window.PixelPet.badge(a.art || "star")}"></div><div style="min-width:0"><div class="kicker tier-${a.tier || "common"}">New badge</div><div class="title"><span class="name">${esc(main.title)}</span></div><div class="note">${esc(main.desc)}</div></div></div>`
    : main.kind === "unlock" ? `<div class="unlock rw-head">${spriteImg(main.pet)}<div style="min-width:0"><div class="kicker">New friend</div><div class="title"><span>${esc(def.name || main.pet)}</span></div><div class="note">${esc(def.blurb || "")}</div></div></div>`
    : `<div class="unlock rw-head"><img class="rw-big" alt="" src="${rank ? C.medalPic(rank.id) : gifts0 ? C.presentPic() : C.medalPic((C.rankOf(lv) || {}).id || "none")}"><div style="min-width:0"><div class="kicker">${rank ? "New rank" : "Level up"}</div><div class="title"><span>${esc(rank ? rank.name : main.title)}</span></div><div class="note">${rank ? `Level ${lv}. Your pets can wear it now.` : gifts0 ? "I got you a present." : ""}</div></div></div>`;
  const gifts = main.kind === "unlock" ? got.filter((r) => r.id !== main.pet) : got;
  const row = gifts.length ? `<div class="rw-row">${gifts.slice(0, 4).map((r) => `<div class="rw">${rewardPic(r)}<span>${esc(r.name)}</span></div>`).join("")}</div>` : "";
  const others = all.filter((n) => n !== main && n.kind !== "unlock"), more = others.length ? `<div class="note rw-more">Also ${esc(others.slice(0, 3).map(noticeLine).join(", ").replace(/, ([^,]*)$/, " and $1"))}.</div>` : "";
  const first = got[0];
  const open = gifts0 ? { label: "Open present", cls: first ? "" : "primary", run: openPresent } : null;
  showBubble(head + row + more, [first && { label: useLabel(first), cls: "primary", run: () => useReward(first) }, open || seeAll, closeX].filter(Boolean), got.length || open ? 14000 : 7000);
}
// unwrap the next present, right here in the bubble
async function openPresent() {
  const C = window.Cosmetics, g = C.openGift(settings, (progress && progress.level) || 0); if (!g) return hideBubble();
  settings = { ...settings, ...g.save }; invoke("save_settings", { settings }).catch(() => {});
  const left = C.waiting(settings, (progress && progress.level) || 0), r = g.reward, img = window.PixelPet.render(species(), { mode: "front", phase: 1, tail: 0, eyes: "love", wear: "color:" + r.id }).toDataURL();
  currentView = "msg"; feel("win");
  showBubble(`<div class="unlock rw-head"><img class="rw-big" alt="" src="${img}"><div style="min-width:0"><div class="kicker">A new color</div><div class="title"><span>${esc(r.name)}</span></div><div class="note">It works on every pet.</div></div></div>`,
    [{ label: "Put it on", cls: "primary", run: () => useReward(r) }, left ? { label: "Next one", run: openPresent } : null, closeX].filter(Boolean), 14000);
}
async function switchPet(id) {
  const next = { ...settings, ...window.Cosmetics.bringOut(settings, id) };
  try { await invoke("save_settings", { settings: next }); } catch { settings = next; applySettings(); }
}

// ================================================================== noticing you
// Looks at you when your mouse comes close, glances toward it when it's around,
let nearCursor = false, lastTurn = 0, sfCache = 1;
async function cursorLogical() {
  if (DEMO) return null;
  // (already in logical screen points, on every display)
  try { const c = await invoke("cursor_pos"); return c ? { x: c[0], y: c[1] } : null; } catch { return null; }
}
const idleish = () => !scripted && !walking && !jumping && !falling && !dragging;
let noticeDelay = 350;
// checks quickly while your mouse is near the pet, lazily while it's far away
(function noticeLoop() { setTimeout(async () => { try { await noticeTick(); } finally { noticeLoop(); } }, noticeDelay); })();
async function noticeTick() {
  if (DEMO || document.hidden || !sprite || !place) return;
  const c = await cursorLogical();
  if (!c) return;
  {
    const t = performance.now(), m = cursorAt;
    if (!m || Math.hypot(c.x - m.x, c.y - m.y) > 4) stillSince = Date.now();
    const r1 = lastRect || petRect(), qx = r1.x + S / 2, qy = r1.y + S / 2;
    if (m && t - m.t < 1500 && Math.abs(c.y - qy) < S * 1.6 && (m.x - qx) * (c.x - qx) < 0 && Math.abs(c.x - m.x) / (t - m.t) > 1.1 && !working()) happened("mouse", 6e3); // (right past its nose, fast)
    cursorAt = { x: c.x, y: c.y, t };
  }
  {
    const r0 = lastRect || petRect();
    const far = Math.hypot(c.x - (r0.x + S / 2), c.y - (r0.y + S / 2)) > 650;
    noticeDelay = far && !hovering ? (saver ? 2500 : 1200) : (saver ? 700 : 350);
  }
  const r = lastRect || petRect();
  const px = r.x + S / 2, py = r.y + S / 2;
  // the "hovering" flag can get stuck if the window moves out from under the mouse
  if (hovering && !(c.x >= r.x && c.x <= r.x + S && c.y >= r.y && c.y <= r.y + S)) { hovering = false; applyMood(); }
  if (!idleish() || hovering) return;
  if (visit) { nearCursor = false; return; } // with a friend over it looks at the friend, not at your mouse
  const d = Math.hypot(c.x - px, c.y - py);
  const was = nearCursor;
  nearCursor = d < S * 1.7 && place.s !== "wall";
  // shy pets scoot away when you get close
  if (nearCursor && !was && !visit && prof().shy && place.s === "ground" && !napping && Math.random() < 0.6) {
    const rg = range();
    walkTo(clamp(place.x + (c.x > px ? -1 : 1) * rand(120, 220), rg.min, rg.max), () => { rest = "front"; applyMood(); scheduleBehavior(); });
    return;
  }
  if (!nearCursor && !napping && d < 520 && place.s !== "wall" && Math.abs(c.x - px) > S * 0.5 && Math.sign(c.x - px) !== facing && performance.now() - lastTurn > 1500) {
    if (!idleish()) return; // (it may have started walking meanwhile: never flip mid-walk)
    lastTurn = performance.now();
    setFacing(Math.sign(c.x - px));
  }
  if (was !== nearCursor) applyMood();
  if (nearCursor && !was && !napping && !working() && !bubbleOpen && !feeling && !posing && performance.now() - lastPerk > 20e3) { lastPerk = performance.now(); bounce("perk", 340); } // (oh, it's you!)
}
let lastPerk = -1e6;

// ---------- games (games.js): they live in the bubble, and the pet plays along
const demoMouse = { x: 0, y: 0, down: false };
if (DEMO) for (const k of ["mousemove", "mousedown", "mouseup"]) document.addEventListener(k, (e) => { demoMouse.x = e.clientX; demoMouse.y = e.clientY; demoMouse.down = !!(e.buttons & 1); }, true);
function gameCtx() {
  const id = species();
  return {
    id, name: settings.pet_name, body: bubbleBody, esc, icon: iconHtml, hide: hideBubble, feel,
    show: async (html, actions) => { currentView = "game"; clearTempMood(); await showBubble(html, actions, 180000); },
    alive: () => bubbleOpen && currentView === "game" && species() === id,
    wear: window.Cosmetics.wear(settings, "", id),
    // where your mouse is inside the bubble's window, and whether it's pressed
    cursor: async () => { if (DEMO) return demoMouse; try { const p = await invoke("pointer"); return p ? { x: p[0] - winState.x, y: p[1] - winState.y, down: p[2] } : null; } catch { return null; } },
    // every click keeps it open; walk away for a few minutes and it tidies itself up
    touch: () => { if (hideAt) { hideAt = Date.now() + 180000; hardHideAt = hideAt + 60000; } },
    again: (on) => { const b = bubbleActions.querySelector(".gagain"); if (b) b.style.visibility = on ? "" : "hidden"; },
    won: (who) => { xpEvent("play"); lastSpoke = Date.now(); gameEnd = who; },
  };
}
function clearTempMood() { clearTimeout(tempMoodTimer); tempMood = null; applyMood(); }
// Settings → Pet → Moves: "show me this one"
async function performMove(act, pose) {
  const wait = async (ok, n = 30) => { for (let i = 0; i < n && !ok(); i++) await sleep(100); return ok(); };
  if (visit) return say("I've got a friend over. Ask me after!");
  if (dragging || falling || jumping) await wait(() => !dragging && !falling && !jumping);
  if (hiddenUntil) await showAgain();
  if (scripted) { scripted = 0; await wait(() => !arena); }
  if (napping) wake(false);
  if (bubbleOpen) { closeBubbleQuiet(); await layout(); }
  stopWalking(); clearTimeout(behaveTimer);
  if (place && place.s === "wall") await jumpOffWall();
  if (place && place.s === "ledge") await hopDown();
  await wait(() => !jumping && !falling && !scripted && !arena);
  if (!(pose ? await (nearCursor = false, feelN++, (feeling = 0), clearTempMood(), holdPose(pose, 7000)) : await showOff({ act }))) say("I need to be on the ground for that one.");
  nextAct = performance.now() + 60e3; scheduleBehavior();
}
if (!DEMO) listen("play-move", (e) => performMove((e.payload || {}).act, (e.payload || {}).pose));

// ================================================================== personality: what the pet says, and why
// The pet has its own voice (voice.js). This part decides *when* it has a good
// reason to talk: the first hello of the day, coming back, a new project, an
// hour locked in on something, beating yesterday, your streak, being moved
// around... plus the odd random thought when you're not deep in work.
// It never talks over a recap you're reading, during a focus session, or while
// you're dragging it, and it waits a while between unprompted lines.
const CHAT = {
  quiet:  { gap: 45, idle: 0,  react: 0.12 },
  normal: { gap: 12, idle: 40, react: 0.35 },
  chatty: { gap: 5,  idle: 15, react: 0.65 },
};
const chat = () => CHAT[settings.chattiness] || CHAT.normal;
// Lines that assume you're making something. They must never fire while you're
// watching a movie, listening to music, playing a game or reading.
const WORK_ONLY = new Set([
  "enter_editing", "enter_music", "enter_design", "enter_coding", "enter_writing", "enter_office", "enter_learning",
  "enter_gamedev", "enter_gamedev_project",
  "milestone", "milestone_long",
]);
// "working" = deep in it right now, or was in the last few minutes (a quick
// look at the browser mid-task still counts), or in a focus session
let lastDeepAt = 0;
const working = () => !!focusEnd || DEEP.includes(activity.category) || Date.now() - lastDeepAt < 5 * 60e3;
const species = () => window.PixelPet.resolve(settings.species);
let lastSpoke = 0;

// a tiny per-day memory, so it doesn't repeat itself after a restart
const todayKey = () => new Date().toLocaleDateString("en-CA");
function loadMem() {
  try { const m = JSON.parse(localStorage.getItem("dp-mem") || "{}"); if (m.date === todayKey()) return m; } catch {}
  return { date: todayKey(), done: {}, pets: 0 };
}
let mem = loadMem();
function memNow() { if (mem.date !== todayKey()) mem = loadMem(); return mem; }
function saveMem() { try { localStorage.setItem("dp-mem", JSON.stringify(mem)); } catch {} }
const doneToday = (k) => !!memNow().done[k];
function markToday(k) { memNow().done[k] = 1; saveMem(); }

// ---------- our life together
// A little diary of your time together, kept on this computer: when you met,
// how many days you've hung out, which anniversaries it already celebrated.
// It's what lets the pet say things only *your* pet would say.
function lifeMem() {
  try { const m = JSON.parse(localStorage.getItem("dp-life") || "null"); if (m && m.first) return m; } catch {}
  return { first: todayKey(), days: 0, last: "", said: {} };
}
let life = null;
function saveLife() { try { localStorage.setItem("dp-life", JSON.stringify(life)); } catch {} }
function daysTogether() {
  if (!life) life = lifeMem();
  const k = todayKey();
  if (life.last !== k) { life.last = k; life.days = (life.days || 0) + 1; saveLife(); }
  return life.days;
}
// how close you two are: 0 = just met, 1 = buddies, 2 = pals, 3 = best friends
function bondTier() {
  const b = bondOf(species());
  const l = b ? b.level : 0;
  return l >= 6 ? 3 : l >= 4 ? 2 : l >= 2 ? 1 : 0;
}
// something heartfelt in this pet's own words, once you're close
function sayClose(mood = "love") {
  const t = window.Voice.close(species());
  if (!t) return false;
  setTempMood(mood, 3000);
  feel("love");
  say(t);
  return true;
}
const ANNIVERSARIES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 730, 1000];
function checkAnniversary() {
  const n = daysTogether();
  if (!ANNIVERSARIES.includes(n) || (life.said && life.said["anniv" + n])) return false;
  if (!speak("anniv", { n }, { priority: "high", mood: "love", moodMs: 4000 })) return false;
  feel("love");
  life.said = { ...(life.said || {}), ["anniv" + n]: 1 };
  saveLife();
  return true;
}
// "yesterday was all Pong": picks up where you left off
async function recallYesterday() {
  if (DEMO || doneToday("yday")) return;
  try {
    const [d1, d2] = await Promise.all([invoke("get_recap", { days: 1 }), invoke("get_recap", { days: 2 })]);
    const todaySecs = {};
    for (const p of d1.by_project || []) todaySecs[p.name + "|" + p.app] = p.seconds;
    const yday = (d2.by_project || [])
      .map((p) => ({ ...p, seconds: p.seconds - (todaySecs[p.name + "|" + p.app] || 0) }))
      .filter((p) => p.seconds >= 30 * 60 && DEEP.includes(p.category))
      .sort((a, b) => b.seconds - a.seconds)[0];
    const shipped = Math.max(0, (d2.events || []).length - (d1.events || []).length);
    if (shipped >= 1 && Math.random() < 0.5) speakToday("yday", "yday_ship", { n: shipped, s: shipped > 1 ? "s" : "" }, { mood: "happy" });
    else if (yday) speakToday("yday", "yday", { project: yday.name, t: fmt(yday.seconds) }, { mood: "happy" });
  } catch {}
}

// priority: "high" (welcome back, breaks, late night) · "normal" (things you did)
//           "low" (random thoughts, facts) · "react" (being moved around)
// A friend next to you only says a handful of things an hour. Everything the pet
// says on its own (not answers to you clicking it) comes out of this budget.
const BUDGET = { quiet: 2, normal: 5, chatty: 10 };
let spokenAt = [];
function overBudget() {
  const now = Date.now();
  spokenAt = spokenAt.filter((t) => now - t < 3600e3);
  return spokenAt.length >= (BUDGET[settings.chattiness] || BUDGET.normal);
}
function canSpeak(priority) {
  if (!sprite || !place || dragging || falling || jumping || bubbleOpen || visit || scripted) return false;
  if (inCall()) return false; // you're on a call: not a peep
  if (activity.state !== "awake" && priority !== "high") return false;
  if (priority !== "high" && overBudget()) return false;
  if (focusEnd && priority !== "high") return false;
  if (napping && (priority === "low" || priority === "normal")) return false;
  const since = (Date.now() - lastSpoke) / 60e3;
  if (priority === "high") return since > 0.3;
  if (priority === "react") return since > 1.5;
  if (priority === "low" && DEEP.includes(activity.category)) return false; // you're busy, shh
  return since > chat().gap;
}
function speak(key, vars = {}, opts = {}) {
  const priority = opts.priority || "normal";
  if (WORK_ONLY.has(key) && !isWork()) return false; // never assume work during leisure
  if (!canSpeak(priority)) return false;
  // a real pet doesn't narrate everything: small stuff sometimes just gets a look
  if ((priority === "low" || priority === "react") && !opts.mustSay && Math.random() < 0.3) {
    lastSpoke = Date.now() - 30e3;
    nonVerbal(opts.mood);
    return true;
  }
  const text = window.Voice.line(species(), key, vars);
  if (!text) return false;
  if (opts.mood) setTempMood(opts.mood, opts.moodMs || 2500);
  if (priority !== "high") spokenAt.push(Date.now());
  say(text);
  return true;
}
// a reaction without words: something small, its own way
function nonVerbal(mood) {
  rest = "front"; applyMood();
  if (mood && mood !== "celebrate") setTempMood(mood, 1600);
  if (Math.random() < 0.2 && ["music", "listening"].includes(activity.category)) particle("note", 0);
  feel(mood === "celebrate" ? "win" : mood === "love" ? "love" : "small");
}
function speakToday(dayKey, key, vars, opts) {
  if (doneToday(dayKey)) return false;
  const ok = speak(key, vars, opts);
  if (ok) markToday(dayKey);
  return ok;
}
// little one-liners when things happen to the pet (dropped, window moved...)
function react(key, chance = 1) {
  if (Math.random() < chat().react * chance) speak(key, {}, { priority: "react" });
}

// ---------- following your work
let sess = { key: "", label: "", cat: "", start: 0, said: 0 }; // one unbroken stretch on a project/app
let lastEnter = {}, prevCat = "", nonWorkSince = 0;
let todayTotal = 0, yesterdayTotal = 0, todayWork = 0, yesterdayWork = 0, todayTop = null, lastRecapAt = 0, totalsDay = "", todayExports = 0;

function reactToActivity() {
  const now = Date.now();
  if (activity.state !== "awake") { sess.key = ""; nonWorkSince = 0; return; }
  // first hello of the day
  if (!doneToday("hello")) setTimeout(sayHello, rand(2500, 9000));

  // `scene` drives behaviour (work vs rest); `cat` is still the real category,
  // which is what work lines, milestones and "loves editing" need.
  const scene = sceneOf();
  const cat = activity.category;
  const media = activity.media || null;
  const label = (media && media.title) || activity.project || activity.app;
  if (label && label !== sess.key) {
    // leaving a long stretch of real work: maybe say something about it in a bit
    const secs = (now - sess.start) / 1000;
    if (sess.key && DEEP.includes(sess.cat) && secs >= 45 * 60 && realProject(sess.label) && !DEEP.includes(cat)) wrapUp = { label: sess.label, secs, at: now };
    sess = { key: label, label, cat, start: now, said: 0 };
  }

  if (scene !== prevCat) {
    if (lastEnter[scene] == null || now - lastEnter[scene] > 2 * 3600e3) {
      // say something that actually matches what you opened
      const app = activity.app || "";
      let key = scene === "work" ? "enter_" + cat : "enter_" + scene;
      // movie / episode / clip / stream / video all get their own hello
      if (scene === "watching" && media && media.kind && window.Voice.has("enter_" + media.kind, species())) key = "enter_" + media.kind;
      if (cat === "coding" && /godot|unity|unreal|gamemaker|defold|rpg maker/i.test(app)) key = activity.project ? "enter_gamedev_project" : "enter_gamedev";
      const loved = window.Voice.loves(species());
      const fav = (loved === cat || loved === scene) && app;
      if (fav && Math.random() < 0.7 && speak("loves", { app }, { mood: "love" })) { lastEnter[scene] = now; feel("love"); }
      else if ((app || media) && window.Voice.has(key, species()) && Math.random() < 0.6 && speak(key, { app, project: activity.project, title: media && media.title }, { mood: "happy" })) lastEnter[scene] = now;
    }
    nonWorkSince = ["browsing", "chatting", "other"].includes(scene) ? now : 0;
  }
  prevCat = scene;
}

// ================================================================== noticing your screen
// Little real moments from what's in front of you: the file you're in, saving
// after a long time, a call starting, the song changing, wrapping up a long
// session. A friend sitting next to you would notice all of these and mention
// only a few, so each has its own cooldown, the hourly budget applies, and a
// lot of them get a look or a hop instead of words. Nothing here is stored.
let callSeenAt = 0, callStart = 0;
function inCall() { return settings.quiet_in_calls !== false && Date.now() - callSeenAt < 8 * 60e3; }
let editedSince = {}, fileMins = {}, lastSongAt = 0, wrapUp = null, beforeAway = "";
let watchStart = 0, watchSaid = 0;
const cooled = (k, ms) => { const m = memNow(); m.cool = m.cool || {}; if (Date.now() - (m.cool[k] || 0) < ms) return false; return true; };
const cool = (k) => { const m = memNow(); m.cool = m.cool || {}; m.cool[k] = Date.now(); saveMem(); };
function shortSong(song) {
  const s = String(song || "");
  const t = s.includes(" • ") ? s.split(" • ")[0] : s.includes(" - ") ? s.split(" - ").slice(1).join(" - ") : s;
  return t.trim().slice(0, 32);
}
// the name a player gives, the way you'd say it: no "(feat. …)", no "- 2011 Remaster"
function songName(song) {
  const t = String(song || "").replace(/\s*[([](?:feat|ft|with|prod|remaster|\d{4} remaster|official|explicit|deluxe|bonus)[^)\]]*[)\]]/gi, "").replace(/\s+-\s+(?:.*\b(?:remaster(?:ed)?|version|edit|mix|live|mono|stereo|single)\b.*)$/i, "").replace(/\.(mp3|wav|flac|m4a|aiff?|ogg)$/i, "").replace(/_+/g, " ").trim();
  if (t.length <= 40) return t;
  const cut = t.slice(0, 38); return cut.slice(0, Math.max(20, cut.lastIndexOf(" "))).trim() + "…";
}
// a new song: always at least a bop, sometimes a word about it. It knows when it's one you keep
// coming back to (only until it's closed: songs are never written down).
const songPlays = new Map();
let songTimer = null;
function heardSong(prev, cur, now) {
  const name = cur.music ? songName(cur.song) : shortSong(cur.song), artist = String(cur.artist || "").split(/,| feat\.? /i)[0].trim(), key = (name + "|" + artist).toLowerCase();
  clearTimeout(songTimer);
  if (!name) return;
  // skipping through a playlist isn't listening: give it a few seconds first
  songTimer = setTimeout(() => {
    if (activity.song !== cur.song || activity.state !== "awake") return;
    const last = songPlays.get(key) || { n: 0, at: 0 }, paused = now - last.at < 90e3;
    if (!paused) last.n++;
    last.at = Date.now(); songPlays.set(key, last);
    if (songPlays.size > 200) songPlays.delete(songPlays.keys().next().value);
    if (!window.__always && (paused || Date.now() - lastSongAt < 90e3)) return;
    lastSongAt = Date.now();
    // names that long don't fit in a sentence
    const vars = { song: name, artist: artist.length <= 28 ? artist : "" }, again = last.n >= 3 && last.n % 2 === 1;
    if ((window.__always || (cooled("song", 20 * 60e3) && Math.random() < (again ? 0.75 : 0.45))) && speak(again ? "song_again" : "song", vars, { mood: "music" })) { cool("song"); particle("note", 200); }
    else if (due("music") && !working()) happened("music"); else if (!bubbleOpen && !visit) { feel("small"); particle("note", 200); }
  }, 7000);
}
function noticeScreen(prev, cur) {
  const now = Date.now();
  if (cur.state !== "awake") return;
  // a call: go quiet and sit down, out of the way
  if (cur.call) {
    if (!inCall()) {
      callStart = now;
      stopWalking();
      if (bubbleOpen && currentView === "msg") hideBubble();
      if (visit) visit.aborted = "busy";
      rest = "sit"; applyMood();
    }
    callSeenAt = now;
    return;
  }
  // watching something: a new episode, a new movie, or a pause
  if (cur.scene === "watching") {
    const m = cur.media || {}, pm = prev.media || {};
    if (m.kind === "episode" && pm.kind === "episode" && m.show && m.show === pm.show && m.episode > pm.episode && cooled("watch_next", 20 * 60e3)) {
      if (Math.random() < 0.55 && speak("watch_next", { n: m.episode }, { priority: "low", mood: "happy" })) cool("watch_next");
      else { feel("small"); cool("watch_next"); }
    } else if (m.title && pm.title && m.title !== pm.title && cooled("watch_new", 20 * 60e3)) {
      if (Math.random() < 0.45 && speak("watch_new", { title: m.title }, { priority: "low", mood: "happy" })) cool("watch_new");
    } else if (prev.playing && !cur.playing && cooled("watch_pause", 30 * 60e3)) {
      if (speak("watch_pause", {}, { priority: "low" })) cool("watch_pause");
    }
  }
  // saving: notice a save after a long stretch of unsaved changes
  if (cur.file) {
    if (cur.edited && !editedSince[cur.file]) editedSince[cur.file] = now;
    if (!cur.edited && editedSince[cur.file]) {
      const mins = (now - editedSince[cur.file]) / 60e3;
      delete editedSince[cur.file];
      if (mins >= 10) happened("saved", 15e3);
      if (mins >= 25 && cooled("saved", 3 * 3600e3) && Math.random() < 0.6 && speak("saved_long", { file: cur.file }, { mood: "happy" })) cool("saved");
    }
  }
  if (cur.song && cur.song !== prev.song) heardSong(prev, cur, now);
}
// checked once a minute: things that take time to notice
function noticeOverTime() {
  const now = Date.now();
  // the call's over
  if (callStart && !inCall()) {
    const span = callSeenAt - callStart;
    callStart = 0;
    rest = "front"; applyMood();
    if (span > 12 * 60e3 && Math.random() < 0.45) speak("after_call", {}, { mood: "happy" });
    return;
  }
  if (inCall() || activity.state !== "awake") return;
  // a long movie / binge: one gentle note, not a running commentary
  if (sceneOf() === "watching") {
    if (!watchStart) watchStart = now;
    const mins = (now - watchStart) / 60e3;
    for (const m of [180, 120, 60]) {
      if (mins >= m && watchSaid < m) {
        if (speak("watch_long", { t: fmt(m * 60) }, { priority: "low", mood: "happy" })) watchSaid = m;
        break;
      }
    }
  } else {
    watchStart = 0;
    watchSaid = 0;
  }
  const f = activity.file;
  if (f) {
    // a long time without saving
    if (activity.edited && editedSince[f] && now - editedSince[f] > 50 * 60e3 && !doneToday("unsaved:" + f)) {
      if (speak("unsaved", { file: f })) markToday("unsaved:" + f);
      return;
    }
    // a long time in one file
    fileMins[f] = (fileMins[f] || 0) + 1;
    if (fileMins[f] === 60 && !doneToday("file:" + f) && Math.random() < 0.6) { if (speak("file_long", { file: f }, { mood: "happy" })) markToday("file:" + f); return; }
  }
  // wrapping up a long session (you've moved on to something else for a while)
  if (wrapUp && DEEP.includes(activity.category)) wrapUp = null; // still at it
  if (wrapUp && now - wrapUp.at > 8 * 60e3) {
    const w = wrapUp; wrapUp = null;
    if (Math.random() < 0.6) speak("session_done", { project: w.label, t: fmt(w.secs) }, { mood: "happy" });
  }
}

function sayHello() {
  if (doneToday("hello") || !canSpeak("high")) return;
  speakToday("hello", "hello", {}, { priority: "high", mood: "happy" });
  // then, spread out a bit: an anniversary, your streak, what you did yesterday
  setTimeout(() => {
    if (checkAnniversary()) return;
    if (progress && progress.streak >= 2 && Math.random() < 0.7) speakToday("streak", "streak", { n: progress.streak }, { priority: "high", mood: "celebrate" });
  }, rand(20e3, 70e3));
  if (Math.random() < 0.75) setTimeout(recallYesterday, rand(90e3, 300e3));
}

async function refreshTotals() {
  if (DEMO) return;
  const day = new Date().toDateString();
  try {
    const [d1, d2] = await Promise.all([invoke("get_recap", { days: 1 }), invoke("get_recap", { days: 2 })]);
    const workSecs = (r) => (r.by_category || []).filter((c) => DEEP.includes(c.name)).reduce((a, c) => a + c.seconds, 0);
    todayTotal = d1.total_seconds;
    yesterdayTotal = Math.max(0, d2.total_seconds - d1.total_seconds);
    todayWork = workSecs(d1);
    yesterdayWork = Math.max(0, workSecs(d2) - todayWork);
    todayTop = (d1.by_project || []).find((p) => p.seconds >= 20 * 60 && DEEP.includes(p.category)) || null;
    todayExports = (d1.events || []).length;
    lastRecapAt = Date.now(); totalsDay = day;
  } catch {}
}

async function factLine() {
  const opts = [];
  try {
    const w = await invoke("get_recap", { days: 7 });
    const wTop = (w.by_project || []).find((p) => p.seconds >= 45 * 60);
    if (wTop) opts.push(["fact_week_top", { project: wTop.name, t: fmt(wTop.seconds) }]);
    const ex = (w.events || []).length;
    if (ex >= 2) opts.push(["fact_exports", { n: ex }]);
    if (w.active_days >= 3) opts.push(["fact_days", { n: w.active_days }]);
  } catch {}
  if (todayTop) opts.push(["fact_today_top", { project: todayTop.name, t: fmt(todayTop.seconds) }]);
  if (progress) {
    const left = progress.need - progress.into;
    if (left <= 45) opts.push(["level_close", { n: left, lv: progress.level + 1 }]);
    const next = (progress.pets || []).filter((p) => !p.unlocked).map((p) => +((p.how || "").match(/level (\d+)/i) || [])[1]).filter(Boolean).sort((a, b) => a - b)[0];
    if (next) opts.push(["pet_tease", { lv: next }]);
  }
  return opts.length ? pick(opts) : null;
}

function timeOfWeekKey() {
  const d = new Date(), wd = d.getDay(), h = d.getHours();
  const k = wd === 1 && h < 14 ? "monday" : wd === 5 && h >= 12 ? "friday" : wd === 0 || wd === 6 ? "weekend" : h < 10 ? "morning" : h >= 19 ? "evening" : null;
  return k && !doneToday("tow-" + k) ? k : null;
}

let nextIdle = Date.now() + 6 * 60e3, lastNight = 0;
async function chatterTick() {
  if (DEMO || !sprite || !place) return;
  const now = Date.now();
  if (now - lastRecapAt > 10 * 60e3 || totalsDay !== new Date().toDateString()) await refreshTotals(); // (a new day starts from nothing)
  noticeOverTime();

  // it's really late
  const h = new Date().getHours();
  if (activity.state === "awake" && h >= 1 && h < 5 && now - lastNight > 3 * 3600e3) {
    const clock = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const key = sceneOf() === "watching" && Math.random() < 0.6 ? "watch_late" : "late";
    if (speak(key, { clock }, { priority: "high", mood: "tired", moodMs: 8000 })) lastNight = now;
    return;
  }
  if (activity.state !== "awake") return;

  // an unbroken hour (or two, or three) on the same thing
  if (sess.key && (DEEP.includes(sess.cat) || activity.project)) {
    const mins = (now - sess.start) / 60e3;
    for (const m of [180, 120, 60]) {
      if (mins >= m && sess.said < m) {
        if (speak(m >= 120 ? "milestone_long" : "milestone", { project: sess.label, t: fmt(m * 60) }, { mood: "happy" })) sess.said = m;
        break;
      }
    }
  }
  // big days
  for (const hrs of [8, 6, 4, 2]) {
    if (todayWork >= hrs * 3600 && !doneToday("hours" + hrs)) {
      if (speak("day_hours", { n: hrs }, { mood: "celebrate" })) for (const x of [2, 4, 6, 8]) if (x <= hrs) markToday("hours" + x);
      break;
    }
  }
  if (yesterdayWork >= 3600 && todayWork > yesterdayWork) speakToday("beat", "beat_yesterday", { t: fmt(yesterdayWork) }, { mood: "happy" });
  // drifted off to the browser after working on something
  if (nonWorkSince && now - nonWorkSince > 25 * 60e3 && todayTop && settings.chattiness === "chatty" && Math.random() < 0.5)
    speakToday("drift", "drift", { project: todayTop.name }, { priority: "low" });
  // hasn't been petted all day
  if ((memNow().pets || 0) === 0 && todayWork >= 3 * 3600) speakToday("nopets", "no_pets", {}, { priority: "low", mood: "love" });

  // a random thought now and then — but not over a movie, a show or a book
  const quietScene = ["watching", "listening", "reading"].includes(sceneOf());
  const idleMin = chat().idle;
  if (idleMin && !quietScene && now >= nextIdle && canSpeak("low")) {
    nextIdle = now + idleMin * rand(0.7, 1.5) * 60e3;
    const r = Math.random();
    const sea = settings.seasonal !== false ? window.Cosmetics.seasonInfo() : null;
    if (sea && !doneToday("season") && r < 0.35) { if (speak("season_" + sea.line, {}, { priority: "low", mood: "happy" })) markToday("season"); return; }
    const tow = timeOfWeekKey();
    if (tow && r < 0.25) { if (speak(tow, {}, { priority: "low" })) markToday("tow-" + tow); return; }
    if (r < 0.6) { const f = await factLine(); if (f && speak(f[0], f[1], { priority: "low" })) return; }
    // the closer you are, the more it says what it actually feels
    const tier = bondTier();
    if (tier >= 2 && Math.random() < 0.15 + tier * 0.05) { sayClose(); return; }
    if (tier === 0 && Math.random() < 0.3 && speak("newbie", {}, { priority: "low" })) return;
    speak("idle", {}, { priority: "low", mood: Math.random() < 0.5 ? "happy" : null });
  }
}
setInterval(chatterTick, 60e3);
setTimeout(chatterTick, 20e3);


// ================================================================== visitors: friends drop by
// Every so often one of your other pets comes to hang out. It lives in its own
// tiny window (visitor.html) that this pet directs like a puppet: it walks in from
// the edge of the screen (or pops in with a poof on the Dock), they greet each
// other, chat about your day and their own stuff, maybe race, nap or dance
// together, then it waves and heads home. Pets who visit a lot become besties.
let visit = null, visitAborted = false;
const vEmit = (p) => { if (!DEMO) T.event.emit("visitor-cmd", p).catch(() => {}); };
const vWaiters = new Map();
if (!DEMO) listen("visitor-evt", (e) => {
  const p = e.payload || {};
  if (p.evt === "poked" && visit) visitPoked(false);
  // you picked up the friend: your pet's startled, then relieved when it's back
  if (p.evt === "grabbed" && visit) { scripted = 0; setTempMood("surprised", 2500); particle("bang", 0); }
  if (p.evt === "dropped" && visit) { guestLanded(p.x); feel("small"); }
  const k = p.evt + (p.id ? ":" + p.id : "");
  const r = vWaiters.get(k);
  if (r) { vWaiters.delete(k); r(p); }
});
const vWait = (key, ms) => new Promise((res) => {
  const t = setTimeout(() => { vWaiters.delete(key); res(null); }, ms);
  vWaiters.set(key, (p) => { clearTimeout(t); res(p || true); });
});
function pickFriend() {
  const pool = Object.keys(window.PETS).filter((id) => id !== species() && petUnlocked(id));
  return pool.length ? window.Friends.choose(species(), pool) : null;
}
const petName = (id) => window.Cosmetics.nameOf(settings, id);

// where the friend stands and how it arrives
function surfaceLimits() {
  if (place.s === "ground" && place.lvl === "dock" && dock) return [dock.x + BODY(), dock.x + dock.w - BODY()];
  if (place.s === "ground" && dock) {
    return place.x < dock.x ? [area.x0 + S / 2, dock.x - BODY() - 6] : [dock.x + dock.w + BODY() + 6, area.x1 - S / 2];
  }
  return [area.x0 + S / 2, area.x1 - S / 2];
}
function planVisit() {
  const gap = S * 1.05;
  const [lo, hi] = surfaceLimits();
  const hx = place.s === "ground" ? place.x : place.x + S / 2;
  const feet = place.s === "ground" ? feetY(place.lvl) : place.y + S;
  // on the floor: walk in from the nearest edge of the screen (never across the Dock)
  if (place.s === "ground" && place.lvl === "floor") {
    const side = dock ? (place.x < dock.x ? -1 : 1) : (hx < (area.x0 + area.x1) / 2 ? -1 : 1);
    const vx = hx + side * gap;
    if (vx >= lo && vx <= hi) return { arrive: "walk", side, vx, hx, feet, startX: side < 0 ? area.x0 - S * 0.6 : area.x1 + S * 0.6, lo, hi };
  }
  // otherwise pop in right next to you
  for (const side of [facing, -facing]) {
    const vx = hx + side * gap;
    if (vx >= lo && vx <= hi) return { arrive: "poof", side, vx, hx, feet, lo, hi };
  }
  return null;
}

const readMs = (t) => clamp(1700 + Array.from(String(t)).length * 62, 2300, 7000);
const hostLine = (k, vars = {}) => window.Voice.line(species(), k, { me: settings.pet_name, other: visit.name, keepCase: true, ...vars });
const guestLine = (k, vars = {}) => window.Voice.line(visit.id, k, { me: visit.name, other: settings.pet_name, keepCase: true, ...vars });
// a friend sitting with you should react to the movie / song / app, not assume work
async function watchTogetherLine() {
  const m = activity.media || {};
  const title = m.title || (m.kind === "episode" ? "a show" : "a movie");
  if (activity.state === "awake" && sceneOf() === "watching") {
    await guestSay(guestLine("watch_media", { title }));
    await hostSay(hostLine("watch_media_back"));
  } else if (activity.state === "awake" && sceneOf() === "listening") {
    await guestSay(guestLine("watch_music", { app: activity.app || "music" }));
    await hostSay(hostLine("watch_music_back"));
  } else if (activity.state === "awake" && activity.category !== "other" && activity.app) {
    await guestSay(guestLine("watch_app", { app: activity.app }));
    await hostSay(hostLine("watch_app_back"));
  } else {
    await guestSay(guestLine("watch_quiet"));
    await hostSay(hostLine("watch_quiet_back"));
  }
}
// the characters talk with their hands: which gesture depends on what's being said
function talkAct(id, t) {
  if (!window.Moves.isPerson(id) || Math.random() < 0.3) return null;
  return "talk." + (/^(…|um|sorry)|secret|don't laugh/i.test(t) ? "shy" : /!/.test(t) ? pick(["wow", "wow", "tell"]) : /\?/.test(t) ? "ask" : /^(yes|yeah|sure|okay|same|deal|nice|good|true)\b/i.test(t) ? "nod" : /^(no|never|whatever|sure you)\b|not that/i.test(t) ? "meh" : pick(["tell", "tell", "nod", "meh"]));
}
async function hostSay(text, ms) {
  await regroup();
  if (!text || !visit || visit.aborted) return;
  vEmit({ cmd: "hush" });
  vEmit({ cmd: "pose", mode: visit.sitting ? "sit" : "stand", facing: -visit.side });
  say(text, (ms || readMs(text)) + 300, [], { who: settings.pet_name });
  const g = talkAct(species(), text); if (g && !visit.sitting) actOut(g);
  await sleep(ms || readMs(text));
}
async function guestSay(text, ms) {
  await regroup();
  if (!text || !visit || visit.aborted) return;
  if (bubbleOpen && currentView === "msg") { closeBubbleQuiet(); layout(); }
  setFacing(visit.side);
  if (!visit.sitting) vEmit({ cmd: "pose", mode: "stand", facing: -visit.side }); // (they talk to each other, not to you)
  vEmit({ cmd: "say", text, who: visit.name, ms: (ms || readMs(text)) + 300, act: visit.sitting ? null : talkAct(visit.id, text) });
  await sleep(ms || readMs(text));
  if (visit && !visit.sitting) vEmit({ cmd: "pose", mode: "stand", facing: -visit.side });
}
// the friend speaks in its own voice; plain sentences get its accent
const asHost = (t) => window.Voice.flavor(species(), t, { keepCase: true });
const asGuest = (t) => window.Voice.flavor(visit.id, t, { keepCase: true });
const guestProf = () => MOVE[window.Voice.voiceOf(visit.id)] || MOVE.sassy;

function visitPoked(onHost) {
  if (!visit || visit.aborted || visit.poked) return;
  visit.poked = true;
  setTimeout(() => visit && (visit.poked = false), 6000);
  if (onHost) { feel("love"); xpEvent("pet"); }
  else { vEmit({ cmd: "say", text: guestLine("v_poked"), who: visit.name, ms: 2600 }); }
}

let inviting = false; // (one friend at a time: a second invite while the first is on its way does nothing)
async function startVisit(invited) {
  if (inviting || visit) return false;
  inviting = true;
  try { return await beginVisit(invited); } finally { inviting = false; }
}
async function beginVisit(invited) {
  const no = (why) => { invoke("debug_log", { text: "no visit: " + why }).catch(() => {}); return false; }; // (says why, in debug runs)
  if (ducked || hiddenUntil) return no("hidden");
  if (invited && activity.state !== "awake") { activity.state = "awake"; if (napping) wake(); applyMood(); } // (you clicked it, so you're here, even if it hasn't noticed yet)
  if (!DEMO && (await checkFullscreen())) return no("full screen");
  if (visit || scripted || DEMO || !place || dragging || falling || jumping || focusEnd || activity.state !== "awake") return no(JSON.stringify({ visit: !!visit, scripted, place: !!place, dragging, falling, jumping, focusEnd, state: activity.state }));
  if (bubbleOpen) { if (currentView !== "msg") return no("popup " + currentView); closeBubbleQuiet(); await layout(); }
  stopWalking();
  if (napping) wake();
  if (place.s === "wall") await jumpOffWall();
  if (place.s === "ledge") await hopDown();
  if (!place || (place.s !== "ground" && place.s !== "free")) return no("place " + (place && place.s));
  if (misplaced()) { clampPlace(); await layout(); }
  // you asked for company: run there, so you're not left waiting (slow pets still trot)
  const pace = (t, stroll) => (invited ? hostMult(clamp(Math.abs(t - place.x) / 2.4, 170, 340) * clamp(prof().speed, 0.8, 1.25)) : stroll);
  // on the Dock? hop down to the floor first, so the friend can walk in from the edge
  if (place.s === "ground" && place.lvl === "dock" && dock) {
    const left = place.x - dock.x < dock.x + dock.w - place.x;
    const t = left ? dock.x - BODY() - 12 : dock.x + dock.w + BODY() + 12;
    if (t > area.x0 + S / 2 && t < area.x1 - S / 2) await walkHost(t, pace(t, 1.4));
  }
  const id = pickFriend();
  let plan = id && planVisit();
  // too close to the edge for a friend to walk in? scoot over a bit first
  if (plan && plan.arrive === "poof" && place && place.s === "ground" && place.lvl === "floor") {
    const [lo, hi] = surfaceLimits();
    const toward = dock ? (place.x < dock.x ? -1 : 1) : (place.x < (area.x0 + area.x1) / 2 ? -1 : 1);
    const t = toward < 0 ? lo + S * 1.25 : hi - S * 1.25;
    if (t >= lo && t <= hi && Math.abs(t - place.x) < 400) {
      await walkHost(t, pace(t, 1.3));
      const again = planVisit();
      if (again) plan = again;
    }
  }
  if (!plan) return no("no room " + JSON.stringify({ id, place, dock, lim: surfaceLimits() }));
  window.Friends.migrate(species());
  visit = { id, me: species(), name: petName(id), ...plan, aborted: false, act: null, long: invited ? Math.random() < 0.6 : Math.random() < 0.35 };
  let ok = true;
  try { await runVisit(); }
  catch (e) { // (whatever went wrong, the friend still leaves in a puff instead of blinking out)
    ok = false; console.error("visit", e); invoke("debug_log", { text: "visit failed: " + (e && e.stack || e) }).catch(() => {});
    if (visit && visit.greeted) { const gone = vWait("gone", 1500); vEmit({ cmd: "hush" }); vEmit({ cmd: "poof" }); await gone; }
  }
  finally {
    vWaiters.clear();
    visit = null;
    scripted = 0;
    rest = "front";
    applyMood();
    if (stageDone()) await closeArena(); // (in your hand or in the air: once it's down)
    if (!DEMO) { if (visitCloseAt) clearTimeout(visitCloseAt); visitCloseAt = setTimeout(() => { visitCloseAt = 0; if (!visit) invoke("visitor_close").catch(() => {}); }, 300); } // (taking a window down is work: not in the middle of my own)
    scheduleBehavior(8000);
  }
  return ok;
}

let visitCloseAt = 0;
async function runVisit() {
  const v = visit;
  setFacing(v.side);
  rest = "stand";
  applyMood();
  const startX = v.arrive === "walk" ? v.startX : v.vx;
  await openArena();
  const ready = vWait("ready", 6000);
  // (the window itself always opens on this screen; walking in, the friend slides into view)
  await invoke("visitor_open", { x: clamp(startX - S / 2, area.x0, area.x1 - S), y: v.feet - S, size: S });
  if (!(await ready)) throw new Error("visitor window didn't load");
  applyCaptureHidden(); // the friend stays out of captures too
  const shown = vWait("shown", 5000);
  vEmit({
    cmd: "init", species: v.id, S, x: startX, feet: v.feet, facing: -v.side, poof: v.arrive === "poof",
    area: { x0: area.x0, x1: area.x1, y0: area.y0 }, stage: arena, bubbleShift: v.side * S * 0.55,
    theme: settings.theme === "light" || settings.theme === "dark" ? settings.theme : null,
    hat: "", wear: window.Cosmetics.wear(settings, "", v.id), // the friend shows up in its own outfit
  });
  if (!(await shown)) throw new Error("the friend never showed up"); // (never chat with nobody)
  setTempMood("surprised", 1100); // who's that?
  if (v.arrive === "walk") {
    const o = { scene: "enter", seed: Math.floor(Math.random() * 1e9), S, lo: v.lo, hi: v.hi, floor: v.feet, b: { id: v.id, x: v.startX }, home: { a: place.x, b: v.vx } };
    const arrived = vWait("arrived:in", 25000);
    vEmit({ cmd: "chase", o, t0: Date.now() + 350, id: "in" });
    await arrived;
  }
  if (v.aborted) return leave();
  await sleep(rand(200, 900));
  await greet();
  v.greeted = true;
  if (v.aborted) return leave();
  // sometimes it's just a quick hello on the way past
  if (!v.firstTime && Math.random() < 0.12) { v.quick = true; await beat(); await guestSay(guestLine("v_quick")); return leave(); }
  // do something first and talk after, or the other way round, or just talk
  if (Math.random() < 0.25) {
    v.act = pickActivity(v.mem || {});
    await beat();
    await doActivity();
    v.didAct = true;
    v.act0 = v.act;
  }
  await talk();
  if (!v.didAct && !v.aborted) {
    if (!v.act && Math.random() < 0.8) v.act = pickActivity(v.mem || {});
    if (v.act) { await beat(); await doActivity(); }
  }
  if (v.act0 && !v.act) v.act = v.act0;
  // some visits turn into a proper hangout: chilling side by side, wandering
  // around together, more activities, a bit more talk, for a few minutes
  if (v.long) await hangOut();
  await leave();
}

async function visitTopics() {
  const v = visit, out = [];
  await refreshTotals();
  await refreshProgress();
  const h = new Date().getHours();
  if (h >= 23 || h < 5) out.push({ id: "late", a: ["It's really late…", "Is it just me or is it super late?", "They're still up?"], b: ["Should we tell them to go to bed?", "Someone has to say it.", "Sleep is important, you know."], c: ["Go to bed!", "Bedtime!", "Sleep soon, okay?"], act: "stare", w: 6 });
  if (todayExports) out.push({ id: "finished", a: [`You finished ${todayExports > 1 ? todayExports + " things" : "something"} today!`, `${todayExports > 1 ? todayExports + " things" : "Something"} finished today. Big day.`], b: ["No way! Party time!", "So proud of you.", "Look at you go.", "That deserves a dance."], act: "dance", w: 5 });
  if (todayTop) out.push({ id: "top", a: [`They spent ${fmt(todayTop.seconds)} on ${todayTop.name} today.`, `${todayTop.name} got ${fmt(todayTop.seconds)} today.`, `Big ${todayTop.name} day. ${fmt(todayTop.seconds)}.`], b: ["Wow. Respect.", "That's dedication.", "Someone get them a snack.", "Are they taking breaks?", "It's going to be so good."], w: 4 });
  else if (todayTotal > 0 && todayTotal < 1800) out.push({ id: "easy", a: ["They're taking it easy today.", "Quiet day today.", "Slow day, huh?"], b: ["Good. Rest days matter.", "Everyone needs those.", "Recharging. Smart."], w: 1 });
  if (progress && progress.streak >= 3) out.push({ id: "streak", a: [`We're on a ${progress.streak}-day streak!`, `${progress.streak} days in a row now.`], b: ["Unstoppable.", "Don't jinx it!", "Keep it going!"], w: 2 });
  const hb = bondOf(species()), gb = bondOf(v.id);
  if (hb && gb && hb.level >= 2) out.push({ id: "bond", a: [`I'm bond level ${hb.level} now.`, `We're at bond ${hb.level}, me and them.`], b: [gb.level > hb.level ? `Cute. I'm level ${gb.level}.` : gb.level === hb.level ? `Same! Level ${gb.level} gang.` : `Lucky… I'm only level ${gb.level}.`], w: 2 });
  return out;
}
// topics from the last few visits (any friend) get skipped, so chats don't repeat
function recentTopics() { try { return JSON.parse(localStorage.getItem("dp-topics") || "[]"); } catch { return []; } }
function rememberTopic(id) { try { localStorage.setItem("dp-topics", JSON.stringify([...recentTopics().filter((t) => t !== id), id].slice(-14))); } catch {} }
const one = (x) => (Array.isArray(x) ? pick(x) : x);
function pickW(list) {
  let r = Math.random() * list.reduce((a, t) => a + (t.w || 1), 0);
  for (const t of list) { r -= t.w || 1; if (r <= 0) return t; }
  return list[0];
}

// A visit is a little scene, and no two go the same way. It depends on:
//  - your history with this friend: first meeting, besties, "long time no see",
//    "back already?", rematches, the gift it gave you last time
//  - who's visiting: every friend has its own bits (the dragon challenges you
//    to a race, the penguin wants tea, the raccoon brings stuff from your trash)
//  - your day: what you worked on, what you shipped, what you're doing right now
// and sometimes it's just a quick "hi!" on the way past.
const beat = async () => { await sleep(rand(400, 1800)); await regroup(); }; // people don't talk on a metronome
// You picked your pet up while a friend was over: wait until it's down again, then it walks back
// to its friend. Put it somewhere the friend can't follow (a window, the Dock) and the visit ends.
const aloft = () => dragging || falling || jumping || carrying || caught;
// (everyone who asks waits for the same walk back)
let regrouping = null;
function regroup() { return regrouping || (regrouping = walkBack().finally(() => { regrouping = null; })); }
async function walkBack() {
  const v = visit;
  if (!v || v.aborted || (arena && !v.moved && !aloft())) return;
  for (let i = 0; i < 300 && !v.aborted && aloft(); i++) await sleep(100);
  await sleep(250);
  if (v.aborted || visit !== v) return;
  if (aloft() || !place || place.s !== "ground" || Math.abs(petRect().y + S - v.feet) > 3) { v.aborted = "drag"; return; }
  v.sitting = false; rest = "stand";
  stopWalking(); clearTimeout(behaveTimer);
  if (!arena) await openArena();
  // landed on its friend's other side? Then that's its side now, instead of walking right through them
  const gap = S * 1.05, now = Math.sign(v.vx - place.x) || v.side, other = v.vx - now * gap;
  if (now !== v.side && other > area.x0 + S / 2 && other < area.x1 - S / 2 && groundAt(other).lvl === place.lvl && Math.abs(groundAt(other).x - other) < 1) { v.side = now; vEmit({ cmd: "shift", x: v.side * S * 0.55 }); }
  const t = clamp(v.vx - v.side * gap, area.x0 + S / 2, area.x1 - S / 2);
  v.moved = false; // (picked up again on the way back? Then it's true again, and the next one waits for that)
  if (Math.abs(t - place.x) > 6) await walkHost(t, 1.8);
  if (v.aborted || v.moved) return;
  setFacing(v.side); vEmit({ cmd: "pose", mode: "stand", facing: -v.side });
}
// the friend was put down on the other side: it stays on that side too
function guestLanded(x) {
  const v = visit;
  if (!v || v.aborted || !(x > 0 || x < 0) || !place || place.s !== "ground" || aloft() || scripted) return;
  const side = Math.sign(x - place.x) || v.side, t = place.x + side * S * 1.05;
  if (side === v.side || t < v.lo || t > v.hi) return;
  v.side = side; v.vx = t; setFacing(side);
  vEmit({ cmd: "shift", x: side * S * 0.55 }); vEmit({ cmd: "home", x: t });
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// hello, shaped by the history these two have (friends.js): first how they greet each other,
// then what they say about it
async function greet() {
  const v = visit;
  v.mem = window.Friends.of(species(), v.id);
  const h = window.Friends.hello(species(), v.id, petName);
  v.firstTime = !h.stage; v.stage = h.stage;
  const say1 = async ([who, t, own], i) => { if (v.aborted) return; if (i) await sleep(rand(150, 700)); const me = who === "h" ? settings.pet_name : v.name, other = who === "h" ? v.name : settings.pet_name; t = t.replaceAll("{me}", me).replaceAll("{other}", other); await (who === "h" ? hostSay(own ? t : asHost(t)) : guestSay(own ? t : asGuest(t))); };
  // friends who only came to hang out: each says hello the way only it would
  if (/^h\d/.test(h.id) && Math.random() < 0.6) h.lines = shuffle([["h", hostLine("v_greet")], ["g", guestLine("v_greet")]]).slice(0, Math.random() < 0.6 ? 2 : 1).map(([w, t]) => [w, t, 1]);
  // strangers talk first and get close after; friends just go for it
  const talkFirst = !h.stage && h.kind !== "sniff";
  if (talkFirst) for (const [i, l] of h.lines.entries()) await say1(l, i);
  if (v.aborted) return;
  if (!(await together({ scene: "meet", kind: h.kind })) && !v.aborted) { feel("small"); vEmit({ cmd: "feel", kind: "small" }); await sleep(700); }
  if (h.stage >= 3) setTempMood("love", 1800);
  if (!talkFirst) for (const [i, l] of h.lines.entries()) await say1(l, i);
  if (!h.lines.length) await sleep(rand(700, 1500));
}
// a scene for two, played in both windows at once
async function together(extra) {
  await regroup();
  const v = visit;
  if (!v || v.aborted || !arena || v.moved || place.s !== "ground" || Math.abs(v.vx - place.x) < S * 0.6) return false;
  const o = { seed: Math.floor(Math.random() * 1e9), S, lo: area.x0 + S / 2, hi: area.x1 - S / 2, floor: v.feet, a: { id: species(), x: place.x }, b: { id: v.id, x: v.vx }, home: { a: place.x, b: v.vx }, ...(extra.scene === "together" ? { lo: v.lo, hi: v.hi } : {}), ...extra };
  const track = window.Moves.make(o);
  vEmit({ cmd: "hush" }); await hideBubble();
  if (!v || v.aborted || !arena || v.moved || Math.abs(o.a.x - place.x) > 4) return false;
  const t0 = Date.now() + 260, g = vWait("arrived:duo", track.n * 17 + 4000);
  vEmit({ cmd: "chase", o, t0, id: "duo" });
  const ok = await playTrack(track, t0, o);
  await g;
  if (!v.aborted) { setFacing(v.side); vEmit({ cmd: "pose", facing: -v.side, mode: "stand" }); }
  return ok && track;
}

// the middle of the visit: a few beats from what's possible, in a random order
async function talk() {
  const v = visit, mem = v.mem || {};
  // something only these two would say: a new chapter each visit, never the same one twice
  const ch = window.Friends.story(species(), v.id);
  if (ch) { await beat(); await tell(ch.lines); if (v.aborted) return; if (ch.act && !v.didAct && !v.act) v.act = ch.act; await beat(); if (Math.random() < 0.6) return; }
  const beats = [];
  if (!ch && window.Voice.pairScript(species(), v.id) && window.Friends.once(species(), v.id, "voices")) beats.push("pair");
  if (mem.act === "race" && mem.lw && !v.didAct && !v.act && Math.random() < 0.4) beats.push("rematch");
  if (window.Voice.visitBits(v.id).length && Math.random() < 0.3) beats.push("bit");
  beats.push("life"); if (Math.random() < 0.5) beats.push("life");
  if (Math.random() < 0.3) beats.push("topic");
  if (activity.state === "awake" && activity.app && activity.category !== "other" && Math.random() < 0.3) beats.push("now");
  if (Math.random() < 0.2) beats.push("quiet");
  shuffle(beats);
  const keep = beats.filter((b) => b === "rematch");
  const rest = beats.filter((b) => b !== "rematch").slice(0, Math.floor(rand(0, 3.2)));
  for (const b of [...keep, ...rest]) {
    if (v.aborted) return;
    await runBeat(b);
    await beat();
  }
}
async function tell(lines) { for (const [who, t] of lines) { if (!visit || visit.aborted) return; await (who === "h" ? hostSay(t) : guestSay(t)); await sleep(rand(80, 420)); } }
async function runBeat(b) {
  const v = visit, mem = v.mem || {};
  if (b === "pair") {
    for (const [who, text] of window.Voice.pairScript(species(), v.id) || []) { if (v.aborted) return; await (who === "host" ? hostSay(text) : guestSay(text)); }
  } else if (b === "rematch") {
    if (mem.lw === v.id) { await hostSay(hostLine("rematch_host")); await guestSay(asGuest(pick(["You're on.", "Again? Okay.", "Prepare to lose."]))); }
    else { await guestSay(guestLine("rematch_guest")); await hostSay(asHost(pick(["Bring it!", "Sure, lose again.", "Okay!"]))); }
    if (!v.didAct) v.act = "race";
  } else if (b === "bit") {
    const bits = window.Voice.visitBits(v.id);
    let i = Math.floor(Math.random() * bits.length);
    if (bits.length > 1 && i === mem.bit) i = (i + 1) % bits.length;
    v.bit = i;
    for (const [who, text] of bits[i].l) { if (v.aborted) return; await (who === "h" ? hostSay(asHost(text)) : guestSay(text)); }
    if (bits[i].act && !v.didAct && !v.act) v.act = bits[i].act;
  } else if (b === "topic") {
    const seen = recentTopics();
    const data = (await visitTopics()).filter((t) => !seen.includes(t.id));
    const general = window.Voice.TOPICS.filter((t) => !seen.includes(t.id) && !(t.act && v.didAct));
    const t = data.length && (Math.random() < 0.7 || !general.length) ? pickW(data) : general.length ? pick(general) : null;
    if (!t || v.aborted) return;
    rememberTopic(t.id);
    // either one can bring it up
    const guestFirst = !t.c && Math.random() < 0.35;
    if (guestFirst) { await guestSay(asGuest(one(t.a))); await hostSay(asHost(one(t.b))); }
    else { await hostSay(asHost(one(t.a))); await guestSay(asGuest(one(t.b))); }
    if (t.c) await hostSay(one(t.c));
    if (t.act && !v.didAct && !v.act) v.act = t.act;
  } else if (b === "life") { // who they are: tastes, fears, news. Told once, remembered later
    await tell(window.Talks.chat(species(), v.id).lines);
  } else if (b === "now") {
    await watchTogetherLine();
  } else if (b === "quiet") {
    // just a moment together, looking at you
    rest = "front"; applyMood(); vEmit({ cmd: "pose", mode: "front" });
    await sleep(rand(1500, 3200));
    if (Math.random() < 0.5 && !v.sitting) { feel("small"); vEmit({ cmd: "feel", kind: "small" }); }
  }
}

// ---------- a long hangout
// Goes until a few minutes are up, or you get busy, go into a call or step away
// (then the friend heads home politely). Mostly cheap stuff: sitting together,
// a little wander, the odd word; the windows barely move.
const hangOk = () => visit && !visit.aborted && activity.state === "awake" && !inCall();
async function hangOut() {
  const v = visit, until = Date.now() + rand(2, 5) * 60e3;
  const done = [v.act];
  while (hangOk() && Date.now() < until) {
    if (working()) { v.aborted = "busy"; return; } // you started working: let you be
    const r = Math.random();
    if (r < 0.35) await chillTogether();
    else if (r < 0.55) await wanderTogether();
    else if (r < 0.8) await runBeat(pick(["life", "life", "topic", "now", "quiet", "bit", "quiet"]));
    else {
      const act = pickActivity({ act: done[done.length - 1] });
      if (act && !done.includes(act)) { v.act = act; done.push(act); await doActivity(); }
      else await chillTogether();
    }
    await beat();
  }
  if (done.length > 1) v.act = done[done.length - 1];
}
// just being there: facing each other or you, a sparkle or a heart now and then
async function chillTogether() {
  const v = visit, end = Date.now() + rand(12, 35) * 1000;
  const sit = Math.random() < 0.5;
  if (sit) { v.sitting = true; rest = "sit"; applyMood(); vEmit({ cmd: "pose", mode: "sit", facing: -v.side }); }
  while (hangOk() && Date.now() < end) {
    await sleep(rand(3500, 8000));
    if (!hangOk()) break;
    const r = Math.random();
    if (r < 0.25) { rest = "front"; applyMood(); }
    else if (r < 0.45) vEmit({ cmd: "pose", mode: sit ? "sit" : "front" });
    else if (r < 0.6 && !sit) feel("small");
    else if (r < 0.72 && !sit) vEmit({ cmd: "feel", kind: "small" });
    else if (r < 0.8 && !sit) { feel("small"); vEmit({ cmd: "feel", kind: "small" }); }
    else { setFacing(v.side); vEmit({ cmd: "pose", facing: -v.side }); }
  }
  if (sit) { v.sitting = false; rest = "stand"; applyMood(); vEmit({ cmd: "pose", mode: "stand", facing: -v.side }); }
}
// stroll a little way together; the friend keeps alongside
async function wanderTogether() {
  const v = visit;
  if (place.s !== "ground") return chillTogether();
  const gap = Math.abs(v.vx - place.x) || S * 1.05;
  const d = rand(60, 170) * (Math.random() < 0.5 ? -1 : 1);
  const t = place.x + d, gt = t + v.side * gap;
  if (t < v.lo || t > v.hi || gt < v.lo || gt > v.hi) return chillTogether();
  const px = 42; // a stroll, both at the same easy pace
  const g = vWait("arrived:wander", 15000);
  vEmit({ cmd: "walk", x: gt, speed: px, id: "wander" });
  await Promise.all([walkHost(t, hostMult(px)), g]);
  v.vx = gt;
  setFacing(v.side);
  vEmit({ cmd: "pose", mode: "stand", facing: -v.side });
}

// what to do together: depends on both personalities, and not the same as last time
function pickActivity(mem) {
  const v = visit, gp = guestProf(), hp = prof();
  const roomy = place.s === "ground" && v.hi - v.lo > S * 3;
  const sleepy = energy < 45 || (hp.nap + gp.nap) > 0.5;
  const live = !!arena && place.s === "ground";
  const opts = [
    roomy && { act: "race", w: (hp.energy + gp.energy) * 0.8 * (window.Friends.rivals(species(), v.id) ? 2 : 1) },
    live && { act: "dance", w: 1.1 }, live && { act: "ball", w: 1.1 }, live && { act: "copy", w: 0.9 }, live && { act: "trade", w: 1.1 }, live && roomy && { act: "leap", w: 0.8 }, live && { act: "stare", w: 0.6 },
    { act: "sit", w: 0.8 }, { act: "gift", w: 0.6 }, sleepy && { act: "nap", w: 1.4 },
  ].filter((o) => o && o.act !== mem.act && !(mem.acts || []).includes(o.act) && !(v.did || []).includes(o.act));
  return (pickW(opts) || {}).act || "sit";
}

const walkHost = (x, speed) => new Promise((res) => walkTo(x, res, { speed }));
// the host's walk speed multiplier that gives roughly `px` pixels a second
const hostMult = (px) => px / (({ chill: 34, curious: 48, explorer: 60 }[settings.roam_level] || 48) * prof().speed);

// play my half of a scripted chase or trick, inside the stage
async function playTrack(track, t0, o) {
  const me = ++scriptN, id = species();
  if (!arena || inMotion() || caught) return false;
  if (!place || place.s !== "ground" || Math.abs(track.a.x[0] - place.x) > S * 0.2) { if (visit) vEmit({ cmd: "quit" }); return false; } // (worked out before it was moved: it would blink back there)
  scripted = me;
  hop = null; lift = null; setGaitRot(0);
  const wear = sprite.state.wear, hat = sprite.state.hat;
  window.Moves.warm(id, track.a, { wear, hat });
  let at = null;
  const ok = await window.Moves.play(track, "a", t0, (q) => {
    at = q;
    setFacing(q.d);
    petHost.style.visibility = q.m === "gone" ? "hidden" : "";
    if (q.m !== "gone") sprite.set({ mode: q.m, phase: q.p, eyes: q.e });
    setGaitRot(q.r);
    petHost.style.scale = q.q && q.q !== 1 ? `${2 - q.q} ${q.q}` : "";
    const r = { x: q.x - S / 2, y: q.f - S };
    lastRect = r;
    setWin(r.x, r.y, S, S);
  }, (q) => stageFx(q), () => scripted === me && arena && !dragging);
  petHost.style.visibility = "";
  petHost.style.scale = "";
  setGaitRot(0);
  if (scripted === me) scripted = 0;
  sprite.set({ phase: null });
  // cut off in mid-leap: it comes down from where it is, instead of blinking to the floor
  const high = !ok && at && place && place.s === "ground" && Math.min(Math.abs(at.f - feetY("floor")), dock ? Math.abs(at.f - feetY("dock")) : 1e9) > 6;
  if (at && !dragging && (caught || high)) {
    const p = livePos(); place = { s: "free", x: p.x, y: p.y }; lastRect = null; applyMood();
    if (!caught) await fallFrom(p.x, p.y);
    return false;
  }
  if (at && !dragging && place && place.s === "ground") {
    const onDock = dock && Math.abs(at.f - feetY("dock")) < Math.abs(at.f - feetY("floor")); // (by where its feet are: a scene up on the Dock calls that its floor)
    place = { s: "ground", x: at.x, lvl: onDock ? "dock" : "floor" };
    lastRect = null;
    savePlace();
  }
  applyMood();
  if (!ok && arena && !dragging && !falling) layout();
  return ok;
}
let scriptN = 0;
// dust, sparks and smoke that stay where they happened while the pet runs on
const stageFx = (q) => { if (arena) window.Fx.cue({ layer: $("#stage-fx"), over: stage, x: arena.x, y: arena.y, S, sprite: () => sprite.canvas }, q); };
// a bit of acting on the spot: arms folded, a tip of the hat (characters only)
let actingN = 0;
async function actOut(name) {
  const c = window.Acts.get(name || pick(window.Acts.IDLE[species()] || [""]));
  if (!c || !sprite || scripted || walking || dragging || falling || jumping || napping || (place && place.s === "wall")) return false;
  const me = ++actingN, t0 = Date.now();
  while (me === actingN && !scripted && !walking && !dragging && !falling && !jumping && !napping) {
    const i = Math.floor(((Date.now() - t0) / 1000) * window.Acts.FPS);
    if (i >= c.n) break;
    sprite.set({ mode: "k:" + c.name, phase: i, eyes: c.frames[i].e });
    petHost.style.translate = c.frames[i].up ? `0 ${-Math.round((c.frames[i].up * S) / 64)}px` : "";
    await sleep(50);
  }
  petHost.style.translate = "";
  if (me === actingN && !scripted) { sprite.set({ phase: null }); applyMood(); }
  return true;
}
// one of its own actions. big: may use the floor around it, not just the spot it's standing on
let nextBig = 0, nextAct = 0;
const partyFx = () => { const id = settings.celebration || "confetti"; return window.Cosmetics.partyOwned(id, progress) ? id : "confetti"; }; // (what it sets off: picked in the wardrobe)
async function showOff({ big = true, act, party } = {}) {
  if (!place || place.s !== "ground" || scripted || arena || visit || bubbleOpen || dragging || falling || jumping || !sprite) return false;
  const [lo, hi] = surfaceLimits(), near = Math.max(hi - place.x, place.x - lo), room = big && !saver && near > S * 3;
  const name = act || window.Life.next(species(), { room }); if (!name || (name !== "party" && !window.Life.ACTS[species()][name])) return false;
  if (name !== "party" && window.Life.ACTS[species()][name][1] === "room") nextBig = performance.now() + rand(2.5, 6) * 60e3;
  stopWalking();
  // (it stays on the surface it's on: the floor, or the Dock)
  const o = { scene: "life", act: name, seed: Math.floor(Math.random() * 1e9), S, lo: Math.min(lo, place.x), hi: Math.max(hi, place.x), floor: feetY(place.lvl), dock: null, id: species(), x: place.x, d: facing, party: party ? partyFx() : null };
  const track = window.Moves.make(o);
  showing = true;
  await openArena();
  try { await window.Moves.warm(o.id, track.a, { wear: sprite.state.wear, hat: sprite.state.hat }); if (arena && !dragging) await playTrack(track, Date.now() + 60, o); } finally { showing = false; if (stageDone()) await closeArena(); }
  energy = Math.max(0, energy - 6);
  return true;
}

async function doActivity() {
  const v = visit;
  if (v.quick) return;
  await regroup(); if (v.aborted) return;
  const chosen = v.act; if (chosen) (v.did = v.did || []).push(chosen);
  const sitDown = () => { v.sitting = true; rest = "sit"; applyMood(); vEmit({ cmd: "pose", mode: "sit", facing: -v.side }); };
  const standUp = () => { v.sitting = false; rest = "front"; applyMood(); vEmit({ cmd: "pose", mode: "stand", eyes: "open", facing: -v.side }); };

  // a chase needs a proper stretch of floor; otherwise it turns into a dance-off
  const onDock = place.s === "ground" && place.lvl === "dock";
  const wide = !!(dock && dockExact), lo = wide || !dock ? area.x0 + S / 2 : v.lo, hi = wide || !dock ? area.x1 - S / 2 : v.hi;
  if (v.act === "race" && (place.s !== "ground" || (onDock && !wide) || hi - lo < S * 4.5 || !arena)) v.act = arena && place.s === "ground" ? "dance" : "sit";
  if (window.Together.KINDS.includes(v.act) && (!arena || place.s !== "ground")) v.act = "sit"; // (no floor to do it on)

  if (v.act === "race") {
    // tag! Both windows work out the same chase from the same seed and play their own half of
    // it on the same clock. Who's faster, who jumps over whom, who vanishes in a puff of smoke:
    // it's all down to who they are (moves.js)
    const o = { scene: "tag", seed: Math.floor(Math.random() * 1e9), S, lo, hi, floor: feetY("floor"), dock: wide ? { x: dock.x, y: dock.y, w: dock.w } : null,
      a: { id: species(), x: place.x }, b: { id: v.id, x: v.vx }, chaser: Math.random() < 0.5 ? "a" : "b", home: { a: place.x, b: v.vx } };
    const track = window.Moves.make(o), hostWins = track.winner === "a";
    await hostSay(window.Voice.line(species(), "race_go"), 1500);
    if (v.aborted || v.moved) return;
    await hideBubble(); // bubbles away, then run
    if (v.aborted || v.moved || Math.abs(o.a.x - place.x) > 4) return;
    const t0 = Date.now() + 700, g = vWait("arrived:race", track.n * 17 + 5000);
    vEmit({ cmd: "chase", o, t0, id: "race" });
    if (!(await playTrack(track, t0, o)) || v.aborted) return;
    await g;
    if (v.aborted) return;
    v.vx = track.home.b; // (they may have ended up on each other's side)
    v.side = Math.sign(v.vx - place.x) || v.side;
    setFacing(v.side); vEmit({ cmd: "shift", x: v.side * S * 0.55 });
    vEmit({ cmd: "pose", facing: -v.side, mode: "stand" });
    v.winner = hostWins ? species() : v.id;
    energy = Math.max(0, energy - 12);
    xpEvent("play");
    if (hostWins) {
      feel("win"); vEmit({ cmd: "feel", kind: "sad" });
      await hostSay(window.Voice.line(species(), "race_win"));
      await guestSay(guestLine("race_lose"));
    } else {
      vEmit({ cmd: "feel", kind: "win" }); feel("sad");
      await guestSay(guestLine("race_win"));
      await hostSay(window.Voice.line(species(), "race_lose"));
    }
  } else if (v.act === "gift") {
    // the friend brings something in its own style
    const gift = window.Voice.gift(v.id);
    vEmit({ cmd: "particle", name: "gift" });
    await guestSay(guestLine("gift_give", { gift }));
    feel("love");
    await hostSay(window.Voice.line(species(), "gift_thanks"));
    v.gift = gift;
  } else if (v.act === "nap") {
    sitDown();
    napping = true; napUntil = Date.now() + 60e3;
    applyMood();
    vEmit({ cmd: "pose", mode: "sleep", eyes: "closed" });
    for (let i = 0; i < 6 && !v.aborted; i++) { vEmit({ cmd: "particle", name: "z" }); await sleep(2800); }
    wake();
    standUp();
    await sleep(500);
  } else if (v.act === "sit") {
    // sit together and watch what you're up to
    sitDown();
    await sleep(900);
    await watchTogetherLine();
    await sleep(rand(2500, 5000));
    if (!v.aborted) await tell(window.Talks.chat(species(), v.id).lines);
    standUp();
  } else if (window.Together.KINDS.includes(v.act)) {
    // dancing, keepy-uppy, leapfrog…: one scene both windows play their half of (together.js)
    const L = window.Together.LINES[v.act], hostGoes = Math.random() < 0.5, last = visitLines(L.end);
    await (hostGoes ? hostSay(visitLines(L.go)) : guestSay(asGuest(visitLines(L.go))));
    if (v.aborted) return;
    const res = await together({ scene: "together", kind: v.act, acts: v.act === "trade" ? { a: window.Life.next(species(), { room: false }), b: window.Life.next(v.id, { room: false }) } : null });
    if (!res || v.aborted) return;
    energy = Math.max(0, energy - 6);
    const w = res.winner; // (the one who lost gets the excuse, now and then the winner gloats)
    await ((w ? w === "b" : hostGoes) ? hostSay(last) : guestSay(asGuest(last)));
  }
}
// what a line was last time: the ones said lately sit out
function visitLines(list) {
  let m = []; try { m = JSON.parse(localStorage.getItem("dp-said2") || "[]"); } catch {}
  const t = pick(list.filter((x) => !m.includes(x)).length ? list.filter((x) => !m.includes(x)) : list);
  try { localStorage.setItem("dp-said2", JSON.stringify([...m, t].slice(-14))); } catch {}
  return t;
}

async function leave() {
  const v = visit;
  if (!v) return;
  v.sitting = false;
  if (v.aborted === "hidden") { rest = "front"; return; } // gone already (full-screen app): no goodbyes
  if (v.aborted && v.aborted !== "drag") { // (you got busy: a word on the way out, unless you're in a call)
    if (!inCall() && v.greeted) { if (bubbleOpen && currentView === "msg") closeBubbleQuiet(); vEmit({ cmd: "say", text: guestLine("v_busy"), who: v.name, ms: 2000 }); await sleep(2100); }
  }
  else if (v.quick) await hostSay(hostLine("v_bye_short"));
  else if (!v.aborted) {
    const r = Math.random();
    if (r < 0.35) await tell(window.Friends.bye(species(), v.id).map(([w, t]) => [w, t.replaceAll("{other}", w === "h" ? v.name : settings.pet_name)]));
    else if (r < 0.42) { await guestSay(asGuest(pick(["Okay, I should go!", "Gotta run!", "Oh, look at the time. Bye!", "Alright, I'm off."]))); feel("small"); }
    else if (r < 0.85) { await guestSay(guestLine("v_bye_back")); await beat(); await hostSay(hostLine("v_bye_short")); }
    else { vEmit({ cmd: "feel", kind: "small" }); feel("small"); await sleep(rand(900, 1300)); } // just a wave
  }
  vEmit({ cmd: "hush" });
  if (!v.aborted) { rest = "front"; setTempMood("happy", 2500); }
  // the way out leads past your pet? Off to the other edge, then (or a puff of smoke, if the Dock's in the way)
  if (v.arrive === "walk" && place && place.s === "ground" && Math.sign(v.startX - v.vx) === Math.sign(place.x - v.vx)) {
    if (dock) v.arrive = "poof"; else v.startX = v.vx > place.x ? area.x1 + S * 0.6 : area.x0 - S * 0.6;
  }
  if (v.arrive === "walk" && v.aborted !== "drag") {
    const o = { scene: "exit", seed: Math.floor(Math.random() * 1e9), S, lo: v.lo, hi: v.hi, floor: v.feet, b: { id: v.id, x: v.vx }, to: v.startX, home: { a: place && place.s === "ground" ? place.x : v.hx, b: v.vx } };
    const out = vWait("arrived:out", 25000);
    vEmit({ cmd: "chase", o, t0: Date.now() + 250, id: "out" });
    await out;
  } else {
    const gone = vWait("gone", 4000);
    vEmit({ cmd: "poof" });
    await gone;
  }
  // both of them remember this (and what happened, for next time)
  if (v.greeted) window.Friends.remember(v.me, v.id, { quick: v.quick, act: v.act || v.act0, winner: v.winner, gift: v.gift, giftFrom: v.id, bit: v.bit, long: v.long, acts: v.did });
  if (!v.aborted || v.aborted === "busy") xpEvent("visit");
  setTimeout(() => happened("left", 20e3), 2500);
}

// Is something full-screen on the pet's display right now (a movie, a game, a
// full-screen app), or are you on a Space the pet isn't on? Then no friend
// starts a visit (its window would open where you are, not at the pet's home).
let fullscreenHere = false;
let fsN = 0;
async function checkFullscreen() {
  if (DEMO || !IS_MAC) return false;
  if (saver && ++fsN % 2 && !visit) return fullscreenHere;
  let f = null;
  try { f = await invoke("active_window"); } catch {}
  const cx = f ? f.x + f.w / 2 : 0, cy = f ? f.y + f.h / 2 : 0;
  // (notched MacBooks keep full-screen apps below the notch, so allow a strip at the top)
  const cover = !!f && f.w >= frame.w - 2 && f.h >= frame.h - 50
    && cx >= frame.x && cx < frame.x + frame.w && cy >= frame.y && cy < frame.y + frame.h;
  let fs = false, here = true;
  try { fs = await invoke("front_fullscreen", { cover }); } catch { fs = cover; }
  try { here = (await invoke("pet_on_active_space")) !== false; } catch {}
  // (a visit already going on just carries on at home on your desktop, like your pet)
  fullscreenHere = fs || !here;
  return fullscreenHere;
}
setInterval(checkFullscreen, 3000);
if (!DEMO) listen("debug-visit", () => { visitAborted = false; startVisit(true); });
// (debug runs only: lets the UI be checked screen by screen)
if (!DEMO) listen("debug-cmd", (e) => {
  const c = e.payload;
  if (c === "menu") wrap.dispatchEvent(new MouseEvent("contextmenu"));
  else if (c === "recap") showRecap(1);
  else if (c === "week") showRecap(7);
  else if (c === "story") showStory();
  else if (c === "copycard" || c === "savecard") { const b = bubbleActions.querySelectorAll("button")[c === "copycard" ? 0 : 1]; b && b.click(); }
  else if (c === "backup" || c === "restore") invoke(c === "backup" ? "backup_now" : "backup_restore").then((n) => invoke("backup_status").then((b) => invoke("debug_log", { text: "STORY " + c + " " + n + " " + JSON.stringify(b) + " name=" + settings.pet_name })), (e) => invoke("debug_log", { text: "STORY " + c + " failed " + e }));
  else if (c.startsWith("bring")) bringStory(c === "bring" ? undefined : c.slice(6)).then(() => invoke("debug_log", { text: "STORY view=" + currentView + " open=" + bubbleOpen + " due=" + window.Story.due(new Date()) }));
  else if (c === "export") demoHandlers.__export && demoHandlers.__export();
  else if (c === "badge") { notices.push({ kind: "achievement", title: "Ten and counting", desc: "Finish 10 songs, videos or images", icon: "", pet: "" }); noticeBusy = false; settings.notices = "always"; pumpNotices(); }
  else if (c === "say") say("Hey! Just checking in. That mix is sounding good.");
  else if (c === "hide") hideBubble();
  else if (c === "hobbies") { settings.hobbies_asked = false; askHobbies(true); }
  else if (c === "hobq") invoke("debug_log", { text: "HOB view=" + currentView + " open=" + bubbleOpen + " vis=" + (bubble.style.visibility || "shown") + " grid=" + document.querySelectorAll(".hob").length + " size=" + bubble.offsetWidth + "x" + bubble.offsetHeight + " win=" + winState.w + "x" + winState.h + " picked=" + JSON.stringify([settings.hobbies, settings.hobbies_asked]) });
  else if (c.startsWith("hob ")) { const b = document.querySelectorAll(".hob")[+c.slice(4)]; b && b.click(); }
  else if (c === "hobok") bubbleActions.querySelector("button").click();
  else if (c.startsWith("why ")) { lastEvent = 0; delete lastWhy[c.slice(4)]; happened(c.slice(4)); }
  else if (c.startsWith("pose ")) window.__TAURI__.event.emit("play-move", { pose: c.slice(5) });
  else if (c.startsWith("move ")) window.__TAURI__.event.emit("play-move", { act: c.slice(5) }); // (the way Settings asks)
  else if (c.startsWith("feel ")) feel(c.slice(5)).then((r) => invoke("debug_log", { text: `feel ${c.slice(5)} ${r}` }));
  else if (c.startsWith("game")) { const g = c.split(" ")[1]; g ? window.Games.open(g, gameCtx()) : window.Games.home(gameCtx()); }
  else if (c.startsWith("trick")) { const n = c.split(" ")[1]; if (n) showOff({ act: n }).then((r) => invoke("debug_log", { text: `trick ${n}: ${r}` }), (e) => invoke("debug_log", { text: `trick ${n} failed: ${e && e.stack}` })); else showOff(); }
  else if (c === "probe") (async () => { // (is this window being drawn, and how fast do its timers run?)
    const t = performance.now(); for (let i = 0; i < 5; i++) await sleep(0); const z = performance.now() - t, fr = await Promise.race([new Promise((r) => requestAnimationFrame(() => r("yes"))), sleep(1500).then(() => "no")]);
    invoke("debug_log", { text: `probe hidden=${document.hidden} five timers=${Math.round(z)}ms frames=${fr} sized=${!!onSized} real=${JSON.stringify(realWin)}` }); })();
  else if (c === "act") actOut();
  else if (c === "held") window.Hands.show();
  else if (c === "paws") invoke("debug_log", { text: "PAWS " + JSON.stringify(window.Hands.held) + " view=" + currentView + " bubble=" + bubbleOpen + " out=" + JSON.stringify(window.Hands.out) + " at=" + JSON.stringify([winState, petOff, facing]) + " el=" + JSON.stringify(document.getElementById("paws").getBoundingClientRect()) });
  else if (c.startsWith("on ")) { stopWalking(); hideBubble(); clearTimeout(behaveTimer); const id = +c.slice(3); refreshWins().then(async () => { const w = winById(id); if (!w) return invoke("debug_log", { text: "ON no window " + id + " in " + JSON.stringify(wins) }); place = groundAt(w.x + w.w / 2); await layout(); invoke("debug_log", { text: "ON " + (await tryJumpToLedge(id)) + " " + JSON.stringify(wins.map((q) => [q.id, q.x, q.y, q.w, q.h, q.stand, moving(q)])) }); }); }
  else if (c.startsWith("drop ")) { const [x, y] = c.slice(5).split(",").map(Number); stopWalking(); hideBubble(); clearTimeout(behaveTimer); fallFrom(x - S / 2, y - S); }
  else if (c.startsWith("trace ")) (async () => { // (is the pet ever standing where there's no window?)
    const end = performance.now() + c.slice(6) * 1000; let bad = 0, worst = 0, was = "", t0 = performance.now();
    while (performance.now() < end) {
      const list = await invoke("window_list"), w = place && place.s === "ledge" && !jumping && !falling && list.find((q) => q.id === place.id), air = place && place.s === "ledge" && !jumping && !falling && (!w || Math.abs(w.y - (winState.y + petOff.y + S)) > 8 * (walking ? 3 : 1));
      if (air) { bad = bad || performance.now(); worst = Math.max(worst, performance.now() - bad); } else bad = 0;
      const s = (place && place.s) + (place && place.s === "ledge" ? place.id : "") + (jumping ? " jump" : "") + (falling ? " fall" : "") + (air ? " AIR" : "");
      if (s !== was) { was = s; invoke("debug_log", { text: `TR ${Math.round(performance.now() - t0)} ${s} feet=${Math.round(winState.y + petOff.y + S)}` }); }
      await sleep(25);
    }
    invoke("debug_log", { text: `TR worst in the air ${Math.round(worst)} ms` }); })();
  else if (c.startsWith("walk ")) { stopWalking(); hideBubble(); clearTimeout(behaveTimer); const r = range(); const log = (t) => invoke("debug_log", { text: `walk ${t} x=${place.x} ${JSON.stringify(r)} walking=${walking}` });
    try { walkTo(clamp(place.x + +c.slice(5), r.min, r.max), () => { log("done"); scheduleBehavior(); }); log("start"); setTimeout(() => log("half a second in"), 500); } catch (e) { log(String(e)); } }
  else if (c === "nocover") window.Cover = { during: (o, change) => change(), drop() {}, spot: () => ({}) }; // (to see what the cover hides)
  else if (c.startsWith("be ")) { settings.species = c.slice(3); sprite.set({ species: c.slice(3) }); applyMood(); }
  else if (c === "state") invoke("debug_log", { text: JSON.stringify({ place, scripted, arena, visit: !!visit, bubbleOpen, dragging, falling, jumping, walking, napping, ducked, state: activity.state, sp: species(), why: pending && pending.why, posing, stand: standing(), mode: sprite && sprite.state.mode, op: getComputedStyle(root).opacity, win: winState, real: realWin, view: currentView, area, dock }) }).catch(() => {});
  else if (c === "quiet") { hideBubble(); window.__loud = window.__loud || showBubble; showBubble = async () => {}; } // (no bubbles while recording)
  else if (c.startsWith("clicks ")) { (async () => { for (const ms of c.slice(7).split(",")) { onPetClick(); lastPetClick -= window.__raw ? 1e4 : 0; await sleep(+ms); } })(); }
  else if (c.startsWith("song ")) { lastSpoke = 0; const [song, artist] = c.slice(5).split("|"), was = activity; window.__awake = true; activity = { ...was, state: "awake", app: "Code", scene: "coding", category: "coding", song, artist, music: "EKO" }; heardSong(was, activity, Date.now()); }
  else if (c === "always") window.__always = true; // (a word about every song)
  else if (c === "awake") { window.__awake = true; activity.state = "awake"; applyMood(); }
  else if (c === "bye") { if (visit) visit.aborted = "busy"; }
  else if (c === "raw") window.__raw = true; // (every click counts, to be mean to it) // (click it, wait, click it again…)
  else if (c === "loud") { if (window.__loud) showBubble = window.__loud; }
  else if (c.startsWith("at ")) { stopWalking(); rest = "front"; clearTimeout(behaveTimer); place = groundAt(area.x0 + (area.x1 - area.x0) * c.slice(3)); applyMood(); layout(); }
  else if (c === "chase") { if (visit) { visit.act = "race"; doActivity(); } }
  else if (c === "settings") invoke("open_settings");
  else if (c.startsWith("beat ")) runBeat(c.slice(5)).then(() => invoke("debug_log", { text: c + " ok" }), (e) => invoke("debug_log", { text: c + " failed: " + (e && e.stack) }));
  else if (c.startsWith("together ")) { if (visit) { visit.act = c.slice(9); doActivity().then(() => invoke("debug_log", { text: c + " ok" }), (e) => invoke("debug_log", { text: c + " failed: " + (e && e.stack) })); } }
  else if (c.startsWith("pick ")) (async () => { for (const id of c.slice(5).split(",")) { switchPet(id); await sleep(260); } })(); // (one pet after another, faster than the smoke clears)
  else if (c === "invite2") { startVisit(true).then((ok) => invoke("debug_log", { text: "invite A " + ok })); setTimeout(() => startVisit(true).then((ok) => invoke("debug_log", { text: "invite B " + ok })), 30); }
  else if (c.startsWith("monkey ")) monkey(+c.slice(7));
  else if (c.startsWith("watch ")) { // (looks for glitches: the pet jumping on screen, or its window changing size in plain sight)
    const end = Date.now() + c.slice(6) * 1000, seen = {}, note = (t) => { const k = t.replace(/[\d.-]+/g, "#"); seen[k] = (seen[k] || 0) + 1; if (seen[k] < 6) invoke("debug_log", { text: "WATCH " + t }).catch(() => {}); };
    window.__watch = note; let was = null, t0 = performance.now(), frames = 0;
    const look = () => { const now = performance.now(), dt = now - t0; t0 = now; frames++;
      if (realWin && !winQueue.busy) { const a = wrapAt(), p = { x: realWin.x + a.x, y: realWin.y + a.y, s: petHost.style.visibility }; if (was && !was.s && !p.s) { const d = Math.hypot(p.x - was.x, p.y - was.y); if (d > 40 + dt * 3.9) note(`jump ${Math.round(d)}px in ${Math.round(dt)}ms ` + JSON.stringify({ from: [was.x | 0, was.y | 0], to: [p.x | 0, p.y | 0], place, dragging, falling, jumping, walking, scripted, arena: !!arena, visit: !!visit })); } was = p; }
      if (Date.now() < end) requestAnimationFrame(look); else { window.__watch = null; invoke("debug_log", { text: "WATCH done " + frames + " frames " + JSON.stringify(seen) }).catch(() => {}); } };
    look(); }
  else if (c === "talkgrab") (async () => { // (grabbed and thrown with a popup open, opening or closing, again and again)
    for (let i = 0; i < 9; i++) { currentView = null; if (i % 3 === 2) showRecap(1); else say("Testing, one, two, three. Hello there!"); await sleep([40, 160, 700][i % 3]); await pickUp(); const r = livePos(); carrying = true; for (let k = 1; k <= 16; k++) { const x = clamp(r.x + k * (i % 2 ? 26 : -26), area.x0 - S * 0.5, area.x1 - S * 0.5), y = Math.max(area.y0, r.y - k * 22); dragSamples.push({ x, y, t: performance.now() }); await setWin(x, y, S, S); await sleep(12); } carrying = false; await onDropped(i % 3 !== 1); await sleep([0, 300, 900][i % 3]); }
    invoke("debug_log", { text: "WATCH talkgrab over" }); })();
  else if (c.startsWith("size ")) invoke("save_settings", { settings: { ...settings, size: c.slice(5) } });
  else if (c.startsWith("tray ")) window.__TAURI__.event.emit("tray", c.slice(5));
  else if (c.startsWith("lift ")) (async () => { // (picked up, carried this far, put down)
    const [dx, dy] = c.slice(5).split(",").map(Number); await pickUp(); const r = livePos(); carrying = true;
    for (let i = 1; i <= 30; i++) { await setWin(r.x + (dx * i) / 30, r.y + (dy * i) / 30, S, S); await sleep(16); }
    carrying = false; await onDropped(false); })();
  else if (c === "how") invoke("debug_log", { text: "HOW " + JSON.stringify({ song: [activity.song, activity.artist, activity.music], standing: standing(), sp: sprite.state.species, want: settings.species, name: settings.pet_name, S, visit: visit ? visit.id + ":" + visit.aborted : null, arena: !!arena, place, hidden: hiddenUntil ? "yes" : "no", win: winState, bubble: bubbleOpen ? bubbleBody.textContent.slice(0, 60) : "", v: visit && Math.round(visit.vx) }) });
});
// (debug runs only: everything at once, too fast, in any order. Then it has to end up as a normal pet)
async function monkey(secs) {
  window.__monkey = true;
  const log = (t) => invoke("debug_log", { text: "MONKEY " + t }).catch(() => {}), done = [], end = Date.now() + secs * 1000, ids = Object.keys(window.PETS);
  window.addEventListener("error", (e) => log("error " + e.message + " @" + e.lineno + " after " + done.slice(-6).join(", ")));
  window.addEventListener("unhandledrejection", (e) => log("rejection " + ((e.reason && e.reason.stack) || e.reason) + " after " + done.slice(-6).join(", ")));
  const acts = {
    pick: () => switchPet(pick(ids)), size: () => invoke("save_settings", { settings: { ...settings, size: pick(["s", "m", "l"]) } }), visit: () => { visitAborted = false; startVisit(true); }, menu: () => wrap.dispatchEvent(new MouseEvent("contextmenu")),
    click: () => onPetClick(), clicks: async () => { for (let i = 0; i < 4; i++) { onPetClick(); await sleep(90); } }, say: () => say("Testing, testing."), hide: () => hideBubble(), show: () => showOff(), game: () => window.Games.open(pick(Object.keys(window.Games.LIST)), gameCtx()), games: () => window.Games.home(gameCtx()),
    export: () => demoHandlers.__export(), tray: () => window.__TAURI__.event.emit("tray", "toggle"), today: () => showRecap(1), week: () => showRecap(7), feel: () => feel(pick(["win", "sad", "love", "small"])), focus: () => (focusEnd ? endFocus(false) : startFocus()), walk: () => { const r = range(); if (!scripted && !visit && place && place.s === "ground") walkTo(rand(r.min, r.max), () => scheduleBehavior()); },
    lift: async () => { if (dragging || carrying || !place) return; await pickUp(); const r = livePos(), dx = rand(-300, 300), dy = -rand(20, 400), fling = Math.random() < 0.6; carrying = true; for (let i = 1; i <= 14; i++) { const x = clamp(r.x + (dx * i) / 14, area.x0 - S * 0.5, area.x1 - S * 0.5), y = Math.max(area.y0, r.y + (dy * i) / 14); dragSamples.push({ x, y, t: performance.now() }); await setWin(x, y, S, S); await sleep(16); } carrying = false; await onDropped(fling); },
  };
  while (Date.now() < end) { const k = pick(Object.keys(acts)); done.push(k); try { const r = acts[k](); if (r && r.catch) r.catch((e) => log(k + " failed: " + ((e && e.stack) || e))); } catch (e) { log(k + " threw: " + ((e && e.stack) || e)); } await sleep(pick([20, 60, 150, 400, 900, 1600])); }
  log("done " + done.length + " things, last: " + done.slice(-10).join(", "));
  if (focusEnd) endFocus(false); if (hiddenUntil) await showAgain(); if (visit) visit.aborted = "busy";
  for (let i = 0; i < 24 && (visit || arena || scripted || falling || jumping || dragging || walking); i++) await sleep(500); // (time to finish what it was doing)
  await hideBubble(); await sleep(900);
  let first = "";
  for (let go = 0; go < 3; go++) {
  const r = petRect(), host = petHost.getBoundingClientRect(), bad = [];
  for (const [k, v] of Object.entries({ visit, arena, scripted, falling, jumping, dragging, carrying, swapping, hiddenUntil, ducked, bubbleOpen })) if (v) bad.push(k + "=" + (typeof v === "object" ? "set" : v));
  if (sprite.state.species !== window.PixelPet.resolve(settings.species)) bad.push("wrong pet: " + sprite.state.species + " not " + settings.species);
  if (S !== SIZES[settings.size]) bad.push("wrong size"); if (petHost.style.visibility === "hidden") bad.push("pet invisible"); if (+getComputedStyle(root).opacity < 1 || +getComputedStyle(wrap).opacity < 1) bad.push("pet see-through");
  if (Math.abs(host.width - S) > 2) bad.push("drawn " + host.width + " wide, not " + S); if (petHost.style.scale || petHost.style.translate) bad.push("left squashed or lifted: " + petHost.style.scale + " " + petHost.style.translate);
  if (Math.abs(winState.x + petOff.x - r.x) > 3 || Math.abs(winState.y + petOff.y - r.y) > 3) bad.push("window not at the pet " + JSON.stringify([winState, petOff, r]));
  if (r.x < area.x0 - S / 2 || r.x > area.x1 - S / 2 || r.y > area.y1 + 4) bad.push("off the screen " + JSON.stringify(r)); if (document.querySelectorAll(".poof").length) bad.push("smoke left behind");
  if (!bad.length) return log("OK" + (first ? " (a moment ago: " + first + ")" : ""));
  first = bad.join(" | "); if (go === 2) return log("BROKEN " + first + (arena ? " opened by " + arena.by : ""));
  await sleep(4000); if (bubbleOpen) await hideBubble(); await sleep(400);
  }
}
// friends drop by on their own every so often (not while you're deep in work)
let nextVisitAt = Date.now() + rand(6, 12) * 60e3;
setInterval(() => {
  const mode = settings.visitors || "sometimes";
  if (DEMO || mode === "off" || visit || Date.now() < nextVisitAt) return;
  // never while you're working, in a call, or watching something fullscreen
  if (activity.state !== "awake" || working() || inCall() || bubbleOpen || napping || dragging || falling || jumping) return;
  if (fullscreenHere) return;
  // (on battery friends still come by, just less often; a walking pet stops to say hi)
  nextVisitAt = Date.now() + (mode === "often" ? rand(12, 25) : rand(35, 70)) * (saver ? 1.6 : 1) * 60e3;
  if (walking) stopWalking();
  startVisit(false).then((ok) => { if (!ok) nextVisitAt = Date.now() + rand(3, 6) * 60e3; }); // (couldn't right now: try again soon)
}, 30e3);

// ================================================================== focus timer
let focusEnd = 0, focusTimer = null;
const focusLabel = document.createElement("div");
focusLabel.id = "focus";
wrap.appendChild(focusLabel);
const focusLen = () => clamp(Number(settings.focus_minutes) || 25, 5, 180);
async function startFocus(min = focusLen()) {
  if (visit) visit.aborted = "busy";
  if (place && place.s === "wall") await jumpOffWall();
  focusEnd = Date.now() + min * 60e3;
  stopWalking();
  rest = "sit";
  clearInterval(focusTimer);
  focusTimer = setInterval(tickFocus, 1000);
  tickFocus();
  applyMood();
  currentView = "msg";
  say(`${window.Voice.line(species(), "focus")} (${min} min)`);
}
function tickFocus() {
  const left = focusEnd - Date.now();
  if (left <= 0) return endFocus(true);
  const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
  focusLabel.textContent = `${m}:${String(s).padStart(2, "0")}`;
}
function endFocus(done) {
  clearInterval(focusTimer);
  focusEnd = 0;
  focusLabel.textContent = "";
  applyMood();
  if (!done) return;
  setTempMood("happy", 2600);
  feel("win");
  xpEvent("focus");
  currentView = "msg";
  showBubble(`<div class="title"><span>Focus done!</span></div><div class="msg">Nice work. Stand up, stretch, drink some water.</div>`,
    [{ label: "Again", run: () => { hideBubble(); startFocus(focusLen()); } }, { icon: "m-x", aria: "Close", cls: "x", run: hideBubble }], 20000);
}

// ================================================================== menu-bar icon = your pet
const FACE = { x0: 6, x1: 26, h: 18 };
function updateTrayIcon() {
  if (DEMO) return;
  try {
    const src = window.PixelPet.render(window.PixelPet.resolve(settings.species), { mode: "front", phase: 1, tail: 0, eyes: "open" });
    const n = src.width, q = n / 32, d = src.getContext("2d").getImageData(0, 0, n, n).data; // (64 for the people)
    // Just the head, ears included: the top FACE.h rows of the sprite, middle columns
    // only (so tails and paws stay out). A whole body is too small to read up there.
    let top = n;
    for (let i = 0; i < n * n && top === n; i++) if (d[i * 4 + 3] > 0) top = Math.floor(i / n);
    let x0 = n, y0 = n, x1 = -1, y1 = -1;
    for (let y = top; y < Math.min(n, top + FACE.h * q); y++) for (let x = FACE.x0 * q; x < FACE.x1 * q; x++) if (d[(y * n + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < 0) return;
    // Every pet gets the same square box (macOS shows it 18pt tall), fitted by its
    // biggest side, so a wide frog face and tall bunny ears look equally big.
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const side = Math.max(w, h) + 2, k = 6;
    const c = document.createElement("canvas");
    c.width = c.height = side * k;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(src, x0, y0, w, h, Math.round((side - w) / 2) * k, Math.round((side - h) / 2) * k, w * k, h * k);
    c.toBlob(async (b) => {
      if (!b) return;
      const bytes = Array.from(new Uint8Array(await b.arrayBuffer()));
      invoke("set_tray_icon", { png: bytes }).catch(() => {});
    }, "image/png");
  } catch (e) { console.error(e); }
}

// ================================================================== switching pets: a pixel smoke "poof"
// The old pet crouches, a puff of pixel smoke covers it, and the new pet pops out
// of the cloud, lands, looks at you and introduces itself.
const POOF = window.PixelPet.poofFrames();
let swapping = false, swapTo = "";
async function poofSwap(to) {
  swapTo = to; // (changed your mind while the smoke is up? the newest pick is the one that steps out)
  if (swapping) return;
  swapping = true;
  stopWalking();
  if (napping) wake();
  if (bubbleOpen && currentView === "msg") { closeBubbleQuiet(); layout(); } // (the new pet doesn't finish the old one's sentence)
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  cv.className = "poof";
  wrap.appendChild(cv);
  const ctx = cv.getContext("2d");
  const show = (i) => { ctx.clearRect(0, 0, 32, 32); ctx.drawImage(POOF[i], 0, 0); };
  sprite.set({ mode: "sit", eyes: "closed" });          // old pet crouches…
  await sleep(140);
  for (let i = 0; i < 3; i++) { show(i); await sleep(70); }  // …poof!
  const species = swapTo;
  sprite.set({ species, mode: "front", eyes: "surprised" }); // swap behind the smoke
  for (let i = 3; i < POOF.length; i++) { show(i); await sleep(80); }
  cv.remove();
  wrap.classList.remove("popin"); void wrap.offsetWidth; wrap.classList.add("popin");
  setTimeout(() => wrap.classList.remove("popin"), 500);
  rest = "front";
  setTempMood("happy", 2500);
  swapping = false;
  if (swapTo !== species) return poofSwap(swapTo);
  setTimeout(() => { if (!bubbleOpen && !swapping && sprite.state.species === species) say(window.Voice.line(species, "intro", { name: settings.pet_name })); }, 450);
  scheduleBehavior(6000);
}

// ================================================================== the look: hats + seasons
// What the pet wears (a hat you picked, headphones in your music app, a witch hat
// on Halloween...) and the season's little touches: falling leaves, snow, petals,
// and an accent color in the speech bubbles.
const seasonalHat = () => (settings.seasonal !== false ? window.Cosmetics.seasonInfo().hat : "");
let lookTimer = null;
function applyLook() {
  if (!sprite) return;
  const wear = window.Cosmetics.wear(settings, activity.state === "awake" ? activity.category : "", species());
  if (sprite.state.wear !== wear) {
    const had = sprite.state.wear;
    sprite.set({ wear, hat: "" });
    if (had !== undefined && !swapping) squish();
    clearTimeout(lookTimer);
    lookTimer = setTimeout(updateTrayIcon, 300);
  }
  const sea = window.Cosmetics.seasonInfo();
  if (settings.seasonal !== false) { root.dataset.season = window.Cosmetics.season(); root.style.setProperty("--chip-on", sea.accent); }
  else { delete root.dataset.season; root.style.removeProperty("--chip-on"); }
}
setInterval(applyLook, 30 * 60e3); // the season can change overnight
// seasonal touches drifting down past the pet now and then
function driftParticle(name) {
  const el = window.PixelPet.icon(name, Math.max(2, Math.round(S / 40)));
  el.classList.add("drift");
  el.style.left = rand(S * 0.1, S * 0.9) + "px";
  el.style.setProperty("--sway", rand(-18, 18) + "px");
  el.style.setProperty("--fall", S + "px");
  el.style.animationDuration = rand(2.6, 3.6) + "s";
  sparkles.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
setInterval(() => {
  if (settings.seasonal === false || document.hidden || !sprite || bubbleOpen || dragging || Math.random() < 0.55) return;
  const fx = window.Cosmetics.seasonInfo().fx;
  if (!fx.length) return;
  const n = 1 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) setTimeout(() => driftParticle(pick(fx)), i * 700);
}, 25000);

// ================================================================== settings
function applyTheme() {
  if (settings.theme === "light" || settings.theme === "dark") root.dataset.theme = settings.theme;
  else delete root.dataset.theme;
}
let shownDisplay = null;
async function applySettings(first = false) {
  if (typeof applyCaptureHidden === "function") applyCaptureHidden();
  if (typeof powerTick === "function" && !first) powerTick();
  if (shownDisplay === null) shownDisplay = settings.display || "";
  const prevS = S;
  S = SIZES[settings.size] || SIZES.m;
  applyTheme();
  const species = window.PixelPet.resolve(settings.species);
  // another pet or size in the middle of a visit or a move: that ends first
  if (!first && sprite && (visit || arena || scripted) && (prevS !== S || sprite.state.species !== species)) {
    sendFriendHome(); leaveArena(); scripted = 0;
    await sleep(80);
  }
  if (!sprite) {
    sprite = window.PixelPet.create(petHost, species);
    sprite.set({ flip: facing < 0 });
    updateTrayIcon();
  } else if (swapping || sprite.state.species !== species) {
    if (first) sprite.set({ species });
    else await poofSwap(species);
    updateTrayIcon();
  }
  applyLook();
  applyMood();
  if (first || !place) return;
  for (let i = 0; i < 600 && inMotion(); i++) await sleep(16);
  if ((settings.display || "") !== shownDisplay) {
    shownDisplay = settings.display || "";
    await refreshMonitor();
    const r0 = petRect();
    if (!onThisScreen(r0.x + S / 2, r0.y + S / 2)) return moveHome();
  }

  stopWalking();
  if (prevS !== S && place.s === "free") { place.x += (prevS - S) / 2; place.y += (prevS - S) / 2; }
  const r = petRect();
  if (settings.roam && place.s === "free") return fallFrom(r.x, r.y);
  if (place.s === "wall" && (!settings.roam || settings.roam_level !== "explorer")) return fallFrom(r.x, r.y);
  if (place.s === "ledge" && (!settings.roam || settings.roam_level === "chill")) return fallFrom(r.x, r.y);
  clampPlace();
  await layout();
  scheduleBehavior(3000);
}

// ================================================================== events from the app
// the window under the pet moved, closed or was minimized: look now, not at the next check
listen("ride-changed", (e) => {
  if (!place || place.s !== "ledge" || place.id !== e.payload) return;
  if (rideBusy) { rideAgain = true; return; }
  if (!rideTimer) return;
  clearTimeout(rideTimer);
  rideLoop();
});
listen("activity", (e) => {
  const was = activity.state;
  if (DEEP.includes(activity.category) || DEEP.includes(e.payload.category)) lastDeepAt = Date.now();
  const prevAct = activity;
  activity = e.payload;
  if (window.__awake) activity.state = "awake"; // (test copy only)
  if (activity.state === "sleepy" && was !== "sleepy") beforeAway = prevAct.project || "";
  noticeScreen(prevAct, activity);
  if (activity.state === "sleepy") { stopWalking(); if (visit) visit.aborted = "away"; }
  if (was === "sleepy" && activity.state !== "sleepy") {
    rest = "stand"; stillSince = Date.now(); happened("back", 40e3);
    // you're back: come say hi
    if (settings.roam && settings.follow_mouse && place && place.s === "ground" && prof().social > 0.2) setTimeout(async () => {
      const c = await cursorLogical();
      if (!c || !idleish() || bubbleOpen) return;
      const r = range();
      const t = clamp(c.x + (c.x > place.x ? -S : S), r.min, r.max);
      if (Math.abs(t - place.x) > 60) walkTo(t, () => { rest = "front"; applyMood(); react("comeback", 2); scheduleBehavior(); }, { speed: 1.6 });
    }, 1500);
  }
  applyLook();
  applyMood();
  reactToActivity();
});
// a window title that's really a project name, not "Untitled" or "New Tab"
function realProject(name) {
  const n = String(name || "").trim();
  if (n.length < 2 || n.length > 40) return false;
  if (/^(untitled|new tab|new document|new project|document ?\d*|home|start|welcome|settings|preferences|downloads|desktop|documents|inbox)\b/i.test(n)) return false;
  return /[a-z]/i.test(n);
}
listen("say", (e) => {
  const p = e.payload;
  // the first thing you see in the morning is a hello, not "welcome back"
  if (p.kind === "back" && !doneToday("hello")) { if (canSpeak("high")) sayHello(); return; }
  if (visit || scripted) return; // busy hanging out with a friend
  if (p.kind && p.kind.startsWith("project") && !realProject(p.project)) return;
  if (p.kind && p.kind.startsWith("project") && Date.now() - lastSpoke < 45e3) return; // just said something
  if (bubbleOpen && currentView !== "msg") return;
  if (inCall()) return;
  if (p.kind && p.kind.startsWith("project")) {
    // not every project gets a comment, and they come out of the hourly budget
    if (Math.random() < 0.35 || !canSpeak("normal")) return;
    spokenAt.push(Date.now());
  }
  let key = p.kind;
  if (p.kind === "back" && realProject(beforeAway) && Math.random() < 0.45) { key = "back_project"; p.project = beforeAway; }
  const text = (key && window.Voice.line(species(), key, p)) || p.text;
  if (p.mood === "tired") setTempMood("tired", 15000);
  else setTempMood("happy", 2500);
  say(text);
});
// ---------- you finished something
// The pet reacts like it knows what you made (a song, a beat, a video, a
// thumbnail…) and says so in its own words, with the file right there.
function niceTitle(file) {
  const t = String(file || "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  return t.length > 30 ? t.slice(0, 28).trim() + "…" : t;
}
function whatIsIt(kind, file) {
  const n = String(file || "").toLowerCase();
  if (kind === "audio") return /stem/.test(n) ? "stems" : /beat|instrumental|\binst\b/.test(n) ? "beat" : /loop/.test(n) ? "loop" : /\bmix|master/.test(n) ? "mix" : /demo/.test(n) ? "demo" : "song";
  if (kind === "video") return /\.gif$/.test(n) ? "GIF" : /short|reel|tiktok|vertical/.test(n) ? "short" : /trailer|teaser/.test(n) ? "trailer" : /intro|outro/.test(n) ? "intro" : "video";
  return /thumb/.test(n) ? "thumbnail" : /logo/.test(n) ? "logo" : /cover|album/.test(n) ? "cover art" : /banner|header/.test(n) ? "banner" : /poster|flyer/.test(n) ? "poster" : /icon/.test(n) ? "icon" : "image";
}
function finishedSummary(events) {
  let songs = 0, videos = 0, images = 0, other = 0;
  for (const e of events || []) {
    const k = String(e.kind || "").toLowerCase();
    if (/song|bounce/.test(k)) songs++;
    else if (/video/.test(k)) videos++;
    else if (/image/.test(k)) images++;
    else if (/export|finished/.test(k)) other++;
  }
  const n = (c, w) => (c ? [`${c} ${w}${c > 1 ? "s" : ""}`] : []);
  const parts = [...n(songs, "song"), ...n(videos, "video"), ...n(images, "image"), ...n(other, "thing")];
  return parts.length ? parts.join(", ") + " finished" : "";
}
demoHandlers.__export = () => onExport({ payload: { kind: "audio", label: "Finished a song in Ableton", app: "Ableton", name: "TRASH V5.wav", size: "49 MB", path: "", seconds: 38, extra: "" } });
listen("export", (e) => { finishedQ.push({ e, t: Date.now() }); nextFinished(); });
// (never over a game, a recap, a call or a friend's visit: it waits for a good moment, up to 10 minutes)
const finishedQ = []; let finishedTimer = null;
function nextFinished() {
  clearTimeout(finishedTimer);
  while (finishedQ.length && Date.now() - finishedQ[0].t > 10 * 60e3) finishedQ.shift();
  if (!finishedQ.length) return;
  const busy = hiddenUntil || ducked || dragging || falling || jumping || visit || scripted || swapping || inCall() || (bubbleOpen && currentView !== "msg");
  if (!busy) onExport(finishedQ.shift().e);
  if (finishedQ.length) finishedTimer = setTimeout(nextFinished, busy ? 2000 : 9500);
}
function onExport(e) {
  if (settings.celebrate_exports === false || ducked) return;
  const x = e.payload;
  const title = niceTitle(x.name), what = whatIsIt(x.kind, x.name);
  // remember what you finished today: a second version of the same thing, or a big day, gets its own line
  const m = memNow();
  m.finished = (m.finished || []).filter((f) => Date.now() - f.t < 18 * 3600e3);
  const again = !!x.again || m.finished.some((f) => f.title === title && Date.now() - f.t < 4 * 3600e3);
  m.finished.push({ title, t: Date.now() });
  saveMem();
  const count = m.finished.length;
  const key = again ? "done_again" : [3, 5, 10].includes(count) ? "done_many" : x.kind === "audio" ? "done_audio" : x.kind === "video" ? "done_video" : "done_image";
  const line = window.Voice.line(species(), key, { title, what, n: count, app: x.app || "" });
  const kicker = esc(x.app ? `Finished in ${x.app}` : "Finished");
  const fileIcon = x.kind === "audio" ? "f-audio" : x.kind === "video" ? "f-video" : "f-image";
  const fileColor = x.kind === "audio" ? "#8a6cf0" : x.kind === "video" ? "#f0643f" : "#3fa2e0";
  setTempMood("happy", 2600);
  feel("win");
  currentView = "msg";
  lastSpoke = Date.now();
  showBubble(
    `${kicker ? `<div class="kicker">${kicker}</div>` : ""}
     <div class="donetitle">${esc(title)}</div>
     <div class="msg" style="margin-top:6px">${esc(line)}</div>
     <div class="filechip${x.path ? " pull" : ""}" data-path="${esc(x.path || "")}">${iconHtml(fileIcon, fileColor)}<span class="fn">${esc(x.name)}</span><span class="sz">${esc(x.size)}</span></div>`,
    [
      { icon: "m-folder", label: "Show file", cls: "primary", run: () => { showFile(x.path); hideBubble(); } },
      { icon: "m-x", aria: "Close", cls: "x", run: hideBubble },
    ],
    9000
  );
  happened("finished", 90e3); // (once the note has closed: the real celebration)
}
listen("tray", async (e) => {
  if (e.payload === "toggle") return hiddenUntil ? showAgain() : hideForAWhile(Infinity);
  if (hiddenUntil) await showAgain();
  if (e.payload === "today") showRecap(1);
  else if (e.payload === "week") showRecap(7);
  else if (e.payload === "focus") { if (focusEnd) { endFocus(false); say("Focus stopped."); } else startFocus(focusLen()); }
});
listen("settings-changed", (e) => {
  settings = { ...settings, ...e.payload };
  applySettings();
});

// re-check the screen now and then (Dock changed, apps opened/closed, display unplugged...)
setInterval(async () => {
  if (walking || dragging || falling || jumping || scripted) return;
  const before = JSON.stringify([area, dock]);
  await refreshMonitor();
  const r0 = place && petRect();
  if (r0 && !visit && !onThisScreen(r0.x + S / 2, r0.y + S / 2)) return moveHome(); // display unplugged / picked another
  if (walking || dragging || falling || jumping || scripted) return; // (set off while macOS was answering)
  if (JSON.stringify([area, dock]) !== before && place && place.s === "ground" || misplaced()) { clampPlace(); layout(); }
}, 15000);

// ================================================================== start
(async () => {
  try { settings = { ...settings, ...(await invoke("get_settings")) }; } catch {}
  await refreshProgress();
  // surprise me: a random (unlocked) pet each time Desk Pet starts
  if (settings.random_pet) {
    const pool = Object.keys(window.PETS).filter((id) => petUnlocked(id) && id !== window.PixelPet.resolve(settings.species));
    if (pool.length) {
      const id = pick(pool);
      const next = { ...settings, ...window.Cosmetics.bringOut(settings, id) };
      settings = next;
      invoke("save_settings", { settings: next }).catch(() => {});
    }
  }
  await applySettings(true);
  // come back on the display it was on last time (unless one is picked in Settings)
  try {
    const raw = JSON.parse(localStorage.getItem("deskpet.place2") || "null");
    if (raw && Number.isFinite(raw.x)) monitorHint = raw.s === "free" ? { x: raw.x + S / 2, y: raw.y + S / 2 } : { x: raw.x, y: Number.isFinite(raw.sy) ? raw.sy : 300 };
  } catch {}
  await refreshMonitor();
  place = loadPlace() || groundAt(area.x0 + S / 2 + 40);
  if (settings.roam && place.s === "free") place = groundAt(place.x + S / 2);
  clampPlace();
  setFacing(1);
  await layout();
  if (win && !ducked && !hiddenUntil) { try { await win.show(); } catch {} }
  setTimeout(() => {
    let met = false;
    try { met = !!localStorage.getItem("dp-met"); localStorage.setItem("dp-met", "1"); } catch {}
    if (met) { sayHello(); if (!settings.hobbies_asked) setTimeout(askHobbies, 25e3); return; } // (hello: only once a day)
    markToday("hello");
    askHobbies(true);
  }, 700);
  scheduleBehavior(9000);
})();

// ================================================================== what are you into?
// Asked once, the first time you meet. Your goals and unlocks follow the answer, so they're
// always things you'd do anyway. Skipping is fine: then everything counts. (Change it in Settings.)
async function askHobbies(first) {
  let tries = 0; try { tries = +(localStorage.getItem("dp-hobq") || 0); } catch {}
  if (settings.hobbies_asked || (tries > 2 && !first)) return;
  if (!first && (bubbleOpen || visit || working() || fullscreenHere || inCall() || document.hidden)) return setTimeout(askHobbies, 60e3); // (another time)
  try { localStorage.setItem("dp-hobq", String(tries + 1)); } catch {}
  const picked = [...(settings.hobbies || [])];
  const answer = (list) => {
    const next = { ...settings, hobbies: list, hobbies_asked: true };
    settings = next; invoke("save_settings", { settings: next }).catch(() => {});
    hideBubble(); setTimeout(() => { if (list.length) feel("win"); say((list.length ? "Ooh, nice. We'll get along! " : "A bit of everything, got it! ") + "Click me to see your day, right-click for more.", 7000); }, 350);
  };
  currentView = "hobbies";
  setTempMood("happy", 3000);
  const ready = () => { const b = bubbleActions.querySelector(".primary"); b.style.opacity = picked.length ? "" : ".45"; b.disabled = !picked.length; };
  showBubble(`<div class="hobq"><div class="title"><span>${first ? `Hi! I'm ${esc(settings.pet_name)}.` : "Quick question!"}</span></div><div class="note">What are you into? I'll pick goals that fit, so you can unlock everything your way.</div></div>`,
    [{ label: "That's me", cls: "primary", run: () => answer(picked) }, { label: "Skip", run: () => answer([]) }], 5 * 60e3, { extra: window.Hobbies.grid(picked, ready) });
  ready();
}

// ================================================================== battery saver
// On battery or in Low Power Mode the pet takes it easy: fewer walks and tricks,
// slower redraws, no floating particles or music bopping, no surprise visits,
// and lazier checks. Settings → Behavior → "Battery saver".
let saver = false;
async function powerTick() {
  if (DEMO) return;
  let on = false;
  if (settings.battery_saver !== false) { try { on = !!(await invoke("power_saver")); } catch {} }
  if (on !== saver) { saver = on; window.__petSaver = on; if (!on) scheduleBehavior(); }
}
setInterval(powerTick, 30e3);
setTimeout(powerTick, 1500);

// ================================================================== staying out of recordings
// Recording your screen (OBS, ⌘⇧5, QuickTime) or sharing it (Zoom, Teams, Meet,
// Discord…)? The pet ducks out of sight, friends too, and pops back when you're
// done. Settings → Behavior → "Hide when recording or sharing". macOS is also
// asked to leave the pet out of captures, for recorders that still listen.
let ducked = false;
let duckN = 0;
async function duckTick() {
  if (DEMO || (saver && ++duckN % 2)) return;
  const on = settings.hide_when_recording !== false;
  let why = null;
  if (on) { try { why = await invoke("screen_captured"); } catch {} }
  if (why && !ducked) {
    ducked = true;
    if (bubbleOpen) closeBubbleQuiet();
    sendFriendHome();
    stopWalking();
    try { await win.hide(); } catch {}
  } else if (!why && ducked) {
    ducked = false;
    if (!hiddenUntil) await showAgain();
  }
}
setInterval(duckTick, 2000);
const applyCaptureHidden = () => { if (!DEMO) invoke("set_capture_hidden", { hidden: settings.hide_when_recording !== false }).catch(() => {}); };

// ================================================================== asking for window-title access (macOS)
// Without "Screen Recording" the pet only knows app names, not project names.
// It asks once, nicely: Allow pops the macOS prompt (or opens the right page in
// System Settings), then it waits for you to flip the switch and restarts
// itself so it takes effect. "Not now" asks again in a few days; "Don't ask
// again" means never (it's still in Settings → Tracking).
const PERM_KEY = "dp-perm-screen";
let permWatch = null;
async function askScreenAccess(force = false) {
  if (DEMO || !IS_MAC) return;
  let ok = null;
  try { ok = await invoke("screen_permission"); } catch {}
  if (ok !== false) return;
  if (!force) {
    let pref = null;
    try { pref = JSON.parse(localStorage.getItem(PERM_KEY) || "null"); } catch {}
    if (pref && (pref.never || Date.now() < pref.until)) return;
    if (settings.track_projects === false) return;
    // a good moment: not mid-something, not talking already
    if (bubbleOpen || visit || dragging || falling || focusEnd || inCall()) { setTimeout(() => askScreenAccess(), 60e3); return; }
  }
  const remember = (v) => { try { localStorage.setItem(PERM_KEY, JSON.stringify(v)); } catch {} };
  currentView = "msg";
  setTempMood("happy", 2500);
  showBubble(
    `<div class="kicker">One quick thing</div>
     <div class="title"><span>Can I see window titles?</span></div>
     <div class="note">Then I'll know <b>which project</b> you're on (“Chapter 3”, “Vlog ep 12”), not just the app. macOS calls this <b>Screen Recording</b>, but I never record or look at your screen. Only the title text.</div>`,
    [
      { label: "Allow", cls: "primary", run: () => { hideBubble(); invoke("request_screen_permission"); waitForScreenAccess(); } },
      { label: "Not now", run: () => { remember({ until: Date.now() + 3 * 86400e3 }); hideBubble(); } },
      { label: "Never", run: () => { remember({ never: true }); hideBubble(); say("Okay! It's in Settings → Tracking if you change your mind."); } },
    ],
    45000
  );
}
// after "Allow": macOS shows its own prompt or System Settings. Coach you through
// it, then restart (the permission only kicks in for a fresh start).
function waitForScreenAccess() {
  clearInterval(permWatch);
  const t0 = Date.now();
  let offered = false;
  setTimeout(() => {
    if (!bubbleOpen) say("Turn on the switch next to Desk Pet, then I'll restart myself.", 9000);
  }, 1500);
  permWatch = setInterval(async () => {
    let ok = null;
    try { ok = await invoke("screen_permission"); } catch {}
    if (ok) {
      clearInterval(permWatch);
      setTempMood("happy", 2500);
      feel("win");
      say("Got it, thank you! Restarting so it kicks in…", 2600);
      setTimeout(() => invoke("restart_app"), 2800);
      return;
    }
    // macOS often reports it only after a restart: offer one once they're back from Settings
    if (!offered && Date.now() - t0 > 8000 && !bubbleOpen) {
      offered = true;
      currentView = "msg";
      showBubble(`<div class="msg">Switched it on? I need a quick restart to see it.</div>`,
        [{ label: "Restart me", cls: "primary", run: () => invoke("restart_app") }, { icon: "m-x", aria: "Close", cls: "x", run: hideBubble }], 60000, { compact: true });
    }
    if (Date.now() - t0 > 5 * 60e3) clearInterval(permWatch);
  }, 1500);
}
setTimeout(() => askScreenAccess(), 20000);
listen("ask-screen-access", () => askScreenAccess(true));

// ================================================================== demo mode (plain browser)
function demoInvoke(cmd, args) {
  if (cmd === "get_settings") return Promise.resolve(window.DEMO_SETTINGS || {});
  if (cmd === "get_progress") return Promise.resolve({ level: 3, xp: 400, into: 70, need: 240, streak: 4, best_streak: 4, achievements: [{ id: "export_10", name: "Ten and counting", desc: "Finish 10 songs, videos or images", tier: "rare", art: "rocket", unlocked: true, have: 10, need: 10 }], pets: [{ id: "corgi", unlocked: true, how: "" }, { id: "rook", unlocked: true, how: "" }] });
  if (cmd === "get_recap") {
    const k = args.days === 1 ? 1 : 5;
    return Promise.resolve({
      days: args.days, active_days: args.days === 1 ? 1 : 5, total_seconds: 15720 * k,
      by_category: [{ name: "editing", seconds: 6100 * k }, { name: "music", seconds: 4200 * k }, { name: "coding", seconds: 3000 * k }, { name: "browsing", seconds: 2420 * k }],
      by_project: [
        { name: "Vlog ep 12", app: "Premiere Pro", category: "editing", seconds: 5400 * k },
        { name: "night drive beat", app: "FL Studio", category: "music", seconds: 4200 * k },
        { name: "Pong", app: "Godot", category: "coding", seconds: 3000 * k },
        { name: "thumb_v3", app: "Photoshop", category: "design", seconds: 700 * k },
      ],
      by_app: [], timeline: [],
      events: [{ time: "21:14", kind: "Finished a video in Premiere Pro", detail: "Vlog ep 12 FINAL.mp4 (1.2 GB)" }],
      text: "",
    });
  }
  if (cmd === "get_week") return Promise.resolve(window.DEMO_WEEK ? window.DEMO_WEEK() : { from: "2026-12-21", to: "2026-12-27", before_seconds: 0, week: { days: [], total_seconds: 0, active_days: 0, by_app: [], by_project: [], by_category: [], finished: [] } });
  if (cmd === "ai_recap") return new Promise((res) => setTimeout(() => res("Big Premiere day — Vlog ep 12 got almost 2 hours and you exported it! The night drive beat is coming along too. Pong hasn't had love in a few days, maybe a quick session tomorrow?"), 1200));
  return Promise.resolve();
}
if (DEMO) {
  window.demo = {
    export: (kind = "video", name = "Vlog ep 12 FINAL.mp4") => demoHandlers.export({ payload: { kind, label: "Finished a video in Premiere Pro", app: "Premiere Pro", name, size: "1.2 GB", path: "", seconds: 340, extra: "" } }),
    say: (t) => demoHandlers.say({ payload: { text: t } }),
    activity: (a) => demoHandlers.activity({ payload: a }),
    settings: (s) => demoHandlers["settings-changed"]({ payload: { ...settings, ...s } }),
    notice: (n) => demoHandlers.progress({ payload: n }), menu: () => wrap.dispatchEvent(new MouseEvent("contextmenu")), startFocus,
    walkTo, landAt, throwFrom, fallFrom, showRecap, hideBubble, setTempMood, tryJumpToLedge, tryWall, jumpOffWall, hopDown, jumpTo, behave,
    get place() { return place; }, get mode() { return sprite && sprite.state.mode; }, get S() { return S; }, get rect() { return petRect(); }, get dock() { return dock; }, get wins() { return wins; },
  };
}
