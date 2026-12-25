// Desk Pet: the pet's paws. New downloads, screenshots and exports show up there for a little
// while, and anything you drop on the pet stays there until you take it back. Drag them out into
// any app. Quiet on purpose: no popups, just a small file in its paws. (Uses pet.js's state.)
window.Hands = (() => {
  const FRESH = 90e3, MAX = 20, KEY = "deskpet.held";
  let held = []; // { path, name, size, shot, kept, until }
  let out = null, backToMe = false; // the files being dragged out right now
  const el = document.createElement("div"); el.id = "paws"; el.className = "hidden"; wrap.append(el);
  const nameOf = (p) => p.split(/[\\/]/).pop();
  const kindOf = (h) => { const x = (h.name.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
    return /^(png|jpe?g|webp|gif|heic|svg|psd|tiff?)$/.test(x) ? "image" : /^(mp4|mov|m4v|mkv|webm|avi)$/.test(x) ? "video" : /^(wav|mp3|aiff?|flac|m4a|ogg)$/.test(x) ? "audio" : /^(xlsx?|csv|numbers)$/.test(x) ? "sheet" : /^(zip|dmg|pkg|rar|7z)$/.test(x) ? "box" : "doc"; };
  const COLOR = { image: "#3fa2e0", video: "#f0643f", audio: "#8a6cf0", sheet: "#3fa564", box: "#b98a4a", doc: "#e05a6d" };
  // a little sheet of paper, drawn on the pet's own pixel grid
  function paper(kind, many) {
    const c = document.createElement("canvas"); c.width = 11; c.height = 12; const g = c.getContext("2d"), O = "#2b2233";
    const r = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (many) { r(O, 2, 0, 9, 11); r("#d9d3e2", 3, 1, 7, 9); }
    r(O, 0, 1, 9, 11); r("#ffffff", 1, 2, 7, 9); r("#d9d3e2", 6, 2, 2, 2); r("#e9e5ef", 1, 10, 7, 1);
    r(COLOR[kind], 2, 5, 5, 4); r("rgba(255,255,255,.45)", 2, 5, 5, 1);
    return c;
  }
  let art = null, sig = "";
  function draw() {
    const s = held.map((h) => h.path).join("|"), more = held.length && s !== sig; sig = s;
    el.classList.toggle("hidden", !held.length);
    if (!held.length) { art = null; return; }
    art = paper(kindOf(held[held.length - 1]), held.length > 1);
    el.replaceChildren(art);
    if (more) { el.classList.remove("got"); void el.offsetWidth; el.classList.add("got"); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(held.filter((h) => h.kept))); } catch {} }
  function add(list, kept) {
    for (const f of list) {
      const was = held.find((h) => h.path === f.path);
      held = held.filter((h) => h !== was);
      held.push({ path: f.path, name: f.name || nameOf(f.path), size: f.size || "", shot: !!f.shot, kept: kept || !!(was && was.kept), until: Date.now() + FRESH });
    }
    held = held.slice(-MAX); draw(); save();
  }
  function letGo(paths) { held = held.filter((h) => !paths.includes(h.path)); draw(); save(); }
  setInterval(() => { // what you didn't need goes away by itself (not while you're reaching for it)
    if (!held.length || out || hovering || (bubbleOpen && currentView === "held")) return;
    const n = held.length; held = held.filter((h) => h.kept || Date.now() < h.until);
    if (held.length !== n) draw();
  }, 3000);

  // ---------- dragging out
  async function dragOut(paths) {
    if (out || !paths.length) return;
    out = paths; backToMe = false; clearTimeout(behaveTimer); stopWalking();
    let ok = false; try { ok = await invoke("hand_over", { paths }); } catch {}
    if (ok) return;
    out = null; scheduleBehavior();
    try { const there = await invoke("files_there", { paths }); const gone = paths.filter((p, i) => !there[i]); if (gone.length) { letGo(gone); say("I can't find that file anymore. Moved or deleted?", 4500); } } catch {}
  }
  if (!DEMO) listen("handed", (e) => {
    const p = out || []; out = null; scheduleBehavior();
    if (!e.payload || backToMe) return; // (let go over nothing, or dropped back on the pet)
    letGo(p); setTempMood("happy", 1400);
    if (bubbleOpen && currentView === "held") held.length ? show() : hideBubble();
  });
  // press and pull = drag it out; just a click = `click`
  function grip(target, paths, click) {
    target.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.stopPropagation(); e.preventDefault();
      const x = e.screenX, y = e.screenY, end = () => { window.removeEventListener("mousemove", mv, true); window.removeEventListener("mouseup", up, true); };
      const mv = (m) => { if (!(m.buttons & 1)) return end(); if (Math.hypot(m.screenX - x, m.screenY - y) > 4) { end(); dragOut(paths()); } };
      const up = () => { end(); click && click(); };
      window.addEventListener("mousemove", mv, true); window.addEventListener("mouseup", up, true);
    });
  }
  grip(el, () => held.map((h) => h.path), () => (bubbleOpen && currentView === "held" ? hideBubble() : show()));

  // ---------- what's in its paws
  async function show() {
    if (!held.length || visit || scripted) return;
    try { const there = await invoke("files_there", { paths: held.map((h) => h.path) }); if (there.some((t) => !t)) letGo(held.filter((h, i) => !there[i]).map((h) => h.path)); } catch {}
    if (!held.length) return say("I can't find that file anymore. Moved or deleted?", 4500);
    const box = document.createElement("div"); box.className = "heldlist";
    for (const h of [...held].reverse()) {
      const row = document.createElement("div"); row.className = "filechip pull"; row.title = "Drag me out";
      row.innerHTML = `<span class="ic"></span><span class="fn">${esc(h.name)}</span><span class="sz">${esc(h.size)}</span><button aria-label="Let go of ${esc(h.name)}"></button>`;
      row.querySelector(".ic").append(paper(kindOf(h)));
      const x = row.querySelector("button"); x.innerHTML = iconHtml("m-x");
      x.addEventListener("mousedown", (e) => e.stopPropagation());
      x.addEventListener("click", (e) => { e.stopPropagation(); letGo([h.path]); held.length ? show() : hideBubble(); });
      grip(row, () => [h.path]);
      box.append(row);
    }
    const fresh = held.some((h) => !h.kept), one = held.length === 1;
    currentView = "held";
    showBubble(`<div class="kicker">Holding for you</div><div class="msg">${one ? "Drag it where you need it." : "Drag them where you need them."}</div>`, [
      fresh ? { label: "Keep holding", cls: "primary", run: () => { held.forEach((h) => (h.kept = true)); save(); hideBubble(); } } : null,
      one ? { icon: "m-folder", label: "Show file", cls: fresh ? "" : "primary", run: () => { showFile(held[0].path); hideBubble(); } } : null,
      { icon: "m-x", aria: "Close", cls: "x", run: hideBubble },
    ].filter(Boolean), 15000, { extra: box });
  }

  // ---------- new files, and files dropped on the pet
  function offer(f) {
    if (settings.hand_files === false || !f.path) return;
    add([f], false);
    // the very first time: say what this is. After that, never again
    let told = true; try { told = !!localStorage.getItem("dp-hint-hands"); } catch {}
    if (told || bubbleOpen || visit || scripted || ducked || inCall()) return;
    try { localStorage.setItem("dp-hint-hands", "1"); } catch {}
    say("Your new file! Drag it out of my paws, right into an email or a folder. You can drop files on me too, and I'll hold them.", 9000);
  }
  if (!DEMO) {
    listen("fresh-file", (e) => offer(e.payload));
    listen("export", (e) => offer(e.payload));
    const here = (e) => !e.windowLabel || e.windowLabel === "main";
    listen("tauri://drag-enter", (e) => { if (!here(e) || out) return; stopWalking(); clearTimeout(behaveTimer); if (napping) wake(false); setTempMood("happy", 4000); wrap.classList.add("reach"); });
    listen("tauri://drag-leave", () => { wrap.classList.remove("reach"); if (!out) scheduleBehavior(); });
    listen("tauri://drag-drop", (e) => {
      invoke("debug_log", { text: "DROP " + JSON.stringify(e) }).catch(() => {}); // (debug runs only)
      wrap.classList.remove("reach");
      const paths = (e.payload && e.payload.paths) || [];
      if (out) { backToMe = true; return; }
      scheduleBehavior();
      if (!paths.length) return;
      add(paths.map((path) => ({ path })), true); setTempMood("happy", 1800); squish();
    });
    let was = []; try { was = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch {}
    if (was.length) invoke("files_there", { paths: was.map((h) => h.path) }).then((t) => { held = was.filter((h, i) => t[i]); draw(); }).catch(() => {});
  }
  // files named in a popup can be dragged out too
  bubbleBody.addEventListener("mousedown", (e) => {
    const d = e.target.closest("[data-path]"); if (!d || !d.dataset.path || e.button !== 0) return;
    const x = e.screenX, y = e.screenY, end = () => { window.removeEventListener("mousemove", mv, true); window.removeEventListener("mouseup", end, true); };
    const mv = (m) => { if (!(m.buttons & 1)) return end(); if (Math.hypot(m.screenX - x, m.screenY - y) > 4) { end(); dragOut([d.dataset.path]); } };
    window.addEventListener("mousemove", mv, true); window.addEventListener("mouseup", end, true);
  });
  // the pet's stand-in picture (cover.js) has to hold the file too, or it would blink
  function snap(canvas, flip) {
    if (!art) return { canvas, flip };
    const c = document.createElement("canvas"), n = 384, g = c.getContext("2d"); c.width = c.height = n; g.imageSmoothingEnabled = false;
    if (flip) { g.translate(n, 0); g.scale(-1, 1); } g.drawImage(canvas, 0, 0, n, n); g.setTransform(1, 0, 0, 1, 0, 0);
    const k = n / wrap.clientWidth; g.drawImage(art, el.offsetLeft * k, el.offsetTop * k, el.offsetWidth * k, el.offsetHeight * k);
    return { canvas: c, flip: false };
  }
  return { offer, add, show, snap, dragOut, get held() { return held; }, get out() { return out; } };
})();
