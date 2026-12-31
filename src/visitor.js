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
let state = { mode: "stand", eyes: "open", hat: "", wear: "" };
let ws = { x: NaN, y: NaN, w: 0, h: 0 };

function setFacing(d) { if (!d) return; facing = d > 0 ? 1 : -1; flipEl.style.transform = `scaleX(${facing})`; if (sprite) sprite.set({ flip: facing < 0 }); }
function pose(p) {
  Object.assign(state, p);
  if (sprite && !playing) sprite.set({ mode: state.mode, eyes: state.eyes, hat: state.hat, wear: state.wear, phase: null });
}

// room above the friend inside its window, so hops and ears never get cut off
const headPad = () => Math.round(S * 0.22);
// The friend's window is one big clear strip along the floor (the same one your pet uses while
// it's here): the friend walks, talks and runs around inside it, and the window itself never
// moves or resizes, so nothing can flicker. Off the edge of the strip is off the screen, so it
// walks in and out of view by itself. Clicks go through, except right on the friend.
let strip = null, off = { x: 0, y: 0 }, passOn = false;
let onSized = null, realWin = null; // (same trick as the main pet: new size and new spot in the same frame)
window.addEventListener("resize", () => { if (onSized && Math.abs(innerWidth - onSized.w) < 1 && Math.abs(innerHeight - onSized.h) < 1) onSized.done(); });
function placeWrap(px, py) {
  off = { x: px, y: py };
  Object.assign(wrap.style, { left: px + "px", top: py + "px", width: S + "px", height: S + "px" });
}
// put the pet's box at this spot on the screen
async function setWin(px, py) {
  if (strip) return placeWrap(Math.round(px * 2) / 2 - strip.x, Math.round(py * 2) / 2 - strip.y);
  return frameWin(Math.round(px), Math.round(py - headPad()), S, S + headPad(), () => placeWrap(0, headPad()));
}
const winQueue = window.WinQueue();
async function frameWin(wx, wy, ww, wh, apply) {
  ws = { x: wx, y: wy, w: ww, h: wh };
  return winQueue.run(() => !realWin || realWin.w !== ww || realWin.h !== wh, async (resized) => {
    const moved = !realWin || realWin.x !== wx || realWin.y !== wy;
    if (!resized) apply();
    if (!resized && !moved) return;
    const was = realWin; realWin = { x: wx, y: wy, w: ww, h: wh };
    const go = async () => {
      const drawn = resized && new Promise((res) => {
        const me = { w: ww, h: wh, done: () => { if (onSized !== me) return; onSized = null; clearTimeout(t); apply(); res(); } }, t = setTimeout(() => me.done(), 150);
        onSized = me;
      });
      try { await T.core.invoke("place_window", { x: wx, y: wy, w: ww, h: wh }); } catch {}
      if (drawn) await drawn;
    };
    if (resized && was && sprite && !held && window.Cover) return window.Cover.during({ ...window.Cover.spot(was, wrap, sprite.canvas), S, canvas: sprite.canvas, flip: facing < 0, el: stage }, go);
    return go();
  });
}
const setPass = (on) => { if (passOn === on) return; passOn = on; T.core.invoke("set_passthrough", { on }).catch(() => {}); };
let home = null; // the strip to go back to after being carried around
async function toStrip() {
  if (!home) return layout();
  const a = strip = home;
  await frameWin(a.x, a.y, a.w, a.h, () => placeWrap(Math.round(x - S / 2) - a.x, Math.round(feet - S) - a.y));
  (async () => {
    while (strip === a) {
      let p = null;
      try { p = await T.core.invoke("pointer"); } catch {}
      if (strip !== a) break;
      if (p && !p[2]) { const mx = p[0] - a.x - off.x, my = p[1] - a.y - off.y; setPass(!(mx > 0 && mx < S && my > 0 && my < S)); }
      await sleep(50);
    }
  })();
}
const walkFrame = (dy) => setWin(x - S / 2, feet - S - dy);
// (macOS draws no frames at all for a hidden window, so never wait on them for long:
// that kept visiting friends invisible for their whole visit)
const frames = (n) => Promise.race([sleep(150), new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })]);

// where the friend stands, and its bubble if it's talking
async function layout() {
  if (held || playing) return; // you're carrying me (or a chase is on): that owns my spot
  const px = x - S / 2, py = feet - S;
  await setWin(px, py);
  if (!bubbleOpen || !strip) return;
  const bw = bubble.offsetWidth || BUBBLE_W, bh = bubble.offsetHeight + 20, ov = S * 0.12;
  // lean away from the host, but keep the tail over this pet
  const shift = Math.sign(bubbleShift) * Math.min(Math.abs(bubbleShift), bw / 2 - 26);
  const bl = Math.round(clamp(px + S / 2 - bw / 2 + shift, area.x0 + 12, area.x1 - bw - 12) - strip.x);
  bubble.style.left = bl + "px";
  bubble.style.top = off.y - bh + ov + 8 + "px";
  bubble.style.setProperty("--tail", clamp(off.x + S / 2 - bl, 16, bw - 16) + "px");
}

