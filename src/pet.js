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
  listening:{ emoji: "🎶", mood: "music", label: "Listening / watching" },
  other:    { emoji: "",   mood: "idle",  label: "Other" },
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
let activity = { state: "awake", category: "other", app: "", project: "" };
let sprite = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ================================================================== mood → pose
let tempMood = null, tempMoodTimer = null;
let rest = "stand"; // what the pet does when idle: stand, sit, or front (looking at you)

function currentMood() {
  if (tempMood) return tempMood;
  if (activity.state === "sleepy" || napping) return "sleepy";
  return (CAT[activity.category] || CAT.other).mood;
}
function applyMood() {
  const mood = currentMood();
  for (const c of [...wrap.classList]) if (c.startsWith("mood-")) wrap.classList.remove(c);
  wrap.classList.add("mood-" + mood);
  if (!sprite) return;
  let mode = walking ? "walk" : rest;
  let eyes = "open";
  switch (mood) {
    case "sleepy": if (!walking) mode = "sleep"; eyes = "closed"; break;
    case "focus": if (!walking) mode = "sit"; eyes = "focus"; break;
    case "tired": if (!walking) mode = "sit"; eyes = "focus"; break;
    case "music": case "happy": case "celebrate": eyes = "happy"; break;
    case "love": eyes = "love"; break;
    case "surprised": eyes = "surprised"; if (!walking) mode = "stand"; break;
  }
  if (typeof focusEnd !== "undefined" && focusEnd && !walking && mood !== "sleepy") { mode = "sit"; if (eyes === "open") eyes = "focus"; }
  // turn and look at you when your mouse is near, you pet it, or it's talking to you
  const lookAtYou = hovering || bubbleOpen || (typeof nearCursor !== "undefined" && nearCursor);
  if (!walking && !falling && mode !== "sleep" && lookAtYou) mode = "front";
  if (place && place.s === "wall") mode = walking ? "walk" : "stand"; // clinging to the wall
  if (falling) mode = "stand";
  sprite.set({ mode, eyes });
}
function setTempMood(mood, ms) {
  tempMood = mood;
  clearTimeout(tempMoodTimer);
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
function hearts() { for (let i = 0; i < 4; i++) particle("heart", i * 140); }
function squish() {
  wrap.classList.add("squish");
  setTimeout(() => wrap.classList.remove("squish"), 360);
}
// ambient particles for the current mood
setInterval(() => {
  if (!sprite || document.hidden) return;
  const mood = currentMood();
  if (mood === "sleepy" && !walking) particle("z", 0, rand(4, 10), -rand(24, 34));
  else if (mood === "music") particle("note", 0);
}, 1500);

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
    const list = await invoke("window_list");
    wins = (list || []).filter((w) => w.x < area.x1 && w.x + w.w > area.x0 && w.y < area.y1 && w.y + w.h > frame.y);
    const now = performance.now();
    for (const w of wins) {
      if (!seenWins.has(w.id)) {
        if (seenWins.size && w.stand !== false) freshWin = { id: w.id, at: now };
        seenWins.add(w.id);
      }
    }
  } catch { wins = []; }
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
  let m = null;
  try { m = await W.currentMonitor(); } catch {}
  if (!m) try { m = await W.primaryMonitor(); } catch {}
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
  let bh = 0, ov = 0;
  if (bubbleOpen) {
    bh = bubble.offsetHeight + 20; // room for the pixel border, shadow and tail
    bubbleAbove = pr.y - area.y0 > bh + 20;
    // the sprite has headroom at the top of its box; let the bubble tuck into it
    ov = bubbleAbove && place.s !== "wall" ? S * 0.2 : -6;
    ww = Math.max(S, BUBBLE_W + 20);
    wh = S + bh - ov;
    const shift = visit ? -visit.side * S * 0.55 : 0; // during a visit, lean the bubble away from the friend
    wx = clamp(pr.x + S / 2 - ww / 2 + shift, area.x0, area.x1 - ww);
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
    const bl = (ww - BUBBLE_W) / 2;
    bubble.style.left = bl + "px";
    bubble.style.top = (bubbleAbove ? off.y - bh + ov + 8 : off.y + S - ov + 12) + "px";
    bubble.style.setProperty("--tail", clamp(off.x + S / 2 - bl, 24, BUBBLE_W - 24) + "px");
    bubble.classList.toggle("below", !bubbleAbove);
  }
  requestAnimationFrame(() => { stage.style.opacity = "1"; });
}

