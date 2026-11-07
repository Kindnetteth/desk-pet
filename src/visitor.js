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
const stage = $("#stage");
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
let homeX = 0, held = false, pendingWalk = null; // where the host wants me; picked up?
let afterWalk = null; // a pose the host asked for while I was walking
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

// The window never leaves the host's screen: right next door could be another
// monitor (or a full-screen app on it). Walking in or out past the edge, the
// window waits at the edge and the pet slides into / out of view inside it.
const boxX = (px, w = S) => clamp(px, area.x0, Math.max(area.x0, area.x1 - w));
async function walkFrame(dy) {
  const px = x - S / 2, wx = boxX(px);
  // move the window first, then the sprite inside it, so they never disagree for a frame
  await setWin(wx, feet - S - dy, S, S);
  wrap.style.left = px - wx + "px";
}
const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });

// same layout rules as the main pet: the window is just the pet, plus the bubble while talking
async function layout() {
  if (held) return; // you're carrying me: the carry loop owns the window
  const px = x - S / 2, py = feet - S;
  let wx = boxX(px), wy = py, ww = S, wh = S, bh = 0, ov = 0, bw = BUBBLE_W, bx = 0;
  if (bubbleOpen) {
    bw = bubble.offsetWidth || BUBBLE_W;
    bh = bubble.offsetHeight + 20;
    ov = S * 0.12;
    // lean away from the host, but keep the tail over this pet; the window wraps pet + bubble
    const shift = Math.sign(bubbleShift) * Math.min(Math.abs(bubbleShift), bw / 2 - 26);
    bx = clamp(px + S / 2 - bw / 2 + shift, area.x0 + 12, area.x1 - bw - 12); // room for the pixel border + shadow
    wx = Math.min(px, bx) - 10;
    ww = Math.max(px + S, bx + bw) + 10 - wx;
    wx = boxX(wx, ww);
    wh = S + bh - ov;
    wy = py - bh + ov;
  }
  const off = { x: px - wx, y: py - wy };
  await setWin(wx, wy, ww, wh);
  Object.assign(wrap.style, { left: off.x + "px", top: off.y + "px", width: S + "px", height: S + "px" });
  if (bubbleOpen) {
    const bl = Math.round(bx - wx);
    bubble.style.left = bl + "px";
    bubble.style.top = off.y - bh + ov + 8 + "px";
    bubble.style.setProperty("--tail", clamp(off.x + S / 2 - bl, 16, bw - 16) + "px");
  }
}

// the same body motion as the main pet: hoppers hop, waddlers waddle, floaters float
function gaitMotion(now, fast) {
  const g = window.PixelPet.gait(species);
  if (g === "hop" || g === "bounce") {
    const per = g === "hop" ? (fast ? 340 : 520) : (fast ? 280 : 420), t = (now % per) / per;
    return { dy: Math.sin(Math.PI * t) * S * (g === "hop" ? (fast ? 0.3 : 0.17) : (fast ? 0.16 : 0.09)), rot: 0 };
  }
  if (g === "float") return { dy: S * 0.07 + Math.sin(now / 240) * S * 0.04, rot: fast ? -6 : 0 };
  // a gentle side-to-side rock on short quick steps (penguins barely tilt; ducks a bit more)
  if (g === "waddle") { const amp = species === "duck" ? 4.5 : 3; return { dy: 0, rot: Math.round(Math.sin(now / (fast ? 55 : 85)) * amp * 10) / 10 }; }
  if (g === "lumber") return { dy: Math.abs(Math.sin(now / (fast ? 90 : 140))) * 2, rot: Math.sin(now / (fast ? 90 : 140)) * 2.5 };
  return { dy: 0, rot: 0 };
}

