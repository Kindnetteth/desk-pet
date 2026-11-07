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

const CAT = {
  editing:  { emoji: "🎬", mood: "focus", label: "Editing" },
  music:    { emoji: "🎧", mood: "music", label: "Music" },
  design:   { emoji: "🎨", mood: "focus", label: "Design" },
  coding:   { emoji: "💻", mood: "focus", label: "Code / game dev" },
  gaming:   { emoji: "🎮", mood: "happy", label: "Gaming" },
  browsing: { emoji: "🔎", mood: "idle",  label: "Browsing" },
  chatting: { emoji: "💬", mood: "idle",  label: "Chatting" },
  listening:{ emoji: "🎧", mood: "music", label: "Listening" },
  watching: { emoji: "🍿", mood: "happy", label: "Watching" },
  reading:  { emoji: "📖", mood: "idle",  label: "Reading" },
  other:    { emoji: "",   mood: "idle",  label: "Other" },
};
// What kind of moment is this? Rust decides the scene; the pet only picks a face,
// lines and behaviour from it. `look()` falls back to category for older data.
const SCENE = {
  work:      { emoji: "🎬", mood: "focus", label: "Working" },
  watching:  { emoji: "🍿", mood: "happy", label: "Watching" },
  listening: { emoji: "🎧", mood: "music", label: "Listening" },
  gaming:    { emoji: "🎮", mood: "happy", label: "Gaming" },
  meeting:   { emoji: "📞", mood: "idle",  label: "In a call" },
  reading:   { emoji: "📖", mood: "idle",  label: "Reading" },
  browsing:  { emoji: "🔎", mood: "idle",  label: "Browsing" },
  chatting:  { emoji: "💬", mood: "idle",  label: "Chatting" },
  other:     { emoji: "",   mood: "idle",  label: "Other" },
  away:      { emoji: "",   mood: "sleepy", label: "Away" },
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

const sceneOf = () => activity.scene || (["editing", "music", "design", "coding"].includes(activity.category) ? "work" : activity.category || "other");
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
  const lookAtYou = hovering || bubbleOpen || (typeof nearCursor !== "undefined" && nearCursor);
  if (!walking && !falling && mode !== "sleep" && lookAtYou) mode = "front";
  if (place && place.s === "wall") mode = walking ? "walk" : "stand"; // clinging to the wall
  if (typeof caught !== "undefined" && caught) mode = "front"; // caught in mid-air: dangling from your hand
  else if (lift) mode = "air"; // mid-pounce: the leap
  else if (landPose) mode = landPose; // touching down / skidding: feet on the ground
  else if (falling) mode = (flight && flight.pose) || "air"; // thrown or falling: its own flying style
  else if (dragging) mode = "front"; // held: looking at you, swinging from your hand
  sprite.set({ mode, eyes });
}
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
function burst(n = 8) {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n;
    particle(i % 2 ? "spark" : "heart", i * 40, Math.cos(a) * S * 0.4, Math.sin(a) * S * 0.35 - 10);
  }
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
function hearts() { for (let i = 0; i < 4; i++) particle("heart", i * 140); }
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
let programmaticUntil = 0;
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
function landingBelow(cx, feet) {
  let best = groundAt(cx), bestY = feetY(best.lvl);
  for (const w of wins) {
    if (w.y < feet - 2 || w.y >= bestY) continue;
    const seg = segmentsFor(w).find(([a, b]) => cx >= a + S * 0.25 && cx <= b - S * 0.25);
    if (seg) { const r = segRange(seg); best = { s: "ledge", id: w.id, rel: clamp(cx, r.min, r.max) - w.x }; bestY = w.y; }
  }
  return best;
}
const feetOf = (p) => (p.s === "ledge" ? (winById(p.id) || { y: area.y1 }).y : p.s === "ground" ? feetY(p.lvl) : area.y1);
const centreOf = (p) => (p.s === "ledge" ? (winById(p.id) || { x: 0 }).x + p.rel : p.x);

function setFacing(dir) {
  if (!dir || (place && place.s === "wall")) return;
  facing = dir > 0 ? 1 : -1;
  flipEl.style.transform = `scaleX(${facing})`;
}
// climbing pose: head up, paws on the wall (no spinning, it just grabs on)
// dir: -1 = climbing up (head up), 1 = climbing down (head down)
let wallDir = -1;
function setWallPose(side, dir = -1) {
  rotEl.style.transition = "none";
  if (!side) { rotEl.style.transform = ""; flipEl.style.transform = `scaleX(${facing})`; wallDir = -1; return; }
  wallDir = dir;
  flipEl.style.transform = "";
  rotEl.style.transform = side === "left"
    ? (dir < 0 ? "rotate(90deg) scaleX(-1)" : "rotate(90deg)")
    : (dir < 0 ? "rotate(-90deg)" : "rotate(-90deg) scaleX(-1)");
}