// a feeling acted out on the spot (feel.js)
async function feel(kind) {
  if (!sprite || walking || held || playing) return;
  const me = ++gestN, d = facing;
  await window.Feel.play({ id: species, kind, S, d, host: petHost, sprite, face: setFacing, alive: () => me === gestN && !walking && !held && !playing });
  if (me === gestN && !walking && !held && !playing) { setFacing(d); pose({ mode: "stand", eyes: "open" }); }
}
// talking with its hands (acts.js), while it stands there
let gestN = 0;
async function gesture(name) {
  const c = window.Acts && window.Acts.get(name), me = ++gestN, t0 = Date.now(); if (!c || !sprite) return;
  while (me === gestN && !playing && !walking && !held && state.mode === "stand") {
    const i = Math.floor(((Date.now() - t0) / 1000) * window.Acts.FPS); if (i >= c.n) break;
    sprite.set({ mode: "k:" + name, phase: i, eyes: c.frames[i].e }); petHost.style.translate = c.frames[i].up ? `0 ${-Math.round((c.frames[i].up * S) / 64)}px` : ""; await sleep(50);
  }
  petHost.style.translate = ""; if (me === gestN && !playing) pose({});
}
// my half of a chase: worked out from the same seed as your pet's half, played on the same clock
let playing = 0, playN = 0, quit = false; // (quit: your pet got picked up, so stop at the next step on the floor)
async function chase(o, t0, id) {
  const me = ++playN;
  if (held || !strip) { emit("arrived", { id }); return; }
  walking = false; clearTimeout(walkTimer);
  if (bubbleOpen) hideBubble();
  playing = me; quit = false;
  if (o.scene !== "exit") homeX = o.home.b;
  const track = window.Moves.make(o);
  if (track.home && o.scene === "tag") homeX = track.home.b;
  window.Moves.warm(species, track.b, { hat: state.hat, wear: state.wear });
  let at = null, stopped = false;
  await window.Moves.play(track, "b", t0, (q) => {
    at = q; x = q.x;
    setFacing(q.d);
    petHost.style.visibility = q.m === "gone" ? "hidden" : "";
    if (q.m !== "gone") sprite.set({ mode: q.m, phase: q.p, eyes: q.e });
    petHost.style.rotate = q.r ? q.r + "deg" : "";
    petHost.style.scale = q.q && q.q !== 1 ? `${2 - q.q} ${q.q}` : "";
    setWin(q.x - S / 2, q.f - S);
    if (quit && o.scene !== "exit" && o.scene !== "enter" && q.m !== "gone" && Math.abs(q.f - feet) < 3) stopped = true;
  }, (q) => stageFx(q), () => playing === me && strip && !held && !stopped);
  petHost.style.visibility = "";
  petHost.style.rotate = "";
  petHost.style.scale = "";
  const mine = playing === me;
  if (mine && o.scene === "exit") { petHost.style.visibility = "hidden"; playing = 0; emit("arrived", { id }); return; } // (gone home)
  if (mine) playing = 0;
  if (mine && at && !held) { pose({ mode: "stand", eyes: "open" }); if (afterWalk) { const a = afterWalk; afterWalk = null; if (a.facing) setFacing(a.facing); } if (stopped) walk(homeX, 130, "home"); else layout(); }
  emit("arrived", { id });
}
const stageFx = (q) => { if (strip) window.Fx.cue({ layer: $("#stage-fx"), over: stage, x: strip.x, y: strip.y, S, sprite: () => sprite.canvas }, q); };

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
  playing = 0;
  walking = true;
  const dir = Math.sign(to - x) || facing;
  setFacing(dir);
  pose({ mode: speed > 150 ? "run" : "walk" }); // fast = a proper gallop
  if (speed > 150 && bubbleOpen) hideBubble();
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
    walkTimer = setTimeout(tick, speed > 120 ? 16 : m.dy ? 35 : 50); // (running: smooth, not in jumps)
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
      state.hat = c.hat || ""; state.wear = c.wear || "";
      if (!sprite) sprite = window.PixelPet.create(petHost, species);
      sprite.set({ species, mode: "stand", eyes: "open", hat: state.hat, wear: state.wear });
      setFacing(c.facing || 1);
      if (c.poof) $("#pet-host").style.visibility = "hidden";
      // invisible until the first real frame is on screen: otherwise macOS can show
      // a stale frame (the friend fully inside its window) for a blink before it
      // hops to just off the edge and walks in
      stage.style.transition = "none";
      stage.style.opacity = "0";
      home = c.stage || null;
      if (home) await toStrip(); else await layout();
      await frames(2);
      try { await win.show(); } catch {}
      await frames(2);
      stage.style.opacity = "1";
      if (c.poof) await poof(true);
      emit("shown");
      break;
    }
    case "chase": chase(c.o, c.t0, c.id); break;
    case "walk": walk(c.x, c.speed || 110, c.id); break;
    case "quit": quit = true; break;
    case "home": homeX = c.x; break; // (it lives on the other side now)
    case "stop": walking = false; clearTimeout(walkTimer); pose({ mode: "stand" }); break;
    case "pose":
      // mid-walk (or being carried) I keep facing where I'm going: turning around now would
      // look like walking backwards. Apply the turn / pose once I've stopped.
      if (walking || held || playing) { afterWalk = { ...(afterWalk || {}), ...c }; if (c.eyes) pose({ eyes: c.eyes }); if (c.mood !== undefined) setMood(c.mood); break; }
      if (c.facing) setFacing(c.facing);
      pose({ mode: c.mode || state.mode, eyes: c.eyes || state.eyes });
      if (c.mood !== undefined) setMood(c.mood);
      break;
    case "say": say(c.text, c.ms, c.who); if (c.act) gesture(c.act); break;
    case "feel": feel(c.kind); break;
    case "shift": bubbleShift = c.x || 0; if (bubbleOpen) layout(); break; // which way to lean the bubble (away from the host)
    case "hush": hideBubble(); break;
    case "particle": for (let i = 0; i < (c.n || 1); i++) particle(c.name, i * 160); break;
    case "squish": wrap.classList.remove("squish"); void wrap.offsetWidth; wrap.classList.add("squish"); break;
    case "poof": playing = 0; while (held) await sleep(60); await hideBubble(); await poof(false); emit("gone"); break;
  }
});