function walk(to, speed, id) {
  homeX = to;
  if (held) { pendingWalk = { speed, id }; return; } // being carried: go there once I'm put down
  clearTimeout(walkTimer);
  walking = true;
  const dir = Math.sign(to - x) || facing;
  setFacing(dir);
  pose({ mode: speed > 150 ? "run" : "walk" }); // fast = a proper gallop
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
      petHost.style.rotate = "";
      pose({ mode: "stand" });
      if (afterWalk) { const a = afterWalk; afterWalk = null; if (a.facing) setFacing(a.facing); pose({ mode: a.mode || "stand", eyes: a.eyes || state.eyes }); }
      layout();
      emit("arrived", { id });
      return;
    }
    const m = gaitMotion(now, speed > 150);
    petHost.style.rotate = m.rot ? m.rot + "deg" : "";
    if (!bubbleOpen) walkFrame(m.dy);
    else layout();
    walkTimer = setTimeout(tick, m.dy ? 35 : 50);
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

let bubbleSeq = 0;
async function say(text, ms, who) {
  if (held) return; // being carried around: no talking
  clearTimeout(hideTimer);
  clearInterval(typeTimer);
  bubbleSeq++;
  const chars = Array.from(String(text));
  const tag = who ? `<div class="who">${esc(who)}</div>` : "";
  bubbleBody.innerHTML = `${tag}<div class="msg talk">${chars.map((c) => `<span>${esc(c)}</span>`).join("")}</div>`;
  bubble.classList.add("compact");
  bubble.classList.remove("hidden", "pop", "out");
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
  if (held) { bubbleSeq++; bubbleOpen = false; bubble.classList.add("hidden"); return; } // no fade, no re-layout mid-carry
  const seq = ++bubbleSeq;
  bubble.classList.remove("pop");
  bubble.classList.add("out");
  await sleep(120);
  if (seq !== bubbleSeq) return; // started talking again meanwhile
  bubbleOpen = false;
  bubble.classList.add("hidden");
  bubble.classList.remove("out");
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
      x = c.x; homeX = c.x; feet = c.feet; area = c.area || area;
      bubbleShift = c.bubbleShift || 0;
      if (c.theme) document.documentElement.dataset.theme = c.theme; else delete document.documentElement.dataset.theme;
      state.hat = c.hat || "";
      if (!sprite) sprite = window.PixelPet.create(petHost, species);
      sprite.set({ species, mode: "stand", eyes: "open", hat: state.hat });
      setFacing(c.facing || 1);
      if (c.poof) $("#pet-host").style.visibility = "hidden";
      // invisible until the first real frame is on screen: otherwise macOS can show
      // a stale frame (the friend fully inside its window) for a blink before it
      // hops to just off the edge and walks in
      stage.style.transition = "none";
      stage.style.opacity = "0";
      await layout();
      await frames(2);
      try { await win.show(); } catch {}
      await frames(2);
      stage.style.opacity = "1";
      if (c.poof) await poof(true);
      emit("shown");
      break;
    }
    case "walk": walk(c.x, c.speed || 110, c.id); break;
    case "stop": walking = false; clearTimeout(walkTimer); pose({ mode: "stand" }); break;
    case "pose":
      // mid-walk (or being carried) I keep facing where I'm going: turning around now would
      // look like walking backwards. Apply the turn / pose once I've stopped.
      if (walking || held) { afterWalk = { ...(afterWalk || {}), ...c }; if (c.eyes) pose({ eyes: c.eyes }); if (c.mood !== undefined) setMood(c.mood); break; }
      if (c.facing) setFacing(c.facing);
      pose({ mode: c.mode || state.mode, eyes: c.eyes || state.eyes });
      if (c.mood !== undefined) setMood(c.mood);
      break;
    case "say": say(c.text, c.ms, c.who); break;
    case "shift": bubbleShift = c.x || 0; if (bubbleOpen) layout(); break; // which way to lean the bubble (away from the host)
    case "hush": hideBubble(); break;
    case "particle": for (let i = 0; i < (c.n || 1); i++) particle(c.name, i * 160); break;
    case "squish": wrap.classList.remove("squish"); void wrap.offsetWidth; wrap.classList.add("squish"); break;
    case "poof": while (held) await sleep(60); await hideBubble(); await poof(false); emit("gone"); break;
  }
});

