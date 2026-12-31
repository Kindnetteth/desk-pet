// Desk Pet: holds a picture of the pet in place while its window changes size (see cover.rs),
// so a half-drawn frame can never show. Windows of both pets use it.
//
//   Cover.during({ x, y, S, canvas, flip, el }, change)    change() resizes the window and redraws
window.Cover = (() => {
  const T = window.__TAURI__, call = (c, a) => T.core.invoke(c, a).catch(() => false);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = (n) => new Promise((res) => { let k = 0, done = false; const end = () => { if (!done) { done = true; res(); } }, t = () => (++k > n ? end() : requestAnimationFrame(t)); requestAnimationFrame(t); setTimeout(end, 20 * n + 200); });
  let turn = 0, up = false;
  function picture({ S, canvas, flip }) {
    const k = Math.max(1, window.devicePixelRatio || 1), c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = Math.round(S * k); g.imageSmoothingEnabled = false;
    if (flip) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL("image/png").split(",")[1];
  }
  // exactly where it's drawn right now, mid-hop or squashed too (`c`: its canvas; null = its whole box)
  function spot(win, wrap, c) {
    const r = (c || wrap).getBoundingClientRect(), b = wrap.getBoundingClientRect();
    return r.width > 1 && r.width < b.width * 1.25 && r.height < b.height * 1.25 ? { x: win.x + r.left, y: win.y + r.top, w: r.width, h: r.height } : { x: win.x + b.left, y: win.y + b.top, w: b.width, h: b.height };
  }
  async function during(o, change) {
    if (!T || !o.canvas || up || (o.el && getComputedStyle(o.el).opacity !== "1")) return change();
    const me = ++turn; up = true;
    try {
      if (!(await call("cover_show", { x: o.x, y: o.y, w: o.w || o.S, h: o.h || o.S, png: picture(o) }))) return await change();
      if (me !== turn) { call("cover_hide"); return await change(); } // (picked up while the picture was still on its way)
      await frames(2);
      if (me === turn) await call("cover_veil", { on: true });
      await change();
      await frames(3);
      if (me !== turn) return;
      await call("cover_veil", { on: false });
      await wait(34);
    } finally { if (me === turn) { await call("cover_veil", { on: false }); await call("cover_hide"); if (me === turn) up = false; } }
  }
  // picked up in the middle of it: back to the real thing at once
  function drop() { if (!up) return; turn++; up = false; call("cover_veil", { on: false }); call("cover_hide"); }
  return { during, drop, spot };
})();

// A window changes size one step at a time. Ask again while it's still busy and only the newest
// wish counts, once the first is done: two changes at once could leave the pet drawn outside its
// own window, so it vanished with half a popup on screen.
window.WinQueue = () => {
  let busy = false, next = null;
  async function run(resizes, job) {
    if (busy) return new Promise((res) => { next = { resizes, job, wait: [...(next ? next.wait : []), res] }; });
    if (!resizes()) return job(false);
    busy = true;
    try { await job(true); }
    finally { busy = false; const n = next; next = null; if (n) run(n.resizes, n.job).finally(() => n.wait.forEach((f) => f())); }
  }
  const idle = async () => { for (let i = 0; i < 40 && busy; i++) await new Promise((r) => setTimeout(r, 16)); };
  return { run, idle, get busy() { return busy; } };
};