// you can poke the visitor, or pick it up and throw it (like your own pet)
let lastPoke = 0, press = null;
wrap.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || held) return;
  press = { x: e.screenX, y: e.screenY, gx: e.clientX - off.x, gy: e.clientY - off.y };
});
window.addEventListener("mousemove", (e) => {
  if (!press || held) return;
  if (!(e.buttons & 1)) { press = null; return; }
  if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { const g = press; press = null; carry({ x: g.gx, y: g.gy }); } // (the spot on the pet you grabbed, not on the screen)
});
window.addEventListener("mouseup", () => {
  if (!press) return;
  press = null;
  if (Date.now() - lastPoke < 1500) return;
  lastPoke = Date.now();
  feel("love");
  emit("poked");
});

async function carry(grab) {
  held = true;
  playing = 0;
  const box = strip; // (it's carried and thrown inside its strip, which covers the whole screen: no window ever changes)
  if (!box) window.Cover.drop();
  walking = false; clearTimeout(walkTimer);
  if (bubbleOpen) { bubbleSeq++; bubbleOpen = false; bubble.classList.add("hidden"); clearTimeout(hideTimer); clearInterval(typeTimer); wrap.classList.remove("talking"); }
  pose({ mode: "front", eyes: "surprised" }); // held: looking at you, dangling
  wrap.classList.add("held");
  emit("grabbed");
  const samples = [];
  for (;;) {
    let p = null;
    try { p = await T.core.invoke("pointer"); } catch {}
    if (!p || p[2] !== true) break; // let go (or can't tell)
    let wx = p[0] - grab.x, wy = p[1] - grab.y; // (logical points already)
    if (box) { wx = clamp(wx, box.x - S * 0.3, box.x + box.w - S * 0.7); wy = clamp(wy, box.y, box.y + box.h - S * 0.8); }
    samples.push({ x: wx, y: wy, t: performance.now() });
    if (samples.length > 40) samples.shift();
    await setWin(wx, wy);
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
  await fly((box || ws).x + off.x, (box || ws).y + off.y, clamp(vx, -2600, 2600), clamp(vy, -2600, 2600));
  held = false;
  if (!strip) await toStrip();
  emit("dropped", { x });
  pose({ mode: "stand", eyes: "open" });
  // back over to the host
  const go = pendingWalk || { speed: 120, id: "home" };
  pendingWalk = null;
  await sleep(500);
  if (!held) walk(homeX, go.speed, go.id);
}

// fall (or fly) back down to the floor: bonk off the screen edges, bounce, skid
async function fly(px, py, vx, vy) {
  let wx = px, wy = py, last = performance.now(), bounces = 0, flyRot = 0;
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
    // eases toward a lean (no rocking back and forth)
    const target = fl.tilt ? Math.max(-fl.tilt, Math.min(fl.tilt, Math.atan2(vy, Math.abs(vx) + 260) * 57.3)) : fl.wobble ? Math.max(-fl.wobble, Math.min(fl.wobble, (vx / 900) * fl.wobble * facing)) : 0;
    flyRot += (target - flyRot) * Math.min(1, dt * 7);
    const rot = flyRot;
    petHost.style.rotate = Math.round(rot) + "deg";
    if (wy >= floor && vy > 0) {
      wy = floor;
      if (vy > 950 && bounces < 2) { land(vy * 0.7, Math.sign(vx)); vy = -vy * 0.32; vx *= 0.7; bounces++; continue; }
      break;
    }
    await setWin(wx, wy);
  }
  petHost.style.rotate = "";
  // touch down: feet on the ground, squash, dust (same as the main pet)
  await setWin(wx, floor);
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
      await setWin(wx, floor);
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