// you can poke the visitor, or pick it up and throw it (like your own pet)
let lastPoke = 0, press = null;
wrap.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || held) return;
  press = { x: e.screenX, y: e.screenY, gx: e.clientX - parseFloat(wrap.style.left || 0), gy: e.clientY - parseFloat(wrap.style.top || 0) };
});
window.addEventListener("mousemove", (e) => {
  if (!press || held) return;
  if (!(e.buttons & 1)) { press = null; return; }
  if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { const g = press; press = null; carry(g); }
});
window.addEventListener("mouseup", () => {
  if (!press) return;
  press = null;
  if (Date.now() - lastPoke < 1500) return;
  lastPoke = Date.now();
  wrap.classList.remove("squish"); void wrap.offsetWidth; wrap.classList.add("squish");
  for (let i = 0; i < 3; i++) particle("heart", i * 140);
  emit("poked");
});

async function carry(grab) {
  held = true;
  walking = false; clearTimeout(walkTimer);
  if (bubbleOpen) { bubbleSeq++; bubbleOpen = false; bubble.classList.add("hidden"); clearTimeout(hideTimer); clearInterval(typeTimer); wrap.classList.remove("talking"); }
  // shrink the window to just the pet, right where it is, before following the cursor
  await setWin(x - S / 2, feet - S, S, S);
  Object.assign(wrap.style, { left: "0px", top: "0px" });
  pose({ mode: "front", eyes: "surprised" }); // held: looking at you, dangling
  wrap.classList.add("held");
  emit("grabbed");
  const samples = [];
  for (;;) {
    let p = null;
    try { p = await T.core.invoke("pointer"); } catch {}
    if (!p || p[2] !== true) break; // let go (or can't tell)
    const wx = p[0] - grab.x, wy = p[1] - grab.y; // (logical points already)
    samples.push({ x: wx, y: wy, t: performance.now() });
    if (samples.length > 40) samples.shift();
    await setWin(wx, wy, S, S);
    await sleep(12);
  }
  wrap.classList.remove("held");
  // how fast it was going when you let go: the fastest stretch of the last moment
  const now = performance.now(), rec = samples.filter((q) => now - q.t < 180);
  let vx = 0, vy = 0, best = 0;
  if (rec.length > 1 && now - rec[rec.length - 1].t < 120) {
    for (let i = rec.length - 1; i > 0; i--) {
      let j = i - 1;
      while (j > 0 && rec[i].t - rec[j].t < 24) j--;
      const dt = (rec[i].t - rec[j].t) / 1000;
      if (dt <= 0.008) continue;
      const ax = (rec[i].x - rec[j].x) / dt, ay = (rec[i].y - rec[j].y) / dt;
      if (Math.hypot(ax, ay) > best) { best = Math.hypot(ax, ay); vx = ax; vy = ay; }
    }
  }
  await fly(ws.x, ws.y, clamp(vx, -2600, 2600), clamp(vy, -2600, 2600));
  held = false;
  await layout();
  emit("dropped");
  pose({ mode: "stand", eyes: "open" });
  // back over to the host
  const go = pendingWalk || { speed: 120, id: "home" };
  pendingWalk = null;
  await sleep(500);
  walk(homeX, go.speed, go.id);
}