function savePlace() {
  const p = place.s === "free" ? place : { s: "ground", x: centreOf(place.s === "wall" ? { s: "ground", x: place.side === "left" ? area.x0 + S / 2 : area.x1 - S / 2 } : place) };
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
// walk to `target` (an x along the current surface). opts.follow: a function that
// keeps returning a fresh target (null = stop), used for chasing your cursor.
function walkTo(target, done, opts = {}) {
  if (!place || place.s === "free") { done && done(); return; }
  if (napping) wake();
  const r0 = range();
  target = clamp(target, r0.min, r0.max);
  if (!opts.follow && Math.abs(target - alongOf()) < 2) { done && done(); return; }
  clearTimeout(walkTimer);
  walking = true;
  rest = "stand";
  applyMood();
  let dir = Math.sign(target - alongOf()) || facing;
  setFacing(dir);
  const base = ({ chill: 34, curious: 48, explorer: 60 }[settings.roam_level] || 48) * prof().speed * (opts.speed || 1);
  const speed = place.s === "wall" ? base * 0.6 : base;
  let last = performance.now();
  let busy = false;
  const tick = () => {
    if (!walking) return;
    const now = performance.now();
    lastWalkTick = now;
    if (opts.follow && !hop) {
      const t = opts.follow();
      if (t == null) { stopWalking(); done && done(); return; }
      const r = range();
      target = clamp(t, r.min, r.max);
      if (Math.abs(target - alongOf()) < 5) { // caught up: wait, watching
        if (sprite.state.mode === "walk") sprite.set({ mode: "front", eyes: "happy" });
        last = now;
        walkTimer = setTimeout(tick, 50);
        return;
      }
      dir = Math.sign(target - alongOf());
      if (sprite.state.mode !== "walk") sprite.set({ mode: "walk", eyes: "happy" });
    }
    if (place.s === "wall") { if (wallDir !== dir) setWallPose(place.side, dir); } // head first, up or down
    else if (facing !== dir && !hop) setFacing(dir); // never moonwalk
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
      setAlong(alongOf() + dir * speed * dt);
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
      if (!hop && !opts.follow && ((dir > 0 && v >= Math.min(target, r.max)) || (dir < 0 && v <= Math.max(target, r.min)))) {
        setAlong(dir > 0 ? Math.min(target, v) : Math.max(target, v));
        lastRect = petRect();
        if (bubbleOpen) layout(); else setWin(lastRect.x, lastRect.y, S, S);
        stopWalking();
        done && done();
        return;
      }
    }
    lastRect = rect;
    // (talking while walking: the window carries the speech bubble along)
    if (!busy) { busy = true; (bubbleOpen ? layout(rect) : setWin(rect.x, rect.y, S, S)).finally(() => (busy = false)); }
    walkTimer = setTimeout(tick, 33);
  };
  tick();
}
const walkP = (target) => new Promise((res) => walkTo(target, res));
function stopWalking() {
  if (!walking) return;
  walking = false;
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
async function jumpInner(dest, opts) {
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
  sprite && sprite.set({ mode: "sit", eyes: "focus" }); // crouch…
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
  try { await fallInner(px, py); } finally { falling = false; }
}
async function fallInner(px, py) {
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
    await setWin(px, y, S, S);
  }
  place = dest;
  falling = false;
  squish();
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
    if (!place || place.s !== "ledge" || jumping || falling) return;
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
  rideTimer = setTimeout(rideLoop, fast ? 30 : 220);
}

// jump off a window that's being moved, away from the direction it's going
async function startledJump(dx) {
  const r = lastRect || petRect();
  const away = dx > 0 ? -1 : dx < 0 ? 1 : facing;
  const cx = clamp(r.x + S / 2 + away * S * 0.9, area.x0 + S / 2, area.x1 - S / 2);
  await refreshWins();
  const below = landingBelow(cx, r.y + S + 4);
  if (below.s === "ledge" && below.id === place.id) return; // nowhere else to go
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
    const [a, b] = { chill: [35, 80], curious: [12, 30], explorer: [7, 18] }[settings.roam_level] || [12, 30];
    ms = rand(a, b) * 1000 / prof().energy;
    // you're deep in work → I'll keep quieter and not distract you
    if (["editing", "coding", "design", "music"].includes(activity.category)) ms *= 1.6;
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
  walkTo(target, () => { if (Math.random() < 0.5) { rest = pick(["sit", "front"]); applyMood(); } scheduleBehavior(); });
}

// ---------- watchdog: if anything ever gets stuck, un-stick it
setInterval(() => {
  const now = performance.now();
  if (walking && now - lastWalkTick > 3000) { walking = false; hop = null; applyMood(); scheduleBehavior(1500); }
  if (jumping && now - jumpStart > 6000) jumping = false;
  if (falling && now - fallStart > 8000) falling = false;
  if (now - lastBehaveAt > 150e3 && !walking && !dragging) scheduleBehavior(500);
}, 2500);

