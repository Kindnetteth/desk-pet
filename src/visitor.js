// Desk Pet: a visiting friend.
//
// This window is a puppet: the main pet window (pet.js) decides where the visitor
// walks, what it says and when it leaves, and sends commands over "visitor-cmd".
// The visitor animates itself and reports back on "visitor-evt".

const T = window.__TAURI__;
const W = T.window;
const win = W.getCurrentWindow();
const DPI = T.dpi || T.window;
const emit = (evt, extra = {}) => T.event.emit("visitor-evt", { evt, ...extra }).catch(() => {});

const $ = (s) => document.querySelector(s);
const wrap = $("#pet-wrap"), flipEl = $("#pet-flip"), petHost = $("#pet-host");
const bubble = $("#bubble"), bubbleBody = $("#bubble-body"), sparkles = $("#sparkles");
const BUBBLE_W = 272;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let sprite = null, species = "cat", S = 128;
let x = 0, feet = 0, facing = 1;            // centre x and feet y, logical px
let area = { x0: -9999, x1: 99999, y0: 0 };
let bubbleOpen = false, bubbleShift = 0, hideTimer = null, typeTimer = null;
let walkTimer = null, walking = false;
let state = { mode: "stand", eyes: "open", hat: "" };
let ws = { x: NaN, y: NaN, w: 0, h: 0 };

function setFacing(d) { if (!d) return; facing = d > 0 ? 1 : -1; flipEl.style.transform = `scaleX(${facing})`; }
function pose(p) {
  Object.assign(state, p);
  if (sprite) sprite.set({ mode: state.mode, eyes: state.eyes, hat: state.hat });
}

async function setWin(wx, wy, ww, wh) {
  wx = Math.round(wx); wy = Math.round(wy); ww = Math.round(ww); wh = Math.round(wh);
  const jobs = [];
  if (ww !== ws.w || wh !== ws.h) jobs.push(win.setSize(new DPI.LogicalSize(ww, wh)));
  if (wx !== ws.x || wy !== ws.y) jobs.push(win.setPosition(new DPI.LogicalPosition(wx, wy)));
  ws = { x: wx, y: wy, w: ww, h: wh };
  try { await Promise.all(jobs); } catch {}
}

// same layout rules as the main pet: the window is just the pet, plus the bubble while talking
async function layout() {
  const px = x - S / 2, py = feet - S;
  let wx = px, wy = py, ww = S, wh = S, bh = 0, ov = 0;
  if (bubbleOpen) {
    bh = bubble.offsetHeight + 20;
    ov = S * 0.2;
    ww = BUBBLE_W + 20;
    wh = S + bh - ov;
    wx = clamp(px + S / 2 - ww / 2 + bubbleShift, area.x0, area.x1 - ww);
    wy = py - bh + ov;
  }
  const off = { x: px - wx, y: py - wy };
  await setWin(wx, wy, ww, wh);
  Object.assign(wrap.style, { left: off.x + "px", top: off.y + "px", width: S + "px", height: S + "px" });
  if (bubbleOpen) {
    const bl = (ww - BUBBLE_W) / 2;
    bubble.style.left = bl + "px";
    bubble.style.top = off.y - bh + ov + 8 + "px";
    bubble.style.setProperty("--tail", clamp(off.x + S / 2 - bl, 24, BUBBLE_W - 24) + "px");
  }
}

function walk(to, speed, id) {
  clearTimeout(walkTimer);
  walking = true;
  const dir = Math.sign(to - x) || facing;
  setFacing(dir);
  pose({ mode: "walk" });
  let last = performance.now();
  const tick = () => {
    if (!walking) return;
    const now = performance.now();
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    x += dir * speed * dt;
    if ((dir > 0 && x >= to) || (dir < 0 && x <= to)) {
      x = to;
      walking = false;
      pose({ mode: "stand" });
      layout();
      emit("arrived", { id });
      return;
    }
    if (!bubbleOpen) setWin(x - S / 2, feet - S, S, S);
    else layout();
    walkTimer = setTimeout(tick, 33);
  };
  tick();
}

function particle(name, delay = 0) {
  setTimeout(() => {
    const el = window.PixelPet.icon(name, Math.max(2, Math.round(S / 40)));
    el.classList.add("pt");
    el.style.left = S / 2 + "px";
    el.style.top = S * 0.25 + "px";
    el.style.setProperty("--dx", (Math.random() * 20 - 10) + "px");
    el.style.setProperty("--dy", -(26 + Math.random() * 14) + "px");
    sparkles.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }, delay);
}