// fall (or fly) back down to the floor: bonk off the screen edges, bounce, skid
async function fly(px, py, vx, vy) {
  let wx = px, wy = py, last = performance.now(), bounces = 0;
  const fl = window.PixelPet.flight(species);
  pose({ mode: fl.pose || "air", eyes: "surprised" });
  const floor = feet - S, t0 = last;
  while (performance.now() - t0 < 6000) {
    await sleep(16);
    const now = performance.now(), dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    vy += 2400 * dt; vx *= 1 - 0.25 * dt;
    wx += vx * dt; wy += vy * dt;
    if (wx < area.x0 || wx + S > area.x1) { wx = wx < area.x0 ? area.x0 : area.x1 - S; vx = -vx * 0.5; particle("bang", 0); }
    if (area.y0 != null && wy < area.y0) { wy = area.y0; vy = Math.abs(vy) * 0.35; }
    if (Math.abs(vx) > 30) setFacing(Math.sign(vx));
    // leapers point along the arc; round and floaty ones wobble; slimes hold still
    const rot = fl.tilt ? Math.max(-fl.tilt, Math.min(fl.tilt, Math.atan2(vy, Math.abs(vx) + 260) * 57.3)) : fl.wobble ? Math.sin((now - t0) / 70) * fl.wobble : 0;
    petHost.style.rotate = Math.round(rot) + "deg";
    if (wy >= floor && vy > 0) {
      wy = floor;
      if (vy > 950 && bounces < 2) { land(vy * 0.7, Math.sign(vx)); vy = -vy * 0.32; vx *= 0.7; bounces++; continue; }
      break;
    }
    await setWin(wx, wy, S, S);
  }
  petHost.style.rotate = "";
  // touch down: feet on the ground, squash, dust (same as the main pet)
  await setWin(wx, floor, S, S);
  pose({ mode: "crouch" });
  const slide = Math.abs(vx) > 140;
  land(vy, slide ? Math.sign(vx) : 0);
  if (!slide) await sleep(160);
  else {
    // a braced skid, leaning back, dust trailing
    setFacing(Math.sign(vx));
    let t1 = performance.now(), t0 = t1, lastDust = 0;
    while (Math.abs(vx) > 25) {
      await sleep(20);
      const now = performance.now(), dt = Math.min(0.04, (now - t1) / 1000);
      t1 = now;
      vx *= Math.max(0, 1 - 5.5 * dt);
      if (now - t0 > 140 && state.mode === "crouch") pose({ mode: "stand" });
      petHost.style.rotate = -Math.round(clamp(Math.abs(vx) / 60, 3, 13)) + "deg";
      if (now - lastDust > 70 && Math.abs(vx) > 90) { lastDust = now; dust(1, Math.sign(vx)); }
      const nx = clamp(wx + vx * dt, area.x0, area.x1 - S);
      if (nx === wx) break;
      wx = nx;
      await setWin(wx, floor, S, S);
    }
    petHost.style.rotate = "4deg";
    await sleep(90);
  }
  petHost.style.rotate = "";
  pose({ mode: "stand", eyes: "open" });
  x = wx + S / 2;
}
function dust(n = 3, dir = 0) {
  const scale = Math.max(2, Math.round(S / 48));
  for (let i = 0; i < n; i++) setTimeout(() => {
    const side = dir || (i % 2 ? 1 : -1);
    const el = window.PixelPet.icon("dust", scale);
    el.classList.add("dust");
    el.style.left = S / 2 - side * S * (0.08 + Math.random() * 0.14) + "px";
    el.style.top = S * 0.93 + "px";
    el.style.setProperty("--dx", -side * (10 + Math.random() * 16) * (S / 128) + "px");
    el.style.setProperty("--dy", -(3 + Math.random() * 9) * (S / 128) + "px");
    sparkles.appendChild(el);
    setTimeout(() => el.remove(), 560);
  }, i * 30);
}
function land(vy, dir = 0) {
  const k = clamp((vy - 250) / 1300, 0.15, 1);
  wrap.style.setProperty("--land", k.toFixed(2));
  wrap.classList.remove("land", "squish"); void wrap.offsetWidth; wrap.classList.add("land");
  setTimeout(() => wrap.classList.remove("land"), 380);
  if (vy > 420) dust(Math.round(2 + k * 4), dir);
}

emit("ready");