// ================================================================== speech bubble
let hideTimer = null;
let currentView = null; // "today" | "week" | "ai" | "msg" | "menu"

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function fmt(secs) {
  const m = Math.floor(secs / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

// how long a bubble stays up on its own when nobody's reading it
const AUTO_HIDE = { menu: 10000, today: 25000, week: 25000, ai: 30000 };
async function showBubble(html, actions = [], autoHideMs = 0) {
  stopWalking();
  if (!autoHideMs && actions.length) autoHideMs = AUTO_HIDE[currentView] || 0;
  bubbleBody.innerHTML = html;
  bubbleActions.innerHTML = "";
  bubbleActions.classList.toggle("menu", currentView === "menu");
  for (const a of actions) {
    const b = document.createElement("button");
    b.textContent = a.label;
    if (a.cls) b.className = a.cls;
    b.addEventListener("mousedown", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => { e.stopPropagation(); a.run(); });
    bubbleActions.appendChild(b);
  }
  bubble.classList.remove("hidden", "pop");
  bubble.style.visibility = "hidden";
  bubbleOpen = true;
  applyMood();
  clearTimeout(hideTimer);
  await layout();
  bubble.style.visibility = "";
  void bubble.offsetWidth;
  bubble.classList.add("pop");
  if (autoHideMs) hideTimer = setTimeout(hideBubble, autoHideMs);
}
function closeBubbleQuiet() {
  if (typeTimer) stopTyping();
  bubbleOpen = false;
  bubble.classList.add("hidden");
  currentView = null;
  clearTimeout(hideTimer);
  applyMood();
}
async function hideBubble() {
  if (!bubbleOpen) return;
  closeBubbleQuiet();
  await layout();
}
bubble.addEventListener("mouseenter", () => clearTimeout(hideTimer));
bubble.addEventListener("mouseleave", () => {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideBubble, currentView === "msg" ? 4000 : 8000);
});

function navActions(active) {
  const mk = (id, label, run) => ({ label, run, cls: active === id ? "on" : "" });
  return [
    mk("today", "Today", () => showRecap(1)),
    mk("week", "Week", () => showRecap(7)),
    mk("ai", "✨ AI", () => showAi(active === "week" ? 7 : 1)),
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
  const verb = (top && { editing: "editing", music: "making music", design: "designing", coding: "building", gaming: "gaming", browsing: "browsing", chatting: "chatting", listening: "listening" }[top.name]) || "busy";
  const exports = (r.events || []).filter((e) => /export|bounce/i.test(e.kind || ""));
  let line = `<b>${fmt(r.total_seconds)}</b> active · mostly ${verb}`;
  if (exports.length) line += ` · ${exports.length} export${exports.length > 1 ? "s" : ""} 🎉`;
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
function say(text, ms, extra = []) {
  if (currentView && currentView !== "msg" && bubbleOpen) return; // don't interrupt a recap you're reading
  if (dragging || falling || jumping) return;
  currentView = "msg";
  lastSpoke = Date.now();
  const chars = Array.from(String(text));
  if (ms == null) ms = clamp(2800 + chars.length * 75, 3500, 10000);
  const html = `<div class="msg talk">${chars.map((c) => `<span>${esc(c)}</span>`).join("")}</div>`;
  showBubble(html, extra, ms + chars.length * 26).then(typeOut);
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
  down = { x: e.screenX, y: e.screenY };
  dragStarted = false;
});
window.addEventListener("mousemove", async (e) => {
  if (!down || dragStarted) return;
  if (Math.hypot(e.screenX - down.x, e.screenY - down.y) > 4) {
    dragStarted = true;
    down = null;
    stopWalking();
    if (bubbleOpen) { closeBubbleQuiet(); await layout(); }
    setTempMood("surprised", 3000);
    if (win) { dragging = true; win.startDragging(); }
  }
});
window.addEventListener("mouseup", () => {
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
  const bar = b ? `<div class="note">${esc(b.title)} · ${b.into}/${b.need} to bond ${b.level + 1}</div><div class="xpbar bond"><span style="width:${Math.round((b.into / b.need) * 100)}%"></span></div>` : "";
  const you = progress ? `<div class="note">You: level ${progress.level} · ${progress.into}/${progress.need} XP${progress.streak > 1 ? ` · 🔥 ${progress.streak}` : ""}</div><div class="xpbar"><span style="width:${Math.round((progress.into / progress.need) * 100)}%"></span></div>` : "";
  showBubble(`<div class="title"><span>${esc(settings.pet_name)}</span>${lv}</div>${bar}${you}`, [
    { label: "⚙ Settings", run: () => { hideBubble(); invoke("open_settings"); } },
    focusEnd ? { label: "⏹ Stop focus", run: () => { hideBubble(); endFocus(false); } } : { label: "⏱ Focus for 25 min", run: () => { hideBubble(); startFocus(25); } },
    { label: "🐾 Play chase", run: async () => { await hideBubble(); const c = await cursorLogical(); if (!c || !place || (place.s !== "ground" && place.s !== "ledge")) return say("Put me down somewhere first!"); startPlay(c); } },
    { label: "👋 Invite a friend", run: async () => { await hideBubble(); visitAborted = false; if (!(await startVisit(true))) say("Nobody can come over right now. Try again in a sec!"); } },
    { label: "✕ Close", cls: "x", run: hideBubble },
  ]);
});

// petting: wiggle the mouse back and forth over the pet
let strokes = 0, lastX = null, lastDir = 0, strokeTimer = null;
wrap.addEventListener("mouseenter", () => {
  hovering = true;
  if (playing) return caughtCursor();
  if (walking) { stopWalking(); setTempMood("surprised", 900); }
  applyMood();
});
wrap.addEventListener("mouseleave", () => { hovering = false; strokes = 0; lastX = null; setTimeout(applyMood, 600); });
wrap.addEventListener("mousemove", (e) => {
  if (down) return;
  if (lastX != null) {
    const dx = e.clientX - lastX;
    if (Math.abs(dx) > 2) {
      const dir = Math.sign(dx);
      if (dir !== lastDir) { strokes++; lastDir = dir; }
    }
  }
  lastX = e.clientX;
  clearTimeout(strokeTimer);
  strokeTimer = setTimeout(() => (strokes = 0), 900);
  if (strokes >= 6) {
    strokes = 0;
    setTempMood("love", 2200);
    hearts();
    xpEvent("pet");
    memNow().pets = (memNow().pets || 0) + 1; saveMem();
    if (Math.random() < 0.45 && !bubbleOpen && Date.now() - lastSpoke > 20e3) say(window.Voice.line(species(), "pet"));
  }
});

// a drag ended → land somewhere sensible
let moveDebounce = null;
if (!DEMO) {
  win.onMoved(() => {
    if (performance.now() < programmaticUntil) return;
    if (!dragging) { stopRide(); setWallPose(null); }
    dragging = true;
    if (visit) visit.aborted = "drag";
    stopWalking();
    clearTimeout(moveDebounce);
    moveDebounce = setTimeout(onDropped, 260);
  });
}
async function onDropped() {
  dragging = false;
  try {
    const sf = await win.scaleFactor();
    const p = await win.outerPosition();
    winState.x = Math.round(p.x / sf);
    winState.y = Math.round(p.y / sf);
  } catch {}
  const px = winState.x + petOff.x, py = winState.y + petOff.y;
  await refreshMonitor(); // maybe dropped on another display
  if (bubbleOpen) closeBubbleQuiet();
  await landAt(px, py);
  react("drop");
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
  if (dragging || falling || jumping || visit || playing || (bubbleOpen && currentView !== "msg")) return retryNotices(2000);
  noticeBusy = true;
  setTempMood("celebrate", 2600);
  burst();
  currentView = "msg";
  if (notices.length > 1) {
    const all = notices.splice(0);
    const rows = all.slice(0, 4).map((n) => `<div class="note">${esc(noticeLine(n))}</div>`).join("");
    const more = all.length > 4 ? `<div class="note">+${all.length - 4} more</div>` : "";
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
  try { const c = await invoke("cursor_pos"); return c ? { x: c[0] / sfCache, y: c[1] / sfCache } : null; } catch { return null; }
}
const idleish = () => !walking && !jumping && !falling && !dragging && !playing;
let samples = [], lastPlay = 0;
setInterval(async () => {
  if (DEMO || document.hidden || !sprite || !place) return;
  const c = await cursorLogical();
  if (!c) return;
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
}, 350);

// ---------- play: chase the cursor
let playing = false, playEnd = 0, chaseX = null;
async function startPlay(c0) {
  if (playing || !place || (place.s !== "ground" && place.s !== "ledge")) return;
  wake();
  const w0 = place.s === "ledge" ? winById(place.id) : null;
  chaseX = w0 ? c0.x - w0.x : c0.x;
  playing = true;
  playEnd = performance.now() + rand(7000, 11000);
  setTempMood("happy", 11000);
  if (Math.random() < 0.5) speak("play", {}, { priority: "react" });
  const poll = setInterval(async () => {
    const c = await cursorLogical();
    if (!c || !playing) return;
    const w = place.s === "ledge" ? winById(place.id) : null;
    chaseX = w ? c.x - w.x : c.x;
  }, 90);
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
  }, { follow: () => (playing && performance.now() < playEnd && chaseX != null ? chaseX : null), speed: 2.2 });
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
  normal: { gap: 12, idle: 26, react: 0.35 },
  chatty: { gap: 5,  idle: 9,  react: 0.65 },
};
const chat = () => CHAT[settings.chattiness] || CHAT.normal;
const DEEP = ["editing", "music", "design", "coding"];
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

// priority: "high" (welcome back, breaks, late night) · "normal" (things you did)
//           "low" (random thoughts, facts) · "react" (being moved around)
function canSpeak(priority) {
  if (!sprite || !place || dragging || falling || jumping || bubbleOpen || visit) return false;
  if (activity.state !== "awake" && priority !== "high") return false;
  if (focusEnd && priority !== "high") return false;
  if (napping && (priority === "low" || priority === "normal")) return false;
  const since = (Date.now() - lastSpoke) / 60e3;
  if (priority === "high") return since > 0.3;
  if (priority === "react") return since > 1.5;
  if (priority === "low" && DEEP.includes(activity.category)) return false; // you're busy, shh
  return since > chat().gap;
}
function speak(key, vars = {}, opts = {}) {
  if (!canSpeak(opts.priority || "normal")) return false;
  const text = window.Voice.line(species(), key, vars);
  if (!text) return false;
  if (opts.mood) setTempMood(opts.mood, opts.moodMs || 2500);
  say(text);
  return true;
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
let catSwitches = [], lastEnter = {}, prevCat = "", nonWorkSince = 0;
let todayTotal = 0, yesterdayTotal = 0, todayTop = null, lastRecapAt = 0, todayExports = 0;

function reactToActivity() {
  const now = Date.now();
  if (activity.state !== "awake") { sess.key = ""; nonWorkSince = 0; return; }
  // first hello of the day
  if (!doneToday("hello")) setTimeout(sayHello, 2500);

  const cat = activity.category;
  const label = activity.project || activity.app;
  if (label && label !== sess.key) sess = { key: label, label, cat, start: now, said: 0 };

  if (cat !== prevCat) {
    catSwitches.push(now);
    catSwitches = catSwitches.filter((t) => now - t < 10 * 60e3);
    if (catSwitches.length >= 12 && !doneToday("hop" + new Date().getHours())) {
      if (speak("hopping")) markToday("hop" + new Date().getHours());
    } else if (lastEnter[cat] == null || now - lastEnter[cat] > 2 * 3600e3) {
      // say something that actually matches what you opened
      const app = activity.app || "";
      let key = "enter_" + cat;
      if (cat === "coding" && /godot|unity|unreal|gamemaker|defold|rpg maker/i.test(app)) key = activity.project ? "enter_gamedev_project" : "enter_gamedev";
      if (window.Voice.has(key, species()) && Math.random() < 0.6 && speak(key, { app, project: activity.project }, { mood: "happy" })) lastEnter[cat] = now;
    }
    nonWorkSince = ["browsing", "chatting", "other"].includes(cat) ? now : 0;
  }
  prevCat = cat;
}

function sayHello() {
  if (doneToday("hello") || !canSpeak("high")) return;
  speakToday("hello", "hello", {}, { priority: "high", mood: "happy" });
  // and your streak, a bit later
  setTimeout(() => {
    if (progress && progress.streak >= 2) speakToday("streak", "streak", { n: progress.streak }, { priority: "high", mood: "celebrate" });
  }, 25000);
}

async function refreshTotals() {
  if (DEMO) return;
  try {
    const [d1, d2] = await Promise.all([invoke("get_recap", { days: 1 }), invoke("get_recap", { days: 2 })]);
    todayTotal = d1.total_seconds;
    yesterdayTotal = Math.max(0, d2.total_seconds - d1.total_seconds);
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

  // it's really late
  const h = new Date().getHours();
  if (activity.state === "awake" && h >= 1 && h < 5 && now - lastNight > 3 * 3600e3) {
    if (speak("late", {}, { priority: "high", mood: "tired", moodMs: 8000 })) lastNight = now;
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
    if (todayTotal >= hrs * 3600 && !doneToday("hours" + hrs)) {
      if (speak("day_hours", { n: hrs }, { mood: "celebrate" })) for (const x of [2, 4, 6, 8]) if (x <= hrs) markToday("hours" + x);
      break;
    }
  }
  if (yesterdayTotal >= 3600 && todayTotal > yesterdayTotal) speakToday("beat", "beat_yesterday", { t: fmt(yesterdayTotal) }, { mood: "happy" });
  // drifted off to the browser after working on something
  if (nonWorkSince && now - nonWorkSince > 25 * 60e3 && todayTop && settings.chattiness !== "quiet" && Math.random() < 0.5)
    speakToday("drift", "drift", { project: todayTop.name }, { priority: "low" });
  // hasn't been petted all day
  if ((memNow().pets || 0) === 0 && todayTotal >= 3 * 3600) speakToday("nopets", "no_pets", {}, { priority: "low", mood: "love" });

  // a random thought now and then
  const idleMin = chat().idle;
  if (idleMin && now >= nextIdle && canSpeak("low")) {
    nextIdle = now + idleMin * rand(0.7, 1.5) * 60e3;
    const r = Math.random();
    const sea = settings.seasonal !== false ? window.Cosmetics.seasonInfo() : null;
    if (sea && !doneToday("season") && r < 0.35) { if (speak("season_" + sea.line, {}, { priority: "low", mood: "happy" })) markToday("season"); return; }
    const tow = timeOfWeekKey();
    if (tow && r < 0.25) { if (speak(tow, {}, { priority: "low" })) markToday("tow-" + tow); return; }
    if (r < 0.6) { const f = await factLine(); if (f && speak(f[0], f[1], { priority: "low" })) return; }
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
async function hostSay(text) {
  if (!text || !visit || visit.aborted) return;
  vEmit({ cmd: "hush" });
  vEmit({ cmd: "pose", mode: "stand", facing: -visit.side });
  say(text, readMs(text) + 300);
  await sleep(readMs(text));
}
async function guestSay(text, ms) {
  if (!text || !visit || visit.aborted) return;
  if (bubbleOpen && currentView === "msg") { closeBubbleQuiet(); layout(); }
  setFacing(visit.side);
  vEmit({ cmd: "pose", mode: "front" });
  vEmit({ cmd: "say", text, ms: (ms || readMs(text)) + 300 });
  await sleep(ms || readMs(text));
  if (visit) vEmit({ cmd: "pose", mode: "stand", facing: -visit.side });
}
// the friend speaks in its own voice; plain sentences get its accent
const asHost = (t) => window.Voice.flavor(species(), t, { keepCase: true });
const asGuest = (t) => window.Voice.flavor(visit.id, t, { keepCase: true });

function visitPoked(onHost) {
  if (!visit || visit.aborted || visit.poked) return;
  visit.poked = true;
  setTimeout(() => visit && (visit.poked = false), 6000);
  if (onHost) { setTempMood("happy", 1500); hearts(); xpEvent("pet"); }
  else { vEmit({ cmd: "say", text: guestLine("v_poked"), ms: 2600 }); }
}

async function startVisit(invited) {
  if (visit || DEMO || !place || dragging || falling || jumping || playing || focusEnd || activity.state !== "awake") return false;
  if (bubbleOpen) { if (currentView !== "msg") return false; closeBubbleQuiet(); await layout(); }
  stopWalking();
  if (napping) wake();
  if (place.s === "wall") await jumpOffWall();
  if (place.s === "ledge") await hopDown();
  if (!place || (place.s !== "ground" && place.s !== "free")) return false;
  const id = pickFriend();
  let plan = id && planVisit();
  // too close to the edge for a friend to walk in? scoot over a bit first
  if (plan && plan.arrive === "poof" && place.s === "ground" && place.lvl === "floor") {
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
  visit = { id, name: (window.PETS[id] || {}).name || id, ...plan, aborted: false, act: null };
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
  await invoke("visitor_open", { x: startX - S / 2, y: v.feet - S, size: S });
  if (!(await ready)) throw new Error("visitor window didn't load");
  const shown = vWait("shown", 5000);
  vEmit({
    cmd: "init", species: v.id, S, x: startX, feet: v.feet, facing: -v.side, poof: v.arrive === "poof",
    area: { x0: area.x0, x1: area.x1 }, bubbleShift: v.side * S * 0.55,
    theme: settings.theme === "light" || settings.theme === "dark" ? settings.theme : null,
    hat: typeof seasonalHat === "function" ? seasonalHat() : "",
  });
  await shown;
  setTempMood("surprised", 1100); // who's that?
  if (v.arrive === "walk") {
    const arrived = vWait("arrived:in", 25000);
    vEmit({ cmd: "walk", x: v.vx, speed: 115, id: "in" });
    await arrived;
  }
  if (v.aborted) return leave();
  await sleep(300);
  await converse();
  if (!v.aborted) await doActivity();
  await leave();
}

async function visitTopics() {
  const v = visit, out = [];
  await refreshTotals();
  await refreshProgress();
  const h = new Date().getHours();
  if (h >= 23 || h < 5) out.push({ a: "It's really late…", b: "Should we tell them to go to bed?", c: "Go to bed, human! 🌙", act: "stare", w: 6 });
  if (todayExports) out.push({ a: `We shipped ${todayExports} export${todayExports > 1 ? "s" : ""} today!`, b: "No way! Party time!", act: "dance", w: 5 });
  if (todayTop) out.push({ a: `Our human spent ${fmt(todayTop.seconds)} on ${todayTop.name} today.`, b: pick(["Wow. Respect.", "That's dedication.", "Someone get them a snack.", "Are they taking breaks?"]), w: 4 });
  else if (todayTotal > 0 && todayTotal < 1800) out.push({ a: "Our human's taking it easy today.", b: "Good. Rest days matter.", w: 1 });
  if (progress && progress.streak >= 3) out.push({ a: `We're on a ${progress.streak}-day streak!`, b: "Unstoppable.", w: 2 });
  const hb = bondOf(species()), gb = bondOf(v.id);
  if (hb && gb && hb.level >= 2) out.push({ a: `I'm bond level ${hb.level} now.`, b: gb.level > hb.level ? `Cute. I'm level ${gb.level}.` : gb.level === hb.level ? `Same! Level ${gb.level} gang.` : `Lucky… I'm only level ${gb.level}.`, w: 2 });
  return out;
}
function pickW(list) {
  let r = Math.random() * list.reduce((a, t) => a + (t.w || 1), 0);
  for (const t of list) { r -= t.w || 1; if (r <= 0) return t; }
  return list[0];
}

async function converse() {
  const v = visit, f = friendsMem(), n = (f[v.id] && f[v.id].visits) || 0;
  v.firstTime = n === 0;
  if (n === 0) { await hostSay(hostLine("v_meet")); await guestSay(guestLine("v_meet_back")); }
  else if (n >= 5) { await hostSay(hostLine("v_bestie")); setTempMood("love", 2000); await guestSay(guestLine("v_bestie_back")); }
  else { await hostSay(hostLine("v_greet")); await guestSay(guestLine("v_greet_back")); }
  // pairs with history have their own bits
  const script = window.Voice.pairScript(species(), v.id);
  if (script && Math.random() < (n === 0 ? 0.9 : 0.5)) {
    for (const [who, text] of script) await (who === "host" ? hostSay(text) : guestSay(text));
  }
  // talk about our human (real stuff from today), then something else
  const data = await visitTopics();
  const chosen = [];
  if (data.length) chosen.push(pickW(data));
  const generic = window.Voice.TOPICS.filter((t) => !(chosen[0] && chosen[0].act && t.act));
  if (generic.length && (Math.random() < 0.8 || !chosen.length)) chosen.push(pick(generic));
  for (const t of chosen) {
    if (v.aborted) return;
    await hostSay(asHost(t.a));
    await guestSay(asGuest(t.b));
    if (t.c) await hostSay(t.c);
    if (t.act && !v.act) v.act = t.act;
  }
  if (!v.act && Math.random() < 0.6) v.act = pick(["chase", "dance", "stare", energy < 50 ? "nap" : "chase"]);
}

const walkHost = (x, speed) => new Promise((res) => walkTo(x, res, { speed }));
async function doActivity() {
  const v = visit;
  if (v.act === "chase" && place.s === "ground" && v.hi - v.lo > S * 2.6) {
    // a little race: the friend runs off, you chase it, then the other way round
    for (let round = 0; round < 2 && !v.aborted; round++) {
      const away = round === 0 ? v.side : -v.side;
      const room = away > 0 ? v.hi - Math.max(place.x, v.vx) : Math.min(place.x, v.vx) - v.lo;
      const dist = clamp(room - S * 0.2, 60, 260);
      if (room < 70) break;
      const runner = round === 0 ? "guest" : "host";
      const lead = (runner === "guest" ? v.vx : place.x) + away * dist;
      const follow = lead - away * S * 1.05;
      const g = vWait("arrived:r" + round, 15000);
      if (runner === "guest") {
        vEmit({ cmd: "walk", x: lead, speed: 150, id: "r" + round });
        await sleep(250);
        await Promise.all([walkHost(follow, 2.6), g]);
        v.vx = lead;
      } else {
        vEmit({ cmd: "walk", x: follow, speed: 150, id: "r" + round });
        await Promise.all([walkHost(lead, 2.8), g]);
        v.vx = follow;
      }
      v.side = Math.sign(v.vx - place.x) || v.side;
      setFacing(v.side);
      vEmit({ cmd: "pose", facing: -v.side, mode: "stand" });
    }
    energy = Math.max(0, energy - 12);
    xpEvent("play");
    await guestSay(asGuest(pick(["Phew! Good race.", "I let you win.", "Again! …later."])));
  } else if (v.act === "nap") {
    napping = true; napUntil = Date.now() + 60e3;
    applyMood();
    vEmit({ cmd: "pose", mode: "sleep", eyes: "closed" });
    for (let i = 0; i < 6 && !v.aborted; i++) { vEmit({ cmd: "particle", name: "z" }); await sleep(2800); }
    wake();
    vEmit({ cmd: "pose", mode: "stand", eyes: "open", facing: -v.side });
    await sleep(500);
  } else if (v.act === "dance" || v.act === "chase") {
    setTempMood("music", 6500);
    vEmit({ cmd: "pose", mood: "music", eyes: "happy" });
    for (let i = 0; i < 5 && !v.aborted; i++) { vEmit({ cmd: "particle", name: "note" }); await sleep(1250); }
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
  if (v.aborted && v.aborted !== "drag") await guestSay(guestLine("v_busy"), 2200);
  else if (!v.aborted) { await hostSay(hostLine("v_bye")); await guestSay(guestLine("v_bye_back")); }
  vEmit({ cmd: "hush" });
  if (!v.aborted) { rest = "front"; setTempMood("happy", 2500); }
  if (v.arrive === "walk" && v.aborted !== "drag") {
    const out = vWait("arrived:out", 25000);
    vEmit({ cmd: "walk", x: v.startX, speed: 125, id: "out" });
    await out;
  } else {
    const gone = vWait("gone", 4000);
    vEmit({ cmd: "poof" });
    await gone;
  }
  // remember the friendship
  const f = friendsMem();
  f[v.id] = { visits: ((f[v.id] && f[v.id].visits) || 0) + 1, last: Date.now() };
  saveFriends(f);
  if (!v.aborted || v.aborted === "busy") xpEvent("visit");
}

// friends drop by on their own every so often (not while you're deep in work)
let nextVisitAt = Date.now() + rand(6, 12) * 60e3;
setInterval(() => {
  const mode = settings.visitors || "sometimes";
  if (DEMO || mode === "off" || visit || Date.now() < nextVisitAt) return;
  if (activity.state !== "awake" || working() || bubbleOpen || walking || playing || napping || dragging) return;
  nextVisitAt = Date.now() + (mode === "often" ? rand(12, 25) : rand(40, 90)) * 60e3;
  startVisit(false);
}, 30e3);

// ================================================================== focus timer
let focusEnd = 0, focusTimer = null;
const focusLabel = document.createElement("div");
focusLabel.id = "focus";
wrap.appendChild(focusLabel);
async function startFocus(min = 25) {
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
    [{ label: "Again", run: () => { hideBubble(); startFocus(25); } }, { label: "✕", cls: "x", run: hideBubble }], 20000);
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
}, 9000);

// ================================================================== settings
function applyTheme() {
  if (settings.theme === "light" || settings.theme === "dark") root.dataset.theme = settings.theme;
  else delete root.dataset.theme;
}
async function applySettings(first = false) {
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
  activity = e.payload;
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
listen("say", (e) => {
  const p = e.payload;
  // the first thing you see in the morning is a hello, not "welcome back"
  if (p.kind === "back" && !doneToday("hello")) { if (canSpeak("high")) sayHello(); return; }
  if (p.kind && p.kind.startsWith("project") && Date.now() - lastSpoke < 45e3) return; // just said something
  if (bubbleOpen && currentView !== "msg") return;
  const text = (p.kind && window.Voice.line(species(), p.kind, p)) || p.text;
  if (p.mood === "tired") setTempMood("tired", 15000);
  else setTempMood("happy", 2500);
  say(text);
});
listen("export", (e) => {
  if (settings.celebrate_exports === false) return;
  const x = e.payload;
  const emoji = x.kind === "video" ? "🎬" : x.kind === "audio" ? "🎵" : "🖼️";
  const took = x.seconds > 20 ? ` · took ~${x.seconds < 60 ? x.seconds + "s" : fmt(x.seconds)}` : "";
  setTempMood("celebrate", 2600);
  burst();
  currentView = "msg";
  showBubble(
    `<div class="title"><span>${emoji} ${esc(x.label)} done!</span></div>
     <div class="row"><span class="name">${esc(x.name)}</span><span class="t">${esc(x.size)}</span></div>
     <div class="note">${esc(x.extra || "")}${took}</div>`,
    [
      { label: "Show file", run: () => invoke("reveal_file", { path: x.path }) },
      { label: "✕", cls: "x", run: hideBubble },
    ],
    12000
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
  await refreshMonitor();
  place = loadPlace() || groundAt(area.x0 + S / 2 + 40);
  if (settings.roam && place.s === "free") place = groundAt(place.x + S / 2);
  clampPlace();
  setFacing(1);
  await layout();
  if (win) { try { await win.show(); } catch {} }
  setTimeout(() => {
    let met = false;
    try { met = !!localStorage.getItem("dp-met"); localStorage.setItem("dp-met", "1"); } catch {}
    if (met) return sayHello(); // (only once a day)
    setTempMood("happy", 2500);
    say(`Hi! I'm ${settings.pet_name}. Click me for a recap, right-click for settings.`, 7000);
    markToday("hello");
  }, 700);
  scheduleBehavior(9000);
})();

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
      events: [{ time: "21:14", kind: "Premiere Pro export", detail: "Vlog ep 12 FINAL.mp4 (1.2 GB)" }],
      text: "",
    });
  }
  if (cmd === "ai_recap") return new Promise((res) => setTimeout(() => res("Big Premiere day — Vlog ep 12 got almost 2 hours and you exported it! The night drive beat is coming along too. Pong hasn't had love in a few days, maybe a quick session tomorrow? 🏓"), 1200));
  return Promise.resolve();
}
if (DEMO) {
  window.demo = {
    export: () => demoHandlers.export({ payload: { kind: "video", label: "Premiere Pro export", name: "Vlog ep 12 FINAL.mp4", size: "1.2 GB", path: "", seconds: 340, extra: "" } }),
    say: (t) => demoHandlers.say({ payload: { text: t } }),
    activity: (a) => demoHandlers.activity({ payload: a }),
    settings: (s) => demoHandlers["settings-changed"]({ payload: { ...settings, ...s } }),
    notice: (n) => demoHandlers.progress({ payload: n }), menu: () => wrap.dispatchEvent(new MouseEvent("contextmenu")), startFocus,
    walkTo, landAt, showRecap, hideBubble, setTempMood, tryJumpToLedge, tryWall, jumpOffWall, hopDown, jumpTo, behave,
    get place() { return place; }, get S() { return S; }, get rect() { return petRect(); }, get dock() { return dock; }, get wins() { return wins; },
  };
}