const seenWins = new Set();
let freshWin = null; // a window that just appeared: worth a look
async function refreshWins() {
  if (DEMO) { wins = (window.DEMO_WINS || []).map((w) => ({ ...w })); return; }
  if (!IS_MAC) { wins = []; return; }
  try {
    const [list, front] = await Promise.all([invoke("window_list"), invoke("active_window").catch(() => null)]);
    wins = (list || []).filter((w) => w.x < area.x1 && w.x + w.w > area.x0 && w.y < area.y1 && w.y + w.h > frame.y);
    // The app you're using is always in front, even if the window list skipped it
    // (some apps, like Photoshop, don't pass its "is this a real window?" check).
    // Without this, the pet could keep standing on a window that's now hidden behind it.
    if (front && front.w > 40 && front.h > 40) {
      const same = (w) => Math.abs(w.x - front.x) <= 4 && Math.abs(w.y - front.y) <= 4 && Math.abs(w.w - front.w) <= 4 && Math.abs(w.h - front.h) <= 4;
      if (!wins.some(same)) wins.unshift({ id: "front", x: front.x, y: front.y, w: front.w, h: front.h, stand: false });
    }
    const now = performance.now();
    for (const w of wins) {
      if (!seenWins.has(w.id)) {
        if (seenWins.size && w.stand !== false) freshWin = { id: w.id, at: now };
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
let monitorHint = null; // a point (logical) the pet should be near, e.g. where it was last time
async function pickMonitor() {
  let all = [];
  try { all = (await W.availableMonitors()) || []; } catch {}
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
  area = { x0: vis.x, y0: vis.y, x1: vis.x + vis.w, y1: vis.y + vis.h };
  dock = null;
  dockExact = false;
  if (!IS_MAC) return;

  const tB = frame.y + frame.h - (vis.y + vis.h), tL = vis.x - frame.x, tR = frame.x + frame.w - (vis.x + vis.w);
  if (tL > 8 || tR > 8) return; // Dock on the side: stay in the usable area, never behind it
  area = { x0: frame.x, y0: vis.y, x1: frame.x + frame.w, y1: frame.y + frame.h };
  if (tB <= 8) return; // Dock hidden: the real screen bottom is the floor
  const top = vis.y + vis.h;
  let r = null;
  try { r = await invoke("dock_rect"); } catch {}
  if (r && r.w > 20 && r.x < area.x1 && r.x + r.w > area.x0) {
    dock = { x: r.x - 4, y: top, w: r.w + 8 };
    dockExact = true;
    return;
  }
  let info = null;
  try { info = await invoke("dock_info"); } catch {}
  if (info && info.edge === "bottom") {
    const L = Math.min(info.length, frame.w);
    dock = { x: frame.x + frame.w / 2 - L / 2, y: top, w: L };
  } else {
    area = { x0: vis.x, y0: vis.y, x1: vis.x + vis.w, y1: vis.y + vis.h }; // unknown Dock: stay above it
  }
}

async function setWin(x, y, w, h) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  programmaticUntil = performance.now() + 500;
  if (DEMO) {
    winState = { x, y, w, h };
    Object.assign(stage.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    return;
  }
  const jobs = [];
  if (w !== winState.w || h !== winState.h) jobs.push(win.setSize(new DPI.LogicalSize(w, h)));
  if (x !== winState.x || y !== winState.y) jobs.push(win.setPosition(new DPI.LogicalPosition(x, y)));
  winState = { x, y, w, h };
  try { await Promise.all(jobs); } catch (e) { console.error(e); }
}

let layoutSeq = 0;
async function layout(prOverride) {
  const seq = ++layoutSeq;
  const pr = prOverride || petRect();
  let wx = pr.x, wy = pr.y, ww = S, wh = S;
  let bh = 0, ov = 0, bw = BUBBLE_W, bx = 0;
  if (bubbleOpen) {
    bw = bubble.offsetWidth || BUBBLE_W; // short lines get a small bubble
    bh = bubble.offsetHeight + 20; // room for the pixel border, shadow and tail
    bubbleAbove = pr.y - area.y0 > bh + 20;
    // the sprite has headroom at the top of its box; let the bubble tuck into it
    ov = bubbleAbove && place.s !== "wall" ? S * 0.12 : -6;
    // where the bubble sits: over the pet, leaning away from a visiting friend
    // (but never so far its tail can't point at the pet), kept on screen
    const shift = visit ? -visit.side * Math.min(S * 0.55, bw / 2 - 26) : 0;
    bx = clamp(pr.x + S / 2 - bw / 2 + shift, area.x0 + 12, area.x1 - bw - 12); // room for the pixel border + shadow
    // the window wraps both the pet and the bubble, so neither ever gets cut off
    wx = Math.min(pr.x, bx) - 10;
    ww = Math.max(pr.x + S, bx + bw) + 10 - wx;
    wh = S + bh - ov;
    wy = clamp(bubbleAbove ? pr.y - bh + ov : pr.y, area.y0, area.y1 - wh);
  }
  const off = { x: pr.x - wx, y: pr.y - wy };
  const resized = ww !== winState.w || wh !== winState.h;
  if (resized) stage.style.opacity = "0";
  await setWin(wx, wy, ww, wh);
  if (seq !== layoutSeq) return;
  petOff = off;
  lastRect = { ...pr };
  Object.assign(wrap.style, { left: off.x + "px", top: off.y + "px", width: S + "px", height: S + "px" });
  if (bubbleOpen) {
    const bl = Math.round(bx - wx);
    bubble.style.left = bl + "px";
    bubble.style.top = (bubbleAbove ? off.y - bh + ov + 8 : off.y + S - ov + 12) + "px";
    bubble.style.setProperty("--tail", clamp(off.x + S / 2 - bl, 16, bw - 16) + "px");
    bubble.classList.toggle("below", !bubbleAbove);
  }
  requestAnimationFrame(() => { stage.style.opacity = "1"; });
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
function gaitMotion(now, fast) {
  const g = gait();
  if (g === "hop" || g === "bounce") {
    const per = g === "hop" ? (fast ? 340 : 520) : (fast ? 280 : 420);
    const t = (now % per) / per;
    const h = S * (g === "hop" ? (fast ? 0.3 : 0.17) : (fast ? 0.16 : 0.09));
    return { dy: Math.sin(Math.PI * t) * h, rot: 0, t };
  }
  if (g === "float") return { dy: S * 0.07 + Math.sin(now / 240) * S * 0.04, rot: fast ? -6 : 0 };
  // a gentle side-to-side rock on short quick steps (penguins barely tilt; ducks a bit more)
  if (g === "waddle") { const amp = species() === "duck" ? 4.5 : 3; return { dy: 0, rot: Math.round(Math.sin(now / (fast ? 55 : 85)) * amp * 10) / 10 }; }
  if (g === "lumber") return { dy: Math.abs(Math.sin(now / (fast ? 90 : 140))) * 2, rot: Math.sin(now / (fast ? 90 : 140)) * 2.5 };
  return { dy: 0, rot: 0 };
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
  setFacing(dir);
  const base = ({ chill: 34, curious: 48, explorer: 60 }[settings.roam_level] || 48) * prof().speed * (opts.speed || 1);
  const speed = place.s === "wall" ? base * 0.6 : base;
  running = place.s !== "wall" && speed > 140;
  let vel = 0; // chase: current speed (px/s), accelerating toward the target
  const top = opts.run ? opts.run * prof().speed : 0;
  let last = performance.now();
  const startedAt = last;
  let busy = false;
  const tick = () => {
    if (!walking) return;
    const now = performance.now();
    lastWalkTick = now;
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
        setAlong(alongOf() + dir * speed * ease * dt);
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
      rect = hop ? { x: place.x - S / 2, y: hop.fromY - S } : petRect();
      if (lift && !hop) rect = { x: rect.x, y: rect.y - liftAt(now) };
      else if (!hop && place.s !== "wall") {
        const m = gaitMotion(now, running);
        rect = { x: rect.x, y: rect.y - m.dy };
        setGaitRot(m.rot);
      }
      if (!hop && !opts.follow && ((dir > 0 && v >= Math.min(target, r.max)) || (dir < 0 && v <= Math.max(target, r.min)))) {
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
    walkTimer = setTimeout(tick, lift || opts.follow ? 30 : ["hop", "bounce", "float"].includes(gait()) ? 35 : 50); // every step moves a real window
  };
  tick();
}
const walkP = (target) => new Promise((res) => walkTo(target, res));
// whoever was waiting on the current walk (an interrupted walk still "finishes",
// or a visit or a quirk waiting on it would wait forever and freeze the pet)
let walkDone = null;
function settleWalk() { const d = walkDone; walkDone = null; if (d) setTimeout(d, 0); }
function stopWalking() {
  lift = null;
  running = false;
  setGaitRot(0);
  if (!walking) return;
  walking = false;
  settleWalk();
  if (hop) { place = { s: "ground", x: hop.toX, lvl: hop.lvl }; hop = null; }
  clearTimeout(walkTimer);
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
  petOff = { x: 0, y: 0 };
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
  petOff = { x: 0, y: 0 };
  Object.assign(wrap.style, { left: "0px", top: "0px" });
  await setWin(from.x, from.y, S, S);
  const tmp = place; place = dest; const to = petRect(); place = tmp;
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
    const x = from.x + (to.x - from.x) * t;
    const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * c + t * t * to.y;
    if (grabbed()) { jumping = false; return stopMidAir(winState.x, winState.y); }
    await setWin(x, y, S, S);
    if (t >= 1) break;
  }
  place = dest;
  jumping = false;
  squish();
  applyMood();
  await layout();
  savePlace();
  if (place.s === "ledge") { startRide(); xpEvent("ride"); }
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
  petOff = { x: 0, y: 0 };
  Object.assign(wrap.style, { left: "0px", top: "0px" });
  setTempMood("surprised", 1600);
  await refreshWins();
  const dest = landingBelow(px + S / 2, py + S);
  const destFeet = feetOf(dest);
  let y = py, v = 0, last = performance.now();
  while (y < destFeet - S) {
    await sleep(16);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    v += 2400 * dt;
    y = Math.min(destFeet - S, y + v * dt);
    if (grabbed()) return stopMidAir(px, winState.y);
    await setWin(px, y, S, S);
  }
  place = dest;
  // touch down: squash, dust, a beat crouched before it stands up
  landPose = "crouch";
  applyMood();
  const hard = landImpact(v);
  await sleep(70 + hard * 150);
  landPose = null;
  falling = false;
  setTempMood("happy", 1200);
  await layout();
  savePlace();
  if (place.s === "ledge") startRide();
  scheduleBehavior();
}

// ---------------------------------------------------------------- riding windows
// While standing on a window, keep checking it: if you move it, the pet gets
// startled and jumps off; it also hops off when the window goes (almost) full
// screen or something covers its spot, and falls when the window closes.
let rideTimer = null, rideBusy = false, lastMoveAt = 0, saidWhee = 0;
function stopRide() { clearTimeout(rideTimer); rideTimer = null; }
function startRide() { stopRide(); rideTimer = setTimeout(rideLoop, 60); }
async function rideLoop() {
  rideTimer = null;
  if (!place || place.s !== "ledge") return;
  if (!rideBusy && !jumping && !falling && !dragging) {
    rideBusy = true;
    const prev = winById(place.id);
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
      return startledJump(w.x - prev.x);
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
  rideTimer = setTimeout(rideLoop, fast ? 30 : 450);
}

// jump off a window that's being moved, away from the direction it's going
async function startledJump(dx) {
  const r = lastRect || petRect();
  const away = dx > 0 ? -1 : dx < 0 ? 1 : facing;
  const cx = clamp(r.x + S / 2 + away * S * 0.9, area.x0 + S / 2, area.x1 - S / 2);
  await refreshWins();
  const below = landingBelow(cx, r.y + S + 4);
  // (if the window just moved down under me, that's where I land: back on it, wherever it is now)
  if (below.s === "ledge") { const bw = winById(below.id); if (bw) below.rel = cx - bw.x; }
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
    if (preferId != null && w.id !== preferId) return;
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
  react("ride", 0.5);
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
    if (["editing", "coding", "design", "music"].includes(activity.category)) ms *= 1.6;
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
  const busy = bubbleOpen || dragging || walking || falling || jumping || hovering || playing || visit;
  if (busy || !place) return scheduleBehavior();
  if (focusEnd) return scheduleBehavior(15000); // guarding your focus session
  if (inCall()) return scheduleBehavior(20000); // you're on a call: sit still
  if (activity.state === "sleepy") {
    if (place.s === "wall") await jumpOffWall();
    return scheduleBehavior();
  }
  if (napping) return scheduleBehavior(20000);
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
  // its own little habits: zoomies, stretches, looking around…
  if (Math.random() < 0.38 && (await quirk())) return scheduleBehavior();
  // sometimes just sit down, or turn and look at you
  if (Math.random() < 0.3 / P.energy) {
    rest = pick(["sit", "stand", "front", "front"].filter((r) => r !== rest));
    if (Math.random() < 0.5) setFacing(-facing);
    applyMood();
    return scheduleBehavior();
  }
  const r = range();
  const maxD = (lvl === "chill" ? 200 : lvl === "curious" ? 380 : 500) * Math.min(1.4, P.energy);
  const d = rand(60, maxD) * (Math.random() < 0.5 ? -1 : 1);
  let target = alongOf() + d;
  if (target < r.min || target > r.max) target = alongOf() - d;
  const dash = Math.abs(target - alongOf()) > 160 && Math.random() < 0.15 + P.energy * 0.25;
  walkTo(target, () => { if (Math.random() < 0.5) { rest = pick(["sit", "front"]); applyMood(); } scheduleBehavior(); }, { speed: dash ? 3.4 : 1 });
}

// ---------- quirks: each personality has its own little habits
const QUIRKS = {
  sassy: ["snub", "groom", "bow"], mystic: ["look", "spark"], derp: ["zoomies", "hop", "bow"], clever: ["look", "pace", "leap"],
  dramatic: ["pose", "hop", "smoke"], sweet: ["binky", "binky", "wave"], proper: ["look", "wave"], zen: ["leap", "leap", "meditate"],
  hype: ["zoomies", "bow"], cozy: ["stretch", "groom"], snacky: ["munch", "zoomies"], chill: ["stretch", "meditate"],
  sleepy: ["stretch", "yawn"], shy: ["peek", "hop"], chaos: ["zoomies", "spin"], bamboo: ["munch", "stretch"],
  fluffy: ["hop", "stretch"], foodie: ["munch", "look"], drowsy: ["yawn", "stretch"], sneaky: ["peek", "look"],
  smiley: ["hop", "wave"], majestic: ["pose", "spark"], wise: ["look", "meditate"], blob: ["hop", "spin"], robot: ["look", "spark"],
};
// show off: each kind of animal's signature move, on demand
async function doTrick() {
  if (!place || dragging || falling || jumping || visit) return;
  if (place.s === "wall") await jumpOffWall();
  if (napping) wake();
  stopWalking();
  clearTimeout(behaveTimer);
  const g = gait(), r = range(), x0 = alongOf();
  const far = clamp(x0 + (x0 < (r.min + r.max) / 2 ? 1 : -1) * rand(220, 320), r.min, r.max);
  setTempMood("happy", 4000);
  if (g === "hop" || g === "bounce") {
    await leapInPlace(S * 1.1);            // a big leap…
    await walkHost(far, 3.6);               // …then hop-dash across
    await leapInPlace(S * 0.6);
  } else if (g === "bound" || g === "dog") {
    rest = "bow"; applyMood(); await sleep(700); // play bow…
    await walkHost(far, 4.2);               // …zoomies at a full gallop
    hopOnce(); await sleep(300);
    await walkHost(x0, 4);
  } else {
    await walkHost(far, 3.8);               // waddle-sprint, lumber, swoop, march
    hopOnce(); await sleep(300);
    await walkHost(x0, 3.4);
  }
  rest = "front"; applyMood(); burst(6);
  scheduleBehavior();
}

async function leapInPlace(h) {
  if (!place || place.s === "wall" || walking || bubbleOpen || !sprite) return;
  sprite.set({ mode: "crouch" });
  await sleep(160);
  const r0 = petRect();
  jumping = true; jumpStart = performance.now();
  try {
    lift = { t0: performance.now(), dur: 520, h };
    applyMood();
    while (lift) {
      if (grabbed()) { jumping = false; return stopMidAir(winState.x, winState.y); }
      await setWin(r0.x, r0.y - liftAt(performance.now()), S, S);
      await sleep(16);
    }
  } finally { jumping = false; lift = null; }
  await setWin(r0.x, r0.y, S, S);
  lastRect = r0;
  applyMood();
}
function hopOnce() { wrap.classList.remove("hop"); void wrap.offsetWidth; wrap.classList.add("hop"); setTimeout(() => wrap.classList.remove("hop"), 460); }
async function quirk() {
  if (!place || place.s === "wall" || bubbleOpen || hovering) return false;
  const kind = pick(QUIRKS[window.Voice.voiceOf(species())] || ["look"]);
  const still = () => !walking && !dragging && !bubbleOpen && !visit && place && place.s !== "wall";
  switch (kind) {
    case "zoomies": { // dash off, skid, dash back
      if (place.s !== "ground") return false;
      const r = range(), d = rand(140, 260) * (Math.random() < 0.5 ? -1 : 1);
      const a = clamp(place.x + d, r.min, r.max), back = clamp(place.x - d * 0.4, r.min, r.max);
      await walkHost(a, 3.6);
      if (!still()) return true;
      setTempMood("happy", 1200); hopOnce(); await sleep(350);
      await walkHost(back, 3.3);
      return true;
    }
    case "pace": { // thinking, walking back and forth
      const r = range(), x0 = alongOf();
      for (const dx of [50, -50]) { if (!still()) break; await walkHost(clamp(x0 + dx, r.min, r.max), 0.8); await sleep(500); }
      return true;
    }
    case "hop": hopOnce(); await sleep(520); if (Math.random() < 0.5) { hopOnce(); await sleep(520); } particle("spark", 0); return true;
    case "spin": setFacing(-facing); await sleep(220); setFacing(-facing); await sleep(220); setFacing(-facing); hopOnce(); return true;
    case "look": { // glance one way, the other, then at you
      rest = "stand"; applyMood(); setFacing(-facing); await sleep(900);
      if (!still()) return true;
      setFacing(-facing); await sleep(800);
      rest = "front"; applyMood();
      return true;
    }
    case "peek": rest = "front"; applyMood(); await sleep(700); rest = "sit"; setFacing(-facing); applyMood(); return true;
    case "snub": rest = "sit"; setFacing(-facing); applyMood(); return true; // turns its back on you. classic.
    case "pose": rest = "front"; applyMood(); particle("spark", 0, -16); particle("spark", 180, 16); setTempMood("happy", 1500); return true;
    case "spark": rest = "front"; applyMood(); for (let i = 0; i < 3; i++) particle("spark", i * 220); return true;
    case "wave": rest = "front"; applyMood(); hopOnce(); particle("heart", 200); return true;
    case "groom": rest = "sit"; applyMood(); squish(); await sleep(700); squish(); return true;
    case "stretch": case "bow": // a big stretch / play bow, then back up
      rest = "bow"; applyMood(); await sleep(rand(900, 1500)); rest = Math.random() < 0.5 ? "stand" : "front"; applyMood(); return true;
    case "leap": await leapInPlace(S * rand(0.6, 1)); return true; // fox pounce, frog hop
    case "binky": { // a bunny's happy twist-jump
      setTempMood("happy", 1600);
      const l = leapInPlace(S * 0.5);
      await sleep(200); setFacing(-facing); await l; particle("heart", 0); return true;
    }
    case "smoke": setTempMood("happy", 1500); particle("smoke", 0, facing * 14, -18); particle("smoke", 260, facing * 20, -24); return true;
    case "yawn": rest = "sit"; setTempMood("tired", 2500); particle("z", 300); return true;
    case "meditate": rest = "sit"; setTempMood("focus", 6000); particle("spark", 400); return true;
    case "munch": rest = "sit"; applyMood(); for (let i = 0; i < 3; i++) { squish(); await sleep(380); } particle("heart", 0); return true;
  }
  return false;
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
  const m = Math.floor(secs / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

// how long a bubble stays up on its own when nobody's reading it
const AUTO_HIDE = { menu: 10000, today: 25000, week: 25000, ai: 30000 };
// little pixel icons for buttons, drawn in the bubble's ink colour
const btnIcon = (name) => window.PixelPet.icon(name, 2, getComputedStyle(root).getPropertyValue("--ink").trim() || "#241c2e");
let bubbleSeq = 0;
async function showBubble(html, actions = [], autoHideMs = 0, opts = {}) {
  stopWalking();
  bubbleSeq++;
  if (!autoHideMs && actions.length) autoHideMs = AUTO_HIDE[currentView] || 0;
  bubbleBody.innerHTML = html;
  bubbleActions.innerHTML = "";
  bubbleActions.classList.toggle("menu", currentView === "menu");
  bubble.classList.toggle("compact", !!opts.compact);
  for (const a of actions) {
    const b = document.createElement("button");
    if (a.icon) b.appendChild(btnIcon(a.icon));
    b.appendChild(document.createTextNode(a.label));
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
}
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
const closesOnOutsideClick = () => currentView !== "msg" || bubbleActions.children.length > 0;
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
// both of those only run while a bubble is actually open
let bubbleWatch = null;
function watchBubble() {
  if (bubbleWatch) return;
  let n = 0;
  const tick = async () => {
    if (!bubbleOpen) { bubbleWatch = null; btnWasDown = false; return; }
    // never let one failed check stop the loop (that left bubbles up for good)
    try {
      await outsideClickTick();
      if (++n % 6 === 0) await autoHideTick();
    } catch (e) { console.error("bubble watch", e); }
    bubbleWatch = setTimeout(tick, 80);
  };
  bubbleWatch = setTimeout(tick, 80);
}
if (DEMO) document.addEventListener("mousedown", (e) => { if (bubbleOpen && closesOnOutsideClick() && !bubble.contains(e.target) && !wrap.contains(e.target)) hideBubble(); });

function navActions(active) {
  const mk = (id, label, run) => ({ label, run, cls: active === id ? "on" : "" });
  return [
    mk("today", "Today", () => showRecap(1)),
    mk("week", "Week", () => showRecap(7)),
    mk("ai", "AI recap", () => showAi(active === "week" ? 7 : 1)),
    { label: "✕", cls: "x", run: hideBubble },
  ];
}

async function showRecap(days) {
  currentView = days === 1 ? "today" : "week";
  let r;
  try { r = await invoke("get_recap", { days }); }
  catch (e) { return say("Couldn't read my notes: " + e); }
  await refreshProgress();
  const period = days === 1 ? "Today" : "This week";
  const lv = progress ? `<span class="lv">Lv ${progress.level}</span>` : "";
  let html = `<div class="title"><span>${period}</span>${lv}</div>`;
  if (r.total_seconds < 60) {
    html += `<div class="note">Nothing yet… I'm watching (politely) 👀</div>`;
    return showBubble(html, navActions(currentView));
  }
  // one friendly line that sums it up
  const cats = r.by_category || [];
  const top = cats.find((c) => !["other", "browsing", "chatting", "listening"].includes(c.name)) || cats[0];
  const verb = (top && { editing: "editing", music: "making music", design: "designing", coding: "building", gaming: "gaming", watching: "watching", reading: "reading", browsing: "browsing", chatting: "chatting", listening: "listening" }[top.name]) || "busy";
  const finished = finishedSummary(r.events);
  let line = `<b>${fmt(r.total_seconds)}</b> active · mostly ${verb}`;
  if (finished) line += ` · ${finished} 🎉`;
  html += `<div class="sum">${line}</div>`;
  html += `<div class="catbar">` + cats.map((c) =>
    `<span title="${esc((CAT[c.name] || CAT.other).label)} ${fmt(c.seconds)}" style="width:${(c.seconds / r.total_seconds) * 100}%;background:var(--${CAT[c.name] ? c.name : "other"})"></span>`
  ).join("") + `</div>`;
  // named projects, plus each app's time that had no project (Claude, Finder, a browser…)
  const inProjects = {};
  for (const p of r.by_project) inProjects[p.app] = (inProjects[p.app] || 0) + p.seconds;
  const loose = r.by_app.map((a) => ({ name: a.name, app: "", category: a.category, seconds: a.seconds - (inProjects[a.name] || 0) }));
  const list = [...r.by_project, ...loose].filter((it) => it.seconds >= 60).sort((a, b) => b.seconds - a.seconds);
  for (const it of list.slice(0, 5)) {
    const c = CAT[it.category] ? it.category : "other";
    const app = it.app && it.app !== it.name ? `<span class="app">${esc(it.app)}</span>` : "";
    html += `<div class="row"><span class="dot" style="background:var(--${c})"></span><span class="name">${esc(it.name)}${app}</span><span class="t">${fmt(it.seconds)}</span></div>`;
  }
  const extra = [];
  if (days > 1) extra.push(`Active ${r.active_days} of ${days} days`);
  if (progress && progress.streak > 1) extra.push(`🔥 ${progress.streak}-day streak`);
  if (extra.length) html += `<div class="note">${extra.join(" · ")}</div>`;
  showBubble(html, navActions(currentView));
}

async function showAi(days) {
  currentView = "ai";
  showBubble(`<div class="msg thinking">${esc(settings.pet_name)} is thinking<span>.</span><span>.</span><span>.</span></div>`, []);
  setTempMood("focus", 60000);
  try {
    const text = await invoke("ai_recap", { days });
    xpEvent("ai");
    setTempMood("happy", 4000);
    showBubble(`<div class="msg">${esc(text)}</div>`, navActions("ai"));
  } catch (e) {
    setTempMood("surprised", 2500);
    showBubble(`<div class="msg">${esc(e)}</div>`, [
      { label: "Open settings", run: () => { hideBubble(); invoke("open_settings"); } },
      { label: "✕", cls: "x", run: hideBubble },
    ]);
  }
}

// speech: the words type out one by one while the pet bobs along
let typeTimer = null;
function say(text, ms, extra = [], opts = {}) {
  if (ducked) return; // hiding from a screen recording: not a peep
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
  down = { x: e.screenX, y: e.screenY, gx: e.clientX - petOff.x, gy: e.clientY - petOff.y };
  dragStarted = false;
  // grabbed in mid-air: freeze right here (the flight loop sees this next frame)
  if (falling || jumping || lift) { caught = true; setTempMood("surprised", 900); applyMood(); }
});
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
    stopWalking();
    if (bubbleOpen) { closeBubbleQuiet(); await layout(); }
    setTempMood("surprised", 900);
    if (win) {
      // from here on, every window move is *you* (not the pet walking), and we
      // watch for the release straight away, even before the first move arrives
      programmaticUntil = 0;
      dragSamples = [];
      stopRide();
      setWallPose(null);
      dragging = true;
      // carry it ourselves when we can see the mouse button (Mac, Windows). macOS's
      // own window drag tries to tile/snap the pet at the screen edges and doesn't
      // report how fast you were moving; elsewhere fall back to the OS drag.
      let ok = null;
      try { ok = await invoke("pointer"); } catch {}
      if (ok && ok[2] != null) return carry(grab);
      win.startDragging().catch(() => {});
      watchRelease();
      // didn't actually move (let go right away)? don't stay stuck in "dragging"
      setTimeout(() => { if (dragging && !dragSamples.length && !releaseTimer && !moveDebounce) dragging = false; }, 1500);
    }
  }
});
window.addEventListener("blur", () => { down = null; });
// a lost mouse-up while holding a caught pet: let it drop after a moment
setInterval(async () => {
  if (!caught || dragging || DEMO) return;
  let held = null;
  try { held = await invoke("mouse_down"); } catch {}
  if (held === false && caught && !dragging) { caught = false; down = null; if (!falling) fallFrom(winState.x + petOff.x, winState.y + petOff.y); }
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

function onPetClick() {
  squish();
  if (visit) { visitPoked(true); return; }
  if (napping) { wake(false); return; }
  if (bubbleOpen && currentView !== "msg") return hideBubble();
  showRecap(1);
}

wrap.addEventListener("dblclick", () => {
  setTempMood("celebrate", 1800);
  hearts();
});

wrap.addEventListener("contextmenu", async (e) => {
  e.preventDefault();
  if (visit) visit.aborted = "busy";
  currentView = "menu";
  await refreshProgress();
  const b = bondOf(species());
  const lv = b ? `<span class="lv">♥ ${b.level}</span>` : "";
  const days = daysTogether();
  const together = days > 1 ? `Together ${days} days` : "Just met";
  const bar = b ? `<div class="meta">${esc(b.title)} · ${together}</div><div class="xpbar bond" title="${b.into}/${b.need} to bond ${b.level + 1}"><span style="width:${Math.round((b.into / b.need) * 100)}%"></span></div>` : "";
  const you = progress ? `<div class="meta">You · level ${progress.level}${progress.streak > 1 ? ` · ${progress.streak}-day streak` : ""}</div><div class="xpbar" title="${progress.into}/${progress.need} XP"><span style="width:${Math.round((progress.into / progress.need) * 100)}%"></span></div>` : "";
  showBubble(`<div class="title"><span>${esc(settings.pet_name)}</span>${lv}</div>${bar}${you}`, [
    { icon: "chart", label: "Today's recap", run: () => showRecap(1) },
    focusEnd ? { icon: "stop", label: "Stop focus", run: () => { hideBubble(); endFocus(false); } } : { icon: "clock", label: `Focus for ${focusLen()} min`, run: () => { hideBubble(); startFocus(focusLen()); } },
    { icon: "star", label: "Do a trick", run: async () => { await hideBubble(); doTrick(); } },
    { icon: "paw", label: "Play chase", run: async () => { await hideBubble(); const c = await cursorLogical(); if (!c || !place || (place.s !== "ground" && place.s !== "ledge")) return say("Put me down somewhere first!"); startPlay(c); } },
    { icon: "friend", label: "Invite a friend", run: async () => { await hideBubble(); visitAborted = false; if (!(await startVisit(true))) say(window.Voice.flavor(species(), "Nobody's free right now. Try again in a bit!")); } },
    { icon: "gear", label: "Settings", run: () => { hideBubble(); invoke("open_settings"); } },
    { icon: "x", label: "Close", cls: "x", run: hideBubble },
  ]);
});

// petting: stroke it by moving your mouse back and forth over it (no clicking:
// clicking and dragging picks it up). It reacts to every stroke, leaning into
// your hand with happy eyes, so you can tell it's working.
let strokes = 0, lastX = null, lastDir = 0, strokeTimer = null, hintTimer = null;
wrap.addEventListener("mouseenter", () => {
  hovering = true;
  if (playing) return caughtCursor();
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
wrap.addEventListener("mouseleave", () => { hovering = false; strokes = 0; lastX = null; clearTimeout(hintTimer); petHost.style.rotate = ""; setTimeout(applyMood, 600); });
wrap.addEventListener("mousemove", (e) => {
  if (down || dragging || e.buttons) { lastX = null; return; } // holding it, not petting it
  if (lastX != null) {
    const dx = e.clientX - lastX;
    if (Math.abs(dx) > 2) {
      const dir = Math.sign(dx);
      if (dir !== lastDir) {
        strokes++; lastDir = dir;
        // lean into it
        petHost.style.rotate = `${dir * 3}deg`;
        if (strokes >= 2 && tempMood !== "love") setTempMood("happy", 800);
        if (strokes % 2 === 0) particle("heart", 0, rand(-8, 8), -rand(18, 26));
      }
    }
  }
  lastX = e.clientX;
  clearTimeout(strokeTimer);
  strokeTimer = setTimeout(() => { strokes = 0; petHost.style.rotate = ""; }, 700);
  if (strokes >= 5) {
    strokes = 0;
    petHost.style.rotate = "";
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
  for (let i = 0; i < 3 + tier; i++) particle("heart", i * 120);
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
    if (carrying || (!dragging && performance.now() < programmaticUntil)) return; // that was the pet moving itself
    if (!dragging) { stopRide(); setWallPose(null); dragSamples = []; }
    dragging = true;
    if (visit) visit.aborted = "drag";
    stopWalking();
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
  dragging = false;
  caught = false;
  clearTimeout(moveDebounce);
  moveDebounce = null;
  const v = released ? dragVelocity() : { x: 0, y: 0 };
  dragSamples = [];
  try {
    const sf = await win.scaleFactor();
    const p = await win.outerPosition();
    winState.x = Math.round(p.x / sf);
    winState.y = Math.round(p.y / sf);
  } catch {}
  const px = winState.x + petOff.x, py = winState.y + petOff.y;
  monitorHint = { x: px + S / 2, y: py + S / 2 };
  await refreshMonitor(); // maybe dropped on another display
  if (bubbleOpen) closeBubbleQuiet();
  // it lives on the display picked in Settings: carried somewhere else, it pops back home
  if (settings.display && !onThisScreen(px + S / 2, py + S / 2)) return moveHome();
  if (settings.roam && Math.hypot(v.x, v.y) > 380) return throwFrom(px, py, v.x, v.y);
  await landAt(px, py);
  react("drop");
}

async function throwFrom(px, py, vx, vy) {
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
  petOff = { x: 0, y: 0 };
  Object.assign(wrap.style, { left: "0px", top: "0px" });
  flight = window.PixelPet.flight(species());
  setTempMood("surprised", 2500);
  if (vx) setFacing(Math.sign(vx));
  applyMood(); // the flying pose
  await refreshWins();
  let x = px, y = py, last = performance.now(), bonks = 0, bounces = 0, hardest = 0, impact = 0;
  const t0 = last;
  while (performance.now() - t0 < 6000) {
    await sleep(16);
    if (grabbed()) return stopMidAir(winState.x, winState.y);
    const now = performance.now();
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    const prevFeet = y + S;
    vy += 2400 * dt;
    vx *= 1 - 0.25 * dt; // a little air drag
    x += vx * dt;
    y += vy * dt;
    // the edges of the screen: bonk!
    if (x < area.x0 || x + S > area.x1) {
      const side = x < area.x0 ? "left" : "right";
      x = side === "left" ? area.x0 : area.x1 - S;
      // explorers sometimes just grab on
      if (settings.roam_level === "explorer" && y + S < area.y1 - S * 0.8 && Math.random() < 0.35) {
        place = { s: "wall", side, y: clamp(y + S / 2, area.y0 + S / 2, area.y1 - S / 2) };
        setWallPose(side);
        falling = false;
        setTempMood("happy", 1200);
        await layout();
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
    if (flight.tilt) setGaitRot(Math.round(clamp(Math.atan2(vy, Math.abs(vx) + 260) * 57.3, -flight.tilt, flight.tilt)));
    else if (flight.wobble) setGaitRot(Math.round(Math.sin((now - t0) / 70) * flight.wobble));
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
  if (grabbed()) return stopMidAir(winState.x, winState.y);
  falling = false;
  // only a real smack into the wall makes it see stars (and not even every time)
  const dizzy = hardest > 1100 && Math.random() < 0.6;
  setTempMood(dizzy ? "dizzy" : bonks ? "surprised" : "happy", dizzy ? 1800 : 1200);
  if (dizzy) seeStars();
  await layout();
  savePlace();
  if (place.s === "ledge") startRide();
  react(bonks ? "bonk" : "thrown", 2);
  scheduleBehavior();
}
async function landAt(px, py) {
  stopRide();
  setWallPose(null);
  if (!settings.roam) {
    place = { s: "free", x: px, y: py };
    clampPlace();
    setTempMood("happy", 1000);
    await layout();
    savePlace();
    return;
  }
  const cx = px + S / 2, feet = py + S;
  // let go right at the edge of the screen → grab the wall (Explorer)
  if (settings.roam_level === "explorer" && feet < area.y1 - S * 0.6 && (px <= area.x0 + 14 || px + S >= area.x1 - 14)) {
    place = { s: "wall", side: px <= area.x0 + 14 ? "left" : "right", y: clamp(py + S / 2, area.y0 + S / 2, area.y1 - S / 2) };
    setWallPose(place.side);
    setTempMood("happy", 1000);
    applyMood();
    await layout();
    return scheduleBehavior();
  }
  await refreshWins();
  const dest = landingBelow(cx, feet - 24);
  if (Math.abs(feetOf(dest) - feet) <= 30) {
    place = dest;
    setTempMood("happy", 1200);
    await layout();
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
  if (n.kind === "level") return `⬆ Level up: ${n.title}`;
  if (n.kind === "achievement") return `${n.icon} ${n.title}`;
  if (n.kind === "bond") return `♡ Bond: ${(n.pet === species() ? settings.pet_name : (window.PETS[n.pet] || {}).name || n.pet)} · ${n.title}`;
  if (n.kind === "unlock") return `New friend: ${(window.PETS[n.pet] || {}).name || n.pet}`;
  return n.title || "";
}
function pumpNotices() {
  if (noticeBusy || !notices.length) return;
  const mode = settings.notices || "idle";
  if (mode === "off") {
    // no bubble: just a little sparkle (it's all in Settings → Progress)
    notices.length = 0;
    if (!dragging && !visit) { setTempMood("celebrate", 1600); burst(4); }
    return;
  }
  if (mode === "idle" && activity.state === "awake" && working()) return retryNotices(30e3);
  if (ducked || dragging || falling || jumping || visit || playing || (bubbleOpen && currentView !== "msg")) return retryNotices(2000);
  noticeBusy = true;
  setTempMood("celebrate", 2600);
  burst();
  currentView = "msg";
  if (notices.length > 1) {
    const all = notices.splice(0);
    const rows = all.slice(0, 4).map((n) => `<div class="row"><span class="name">${esc(noticeLine(n))}</span></div>`).join("");
    const more = all.length > 4 ? `<div class="meta">+${all.length - 4} more</div>` : "";
    showBubble(`<div class="kicker">While you were busy</div><div class="title"><span>${all.length} new things</span></div>${rows}${more}`,
      [{ label: "See all", run: () => { hideBubble(); invoke("open_settings"); } }, { label: "✕", cls: "x", run: hideBubble }], 7000);
  } else {
    const n = notices.shift();
    if (n.kind === "level") {
      showBubble(`<div class="kicker">You leveled up</div><div class="title"><span>⬆ ${esc(n.title)}</span></div>
        <div class="note">New friends unlock as you level up.</div>`, [{ label: "✕", cls: "x", run: hideBubble }], 5000);
    } else if (n.kind === "achievement") {
      showBubble(`<div class="kicker">Achievement unlocked</div><div class="title"><span>${esc(n.icon)} ${esc(n.title)}</span></div>
        <div class="note">${esc(n.desc)}</div>`, [{ label: "See all", run: () => { hideBubble(); invoke("open_settings"); } }, { label: "✕", cls: "x", run: hideBubble }], 5500);
    } else if (n.kind === "bond") {
      const def = window.PETS[n.pet] || { name: n.pet };
      const nm = n.pet === species() ? settings.pet_name : def.name;
      hearts();
      showBubble(`<div class="kicker">Bond level up ♡</div><div class="unlock">${spriteImg(n.pet, "love")}<div><div class="title"><span>${esc(nm)} · ${esc(n.title)}</span></div>
        <div class="note">${esc(n.desc)}. ${esc(window.Voice.line(n.pet, "bond") || "")}</div></div></div>`, [{ label: "✕", cls: "x", run: hideBubble }], 6000);
    } else if (n.kind === "unlock") {
      const def = window.PETS[n.pet] || { name: n.pet, blurb: "" };
      showBubble(`<div class="kicker">New friend unlocked!</div>
        <div class="unlock">${spriteImg(n.pet)}<div><div class="title"><span>${esc(def.name)}</span></div><div class="note">${esc(def.blurb)}</div></div></div>`,
        [{ label: "Switch to them", run: () => { hideBubble(); switchPet(n.pet); } }, { label: "Later", run: hideBubble }], 9000);
    }
  }
  // a minute of peace before the next one
  setTimeout(() => { noticeBusy = false; pumpNotices(); }, 60e3);
}
function defaultNames() { return Object.values(window.PETS).map((p) => p.name).concat(["Bit", "Sprout"]); }
async function switchPet(id) {
  const next = { ...settings, species: id };
  if (!settings.pet_name || defaultNames().includes(settings.pet_name)) next.pet_name = window.PETS[id].name;
  try { await invoke("save_settings", { settings: next }); } catch { settings = next; applySettings(); }
}

// ================================================================== noticing you
// Looks at you when your mouse comes close, glances toward it when it's around,
// and if you wiggle your mouse right next to it (and "Come to my mouse" is on,
// and you're not working), it wants to play chase.
let nearCursor = false, lastTurn = 0, sfCache = 1;
async function cursorLogical() {
  if (DEMO) return null;
  // (already in logical screen points, on every display)
  try { const c = await invoke("cursor_pos"); return c ? { x: c[0], y: c[1] } : null; } catch { return null; }
}
const idleish = () => !walking && !jumping && !falling && !dragging && !playing;
let samples = [], lastPlay = 0, noticeDelay = 350;
// checks quickly while your mouse is near the pet, lazily while it's far away
(function noticeLoop() { setTimeout(async () => { try { await noticeTick(); } finally { noticeLoop(); } }, noticeDelay); })();
async function noticeTick() {
  if (DEMO || document.hidden || !sprite || !place) return;
  const c = await cursorLogical();
  if (!c) return;
  {
    const r0 = lastRect || petRect();
    const far = Math.hypot(c.x - (r0.x + S / 2), c.y - (r0.y + S / 2)) > 650;
    noticeDelay = far && !playing && !hovering ? (saver ? 2500 : 1200) : (saver ? 700 : 350);
  }
  const r = lastRect || petRect();
  const px = r.x + S / 2, py = r.y + S / 2;
  // the "hovering" flag can get stuck if the window moves out from under the mouse
  if (hovering && !(c.x >= r.x && c.x <= r.x + S && c.y >= r.y && c.y <= r.y + S)) { hovering = false; applyMood(); }
  // wiggle detection (for play)
  const prev = samples[samples.length - 1];
  samples.push({ x: c.x, y: c.y, t: performance.now() });
  if (samples.length > 8) samples.shift();
  if (prev && !playing && !visit && !hovering && settings.roam && settings.follow_mouse && place.s !== "wall" && place.s !== "free" && activity.state === "awake" && !working()
      && performance.now() - lastPlay > 3 * 60e3 && Math.abs(c.y - py) < S * 1.2 && Math.abs(c.x - px) < S * 1.6) {
    let swings = 0, lastDir = 0;
    for (let i = 1; i < samples.length; i++) {
      const dx = samples[i].x - samples[i - 1].x;
      if (Math.abs(dx) > 25) { const d = Math.sign(dx); if (d !== lastDir) { swings++; lastDir = d; } }
    }
    if (swings >= 5 && !bubbleOpen) { samples = []; startPlay(c); return; }
  }
  if (!idleish() || hovering) return;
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
}

// ---------- play: chase the cursor
let playing = false, playEnd = 0, chaseX = null;
async function startPlay(c0) {
  if (playing || !place || (place.s !== "ground" && place.s !== "ledge")) return;
  wake();
  const w0 = place.s === "ledge" ? winById(place.id) : null;
  chaseX = w0 ? c0.x - w0.x : c0.x;
  playing = true;
  // the play bow: "let's go!" (then it sprints)
  if (["bound", "dog"].includes(gait())) { rest = "bow"; sprite && sprite.set({ mode: "bow", eyes: "happy" }); }
  else { sprite && sprite.set({ mode: "crouch", eyes: "happy" }); hopOnce(); }
  await sleep(450);
  if (!playing) return;
  playEnd = performance.now() + rand(7000, 11000);
  setTempMood("happy", 11000);
  if (Math.random() < 0.5) speak("play", {}, { priority: "react" });
  let lastPounce = 0;
  const poll = setInterval(async () => {
    const c = await cursorLogical();
    if (!c || !playing) return;
    const w = place.s === "ledge" ? winById(place.id) : null;
    chaseX = w ? c.x - w.x : c.x;
    // your cursor's just above its head? POUNCE
    const r = petRect(), cx = r.x + S / 2, now = performance.now();
    if (!lift && now - lastPounce > 650 && Math.abs(c.x - cx) < S * 0.9 && c.y < r.y + S * 0.35 && c.y > r.y - S * 1.7) {
      lastPounce = now;
      sprite && sprite.set({ mode: "crouch", eyes: "happy" }); // wind up…
      await sleep(90);
      if (!playing) return;
      lift = { t0: performance.now(), dur: 480, h: clamp(r.y + S * 0.45 - c.y, S * 0.35, S * 1.25) };
      applyMood(); // …and leap
      particle("spark", 60);
    } else if (!lift && Math.random() < 0.05) hopOnce(); // too excited to just run
  }, 70);
  walkTo(alongOf(), () => {
    clearInterval(poll);
    const was = playing;
    playing = false;
    chaseX = null;
    lastPlay = performance.now();
    if (!was) return;
    xpEvent("play");
    energy = Math.max(0, energy - 15);
    rest = "front";
    applyMood();
    if (Math.random() < 0.6) setTimeout(() => speak("play_tired", {}, { priority: "react" }), 300);
    scheduleBehavior();
  }, { follow: () => (playing && performance.now() < playEnd && chaseX != null ? chaseX : null), run: 520 });
}
function caughtCursor() {
  if (!playing) return;
  playing = false;
  stopWalking();
  setTempMood("celebrate", 1800);
  burst(6);
  xpEvent("play");
  lastPlay = performance.now();
  setTimeout(() => speak("caught", {}, { priority: "high" }), 200);
  scheduleBehavior();
}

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
const DEEP = ["editing", "music", "design", "coding"];
// Lines that assume you're making something. They must never fire while you're
// watching a movie, listening to music, playing a game or reading.
const WORK_ONLY = new Set([
  "enter_editing", "enter_music", "enter_design", "enter_coding",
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
  hearts();
  say(t);
  return true;
}
const ANNIVERSARIES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 730, 1000];
function checkAnniversary() {
  const n = daysTogether();
  if (!ANNIVERSARIES.includes(n) || (life.said && life.said["anniv" + n])) return false;
  if (!speak("anniv", { n }, { priority: "high", mood: "love", moodMs: 4000 })) return false;
  hearts();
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
  if (!sprite || !place || dragging || falling || jumping || bubbleOpen || visit) return false;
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
// a reaction without words: turn to you, hop, a heart or a note, a little sparkle
function nonVerbal(mood) {
  const r = Math.random();
  rest = "front"; applyMood();
  if (mood) setTempMood(mood, 1600);
  if (r < 0.3) { hopOnce(); particle("heart", 120); }
  else if (r < 0.55) particle(activity.category === "music" || activity.category === "listening" ? "note" : "spark", 0);
  else if (r < 0.8) { squish(); particle("heart", 0); }
  else setTempMood("happy", 1400);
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
let todayTotal = 0, yesterdayTotal = 0, todayWork = 0, yesterdayWork = 0, todayTop = null, lastRecapAt = 0, todayExports = 0;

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
      if (fav && Math.random() < 0.7 && speak("loves", { app }, { mood: "love" })) { lastEnter[scene] = now; hearts(); }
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
      else { hopOnce(); particle("spark", 100); cool("watch_next"); }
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
      if (mins >= 25 && cooled("saved", 3 * 3600e3) && Math.random() < 0.6 && speak("saved_long", { file: cur.file }, { mood: "happy" })) cool("saved");
    }
  }
  // the song changed (Spotify in front): a bop, sometimes a word about it
  if (cur.song && cur.song !== prev.song && now - lastSongAt > 90e3) {
    lastSongAt = now;
    const name = shortSong(cur.song);
    if (name && cooled("song", 40 * 60e3) && Math.random() < 0.3) { if (speak("song", { song: name }, { priority: "low", mood: "music" })) cool("song"); }
    else { hopOnce(); particle("note", 100); }
  }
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
  try {
    const [d1, d2] = await Promise.all([invoke("get_recap", { days: 1 }), invoke("get_recap", { days: 2 })]);
    const workSecs = (r) => (r.by_category || []).filter((c) => DEEP.includes(c.name)).reduce((a, c) => a + c.seconds, 0);
    todayTotal = d1.total_seconds;
    yesterdayTotal = Math.max(0, d2.total_seconds - d1.total_seconds);
    todayWork = workSecs(d1);
    yesterdayWork = Math.max(0, workSecs(d2) - todayWork);
    todayTop = (d1.by_project || []).find((p) => p.seconds >= 20 * 60 && DEEP.includes(p.category)) || null;
    todayExports = (d1.events || []).length;
    lastRecapAt = Date.now();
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
  if (now - lastRecapAt > 10 * 60e3) await refreshTotals();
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
  if (p.evt === "grabbed" && visit) { setTempMood("surprised", 2500); particle("bang", 0); }
  if (p.evt === "dropped" && visit) { setTempMood("happy", 1500); hopOnce(); }
  const k = p.evt + (p.id ? ":" + p.id : "");
  const r = vWaiters.get(k);
  if (r) { vWaiters.delete(k); r(p); }
});
const vWait = (key, ms) => new Promise((res) => {
  const t = setTimeout(() => { vWaiters.delete(key); res(null); }, ms);
  vWaiters.set(key, (p) => { clearTimeout(t); res(p || true); });
});
function friendsMem() { try { return JSON.parse(localStorage.getItem("dp-friends") || "{}"); } catch { return {}; } }
function saveFriends(m) { try { localStorage.setItem("dp-friends", JSON.stringify(m)); } catch {} }

function pickFriend() {
  const me = species(), f = friendsMem();
  const pool = Object.keys(window.PETS).filter((id) => id !== me && petUnlocked(id));
  if (!pool.length) return null;
  // friends you've seen before come back a bit more often, but everyone gets a turn
  const w = pool.map((id) => 1 + Math.min(5, (f[id] && f[id].visits) || 0) * 0.25);
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}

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
async function hostSay(text, ms) {
  if (!text || !visit || visit.aborted) return;
  vEmit({ cmd: "hush" });
  vEmit({ cmd: "pose", mode: visit.sitting ? "sit" : "stand", facing: -visit.side });
  say(text, (ms || readMs(text)) + 300, [], { who: settings.pet_name });
  await sleep(ms || readMs(text));
}
async function guestSay(text, ms) {
  if (!text || !visit || visit.aborted) return;
  if (bubbleOpen && currentView === "msg") { closeBubbleQuiet(); layout(); }
  setFacing(visit.side);
  if (!visit.sitting) vEmit({ cmd: "pose", mode: "front" });
  vEmit({ cmd: "say", text, who: visit.name, ms: (ms || readMs(text)) + 300 });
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
  if (onHost) { setTempMood("happy", 1500); hearts(); xpEvent("pet"); }
  else { vEmit({ cmd: "say", text: guestLine("v_poked"), who: visit.name, ms: 2600 }); }
}

async function startVisit(invited) {
  if (ducked) return false;
  if (!DEMO && (await checkFullscreen())) return false;
  if (visit || DEMO || !place || dragging || falling || jumping || playing || focusEnd || activity.state !== "awake") return false;
  if (bubbleOpen) { if (currentView !== "msg") return false; closeBubbleQuiet(); await layout(); }
  stopWalking();
  if (napping) wake();
  if (place.s === "wall") await jumpOffWall();
  if (place.s === "ledge") await hopDown();
  if (!place || (place.s !== "ground" && place.s !== "free")) return false;
  // on the Dock? hop down to the floor first, so the friend can walk in from the edge
  if (place.s === "ground" && place.lvl === "dock" && dock) {
    const left = place.x - dock.x < dock.x + dock.w - place.x;
    const t = left ? dock.x - BODY() - 12 : dock.x + dock.w + BODY() + 12;
    if (t > area.x0 + S / 2 && t < area.x1 - S / 2) await walkHost(t, 1.4);
  }
  const id = pickFriend();
  let plan = id && planVisit();
  // too close to the edge for a friend to walk in? scoot over a bit first
  if (plan && plan.arrive === "poof" && place && place.s === "ground" && place.lvl === "floor") {
    const [lo, hi] = surfaceLimits();
    const toward = dock ? (place.x < dock.x ? -1 : 1) : (place.x < (area.x0 + area.x1) / 2 ? -1 : 1);
    const t = toward < 0 ? lo + S * 1.25 : hi - S * 1.25;
    if (t >= lo && t <= hi && Math.abs(t - place.x) < 400) {
      await walkHost(t, 1.3);
      const again = planVisit();
      if (again) plan = again;
    }
  }
  if (!plan) return false;
  visit = { id, name: (window.PETS[id] || {}).name || id, ...plan, aborted: false, act: null, long: invited ? Math.random() < 0.6 : Math.random() < 0.35 };
  try { await runVisit(); }
  catch (e) { console.error("visit", e); }
  finally {
    vWaiters.clear();
    if (!DEMO) invoke("visitor_close").catch(() => {});
    visit = null;
    rest = "front";
    applyMood();
    scheduleBehavior(8000);
  }
  return true;
}

async function runVisit() {
  const v = visit;
  setFacing(v.side);
  rest = "stand";
  applyMood();
  const startX = v.arrive === "walk" ? v.startX : v.vx;
  const ready = vWait("ready", 6000);
  // (the window itself always opens on this screen; walking in, the friend slides into view)
  await invoke("visitor_open", { x: clamp(startX - S / 2, area.x0, area.x1 - S), y: v.feet - S, size: S });
  if (!(await ready)) throw new Error("visitor window didn't load");
  applyCaptureHidden(); // the friend stays out of captures too
  const shown = vWait("shown", 5000);
  vEmit({
    cmd: "init", species: v.id, S, x: startX, feet: v.feet, facing: -v.side, poof: v.arrive === "poof",
    area: { x0: area.x0, x1: area.x1, y0: area.y0 }, bubbleShift: v.side * S * 0.55,
    theme: settings.theme === "light" || settings.theme === "dark" ? settings.theme : null,
    hat: typeof seasonalHat === "function" ? seasonalHat() : "",
  });
  await shown;
  setTempMood("surprised", 1100); // who's that?
  if (v.arrive === "walk") {
    const arrived = vWait("arrived:in", 25000);
    vEmit({ cmd: "walk", x: v.vx, speed: 115 * guestProf().speed, id: "in" });
    await arrived;
  }
  if (v.aborted) return leave();
  await sleep(rand(200, 900));
  await greet();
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
  if (h >= 23 || h < 5) out.push({ id: "late", a: ["It's really late…", "Is it just me or is it super late?", "They're still up?"], b: ["Should we tell them to go to bed?", "Someone has to say it.", "Sleep is important, you know."], c: ["Go to bed! 🌙", "Bedtime! 🌙", "Sleep soon, okay? 🌙"], act: "stare", w: 6 });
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
function rememberTopic(id) { try { localStorage.setItem("dp-topics", JSON.stringify([...recentTopics().filter((t) => t !== id), id].slice(-8))); } catch {} }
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
const beat = () => sleep(rand(400, 1800)); // people don't talk on a metronome
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// hello, shaped by your history (and who happens to speak first)
async function greet() {
  const v = visit, mem = friendsMem()[v.id] || {};
  const n = mem.visits || 0, since = mem.last ? Date.now() - mem.last : Infinity;
  v.mem = mem;
  v.firstTime = n === 0;
  if (n === 0) { await hostSay(hostLine("v_meet")); await beat(); await guestSay(guestLine("v_meet_back")); return; }
  const [hk, gk, mood] =
    since > 5 * 864e5 ? ["v_long", "v_long_back", "happy"] :
    since < 3 * 3600e3 ? ["v_again", "v_again_back", null] :
    n >= 5 ? ["v_bestie", "v_bestie_back", "love"] : ["v_greet", "v_greet_back", null];
  const r = Math.random();
  if (r < 0.2) {
    // no words, just happy to see each other
    hopOnce(); vEmit({ cmd: "squish" }); vEmit({ cmd: "particle", name: "heart", n: 2 }); particle("heart", 200);
    await sleep(rand(900, 1600));
    await guestSay(guestLine(gk));
  } else if (r < 0.45) {
    await guestSay(asGuest(pick(["Hey!", "Hiii!", "Knock knock.", "Surprise!", "It's me!"])));
    await beat();
    await hostSay(hostLine(hk));
  } else {
    await hostSay(hostLine(hk));
    if (mood) { setTempMood(mood, 2000); if (mood === "love") vEmit({ cmd: "particle", name: "heart", n: 2 }); }
    await beat();
    await guestSay(guestLine(gk));
  }
}

// the middle of the visit: a few beats from what's possible, in a random order
async function talk() {
  const v = visit, mem = v.mem || {}, n = mem.visits || 0;
  const beats = [];
  const script = window.Voice.pairScript(species(), v.id);
  if (script && Math.random() < (n === 0 ? 0.9 : 0.3)) beats.push("pair");
  if (mem.lastAct === "race" && mem.lastWinner && !v.didAct && Math.random() < 0.55) beats.push("rematch");
  else if (mem.gift && Math.random() < 0.22) beats.push("giftRecall");
  if (window.Voice.visitBits(v.id).length && Math.random() < 0.65) beats.push("bit");
  if (Math.random() < 0.5) beats.push("topic");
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
async function runBeat(b) {
  const v = visit, mem = v.mem || {};
  if (b === "pair") {
    for (const [who, text] of window.Voice.pairScript(species(), v.id) || []) { if (v.aborted) return; await (who === "host" ? hostSay(text) : guestSay(text)); }
  } else if (b === "rematch") {
    if (mem.lastWinner === "guest") { await hostSay(hostLine("rematch_host")); await guestSay(asGuest(pick(["You're on.", "Again? Okay.", "Prepare to lose."]))); }
    else { await guestSay(guestLine("rematch_guest")); await hostSay(asHost(pick(["Bring it!", "Sure, lose again.", "Okay!"]))); }
    if (!v.didAct) v.act = "race";
  } else if (b === "giftRecall") {
    await hostSay(hostLine("gift_recall", { gift: mem.gift }));
    setTempMood("love", 2000);
    await guestSay(guestLine("gift_recall_back"));
  } else if (b === "bit") {
    const bits = window.Voice.visitBits(v.id);
    let i = Math.floor(Math.random() * bits.length);
    if (bits.length > 1 && i === mem.lastBit) i = (i + 1) % bits.length;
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
  } else if (b === "now") {
    await watchTogetherLine();
  } else if (b === "quiet") {
    // just a moment together, looking at you
    rest = "front"; applyMood(); vEmit({ cmd: "pose", mode: "front" });
    await sleep(rand(1500, 3200));
    if (Math.random() < 0.5) { particle(pick(["heart", "spark", "note"]), 0); vEmit({ cmd: "particle", name: pick(["heart", "spark"]) }); }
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
    else if (r < 0.8) await runBeat(pick(["topic", "now", "quiet", "bit", "quiet"]));
    else {
      const act = pickActivity({ lastAct: done[done.length - 1] });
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
    else if (r < 0.6) { particle(pick(["heart", "note", "spark"]), 0); }
    else if (r < 0.72) vEmit({ cmd: "particle", name: pick(["heart", "note", "spark", "z"]) });
    else if (r < 0.8) { hopOnce(); vEmit({ cmd: "squish" }); }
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
  const opts = [
    roomy && { act: "race", w: (hp.energy + gp.energy) * 0.8 },
    { act: "dance", w: 1 },
    { act: "sit", w: 1.1 },
    { act: "gift", w: 0.7 },
    sleepy && { act: "nap", w: 1.4 },
    { act: "stare", w: 0.35 },
  ].filter((o) => o && o.act !== mem.lastAct);
  return pickW(opts).act;
}

const walkHost = (x, speed) => new Promise((res) => walkTo(x, res, { speed }));
// the host's walk speed multiplier that gives roughly `px` pixels a second
const hostMult = (px) => px / (({ chill: 34, curious: 48, explorer: 60 }[settings.roam_level] || 48) * prof().speed);

async function doActivity() {
  const v = visit;
  if (v.quick) return;
  const sitDown = () => { v.sitting = true; rest = "sit"; applyMood(); vEmit({ cmd: "pose", mode: "sit", facing: -v.side }); };
  const standUp = () => { v.sitting = false; rest = "front"; applyMood(); vEmit({ cmd: "pose", mode: "stand", eyes: "open", facing: -v.side }); };

  // a race needs a proper stretch of floor; otherwise it turns into a dance-off
  const mid = (place.x + v.vx) / 2;
  const dir = v.hi - mid > mid - v.lo ? 1 : -1;
  const room = dir > 0 ? v.hi - Math.max(place.x, v.vx) : Math.min(place.x, v.vx) - v.lo;
  if (v.act === "race" && (place.s !== "ground" || room < S * 2.4)) v.act = "dance";

  if (v.act === "race") {
    // a real race: side by side to a finish line, and somebody actually wins
    const dist = clamp(room - S * 0.3, S * 2, 360);
    const finish = mid + dir * dist;
    const hp = prof(), gp = guestProf();
    const hostWins = Math.random() < hp.speed / (hp.speed + gp.speed);
    const first = finish, second = finish - dir * S * 0.95;
    await hostSay(window.Voice.line(species(), "race_go"), 1500);
    if (v.aborted) return;
    const g = vWait("arrived:race", 15000);
    vEmit({ cmd: "walk", x: hostWins ? second : first, speed: hostWins ? 150 : 205, id: "race" });
    await Promise.all([walkHost(hostWins ? first : second, hostMult(hostWins ? 205 : 150)), g]);
    if (v.aborted) return;
    v.vx = hostWins ? second : first;
    v.side = Math.sign(v.vx - place.x) || -dir;
    setFacing(v.side);
    vEmit({ cmd: "pose", facing: -v.side, mode: "stand" });
    vEmit({ cmd: "shift", x: v.side * S * 0.55 });
    v.winner = hostWins ? "host" : "guest";
    energy = Math.max(0, energy - 12);
    xpEvent("play");
    if (hostWins) {
      setTempMood("celebrate", 2000); burst(6);
      await hostSay(window.Voice.line(species(), "race_win"));
      await guestSay(guestLine("race_lose"));
    } else {
      vEmit({ cmd: "squish" }); vEmit({ cmd: "particle", name: "spark", n: 4 });
      await guestSay(guestLine("race_win"));
      setTempMood("surprised", 1200);
      await hostSay(window.Voice.line(species(), "race_lose"));
    }
  } else if (v.act === "gift") {
    // the friend brings something in its own style
    const gift = window.Voice.gift(v.id);
    vEmit({ cmd: "particle", name: "gift" });
    await guestSay(guestLine("gift_give", { gift }));
    setTempMood("love", 3000); hearts();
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
    for (let i = 0; i < 3 && !v.aborted; i++) { particle("heart", 0); vEmit({ cmd: "particle", name: "heart" }); await sleep(1300); }
    standUp();
  } else if (v.act === "dance" || v.act === "race") {
    setTempMood("music", 6500);
    vEmit({ cmd: "pose", mood: "music", eyes: "happy" });
    const fx = pick(["note", "spark"]);
    for (let i = 0; i < 5 && !v.aborted; i++) {
      vEmit({ cmd: "particle", name: fx });
      if (i % 2) { hopOnce(); vEmit({ cmd: "squish" }); }
      await sleep(1250);
    }
    vEmit({ cmd: "pose", mood: null, eyes: "open" });
    setTempMood("celebrate", 1500);
    vEmit({ cmd: "squish" });
    await sleep(900);
  } else if (v.act === "stare") {
    // both turn and look right at you
    rest = "front"; applyMood();
    vEmit({ cmd: "pose", mode: "front" });
    await sleep(2200);
    if (!v.aborted) await guestSay("…");
    if (!v.aborted) await hostSay("…hi.");
    await sleep(600);
  }
}

async function leave() {
  const v = visit;
  if (!v) return;
  v.sitting = false;
  if (v.aborted === "hidden") { rest = "front"; return; } // gone already (full-screen app): no goodbyes
  if (v.aborted && v.aborted !== "drag") await guestSay(guestLine("v_busy"), 2200);
  else if (v.quick) await hostSay(hostLine("v_bye_short"));
  else if (!v.aborted) {
    const r = Math.random();
    if (r < 0.45) { await hostSay(hostLine("v_bye")); await beat(); await guestSay(guestLine("v_bye_back")); }
    else if (r < 0.7) { await guestSay(asGuest(pick(["Okay, I should go!", "Gotta run!", "Oh, look at the time. Bye!", "Alright, I'm off."]))); hopOnce(); particle("heart", 100); }
    else if (r < 0.85) { await guestSay(guestLine("v_bye_back")); await beat(); await hostSay(hostLine("v_bye_short")); }
    else { vEmit({ cmd: "particle", name: "heart" }); hopOnce(); await sleep(rand(700, 1200)); } // just a wave
  }
  vEmit({ cmd: "hush" });
  if (!v.aborted) { rest = "front"; setTempMood("happy", 2500); }
  if (v.arrive === "walk" && v.aborted !== "drag") {
    const out = vWait("arrived:out", 25000);
    vEmit({ cmd: "walk", x: v.startX, speed: 125 * guestProf().speed, id: "out" });
    await out;
  } else {
    const gone = vWait("gone", 4000);
    vEmit({ cmd: "poof" });
    await gone;
  }
  // remember the friendship (and what happened, for next time)
  const f = friendsMem(), m = f[v.id] || {};
  f[v.id] = {
    ...m,
    visits: (m.visits || 0) + 1, last: Date.now(),
    lastAct: v.quick ? m.lastAct : v.act || m.lastAct,
    lastWinner: v.winner || (v.act === "race" ? null : m.lastWinner),
    wins: (m.wins || 0) + (v.winner === "host" ? 1 : 0), losses: (m.losses || 0) + (v.winner === "guest" ? 1 : 0),
    gift: v.gift || m.gift, lastBit: v.bit != null ? v.bit : m.lastBit,
  };
  saveFriends(f);
  if (!v.aborted || v.aborted === "busy") xpEvent("visit");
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
// friends drop by on their own every so often (not while you're deep in work)
let nextVisitAt = Date.now() + rand(6, 12) * 60e3;
setInterval(() => {
  const mode = settings.visitors || "sometimes";
  if (DEMO || mode === "off" || visit || Date.now() < nextVisitAt) return;
  if (activity.state !== "awake" || working() || inCall() || bubbleOpen || walking || playing || napping || dragging) return;
  if (fullscreenHere) return; // a movie / game filling the pet's screen: no drop-ins
  if (saver) return; // on battery: friends stay home
  nextVisitAt = Date.now() + (mode === "often" ? rand(12, 25) : rand(40, 90)) * 60e3;
  startVisit(false);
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
  setTempMood("celebrate", 2600);
  burst();
  xpEvent("focus");
  currentView = "msg";
  showBubble(`<div class="title"><span>⏱ Focus done!</span></div><div class="msg">Nice work. Stand up, stretch, drink some water 🎉</div>`,
    [{ label: "Again", run: () => { hideBubble(); startFocus(focusLen()); } }, { label: "✕", cls: "x", run: hideBubble }], 20000);
}

// ================================================================== menu-bar icon = your pet
const FACE = { x0: 6, x1: 26, h: 18 };
function updateTrayIcon() {
  if (DEMO) return;
  try {
    const src = window.PixelPet.render(window.PixelPet.resolve(settings.species), { mode: "front", phase: 1, tail: 0, eyes: "open" });
    const d = src.getContext("2d").getImageData(0, 0, 32, 32).data;
    // Just the head, ears included: the top FACE.h rows of the sprite, middle columns
    // only (so tails and paws stay out). A whole body is too small to read up there.
    let top = 32;
    for (let i = 0; i < 32 * 32 && top === 32; i++) if (d[i * 4 + 3] > 0) top = Math.floor(i / 32);
    let x0 = 32, y0 = 32, x1 = -1, y1 = -1;
    for (let y = top; y < Math.min(32, top + FACE.h); y++) for (let x = FACE.x0; x < FACE.x1; x++) if (d[(y * 32 + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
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
let swapping = false;
async function poofSwap(species) {
  if (swapping) { sprite.set({ species }); return; }
  swapping = true;
  stopWalking();
  if (napping) wake();
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  cv.className = "poof";
  wrap.appendChild(cv);
  const ctx = cv.getContext("2d");
  const show = (i) => { ctx.clearRect(0, 0, 32, 32); ctx.drawImage(POOF[i], 0, 0); };
  sprite.set({ mode: "sit", eyes: "closed" });          // old pet crouches…
  await sleep(140);
  for (let i = 0; i < 3; i++) { show(i); await sleep(70); }  // …poof!
  sprite.set({ species, mode: "front", eyes: "surprised" }); // swap behind the smoke
  for (let i = 3; i < POOF.length; i++) { show(i); await sleep(80); }
  cv.remove();
  wrap.classList.remove("popin"); void wrap.offsetWidth; wrap.classList.add("popin");
  setTimeout(() => wrap.classList.remove("popin"), 500);
  rest = "front";
  setTempMood("happy", 2500);
  swapping = false;
  setTimeout(() => { if (!bubbleOpen) say(window.Voice.line(species, "intro", { name: settings.pet_name })); }, 450);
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
  const hat = window.Cosmetics.wear(settings, activity.state === "awake" ? activity.category : "");
  if (sprite.state.hat !== hat) {
    const had = sprite.state.hat;
    sprite.set({ hat });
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
  if (!sprite) {
    sprite = window.PixelPet.create(petHost, species);
    updateTrayIcon();
  } else if (sprite.state.species !== species) {
    if (first) sprite.set({ species });
    else await poofSwap(species);
    updateTrayIcon();
  }
  applyLook();
  applyMood();
  if (first || !place) return;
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
listen("activity", (e) => {
  const was = activity.state;
  if (DEEP.includes(activity.category) || DEEP.includes(e.payload.category)) lastDeepAt = Date.now();
  const prevAct = activity;
  activity = e.payload;
  if (activity.state === "sleepy" && was !== "sleepy") beforeAway = prevAct.project || "";
  noticeScreen(prevAct, activity);
  if (activity.state === "sleepy") { stopWalking(); if (visit) visit.aborted = "away"; }
  if (was === "sleepy" && activity.state !== "sleepy") {
    rest = "stand";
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
  if (visit) return; // busy hanging out with a friend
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
listen("export", (e) => {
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
  const took = x.seconds > 20 ? ` · took ${x.seconds < 60 ? x.seconds + "s" : fmt(x.seconds)}` : "";
  setTempMood("celebrate", 2600);
  burst();
  currentView = "msg";
  lastSpoke = Date.now();
  showBubble(
    `<div class="msg">${esc(line)}</div>
     <div class="meta file">${esc(x.name)} · ${esc(x.size)}${esc(took)}</div>`,
    [
      { icon: "folder", label: "Show file", cls: "primary", run: () => { invoke("reveal_file", { path: x.path }); hideBubble(); } },
      { label: "✕", cls: "x", run: hideBubble },
    ],
    9000,
    { compact: true }
  );
});
listen("tray", (e) => {
  if (e.payload === "today") showRecap(1);
  else if (e.payload === "week") showRecap(7);
  else if (e.payload === "ai") showAi(1);
});
listen("settings-changed", (e) => {
  settings = { ...settings, ...e.payload };
  applySettings();
});

// re-check the screen now and then (Dock changed, apps opened/closed, display unplugged...)
setInterval(async () => {
  if (walking || dragging || falling || jumping) return;
  const before = JSON.stringify([area, dock]);
  await refreshMonitor();
  const r0 = place && petRect();
  if (r0 && !visit && !onThisScreen(r0.x + S / 2, r0.y + S / 2)) return moveHome(); // display unplugged / picked another
  if (JSON.stringify([area, dock]) !== before && place && place.s === "ground") { clampPlace(); layout(); }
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
      const next = { ...settings, species: id };
      if (!settings.pet_name || defaultNames().includes(settings.pet_name)) next.pet_name = window.PETS[id].name;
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
  if (win && !ducked) { try { await win.show(); } catch {} }
  setTimeout(() => {
    let met = false;
    try { met = !!localStorage.getItem("dp-met"); localStorage.setItem("dp-met", "1"); } catch {}
    if (met) return sayHello(); // (only once a day)
    setTempMood("happy", 2500);
    say(`Hi! I'm ${settings.pet_name}. Click me to see your day, right-click for more.`, 7000);
    markToday("hello");
  }, 700);
  scheduleBehavior(9000);
})();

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
    if (visit && visit.aborted !== "hidden") { visit.aborted = "hidden"; vWaiters.forEach((r) => r(null)); vWaiters.clear(); invoke("visitor_close").catch(() => {}); }
    stopWalking();
    try { await win.hide(); } catch {}
  } else if (!why && ducked) {
    ducked = false;
    if (dragging || falling) return;
    try { await win.show(); } catch {}
    wrap.classList.remove("popin"); void wrap.offsetWidth; wrap.classList.add("popin");
    setTimeout(() => wrap.classList.remove("popin"), 500);
    scheduleBehavior(4000);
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
     <div class="note">Then I'll know <b>which project</b> you're on (“TRASH”, “Vlog ep 12”), not just the app. macOS calls this <b>Screen Recording</b>, but I never record or look at your screen. Only the title text.</div>`,
    [
      { label: "Allow", cls: "primary", run: () => { hideBubble(); invoke("request_screen_permission"); waitForScreenAccess(); } },
      { label: "Not now", run: () => { remember({ until: Date.now() + 3 * 86400e3 }); hideBubble(); } },
      { label: "Don't ask again", run: () => { remember({ never: true }); hideBubble(); say("Okay! It's in Settings → Tracking if you change your mind."); } },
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
    if (!bubbleOpen) say("Turn on the switch next to Desk Pet, then I'll restart myself. 👍", 9000);
  }, 1500);
  permWatch = setInterval(async () => {
    let ok = null;
    try { ok = await invoke("screen_permission"); } catch {}
    if (ok) {
      clearInterval(permWatch);
      setTempMood("celebrate", 2500);
      burst();
      say("Got it, thank you! Restarting so it kicks in…", 2600);
      setTimeout(() => invoke("restart_app"), 2800);
      return;
    }
    // macOS often reports it only after a restart: offer one once they're back from Settings
    if (!offered && Date.now() - t0 > 8000 && !bubbleOpen) {
      offered = true;
      currentView = "msg";
      showBubble(`<div class="msg">Switched it on? I need a quick restart to see it.</div>`,
        [{ label: "Restart me", cls: "primary", run: () => invoke("restart_app") }, { label: "✕", cls: "x", run: hideBubble }], 60000, { compact: true });
    }
    if (Date.now() - t0 > 5 * 60e3) clearInterval(permWatch);
  }, 1500);
}
setTimeout(() => askScreenAccess(), 20000);
listen("ask-screen-access", () => askScreenAccess(true));

// ================================================================== demo mode (plain browser)
function demoInvoke(cmd, args) {
  if (cmd === "get_settings") return Promise.resolve(window.DEMO_SETTINGS || {});
  if (cmd === "get_progress") return Promise.resolve({ level: 3, xp: 400, into: 70, need: 240, streak: 4, best_streak: 4, achievements: [], pets: [{ id: "corgi", unlocked: true, how: "" }] });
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
  if (cmd === "ai_recap") return new Promise((res) => setTimeout(() => res("Big Premiere day — Vlog ep 12 got almost 2 hours and you exported it! The night drive beat is coming along too. Pong hasn't had love in a few days, maybe a quick session tomorrow? 🏓"), 1200));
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