async function say(text, ms) {
  clearTimeout(hideTimer);
  clearInterval(typeTimer);
  const chars = Array.from(String(text));
  bubbleBody.innerHTML = `<div class="msg talk">${chars.map((c) => `<span>${esc(c)}</span>`).join("")}</div>`;
  bubble.classList.remove("hidden", "pop");
  bubble.style.visibility = "hidden";
  bubbleOpen = true;
  await layout();
  bubble.style.visibility = "";
  void bubble.offsetWidth;
  bubble.classList.add("pop");
  const spans = bubbleBody.querySelectorAll(".talk span");
  let i = 0;
  wrap.classList.add("talking");
  typeTimer = setInterval(() => {
    if (i < spans.length) spans[i++].classList.add("on");
    if (i >= spans.length) { clearInterval(typeTimer); wrap.classList.remove("talking"); }
  }, 26);
  hideTimer = setTimeout(hideBubble, ms || clamp(2600 + chars.length * 70, 3200, 9000));
}
async function hideBubble() {
  clearTimeout(hideTimer);
  clearInterval(typeTimer);
  wrap.classList.remove("talking");
  if (!bubbleOpen) return;
  bubbleOpen = false;
  bubble.classList.add("hidden");
  await layout();
}

async function poof(appear) {
  const frames = window.PixelPet.poofFrames();
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  cv.className = "poof";
  wrap.appendChild(cv);
  const ctx = cv.getContext("2d");
  const show = (i) => { ctx.clearRect(0, 0, 32, 32); ctx.drawImage(frames[i], 0, 0); };
  if (appear) $("#pet-host").style.visibility = "hidden";
  for (let i = 0; i < 3; i++) { show(i); await sleep(70); }
  $("#pet-host").style.visibility = appear ? "" : "hidden";
  for (let i = 3; i < frames.length; i++) { show(i); await sleep(80); }
  cv.remove();
  if (appear) { wrap.classList.remove("popin"); void wrap.offsetWidth; wrap.classList.add("popin"); }
}

function setMood(m) {
  for (const c of [...wrap.classList]) if (c.startsWith("mood-")) wrap.classList.remove(c);
  wrap.classList.add("mood-" + (m || "idle"));
}

// ---------------------------------------------------------------- commands from the main pet
T.event.listen("visitor-cmd", async (e) => {
  const c = e.payload || {};
  switch (c.cmd) {
    case "init": {
      species = window.PixelPet.resolve(c.species);
      S = c.S || 128;
      x = c.x; feet = c.feet; area = c.area || area;
      bubbleShift = c.bubbleShift || 0;
      if (c.theme) document.documentElement.dataset.theme = c.theme; else delete document.documentElement.dataset.theme;
      state.hat = c.hat || "";
      if (!sprite) sprite = window.PixelPet.create(petHost, species);
      sprite.set({ species, mode: "stand", eyes: "open", hat: state.hat });
      setFacing(c.facing || 1);
      if (c.poof) $("#pet-host").style.visibility = "hidden";
      await layout();
      try { await win.show(); } catch {}
      if (c.poof) await poof(true);
      emit("shown");
      break;
    }
    case "walk": walk(c.x, c.speed || 110, c.id); break;
    case "stop": walking = false; clearTimeout(walkTimer); pose({ mode: "stand" }); break;
    case "pose": if (c.facing) setFacing(c.facing); pose({ mode: c.mode || state.mode, eyes: c.eyes || state.eyes }); if (c.mood !== undefined) setMood(c.mood); break;
    case "say": say(c.text, c.ms); break;
    case "hush": hideBubble(); break;
    case "particle": for (let i = 0; i < (c.n || 1); i++) particle(c.name, i * 160); break;
    case "squish": wrap.classList.remove("squish"); void wrap.offsetWidth; wrap.classList.add("squish"); break;
    case "poof": await hideBubble(); await poof(false); emit("gone"); break;
  }
});

// you can poke the visitor too
let lastPoke = 0;
wrap.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || Date.now() - lastPoke < 1500) return;
  lastPoke = Date.now();
  wrap.classList.remove("squish"); void wrap.offsetWidth; wrap.classList.add("squish");
  for (let i = 0; i < 3; i++) particle("heart", i * 140);
  emit("poked");
});

emit("ready");
