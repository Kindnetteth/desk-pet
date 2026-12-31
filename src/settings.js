// Desk Pet — settings window. Every change saves instantly and the pet updates live.

const T = window.__TAURI__;
const DEMO = !T;
const invoke = DEMO ? demoInvoke : T.core.invoke;
const win = DEMO ? null : T.window.getCurrentWindow();
const IS_MAC = /Mac/i.test(navigator.platform || navigator.userAgent);
const PETS = window.PETS;

let s = null;
// live animated pets on this page: stopped whenever a panel is rebuilt
const live = new Set();
function liveSprite(host, id) { const sp = window.PixelPet.create(host, id); live.add(sp); return sp; }
function stopLive(root) { for (const sp of [...live]) if (!root || root.contains(sp.canvas) || !sp.canvas.isConnected) { sp.destroy(); live.delete(sp); } }

// ---------------------------------------------------------------- tiny DOM helper
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v;
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}

// ---------------------------------------------------------------- saving
let saveTimer = null, savedTimer = null;
// what you changed that isn't saved yet: news from the pet's window never overwrites it
let unsaved = {};
function set(key, val) {
  const was = s[key];
  s[key] = val; unsaved[key] = val;
  if (key === "species" && was !== val && typeof refreshWardrobe === "function") setTimeout(refreshWardrobe, 0);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
  if (key === "theme") applyTheme();
}
async function save() {
  const el = document.getElementById("saved"), sent = unsaved; unsaved = {};
  try {
    await invoke("save_settings", { settings: s });
    el.textContent = "Saved";
    el.className = "saved show";
  } catch (e) {
    el.textContent = "Couldn't save";
    el.className = "saved show err";
    console.error(e);
  }
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => el.classList.remove("show"), 1400);
}

function applyTheme() {
  const t = s.theme;
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  if (win && win.setTheme) win.setTheme(t === "light" || t === "dark" ? t : null).catch(() => {});
}

// ---------------------------------------------------------------- controls
function toggle(key, onChange) {
  const el = h("button", { class: "toggle" + (s[key] ? " on" : ""), role: "switch", "aria-checked": String(!!s[key]) }, h("span"));
  el.addEventListener("click", () => {
    const v = !s[key];
    set(key, v);
    el.classList.toggle("on", v);
    el.setAttribute("aria-checked", String(v));
    onChange && onChange(v);
  });
  return el;
}
function seg(key, opts, onChange) {
  const el = h("div", { class: "seg", role: "radiogroup" });
  for (const [val, label] of opts) {
    const b = h("button", { class: s[key] === val ? "on" : "", role: "radio", "aria-checked": String(s[key] === val) }, label);
    b.addEventListener("click", () => {
      set(key, val);
      [...el.children].forEach((c) => { c.classList.toggle("on", c === b); c.setAttribute("aria-checked", String(c === b)); });
      onChange && onChange(val);
    });
    el.append(b);
  }
  return el;
}
function select(key, opts) {
  const el = h("select", {}, opts.map(([v, l]) => h("option", { value: v, selected: String(s[key]) === String(v) }, l)));
  el.addEventListener("change", () => set(key, typeof opts[0][0] === "number" ? Number(el.value) : el.value));
  return el;
}
function row(label, desc, control, extraClass = "") {
  if (control && control.setAttribute && !control.getAttribute("aria-label") && control.tagName !== "DIV" && !control.classList.contains("btn")) control.setAttribute("aria-label", label);
  return h("div", { class: "row " + extraClass },
    h("div", { class: "txt" }, h("div", { class: "lbl" }, label), desc ? h("div", { class: "desc" }, desc) : null),
    control ? h("div", { class: "ctl" }, control) : null);
}
function handRow() {
  const el = row("Hand me new files", "Downloads, screenshots and exports", toggle("hand_files"));
  // (screenshots that are only copied never become a file: say so, or it looks broken)
  Promise.resolve(invoke("shots_copied")).then((yes) => { if (yes === true) el.querySelector(".desc").textContent = "Downloads and exports. Your Mac copies screenshots instead of saving them, so there's no file to hand over."; }).catch(() => {});
  return el;
}
function section(title, ...rows) {
  return h("section", { class: "sec" }, h("h2", {}, title), h("div", { class: "card" }, rows.filter(Boolean)));
}

// ---------------------------------------------------------------- your pets' names, one each
const curPet = () => window.PixelPet.resolve(s.species), nameOf = (id) => window.Cosmetics.nameOf(s, id);
function bringOut(id) {
  for (const [k, v] of Object.entries(window.Cosmetics.bringOut(s, id))) set(k, v);
  const n = document.getElementById("pet-name"); if (n) n.value = s.pet_name;
}
function rename(text) {
  const id = curPet(), names = { ...(s.pet_names || {}) }, n = text.trim();
  if (n && n !== PETS[id].name) names[id] = n; else delete names[id];
  set("pet_names", names); set("pet_name", n || PETS[id].name);
}

// ---------------------------------------------------------------- hero
let heroSprite = null;
function renderHero() {
  const id = window.PixelPet.resolve(s.species);
  const def = PETS[id];
  const host = document.getElementById("hero-pet");
  if (!heroSprite) heroSprite = window.PixelPet.create(host, id);
  if (!host.dataset.wired) { host.dataset.wired = "1"; host.addEventListener("mouseenter", () => heroSprite.set({ eyes: "love" })); host.addEventListener("mouseleave", () => heroSprite.set({ eyes: "happy" })); }
  heroSprite.set({ species: id, mode: "front", eyes: "happy", hat: "", wear: window.Cosmetics ? window.Cosmetics.wear(s, "") : "" });
  const sub = document.getElementById("hero-sub");
  sub.textContent = `${def.name === s.pet_name ? "" : def.name + " · "}${def.blurb}`;
  if (window.Voice) sub.append(h("div", { class: "hero-trait" }, "Personality: " + window.Voice.trait(id)));
  const b = bondOf(id);
  if (b) sub.append(h("div", { class: "hero-bond" }, h("span", {}, `Bond level ${b.level} · ${b.title}`), bar((b.into / b.need) * 100, "pink")));
  
}

// ---------------------------------------------------------------- sections
let prog = null;
const isUnlocked = (id) => {
  if (!PETS[id].unlock) return true;
  const p = prog && prog.pets.find((x) => x.id === id);
  return !!(p && p.unlocked);
};
const lockOf = (id) => (prog && prog.pets.find((x) => x.id === id)) || null;
const howToUnlock = (id) => { const p = lockOf(id); return p ? p.how : "Keep playing"; };
const bondOf = (id) => (prog && prog.bonds && prog.bonds.find((b) => b.id === id)) || null;
const bar = (pct, cls = "") => h("div", { class: "minibar " + cls }, h("span", { style: `width:${Math.max(0, Math.min(100, pct))}%` }));

function fmtHave(lk) {
  const hrs = /hours/.test(lk.how);
  const f = (n) => (hrs ? Math.floor(n / 3600) : n);
  return `${f(lk.have)} / ${f(lk.need)}`;
}
// who this pet knows: every pet has its own friends
function refreshFriends() {
  for (const [sel, make] of [[".friends:not(.moves)", friendsCard], [".moves", movesCard]]) { const old = document.querySelector(sel), now = make(); if (old && now) old.replaceWith(now); }
}
function friendsCard() {
  const me = window.PixelPet.resolve(s.species), F = window.Friends;
  if (!F) return null;
  F.migrate(me);
  const all = F.list(me).filter((f) => PETS[f.id]);
  const box = h("div", { class: "friends" }, h("div", { class: "fr-head" }, `${nameOf(me)}'s friends`));
  if (!all.length) { box.append(h("div", { class: "fr-none" }, "Nobody yet. Friends drop by when you take a break.")); return box; }
  const row = h("div", { class: "fr-row" });
  for (const f of all.slice(0, 8)) {
    const pv = h("div", { class: "fr-pv" }), w = f.w || {}, mine = w[me] || 0, theirs = w[f.id] || 0;
    const facts = [`${f.n} visit${f.n > 1 ? "s" : ""}`, mine + theirs ? `races ${mine}–${theirs}` : null].filter(Boolean).join(" · ");
    row.append(h("div", { class: "fr" }, pv, h("div", {}, h("div", { class: "fr-nm" }, PETS[f.id].name), h("div", { class: "fr-lb" }, f.label), h("div", { class: "fr-ft" }, facts))));
    const c = window.PixelPet.render(f.id, { mode: "front", phase: 0, tail: 0, eyes: f.stage >= 3 ? "happy" : "open", hat: "", wear: "", flip: false }), cv = document.createElement("canvas");
    cv.width = c.width; cv.height = c.height; cv.getContext("2d").drawImage(c, 0, 0); pv.append(cv);
  }
  box.append(row);
  return box;
}
// everything this pet can do. It does these by itself; click one to see it right now
const MOVE_NAMES = {"light": "Hold a flame", "circle": "Circle of flames", "stray": "Fetch a stray flame", "drift": "Drift about", "vanish": "Turn to flames", "lights": "Send up lights", "tails": "Nine tails", "sleeves": "Hands in sleeves", "show": "Show off", "throw": "Throwing stars", "zen": "Meditate", "fold": "Arms folded", "seals": "Hand signs", "roofs": "Rooftop run", "hide": "Hide in smoke", "cut": "Quick cut", "clones": "Shadow clones", "train": "Training", "win": "Victory pose", "laps": "Run laps", "oops": "Trip over", "dive": "Dive roll", "super": "Power up", "think": "Think", "kick": "Kick a pebble", "hips": "Hands on hips", "salute": "Salute", "patrol": "Patrol", "lowgrav": "Low gravity", "hop": "Little hop", "wish": "Make a wish", "stars": "Stargazing", "coin": "Flip a coin", "collar": "Pop the collar", "tip": "Polite nod", "deduce": "Solve a case", "tracks": "Follow tracks", "tail": "Tail a suspect", "rain": "Rainy night", "laugh": "Smug laugh", "hair": "Flip the hair", "bat": "Bat friend", "tea": "Tea time", "sigh": "Dramatic sigh", "flourish": "Flourish", "pout": "Pout", "waltz": "Waltz", "glide": "Glide", "mist": "Turn to bats", "moon": "Full moon", "doze": "Doze off", "sing": "Sing", "peace": "Peace sign", "heart": "Heart hands", "dance": "Dance", "spins": "Spins", "skips": "Skip along", "cartwheel": "Cartwheel", "concert": "Concert", "stir": "Stir a potion", "fizzle": "Spell gone wrong", "twirl": "Twirl", "errand": "Broom errand", "bumpy": "Bumpy flight", "levitate": "Levitate", "lose": "Rage quit", "lag": "Lag", "lines": "Speed lines", "loop": "Portal loop", "stalk": "Stalk", "bug": "Chase a bug", "snub": "Look away", "stretch": "Stretch", "flop": "Flop over", "butterfly": "Butterfly", "zoom": "Zoomies", "boo": "Boo!", "sniff": "Sniff around", "dig": "Dig", "roll": "Roll over", "shake": "Shake it off", "leaps": "Big leaps", "loot": "Find treasure", "ember": "Embers", "fly": "Fly", "binky": "Binky", "belly": "Belly slide", "calm": "Quiet moment", "splash": "Splash", "wheel": "Run on the spot", "ball": "Chase a ball", "brew": "Brew a potion", "halfway": "Give up halfway", "honk": "Honk", "fence": "Hop the fence", "gallop": "Gallop", "split": "Split in two", "reboot": "Reboot"};
let movesOpen = false;
function movesCard() { // one quiet line; open it to try things out
  const me = window.PixelPet.resolve(s.species), W = window.Life, L = W && W.ACTS[me];
  if (!L) return null;
  const chip = (label, rare, why, payload) => { const b = h("button", { class: "mv" + (rare ? " rare" : ""), title: W.REASONS[why] + (rare ? " (rare)" : "") }, label); b.addEventListener("click", () => { if (T) T.event.emit("play-move", payload); }); return b; };
  const row = h("div", { class: "mv-row" },
    ...Object.entries(W.POSES[me] || {}).map(([n, p]) => chip(p[6], false, p[5].split(" ")[0], { pose: n })),
    ...Object.entries(L).map(([act, [weight]]) => chip((act === "tail" && !PETS[me].person && "Chase own tail") || MOVE_NAMES[act] || act, weight <= 2, W.why(me, act)[0], { act })));
  const box = h("details", { class: "friends moves" }, h("summary", {}, h("span", { class: "fr-head" }, "Moves"), h("span", { class: "mv-hint" }, "Click one to see it")), row);
  box.open = movesOpen; box.addEventListener("toggle", () => { movesOpen = box.open; });
  return box;
}
function petPicker() {
  const grid = h("div", { class: "pets" });
  const lockedGrid = h("div", { class: "pets" });
  const current = window.PixelPet.resolve(s.species);
  // starters first, then in the order they unlock (easiest → hardest)
  const order = (id) => { const i = prog ? prog.pets.findIndex((x) => x.id === id) : -1; return i < 0 ? -1 : i; };
  const ids = Object.keys(PETS).sort((a, b) => order(a) - order(b));
  for (const id of ids) {
    const def = PETS[id];
    const open = isUnlocked(id);
    const pv = h("div", { class: "pv" });
    const lk = lockOf(id), b = bondOf(id);
    const secret = !open && lk && lk.secret;
    const info = open
      ? [b ? h("div", { class: "bond" }, h("span", {}, `Bond ${b.level} · ${b.title}`), bar((b.into / b.need) * 100, "pink")) : null]
      : [h("div", { class: "bl" }, secret ? "Secret. Keep bonding with your pets." : howToUnlock(id)),
         !secret && lk && lk.need > 1 ? h("div", { class: "bond" }, h("span", {}, `${fmtHave(lk)}`), bar((lk.have / lk.need) * 100)) : null];
    const card = h("button", { class: "petcard" + (current === id ? " on" : "") + (open ? "" : " locked") + (def.legendary ? " legendary" : ""), title: open ? def.blurb : secret ? "Secret" : howToUnlock(id) },
      pv, h("div", { class: "nm" }, open ? nameOf(id) : def.legendary ? "Legendary ???" : "???"), ...info.filter(Boolean));
    const sp = liveSprite(pv, id);
    sp.set({ mode: open ? "sit" : "sit", eyes: "open" });
    if (!open) { card.disabled = true; lockedGrid.append(card); continue; }
    card.addEventListener("mouseenter", () => sp.set({ mode: "walk", eyes: "happy" }));
    card.addEventListener("mouseleave", () => sp.set({ mode: "sit", eyes: "open" }));
    card.addEventListener("click", () => {
      bringOut(id);
      [...grid.children].forEach((c) => c.classList.toggle("on", c === card));
      renderHero();
      refreshFriends(); // (every pet has its own)
    });
    grid.append(card);
  }
  const unlocked = Object.keys(PETS).filter(isUnlocked).length;
  const sec = h("section", { class: "sec" }, h("h2", {}, `Your pets · ${unlocked}/${Object.keys(PETS).length}`), grid);
  sec.append(h("div", { class: "card gap" },
    row("Surprise me", "A random unlocked pet each launch.", toggle("random_pet"))));
  if (lockedGrid.children.length) sec.append(h("h3", {}, `Still to unlock · ${lockedGrid.children.length}`), lockedGrid);
  return sec;
}

// ---------------------------------------------------------------- progress
// Rewards: where you are, what comes next, and every badge with what it gives you.
// Every badge is worth something you can use: a friend, something to wear, or a new celebration.
const TIER_NAME = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary", secret: "Secret" };
const TIER_COLOR = { common: "#cf8e4e", rare: "#5fa8e8", epic: "#8a6cf0", legendary: "#f6b53b", secret: "#9b7bff" };
const HINTS = {
  focus_1: "Right-click your pet, then Focus", focus_10: "Right-click your pet, then Focus", play_10: "Right-click your pet, then Play a game",
  visit_1: "Right-click your pet, then Invite a friend", visit_25: "Right-click your pet, then Invite a friend", surfer: "Set Adventure to Curious in Settings",
  climber: "Set Adventure to Explorer in Settings", ai_1: "Click your pet, then Week",
};
const hoursOf = (x) => { const v = x / 3600; return v >= 10 || v === Math.floor(v) ? String(Math.floor(v)) : v.toFixed(1); };
function meterText({ id, desc }, have, need) {
  if (/different days$/.test(desc)) return `${have} of ${need} days`;
  if (/30 minutes/.test(desc)) return "Not yet";
  if (/_\d+h$/.test(id)) return `${hoursOf(have)} of ${hoursOf(need)} hours`;
  if (/^streak_/.test(id)) return `${have} of ${need} days`;
  if (/^level_/.test(id)) return `Level ${have} of ${need}`;
  return `${have} of ${need}`;
}
// "150 pets" and the like, said as something to do
function plainHow(how) {
  const n = (how.match(/\d+/) || [""])[0];
  if (/^\d+ pets$/.test(how)) return `Pet your pet ${n} times`;
  if (/focus sessions$/.test(how)) return `Finish ${n} focus sessions`;
  if (/things you finished$/.test(how)) return `Finish ${n} songs, videos or images`;
  if (/hours on your hobbies$/.test(how)) return `Spend ${n} hours on your hobbies`;
  if (/hours with Desk Pet$/.test(how)) return `Spend ${n} hours with Desk Pet`;
  if (/-day streak$/.test(how)) return `Use your computer ${n} days in a row`;
  return how;
}
const badgeImg = (art) => h("img", { alt: "", src: window.PixelPet.badge(art || "star") });
function badgeFrame(a, size = "") {
  if (a.secret && !a.unlocked) return h("div", { class: "bf hidden-secret " + size }, "?");
  return h("div", { class: `bf t-${a.tier} ${a.unlocked ? "" : "locked"} ${size}` }, badgeImg(a.art));
}
const niceDate = (d) => { if (!d) return "Earned"; const t = new Date(d + "T12:00:00"); return isNaN(t) ? "Earned" : t.toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
function meter(have, need, color) {
  const pct = need ? Math.max(0, Math.min(100, (have / need) * 100)) : 0;
  return h("div", { class: "pmeter" }, h("span", { style: `width:${pct}%;background:${color || "var(--on)"}` }));
}
// a celebration: its picture, and (when you pick it) the real thing going off around it, once
function partyPic(id, px) {
  const box = h("div", { class: "rw-party", style: `width:${px}px;height:${px}px` }, h("img", { alt: "", src: window.Cosmetics.partyIcon(id) }));
  box.play = () => fxOn(box, id);
  return box;
}
function fxOn(box, id) { if (box.querySelector("canvas.fx")) return; const D = window.Fx.DEF[id], cv = h("canvas", { class: "fx" }), g = cv.getContext("2d"), t0 = performance.now(); cv.width = D.w; cv.height = D.h + 8; box.append(cv);
    (function tick() { const t = (performance.now() - t0) / D.ms; if (t >= 1 || !cv.isConnected) return cv.remove(); g.clearRect(0, 0, cv.width, cv.height); D.draw(window.Fx.pen(g, D.w / 2, D.h), t, { u: 1 }); requestAnimationFrame(tick); })(); }
function rewardPic(r, px = 48) {
  if (r.type === "pet") return h("img", { alt: "", style: `width:${px}px;height:${px}px`, src: window.PixelPet.render(r.id, { mode: "front", phase: 1, tail: 0, eyes: "happy" }).toDataURL() });
  if (r.type === "wear") return window.PixelPet.wearIcon(r.slot, r.id, px, px, window.PixelPet.resolve(s.species)) || h("span");
  return partyPic(r.id, px);
}
const listed = (names) => (names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);
const petDone = (id) => { const p = lockOf(id); return !p || p.unlocked; };
const usingReward = (r) => (r.type === "pet" ? window.PixelPet.resolve(s.species) === r.id : r.type === "party" ? (s.celebration || "confetti") === r.id : (window.Cosmetics.outfitOf(s, window.PixelPet.resolve(s.species))[r.slot] || "") === r.id);
function useReward(r) {
  if (r.type === "party") set("celebration", r.id);
  else if (r.type === "wear") { const id = window.PixelPet.resolve(s.species); setOutfit(id, r.slot, usingReward(r) ? "" : r.id); }
  else { bringOut(r.id); refreshFriends(); }
  renderHero(); refreshWardrobe(); refreshRewards();
}
const refreshRewards = () => { const p = document.getElementById("panel-progress"), sec = p && progressSection(); if (sec) p.replaceChildren(sec); };

// ---- opening a present: it shakes, it bursts, and your pet is standing there wearing what was inside
function openPresent() {
  const C = window.Cosmetics, dlg = h("dialog", { class: "bdg gfd", "aria-label": "A present", tabindex: "-1", autofocus: true }), body = h("div", { class: "gfd-in" });
  dlg.append(h("button", { class: "bdg-x", "aria-label": "Close", onclick: () => dlg.close() }, "×"), body);
  let sp = null; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const next = () => {
    const g = C.openGift(s, prog.level); if (!g) return dlg.close();
    if (sp) { sp.destroy(); sp = null; }
    for (const [k, v] of Object.entries(g.save)) set(k, v);
    const box = h("div", { class: "gfd-box" }, h("img", { alt: "", src: C.presentPic() }));
    body.replaceChildren(box, h("h3", { class: "gfd-wait" }, "What's inside?"));
    setTimeout(() => { if (!dlg.isConnected) return;
      const r = g.reward, id = curPet(), stage = h("div", { class: "gfd-pet" }), left = C.waiting(s, prog.level), o = { ...C.outfitOf(s, id), color: r.id };
      const wear = Object.entries(o).filter(([, v]) => v).map(([k, v]) => k + ":" + v).join(",");
      const on = h("button", { class: "btn primary" }, "Put it on"); on.addEventListener("click", () => { if (!usingReward(r)) useReward(r); on.textContent = "Wearing it"; on.disabled = true; });
      const more = left ? h("button", { class: "btn", onclick: next }, `Open the next one (${left})`) : h("button", { class: "btn", onclick: () => dlg.close() }, "Done");
      body.replaceChildren(stage, h("h3", {}, r.name), h("p", {}, "A new color. It works on every pet."), h("div", { class: "gfd-b" }, on, more));
      sp = liveSprite(stage, id); sp.set({ species: id, mode: "front", eyes: "love", wear }); fxOn(stage, "burst"); on.focus();
    }, calm ? 0 : 950);
  };
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => { if (sp) sp.destroy(); dlg.remove(); refreshRewards(); refreshWardrobe(); });
  document.body.append(dlg); dlg.showModal(); next();
}

// one badge, up close: how you get it, and what you get
function openBadge(a) {
  const hidden = a.secret && !a.unlocked, L = window.Cosmetics.gives(a.id), dlg = h("dialog", { class: "bdg", "aria-label": hidden ? "Secret badge" : a.name, tabindex: "-1", autofocus: true });
  const close = () => dlg.close(), gifts = h("div", { class: "bdg-gifts" });
  const draw = () => gifts.replaceChildren(...L.map((r) => {
    const mine = a.unlocked && (r.type !== "pet" || petDone(r.id)), on = mine && usingReward(r), fits = r.type !== "wear" || window.PixelPet.fits(window.PixelPet.resolve(s.species), r.slot, r.id), pic = rewardPic(r, 56);
    const b = mine ? h("button", { class: "btn" + (on ? " on" : "") }, r.type === "pet" ? (on ? "Out now" : "Bring out") : r.type === "party" ? (on ? "In use" : "Use it") : on ? "Take off" : "Put on") : null;
    if (b) { b.disabled = !fits || (on && r.type !== "wear"); if (!fits) b.textContent = "Doesn't fit"; b.addEventListener("click", () => { useReward(r); draw(); }); }
    if (pic.play && mine) requestAnimationFrame(pic.play);
    return h("div", { class: "bdg-gift" + (mine ? "" : " wait") }, h("div", { class: "bdg-pic" }, pic), h("b", {}, r.name), h("span", {}, r.slot === "color" ? "Color" : { pet: "New friend", party: "Celebration", wear: "To wear" }[r.type]), b);
  }));
  draw();
  dlg.append(...[h("button", { class: "bdg-x", "aria-label": "Close", onclick: close }, "×"), badgeFrame(a, "big"),
    h("h3", {}, hidden ? "A secret" : a.name), h("p", {}, hidden ? "You'll find out when you stumble on it." : a.desc),
    a.unlocked ? h("span", { class: `bdg-tier tier-${a.tier}` }, `${TIER_NAME[a.tier]} · ${niceDate(a.earned)}`) : null,
    !a.unlocked && !hidden && a.need > 1 ? h("div", { class: "bdg-bar" }, meter(a.have || 0, a.need, TIER_COLOR[a.tier]), h("span", {}, meterText(a, a.have || 0, a.need))) : null,
    !a.unlocked && !hidden && HINTS[a.id] ? h("p", { class: "bdg-hint" }, HINTS[a.id]) : null,
    hidden ? null : h("div", { class: "bdg-t" }, a.unlocked ? "What you got" : "What you'll get"), hidden ? null : gifts].filter(Boolean));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); }); dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg); dlg.showModal(); dlg.focus();
}

function progressSection() {
  if (!prog) return null;
  const C = window.Cosmetics, achs = prog.achievements || [], got = achs.filter((a) => a.unlocked), pets = prog.pets || [], active = window.PixelPet.resolve(s.species);

  // ---- your rank, how far to the next level, and the two things coming up
  const rank = C.rankOf(prog.level), after = C.nextRank(prog.level), gift = C.nextGift(prog.level), left = C.waiting(s, prog.level), coat = rank && window.PixelPet.coat(rank.id);
  const soon = [gift ? [gift, "A present", C.presentPic()] : null, after ? [after.level, after.name, C.medalPic(after.id)] : null].filter(Boolean).sort((a, b) => a[0] - b[0]);
  const head = h("div", { class: "ppanel rk-head", style: coat ? `--r1:${coat.main[0]};--r2:${coat.main[1]}` : "" },
    h("img", { class: "rk-medal", alt: "", src: C.medalPic(rank ? rank.id : "none") }),
    h("div", { class: "rk-t" },
      h("div", { class: "rk-row" }, h("b", {}, rank ? rank.name : "No rank yet"), h("span", {}, `Level ${prog.level}`)),
      meter(prog.into, prog.need, "linear-gradient(90deg, var(--r2, var(--accent)), var(--r1, var(--accent2)))"),
      h("div", { class: "rk-sub" }, `${(prog.need - prog.into).toLocaleString()} XP to level ${prog.level + 1}. You earn it by doing what you like and playing with your pet.`)),
    soon.length ? h("div", { class: "rk-soon" }, soon.map(([l, name, pic]) => h("div", {}, h("img", { alt: "", src: pic }), h("span", {}, h("b", {}, name), h("em", {}, `at level ${l}`))))) : null);
  const box = left ? h("button", { class: "ppanel gf", onclick: openPresent }, h("img", { alt: "", src: C.presentPic() }),
    h("span", { class: "gf-t" }, h("b", {}, left === 1 ? "You have a present" : `You have ${left} presents`), h("span", {}, "Your pet brings you one every second level.")), h("span", { class: "btn primary" }, "Open")) : null;

  // ---- the ranks: each one is a shiny coat your pets can wear
  const ranks = h("div", { class: "ppanel rks" }, C.RANKS.map((r) => { const have = prog.level >= r.level, on = have && usingReward(r.reward);
    const b = h("button", { class: "rk" + (have ? " have" : "") + (on ? " on" : "") + (rank && r.id === rank.id ? " now" : ""), title: have ? (on ? "Take it off" : `Wear ${r.name}`) : `Reach level ${r.level}` },
      h("span", { class: "rk-pic" }, rewardPic(r.reward, 60), h("img", { alt: "", src: C.medalPic(r.id) })), h("b", {}, r.name), h("span", {}, on ? "Wearing" : have ? "Yours" : `Level ${r.level}`));
    if (have) b.addEventListener("click", () => useReward(r.reward)); else b.disabled = true; return b; }));

  // ---- next up: the three things you're closest to, shown as what you'll get
  const taken = new Set(Object.values(C.FRIENDS)), goals = [];
  for (const a of achs) if (!a.unlocked && !a.secret && a.need > 0) goals.push({ L: C.gives(a.id), how: a.desc, r: (a.have || 0) / a.need, have: a.have || 0, need: a.need, text: a.need > 1 ? meterText(a, a.have || 0, a.need) : HINTS[a.id] || "Not yet", color: TIER_COLOR[a.tier], open: () => openBadge(a) });
  for (const p of pets) if (!p.unlocked && !p.secret && !taken.has(p.id) && PETS[p.id] && !/level/.test(p.how)) goals.push({ L: [{ type: "pet", id: p.id, name: PETS[p.id].name }], how: plainHow(p.how), r: p.have / p.need, have: p.have, need: p.need, text: /hours/.test(p.how) ? `${hoursOf(p.have)} of ${hoursOf(p.need)} hours` : /streak|different days/.test(p.how) ? `${p.have} of ${p.need} days` : `${p.have} of ${p.need}`, color: "#38b874" });
  const next = goals.filter((g) => g.L.length).sort((a, b) => b.r - a.r).slice(0, 3);
  const up = h("div", { class: "ppanel nx" }, next.map((g) => h(g.open ? "button" : "div", { class: "nx-row", ...(g.open ? { onclick: g.open } : {}) },
    h("div", { class: "nx-pic" }, rewardPic(g.L[0], 52)),
    h("div", { class: "nx-t" }, h("b", {}, listed(g.L.map((r) => r.name + (r.slot === "color" ? " color" : "")))), h("span", {}, g.how), h("div", { class: "nx-bar" }, meter(g.have, g.need, g.color), h("em", {}, g.text))))));

  // ---- the collection: yours first (newest first), then what's closest, secrets last
  const fresh = (a) => a.unlocked && a.earned && Date.now() - new Date(a.earned + "T12:00:00") < 3 * 864e5;
  const sorted = [...[...got].sort((a, b) => String(b.earned).localeCompare(String(a.earned))), ...achs.filter((a) => !a.unlocked && !a.secret).sort((a, b) => (b.have || 0) / (b.need || 1) - (a.have || 0) / (a.need || 1)), ...achs.filter((a) => !a.unlocked && a.secret)];
  const all = h("div", { class: "ppanel bx" }, sorted.map((a) => { const hidden = a.secret && !a.unlocked, L = hidden ? [] : C.gives(a.id);
    return h("button", { class: "bx-c" + (a.unlocked ? " got" : ""), onclick: () => openBadge(a), "aria-label": hidden ? "Secret badge" : `${a.name}. ${a.unlocked ? "Earned" : a.desc}` },
      h("div", { class: "bx-f" }, badgeFrame(a), fresh(a) ? h("span", { class: "bx-new" }, "New") : null, L.length && !a.unlocked ? h("span", { class: "bx-gift" }, rewardPic(L[0], 22)) : null),
      h("span", { class: "bx-n" }, hidden ? "Secret" : a.name), !a.unlocked && !hidden && a.need > 1 ? meter(a.have || 0, a.need, TIER_COLOR[a.tier]) : null); }));

  return h("section", { class: "sec pg" }, head, box,
    h("div", { class: "pg-h" }, h("h3", {}, "Ranks"), h("span", {}, "Every rank is a shiny color for your pets")), ranks,
    next.length ? h("div", { class: "pg-h" }, h("h3", {}, "Next up"), h("button", { class: "pg-into", onclick: () => { showTab("settings"); const x = document.getElementById("hobbies"); if (x) x.scrollIntoView({ block: "center" }); } }, (s.hobbies || []).length ? `Goals for ${listed(window.Hobbies.clean(s.hobbies).slice(0, 2).map((x) => window.Hobbies.label(x).toLowerCase()))}${s.hobbies.length > 2 ? " and more" : ""}` : "Pick what you're into")) : null, next.length ? up : null,
    h("div", { class: "pg-h" }, h("h3", {}, "Badges"), h("span", {}, `${got.length} of ${achs.length}`)), all);
}


// ---------------------------------------------------------------- activity
// Everything you've done, at a glance: totals, a day-by-day chart, where the time went,
// when you work, your top projects and apps, and every file you finished (click to see it).
const CATS = {
  editing: ["Editing", "#8a6cf6"], music: ["Music", "#ff8a3d"], design: ["Design", "#f2508f"], coding: ["Code & game dev", "#38b874"],
  gaming: ["Gaming", "#f2c13d"], browsing: ["Browsing", "#4aa3df"], chatting: ["Chatting", "#9aa0b5"], listening: ["Listening", "#2fc4c4"],
  watching: ["Watching", "#ff7a59"], reading: ["Reading", "#8fb573"], writing: ["Writing", "#4f63d2"], office: ["Office work", "#a9744f"], learning: ["Studying", "#d64545"], other: ["Other", "#c9bfa8"],
};
const catOf = (c) => CATS[c] || CATS.other;
const dur = (s) => { const m = Math.round(s / 60); if (m < 60) return `${m}m`; const h = Math.floor(m / 60); return h >= 100 ? `${h}h` : `${h}h ${String(m % 60).padStart(2, "0")}m`; };
const dayLabel = (d, long) => { const t = new Date(d + "T12:00:00"); return t.toLocaleDateString(undefined, long ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric" }); };
let actRange = (() => { try { return Number(localStorage.getItem("dp-act-range")) || 7; } catch { return 7; } })();
function activitySection() {
  const sec = h("section", { class: "sec act" });
  const body = h("div", { class: "act-body" }, h("div", { class: "empty" }, "Loading…"));
  const rng = h("div", { class: "seg" });
  for (const [v, l] of [[7, "7 days"], [30, "30 days"], [0, "All time"]]) {
    const b = h("button", { class: v === actRange ? "on" : "" }, l);
    b.addEventListener("click", () => { actRange = v; try { localStorage.setItem("dp-act-range", String(v)); } catch {} [...rng.children].forEach((c) => c.classList.toggle("on", c === b)); load(); });
    rng.append(b);
  }
  sec.append(h("div", { class: "act-top" }, h("h2", {}, "Activity"), rng), body);
  const load = async () => {
    let H = null;
    try { H = await invoke("get_history", { days: actRange }); } catch {}
    body.replaceChildren(...(H ? activityBody(H) : [h("div", { class: "empty" }, "Your activity shows up here once Desk Pet is running.")]));
  };
  load();
  return sec;
}
// "21:14" the way this computer writes the time
function clockOf(t) {
  const m = String(t || "").match(/^(\d\d):(\d\d)$/); if (!m) return t || "";
  const d = new Date(); d.setHours(+m[1], +m[2], 0, 0);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
function activityBody(H) {
  if (!H.total_seconds) return [h("div", { class: "card act-empty" }, h("b", {}, "Nothing here yet"), h("span", {}, "Work, play or create something and it'll show up here."))];
  const days = H.days, act = Math.max(1, H.active_days);
  // ---- the numbers
  const stats = h("div", { class: "act-stats" },
    stat(dur(H.total_seconds), "Total time"),
    stat(dur(H.total_seconds / act), "A typical day"),
    stat(`${H.active_days}`, H.active_days === 1 ? "Active day" : "Active days"),
    stat(`${H.finished_total ?? H.finished.length}`, "Things finished"));
  // ---- day by day (weeks once the range gets long, months once it's more than a year)
  let bars = days.map((d) => ({ label: dayLabel(d.date, true), short: dayLabel(d.date), seconds: d.seconds, cats: d.by_category }));
  let unit = "day";
  if (bars.length > 400) {
    unit = "month"; const by = new Map();
    for (const d of days) {
      const k = d.date.slice(0, 7); if (!by.has(k)) by.set(k, { seconds: 0, cats: {} });
      const m = by.get(k); m.seconds += d.seconds; for (const c of d.by_category) m.cats[c.name] = (m.cats[c.name] || 0) + c.seconds;
    }
    const name = (k, month) => new Date(k + "-15T12:00:00").toLocaleDateString(undefined, { month, year: "numeric" });
    bars = [...by].map(([k, m]) => ({ label: name(k, "long"), short: name(k, "short"), seconds: m.seconds, cats: Object.entries(m.cats).map(([name, seconds]) => ({ name, seconds })) }));
  } else if (bars.length > 45) {
    unit = "week"; const wk = [];
    for (let i = 0; i < days.length; i += 7) {
      const chunk = days.slice(i, i + 7), cats = {};
      for (const d of chunk) for (const c of d.by_category) cats[c.name] = (cats[c.name] || 0) + c.seconds;
      wk.push({ label: `Week of ${dayLabel(chunk[0].date)}`, short: dayLabel(chunk[0].date), seconds: chunk.reduce((t, d) => t + d.seconds, 0), cats: Object.entries(cats).map(([name, seconds]) => ({ name, seconds })) });
    }
    bars = wk;
  }
  const max = Math.max(...bars.map((b) => b.seconds), 60);
  const chart = h("div", { class: "act-chart", style: `--n:${bars.length}` });
  for (const b of bars) {
    const col = h("div", { class: "act-col" });
    // on a color: just that one thing. Above the bar: just the day's total.
    tip(col, (on) => {
      const c = on && on.cat;
      if (!c) return [h("b", {}, b.label), h("div", { class: "tip-total" }, b.seconds ? dur(b.seconds) : "Nothing tracked")];
      const pct = Math.round((c.seconds / b.seconds) * 100);
      return [h("b", { class: "tip-cat" }, h("i", { style: `background:${catOf(c.name)[1]}` }), catOf(c.name)[0]), h("div", { class: "tip-total" }, dur(c.seconds)),
        h("small", {}, `${pct < 1 ? "Under 1" : pct}% of ${b.label}`)];
    });
    const stack = h("div", { class: "act-stack", style: `height:${(b.seconds / max) * 100}%` });
    for (const c of [...b.cats].sort((x, y) => y.seconds - x.seconds)) { const seg = h("span", { style: `flex:${c.seconds};background:${catOf(c.name)[1]}` }); seg.cat = c; stack.append(seg); }
    col.append(stack);
    chart.append(col);
  }
  const axis = days.length <= 7 ? h("div", { class: "act-axis each" }, ...days.map((d, i) => h("span", {}, i === days.length - 1 ? "Today" : new Date(d.date + "T12:00:00").toLocaleDateString(undefined, { weekday: "short" }))))
    : h("div", { class: "act-axis" }, h("span", {}, bars[0].short), bars.length > 2 ? h("span", {}, bars[Math.floor(bars.length / 2)].short) : null, h("span", {}, unit === "month" ? "This month" : unit === "week" ? "This week" : "Today"));
  const chartCard = h("div", { class: "card act-card" }, h("div", { class: "act-h" }, h("b", {}, unit === "month" ? "Month by month" : unit === "week" ? "Week by week" : "Day by day"), h("span", {}, `Best ${unit}: ${dur(max)}`)), chart, axis);
  // ---- where the time went
  const catList = h("div", { class: "act-cats" });
  for (const c of H.by_category.filter((c) => c.seconds >= 60)) {
    const [label, color] = catOf(c.name), pct = Math.round((c.seconds / H.total_seconds) * 100);
    catList.append(tip(h("div", { class: "act-cat" }, h("span", { class: "act-cn" }, h("i", { style: `background:${color}` }), label), h("span", { class: "act-cbar" }, h("span", { style: `width:${Math.max(2, pct)}%;background:${color}` })), h("span", { class: "act-ct" }, dur(c.seconds))), () => [h("b", {}, label), h("div", { class: "tip-total" }, dur(c.seconds)), h("small", {}, `${pct}% of all your time`)]));
  }
  // ---- when you work
  const hmax = Math.max(...H.hours, 1), peak = H.hours.indexOf(Math.max(...H.hours));
  const clock = h("div", { class: "act-hours" });
  const ampm = (i) => (i === 0 ? "12am" : i < 12 ? `${i}am` : i === 12 ? "12pm" : `${i - 12}pm`);
  const hoursTotal = H.hours.reduce((t, v) => t + v, 0) || 1;
  H.hours.forEach((s, i) => { const bar = h("span", { style: `height:${Math.max(3, (s / hmax) * 100)}%`, class: s ? "" : "z" }); tip(bar, () => [h("b", {}, `${ampm(i)} – ${ampm((i + 1) % 24)}`), h("div", { class: "tip-total" }, s ? dur(s) : "Nothing"), s ? h("small", {}, `${Math.round((s / hoursTotal) * 100)}% of your time`) : null]); clock.append(bar); });
  const twoUp = h("div", { class: "act-two" },
    h("div", { class: "card act-card" }, h("div", { class: "act-h" }, h("b", {}, "Where your time went")), catList),
    h("div", { class: "card act-card" }, h("div", { class: "act-h" }, h("b", {}, "When you work"), H.hours.some(Boolean) ? h("span", {}, `Busiest around ${ampm(peak)}`) : null), clock,
      h("div", { class: "act-axis" }, h("span", {}, "12am"), h("span", {}, "6am"), h("span", {}, "12pm"), h("span", {}, "6pm"), h("span", {}, "12am"))));
  // ---- top projects and apps
  const list = (title, items, sub) => h("div", { class: "card act-card" }, h("div", { class: "act-h" }, h("b", {}, title)),
    items.length ? h("div", { class: "act-list" }, items.slice(0, 8).map((it, i) => h("div", { class: "act-row" },
      h("span", { class: "act-rank" }, String(i + 1)), h("i", { class: "act-dot", style: `background:${catOf(it.category)[1]}` }),
      h("span", { class: "act-name" }, it.name, sub && it.app && it.app !== it.name ? h("small", {}, it.app) : null), h("span", { class: "act-t" }, dur(it.seconds)))))
      : h("div", { class: "empty" }, "Nothing yet"));
  const lists = h("div", { class: "act-two" }, list("Top projects", H.by_project, true), list("Top apps", H.by_app, false));
  // ---- finished work
  const fin = h("div", { class: "card act-card" }, h("div", { class: "act-h" }, h("b", {}, "Finished work"), H.finished.length ? h("span", {}, "Click one to see the file") : null));
  if (!H.finished.length) fin.append(h("div", { class: "empty" }, "Songs, videos and images you finish show up here."));
  else {
    const fl = h("div", { class: "act-list" });
    for (const f of H.finished.slice(0, 40)) {
      const kind = /video/i.test(f.kind) ? ["Video", "#8a6cf6"] : /song|audio/i.test(f.kind) ? ["Song", "#ff8a3d"] : ["Image", "#f2508f"];
      const app = (f.kind.match(/ in (.+)$/) || [])[1] || "";
      const row = h("button", { class: "act-row act-file", title: "Show the file" },
        h("span", { class: "act-kind", style: `background:${kind[1]}` }, kind[0]),
        h("span", { class: "act-name" }, f.name, h("small", {}, [app, f.size].filter(Boolean).join(" · "))),
        h("span", { class: "act-t" }, `${dayLabel(f.date)} · ${clockOf(f.time)}`));
      row.addEventListener("click", () => {
        if (DEMO) return;
        (f.path ? invoke("reveal_file", { path: f.path }) : invoke("reveal_named", { name: f.name })).catch((e) => { row.classList.add("missing"); row.title = String(e).includes("moved") ? "Moved: opened the folder it was in" : "Can't find this file anymore"; });
      });
      fl.append(row);
    }
    fin.append(fl);
  }
  const since = H.first_date ? h("p", { class: "note" }, `Desk Pet has been keeping track since ${dayLabel(H.first_date, true)}. It all stays on this computer.`) : null;
  return [stats, chartCard, twoUp, lists, fin, since];
}
const stat = (v, l) => h("div", { class: "card act-stat" }, h("b", {}, v), h("span", {}, l));
// one floating info card for the charts: shows up right away and follows the mouse
let tipEl = null;
function tip(el, content) {
  let on = null; // the exact piece under the mouse
  const fill = (target) => {
    if (on && on !== el) on.classList.remove("hot");
    on = target;
    if (!tipEl) { tipEl = h("div", { class: "act-tip" }); document.body.append(tipEl); }
    tipEl.replaceChildren(...content(on).filter(Boolean));
    tipEl.classList.add("show"); el.classList.add("hot");
    if (on.cat) on.classList.add("hot");
    el.classList.toggle("on-piece", !!on.cat);
  };
  el.addEventListener("mouseenter", (e) => fill(e.target));
  el.addEventListener("mousemove", (e) => {
    if (e.target !== on) fill(e.target);
    const w = tipEl.offsetWidth, hgt = tipEl.offsetHeight;
    const x = Math.min(window.innerWidth - w - 10, Math.max(10, e.clientX - w / 2)), y = e.clientY - hgt - 14 < 10 ? e.clientY + 18 : e.clientY - hgt - 14;
    tipEl.style.transform = `translate(${x}px, ${y}px)`;
  });
  el.addEventListener("mouseleave", () => { if (tipEl) tipEl.classList.remove("show"); if (on) on.classList.remove("hot"); on = null; el.classList.remove("hot", "on-piece"); });
  return el;
}

let wardrobeSlot = "head";
// this pet's outfit, edited in place (each pet keeps its own)
function setOutfit(petId, slot, id) {
  const all = { ...(s.outfits || {}) };
  all[s.own_outfits === false ? "*" : petId] = { ...window.Cosmetics.outfitOf(s, petId), [slot]: id };
  set("outfits", all);
}
function wardrobeSection() {
  const C = window.Cosmetics;
  const id = window.PixelPet.resolve(s.species);
  const petName = nameOf(id);
  // your pet in its outfit, front and side, on a little stage
  const pv = h("div", { class: "wd-preview" });
  const hostA = h("div", { class: "wd-pet" }), hostB = h("div", { class: "wd-pet" });
  pv.append(hostA, hostB);
  let spA = null, spB = null;
  const drawPreview = () => {
    const w = C.wear(s, "", id);
    if (!spA) { spA = liveSprite(hostA, id); spB = liveSprite(hostB, id); }
    spA.set({ species: id, mode: "front", eyes: "happy", wear: w });
    spB.set({ species: id, mode: "walk", eyes: "open", wear: w });
  };
  drawPreview();
  const who = h("p", { class: "wd-who" });
  function whoText() {
    const mine = C.outfitOf(s, id).head, now = (C.wear(s, "", id).match(/head:(\w+)/) || [])[1];
    who.textContent = !mine && now ? `Wearing a seasonal hat (${C.seasonInfo().name}). Pick any other to change it.` : s.own_outfits === false ? `${petName}'s outfit · the same whichever pet you pick` : `${petName}'s outfit · every pet keeps its own`;
  }
  whoText();
  const grid = h("div", { class: "hats" });
  const tabs = h("div", { class: "seg wd-tabs" });
  const draw = () => {
    grid.replaceChildren();
    if (wardrobeSlot === "party") return drawParty();
    const outfit = C.outfitOf(s, id);
    for (const item of C.WARDROBE.filter((it) => it.slot === wardrobeSlot)) {
      const have = C.owned(item, prog, s);
      if (!have && item.need.gift != null) continue; // (still wrapped: a surprise)
      const fitsPet = !item.id || window.PixelPet.fits(id, item.slot, item.id);
      const on = (outfit[item.slot] || "") === item.id;
      // the item on its own, same visual size for all, hats resting on a little shadow
      const ic = item.id ? window.PixelPet.wearIcon(item.slot, item.id, 80, 62, id) : item.slot === "color" ? window.PixelPet.wearIcon("color", "none", 80, 62, id) : null;
      const tile = h("div", { class: "wd-tile" + (ic && item.slot === "head" ? " wd-head" : "") },
        ic || h("div", { class: "wd-none" }, "None"),
        ic && item.slot === "head" ? h("i", { class: "wd-shadow" }) : null);
      const note = !have ? C.howToGet(item, prog) : !fitsPet ? `Doesn't fit ${petName}` : null;
      const card = h("button", { class: "hatcard" + (on ? " on" : "") + (have ? "" : " locked") + (have && !fitsPet ? " nofit" : ""), title: note || item.name },
        tile, h("div", { class: "an" }, item.name), note ? h("div", { class: "ad" }, note) : null);
      if (!have || !fitsPet) card.disabled = true;
      card.addEventListener("click", () => {
        if (item.slot === "head" && (outfit.head || "") !== item.id && !DEMO) invoke("pet_event", { kind: "hat" }).catch(() => {});
        setOutfit(id, item.slot, item.id);
        draw(); drawPreview(); whoText(); renderHero();
      });
      grid.append(card);
    }
    const wrapped = wardrobeSlot === "color" ? C.GIFTS.length - C.WARDROBE.filter((it) => it.need && it.need.gift != null && C.owned(it, prog, s)).length : 0;
    if (wrapped) { const ready = C.waiting(s, prog ? prog.level : 0), card = h("button", { class: "hatcard" }, h("div", { class: "wd-tile" }, h("img", { alt: "", style: "width:56px;height:56px", src: C.presentPic() })), h("div", { class: "an" }, `${wrapped} more`), h("div", { class: "ad" }, ready ? `${ready} ready to open` : "Inside presents"));
      card.addEventListener("click", () => (ready ? openPresent() : showTab("progress"))); grid.append(card); }
  };
  // what it sets off when you finish something
  const drawParty = () => { for (const [pid, name, need] of C.PARTY) {
    const have = C.partyOwned(pid, prog), a = need && ((prog && prog.achievements) || []).find((x) => x.id === need), pic = partyPic(pid, 48), note = have ? null : a && !a.secret ? `Earn “${a.name}”` : "Earn a secret badge";
    const card = h("button", { class: "hatcard" + ((s.celebration || "confetti") === pid ? " on" : "") + (have ? "" : " locked"), title: note || name }, h("div", { class: "wd-tile" }, pic), h("div", { class: "an" }, name), note ? h("div", { class: "ad" }, note) : null);
    if (!have) card.disabled = true;
    card.addEventListener("click", () => { set("celebration", pid); [...grid.children].forEach((c) => c.classList.toggle("on", c === card)); pic.play(); });
    grid.append(card); } };
  for (const [slot, label] of [...C.SLOTS, ["party", "Celebration"]]) {
    const b = h("button", { class: slot === wardrobeSlot ? "on" : "" }, label);
    b.addEventListener("click", () => { wardrobeSlot = slot; [...tabs.children].forEach((c) => c.classList.toggle("on", c === b)); draw(); });
    tabs.append(b);
  }
  draw();
  const sea = C.seasonInfo();
  const resetBtn = h("button", { class: "btn danger" }, "Reset");
  let armed = null;
  resetBtn.addEventListener("click", () => {
    if (!armed) {
      resetBtn.classList.add("armed"); resetBtn.textContent = "Click again to reset";
      armed = setTimeout(() => { armed = null; resetBtn.classList.remove("armed"); resetBtn.textContent = "Reset"; }, 3500);
      return;
    }
    clearTimeout(armed); armed = null;
    set("outfits", {}); for (const k of ["hat", "face", "neck", "back"]) set(k, "");
    resetBtn.classList.remove("armed"); resetBtn.textContent = "Done ✓";
    setTimeout(() => (resetBtn.textContent = "Reset"), 2000);
    draw(); drawPreview(); renderHero();
  });
  return h("section", { class: "sec" },
    pv,
    who,
    h("div", { class: "wd-tabsrow" }, tabs),
    grid,
    h("h2", { style: "margin-top:26px" }, "Extras"),
    h("div", { class: "card" },
      row(`Seasonal looks · now: ${sea.name}`, "Holiday hats on special days", toggle("seasonal", () => { renderHero(); drawPreview(); whoText(); })),
      row("Dress for the job", "When no hat is picked: a beret while editing, an artist's beret while designing, a hard hat while coding", toggle("work_outfits")),
      row("Each pet has its own outfit", "Off: your pet keeps one outfit whichever animal you pick. Visiting friends always wear their own.", toggle("own_outfits", (on) => {
        // switching to one outfit: start it from what this pet has on now
        if (!on && !(s.outfits || {})["*"]) set("outfits", { ...(s.outfits || {}), "*": { ...C.outfitOf({ ...s, own_outfits: true }, id) } });
        whoText(); draw(); drawPreview(); renderHero();
      })),
      row("Reset all outfits", "Takes everything off every pet.", resetBtn)));
}
// rebuild the wardrobe when the pet changes (here, or the app picked a new one)
function refreshWardrobe() {
  const panel = document.getElementById("panel-wardrobe");
  if (panel) { stopLive(panel); panel.replaceChildren(wardrobeSection()); }
}

const LEVEL_DESC = {
  chill: "Mostly naps.",
  curious: "Wanders, hops on the Dock and your windows.",
  explorer: "All that, plus climbing the screen edges.",
};

function adventureRow() {
  const levelDesc = h("div", { class: "desc" }, LEVEL_DESC[s.roam_level] || "");
  const r = h("div", { class: "row" },
    h("div", { class: "txt" }, h("div", { class: "lbl" }, "Adventure"), levelDesc),
    h("div", { class: "ctl" }, seg("roam_level", [["chill", "Chill"], ["curious", "Curious"], ["explorer", "Explorer"]], (v) => (levelDesc.textContent = LEVEL_DESC[v]))));
  r.style.display = s.roam ? "" : "none";
  adventureRows.push(r);
  return r;
}
const adventureRows = [];
const setAdventureVisible = (on) => adventureRows.forEach((r) => (r.style.display = on ? "" : "none"));

// what you're into: the goals under Rewards follow this
function hobbySection() {
  const picked = [...(s.hobbies || [])], note = h("div", { class: "desc" });
  const say = () => (note.textContent = picked.length ? "Your goals fit these, so you can unlock everything your way. You never lose anything by changing it." : "Nothing picked, so everything you do counts.");
  say();
  const sec = section("What you're into", h("div", { class: "hobcard" }, note, window.Hobbies.grid(picked, () => { set("hobbies", [...picked]); set("hobbies_asked", true); say(); clearTimeout(hobbyTimer); hobbyTimer = setTimeout(async () => { try { prog = await invoke("get_progress"); } catch { return; } refreshRewards(); }, 700); })));
  sec.id = "hobbies"; return sec;
}
let hobbyTimer = null;

function homeSections() {
  return [
    hobbySection(),
    section("Your pet",
      adventureRow(),
      chatRow(),
      row("Size", null, seg("size", [["s", "S"], ["m", "M"], ["l", "L"]])),
      row("Friends drop by", null, select("visitors", [["off", "Never"], ["sometimes", "Sometimes"], ["often", "Often"]]))),
    section("Stays out of the way",
      row("Hide when recording", "OBS, screen shares, screenshots", toggle("hide_when_recording")),
      row("Quiet in calls", null, toggle("quiet_in_calls")),
      row("Battery saver", null, toggle("battery_saver"))),
    menuBarSection(),
    section("Tracking",
      screenPermRow(),
      row("Cheer when I finish something", null, toggle("celebrate_exports")),
      handRow(),
      row("Open at login", null, loginToggle())),
    backupSection(),
    updateSection(),
    moreSettings(),
  ];
}

// the menu-bar icon's menu: always Hide / show pet, Settings and Quit; pick any extras
function menuBarSection() {
  const extra = (id, label, desc) => {
    const on = () => (s.tray_extras || []).includes(id);
    const el = h("button", { class: "toggle" + (on() ? " on" : ""), role: "switch", "aria-checked": String(on()), "aria-label": label }, h("span"));
    el.addEventListener("click", () => {
      const next = on() ? (s.tray_extras || []).filter((x) => x !== id) : [...(s.tray_extras || []), id];
      set("tray_extras", ["today", "week", "activity", "focus"].filter((x) => next.includes(x)));
      el.classList.toggle("on", on()); el.setAttribute("aria-checked", String(on()));
    });
    return row(label, desc, el);
  };
  return section("Menu bar",
    h("div", { class: "row" }, h("div", { class: "txt" }, h("div", { class: "desc" }, "Clicking the pet in your menu bar always shows Hide / show pet, Settings and Quit. Add any of these:"))),
    extra("today", "Today's recap", null), extra("week", "This week", null), extra("activity", "Activity", "Opens this window on the Activity tab"), extra("focus", "Focus timer", "Starts one, or stops the one that's running"));
}

// everything else, folded away until you want it
function moreSettings() {
  let open = false;
  try { open = localStorage.getItem("dp-more") === "1"; } catch {}
  const body = h("div", { class: "more-body" },
    section("Moving around",
      row("Wander around", null, toggle("roam", setAdventureVisible)),
      row("Come say hi", "Walks over to your mouse when you're back", toggle("follow_mouse")),
      displayRow(),
      dockRow()),
    section("Popups & focus",
      row("Achievement popups", null, select("notices", [["idle", "When I'm not working"], ["always", "Right away"], ["off", "Never"]])),
      row("Focus length", null, select("focus_minutes", [[15, "15 min"], [25, "25 min"], [45, "45 min"], [60, "1 hour"], [90, "1.5 hours"], [120, "2 hours"]])),
      row("Break reminders", null, select("break_reminder_minutes", [[0, "Off"], [45, "After 45 min"], [60, "After 1 hour"], [90, "After 1.5 hours"], [120, "After 2 hours"]]))),
    privacySection(),
    foldersSection(),
    aiSection(),
    generalSection());
  body.hidden = !open;
  const btn = h("button", { class: "more-btn", "aria-expanded": String(open) }, h("span", {}, open ? "Fewer settings" : "More settings"));
  btn.addEventListener("click", () => {
    open = !open;
    body.hidden = !open;
    btn.firstChild.textContent = open ? "Fewer settings" : "More settings";
    btn.setAttribute("aria-expanded", String(open));
    try { localStorage.setItem("dp-more", open ? "1" : "0"); } catch {}
  });
  return h("div", { class: "more" }, btn, body);
}

const CHAT_DESC = {
  quiet: "Only the important stuff.",
  normal: "Now and then.",
  chatty: "Lots to say. Still quiet while you work.",
};
function chatRow() {
  const d = h("div", { class: "desc" }, CHAT_DESC[s.chattiness || "normal"]);
  return h("div", { class: "row" },
    h("div", { class: "txt" }, h("div", { class: "lbl" }, "Talks"), d),
    h("div", { class: "ctl" }, seg("chattiness", [["quiet", "Quiet"], ["normal", "Normal"], ["chatty", "Chatty"]], (v) => (d.textContent = CHAT_DESC[v]))));
}

// Exact Dock edges need macOS's Accessibility permission (read-only use: the Dock's position and size)
// Which screen the pet lives on (only shows up with more than one display).
// Same naming as pet.js: two identical monitors are "#1" / "#2", left to right.
function monKey(m, all) {
  const same = all.filter((o) => o.name === m.name).sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
  return same.length > 1 ? `${m.name} #${same.indexOf(m) + 1}` : m.name || "Display";
}
function displayRow() {
  if (DEMO) return null;
  const sel = h("select", {});
  const r = row("Show on", null, sel);
  r.style.display = "none";
  const fill = async () => {
    let all = [], primary = null;
    try { all = (await T.window.availableMonitors()) || []; primary = await T.window.primaryMonitor(); } catch {}
    const cur = s.display || "";
    const keys = all.map((m) => monKey(m, all));
    // only worth asking with 2+ screens (or if the one picked earlier is unplugged right now)
    r.style.display = all.length > 1 || cur ? "" : "none";
    sel.replaceChildren(
      h("option", { value: "", selected: !cur }, "Wherever I put it"),
      ...all.map((m, i) => {
        const sf = m.scaleFactor || 1;
        const main = primary && m.name === primary.name && m.position.x === primary.position.x && m.position.y === primary.position.y;
        const label = `${keys[i]}${main ? " (main)" : ""} · ${Math.round(m.size.width / sf)}×${Math.round(m.size.height / sf)}`;
        return h("option", { value: keys[i], selected: cur === keys[i] }, label);
      }),
      cur && !keys.includes(cur) ? h("option", { value: cur, selected: true }, `${cur} (not connected)`) : null,
    );
  };
  sel.addEventListener("change", () => set("display", sel.value));
  fill();
  // plug a screen in or out while Settings is open: keep the list right
  const timer = setInterval(() => { if (!r.isConnected) return clearInterval(timer); if (document.activeElement !== sel) fill(); }, 5000);
  return r;
}

function dockRow() {
  if (!IS_MAC && !DEMO) return null;
  const pill = h("span", { class: "pill" }, "Checking…");
  const btn = h("button", { class: "btn small" }, "Allow…");
  btn.addEventListener("click", () => invoke("ax_request"));
  const hint = h("div", { class: "hint" }, "Still Off? Remove Desk Pet from the list with “–” and allow again.");
  const r = row("Perfect Dock landings",
    ["Lands exactly on your Dock. macOS calls this Accessibility.", hint],
    h("div", { class: "ctl" }, pill, btn));
  const refresh = async () => {
    if (!r.isConnected && started) return clearInterval(timer);
    started = true;
    let ok = null;
    try { ok = await invoke("ax_status"); } catch {}
    if (ok === null || ok === undefined) { r.style.display = "none"; return; }
    pill.className = ok ? "pill ok" : "pill warn";
    pill.textContent = ok ? "On" : "Off";
    btn.style.display = ok ? "none" : "";
    hint.hidden = ok;
  };
  let started = false;
  refresh();
  const timer = setInterval(refresh, 2500);
  return r;
}

function chipsEditor(key, placeholder) {
  const box = h("div", { class: "chips" });
  const render = () => {
    box.innerHTML = "";
    for (const val of s[key]) {
      const rm = h("button", { "aria-label": "Remove " + val }, "×");
      rm.addEventListener("click", () => { set(key, s[key].filter((x) => x !== val)); render(); });
      box.append(h("span", { class: "chip" }, val, rm));
    }
    const input = h("input", { class: "chip-input", placeholder });
    const add = () => {
      const v = input.value.trim(); if (!v) return false;
      input.value = "";
      if (!s[key].some((x) => x.toLowerCase() === v.toLowerCase())) set(key, [...s[key], v]);
      render(); return true;
    };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && add()) box.querySelector(".chip-input").focus(); });
    input.addEventListener("blur", add); // (typed and clicked away: that counts too)
    box.append(input);
  };
  render();
  return box;
}

// "Project names": needs macOS's Screen Recording permission (window titles only)
function screenPermRow() {
  if (!IS_MAC && !DEMO) return null;
    const pill = h("span", { class: "pill" }, "Checking…");
    const btn = h("button", { class: "btn small" }, "Allow…");
    const ctl = h("div", { class: "ctl" }, pill, btn);
    const permRow = h("div", { class: "row" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Project names"),
        h("div", { class: "desc" }, "Needs “Screen Recording”. Only window titles are read.")),
      ctl);
    let wasAllowed = null;
    let refresh = async () => {
      if (!permRow.isConnected && wasAllowed !== null) return clearInterval(timer);
      let ok = null;
      try { ok = await invoke("screen_permission"); } catch {}
      if (ok === null || ok === undefined) { permRow.style.display = "none"; return; }
      if (ok) {
        pill.className = "pill ok";
        pill.textContent = "Allowed";
        if (wasAllowed === false) {
          btn.textContent = "Restart pet";
          btn.className = "btn small primary";
          btn.onclick = () => invoke("restart_app");
          btn.style.display = "";
        } else btn.style.display = "none";
      } else {
        pill.className = "pill warn";
        pill.textContent = "Not allowed";
        btn.textContent = "Allow…";
        btn.className = "btn small";
        btn.style.display = "";
        btn.onclick = () => invoke("request_screen_permission");
      }
    };
    // remember what it was when the window opened, so we can offer a restart after granting
    const first = refresh;
    refresh = async () => { await first(); if (wasAllowed === null) wasAllowed = pill.classList.contains("ok"); };
    refresh();
    const timer = setInterval(refresh, 2500);
  return permRow;
}

function updateSection() {
  const says = h("div", { class: "desc" }, ""), btn = h("button", { class: "btn" }, "Check now");
  const tell = (u) => {
    if (!u) return;
    says.textContent = `You have version ${u.version}. ` + (u.ready ? `${u.ready} is ready.` : u.error ? "Couldn't check right now." : u.checked ? "That's the newest." : "");
    btn.textContent = u.ready ? "Restart Desk Pet" : "Check now"; btn.classList.toggle("primary", !!u.ready); btn.dataset.ready = u.ready || "";
  };
  btn.addEventListener("click", async () => {
    if (btn.dataset.ready) return invoke("restart_app");
    btn.disabled = true; btn.textContent = "Checking…";
    let u = null; try { u = await invoke("update_check"); } catch {}
    btn.disabled = false; btn.textContent = "Check now"; tell(u);
  });
  invoke("update_status").then(tell, () => {});
  return section("Updates",
    row("Update by itself", "Gets new versions in the background and switches while you're away.", toggle("auto_update")),
    h("div", { class: "row" }, h("div", { class: "txt" }, h("div", { class: "lbl" }, "Version"), says), btn));
}

function backupSection() {
  // the backup: one switch, and a line that says how it's going
  const says = h("div", { class: "desc" }, ""), sw = toggle("backup"), back = h("button", { class: "btn" }, "Bring them back");
  const backRow = h("div", { class: "row" }, h("div", { class: "txt" }, h("div", { class: "lbl" }, ""), h("div", { class: "desc" }, "Adds them to this computer, along with your pet's level if it's higher. Do this if this computer replaces your old one.")), back);
  backRow.hidden = true;
  const when = (t) => { const d = new Date(t * 1000), day = (x) => x.toDateString(), at = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return day(d) === day(new Date()) ? `today at ${at}` : day(d) === day(new Date(Date.now() - 864e5)) ? `yesterday at ${at}` : d.toLocaleDateString([], { month: "short", day: "numeric" }); };
  const tell = async () => {
    let b = null; try { b = await invoke("backup_status"); } catch {}
    if (!b) return;
    sw.disabled = !b.available;
    says.textContent = !b.available ? "Turn on iCloud Drive on this computer to use this."
      : !s.backup ? "Saves your history and your pet's level once a day, in case something happens to this computer."
      : b.error ? "The last backup didn't work: " + b.error
      : b.last ? `Last saved ${when(b.last)}. It does this by itself every day.` : "The first one is on its way.";
    backRow.hidden = !b.missing;
    backRow.querySelector(".lbl").textContent = `${b.missing} ${b.missing === 1 ? "day is" : "days are"} only in your backup`;
  };
  sw.addEventListener("click", async () => {
    if (s.backup) { says.textContent = "Saving a copy…"; clearTimeout(saveTimer); await save(); try { await invoke("backup_now"); } catch {} }
    tell();
  });
  back.addEventListener("click", async () => {
    back.disabled = true; back.textContent = "Bringing them back…";
    try { clearTimeout(saveTimer); await invoke("backup_restore"); location.reload(); }
    catch (e) { back.disabled = false; back.textContent = "Try again"; says.textContent = String(e); }
  });
  tell();
  return section("Backup", h("div", { class: "row" }, h("div", { class: "txt" }, h("div", { class: "lbl" }, "Back up to iCloud"), says), sw), backRow);
}

function privacySection() {
  const rows = [
    row("Remember project names", "Reads window titles. Browser and chat titles are never saved.", toggle("track_projects")),
  ];


  rows.push(
    row("Count me as away after", "No mouse or keyboard for this long and the pet takes a nap (and stops counting time)." + (IS_MAC ? " A video playing in the front app counts as you being here." : ""), select("idle_minutes", [[2, "2 min"], [5, "5 min"], [10, "10 min"], [15, "15 min"]])),
    h("div", { class: "row stack" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Never track these apps"), h("div", { class: "desc" }, "Type an app name and press Enter.")),
      chipsEditor("ignore_apps", "+ Add app")),
  );

  const clearBtn = h("button", { class: "btn danger" }, "Clear history");
  let armed = null;
  clearBtn.addEventListener("click", async () => {
    if (!armed) {
      clearBtn.classList.add("armed");
      clearBtn.textContent = "Click again to erase";
      armed = setTimeout(() => { armed = null; clearBtn.classList.remove("armed"); clearBtn.textContent = "Clear history"; }, 3500);
      return;
    }
    clearTimeout(armed);
    armed = null;
    let ok = true;
    try { await invoke("clear_history"); } catch { ok = false; }
    clearBtn.classList.remove("armed");
    clearBtn.textContent = ok ? "Erased ✓" : "Couldn't erase it";
    setTimeout(() => (clearBtn.textContent = "Clear history"), 2000);
  });
  rows.push(row("Activity history", "Clearing it also clears this computer's backup.", clearBtn));

  const sec = section("Activity & privacy", ...rows);
  sec.insertBefore(h("div", { class: "privacy" }, h("img", { alt: "", src: window.PixelPet.badge("box"), style: "width:24px;height:24px;image-rendering:pixelated;flex:none" }),
    h("div", {}, h("b", {}, "What Desk Pet sees"),
      "Which app is in front, its window title, and when you're idle. That's all. No screenshots, no keystrokes, no file contents. Nothing leaves your computer unless you click AI recap or turn on the iCloud backup. Looking for updates only asks GitHub for the newest version.")), sec.children[1]);
  return sec;
}

function foldersSection() {
  const list = h("div", { class: "list" });
  const render = () => {
    list.innerHTML = "";
    if (!s.watch_folders.length) list.append(h("div", { class: "empty" }, "None yet"));
    for (const f of s.watch_folders) {
      const rm = h("button", { class: "rm", "aria-label": "Remove folder" }, "✕");
      rm.addEventListener("click", () => { set("watch_folders", s.watch_folders.filter((x) => x !== f)); render(); });
      list.append(h("div", { class: "item" }, h("span", { class: "path", title: f }, f), rm));
    }
  };
  render();
  const add = h("button", { class: "btn" }, "Add folder…");
  add.addEventListener("click", async () => {
    const p = await invoke("pick_folder").catch(() => null);
    if (p && !s.watch_folders.includes(p)) { set("watch_folders", [...s.watch_folders, p]); render(); }
  });
  return section("Finished work",
    row("Look everywhere", "Spots new songs, videos and images wherever you save them.", toggle("watch_everywhere")),
    h("div", { class: "row stack" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Extra places"),
        h("div", { class: "desc" }, "Save your work on a NAS or another drive? Add it here.")),
      list,
      h("div", {}, add)));
}

function aiSection() {
  const input = h("input", { class: "input", type: "password", placeholder: "sk-ant-…", value: s.anthropic_api_key || "", spellcheck: "false", autocomplete: "off" });
  input.addEventListener("input", () => set("anthropic_api_key", input.value.trim()));
  const show = h("button", { class: "btn" }, "Show");
  show.addEventListener("click", () => { const hidden = input.type === "password"; input.type = hidden ? "text" : "password"; show.textContent = hidden ? "Hide" : "Show"; });
  const status = h("span", { class: "status" }, s.anthropic_api_key ? "" : "No key yet: AI recap is off.");
  const test = h("button", { class: "btn primary" }, "Test");
  test.addEventListener("click", async () => {
    clearTimeout(saveTimer);
    await save();
    status.className = "status";
    status.textContent = "Testing…";
    try {
      const r = await invoke("test_ai");
      status.className = "status ok";
      status.textContent = "✓ " + r;
    } catch (e) {
      status.className = "status bad";
      status.textContent = String(e);
    }
  });
  return section("AI recaps (optional)",
    h("div", { class: "row stack" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Claude API key"),
        h("div", { class: "desc" }, "Lets your pet write a smart summary of your day or week. Only the short text recap (app names, project names, times) is sent, and only when you ask.")),
      h("div", { class: "keyrow" }, input, show, test),
      status),
    row("Model", null, select("ai_model", [["claude-haiku-5-5", "Haiku · fast & cheap"], ["claude-sonnet-5-6", "Sonnet · smarter"]])),
  );
}

function loginToggle() {
  const login = h("button", { class: "toggle", role: "switch", "aria-label": "Open at login" }, h("span"));
  (async () => {
    try { const on = await invoke("get_login_item"); login.classList.toggle("on", !!on); } catch { login.disabled = true; }
  })();
  login.addEventListener("click", async () => {
    const want = !login.classList.contains("on");
    try { await invoke("set_login_item", { enabled: want }); login.classList.toggle("on", want); } catch (e) { console.error(e); }
  });
  return login;
}
function generalSection() {
  const dataBtn = h("button", { class: "btn" }, "Open");
  dataBtn.addEventListener("click", () => invoke("open_data_folder"));
  return section("Look & data",
    row("Appearance", null, seg("theme", [["system", "Auto"], ["light", "Light"], ["dark", "Dark"]])),
    row("Data folder", null, dataBtn),
  );
}

// ---------------------------------------------------------------- tabs
const TABS = [
  ["pet", "Pet", () => [friendsCard(), movesCard(), petPicker()].filter(Boolean)],
  ["activity", "Activity", () => [activitySection()]],
  ["progress", "Rewards", () => [progressSection() || h("div", { class: "empty" }, "Your progress shows up here once Desk Pet is running.")]],
  ["wardrobe", "Wardrobe", () => [wardrobeSection()]],
  ["settings", "Settings", () => homeSections()],
];
let tab = (() => { try { return localStorage.getItem("dp-settings-tab"); } catch { return null; } })();
if (!TABS.some(([id]) => id === tab)) tab = "pet";

function buildTabs() {
  const nav = document.getElementById("tabs");
  nav.innerHTML = "";
  for (const [id, label] of TABS) {
    const b = h("button", { class: "tab", role: "tab", id: "tab-" + id, "aria-controls": "panel-" + id }, label);
    b.addEventListener("click", () => showTab(id));
    nav.append(b);
  }
  nav.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const i = TABS.findIndex(([id]) => id === tab);
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length][0];
    showTab(next);
    document.getElementById("tab-" + next).focus();
  });
}
let rebuildTimer = null;
function buildPanels() {
  const sections = document.getElementById("sections");
  stopLive(sections);
  sections.innerHTML = "";
  for (const [id, , build] of TABS)
    sections.append(h("div", { class: "panel", id: "panel-" + id, role: "tabpanel", "aria-labelledby": "tab-" + id }, build().filter(Boolean)));
  showTab(tab, true);
}
function showTab(id, keepScroll) {
  tab = id;
  try { localStorage.setItem("dp-settings-tab", id); } catch {}
  for (const [t] of TABS) {
    const on = t === id;
    const b = document.getElementById("tab-" + t);
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    document.getElementById("panel-" + t).hidden = !on;
  }
  document.getElementById("hero").hidden = id !== "pet";
  if (!keepScroll) window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- start
(async () => {
  s = await invoke("get_settings");
  s.watch_folders = s.watch_folders || [];
  s.ignore_apps = s.ignore_apps || [];
  applyTheme();
  const name = document.getElementById("pet-name");
  name.value = nameOf(curPet());
  name.addEventListener("input", () => { rename(name.value); renderHero(); refreshFriends(); });
  name.addEventListener("change", () => { name.value = nameOf(curPet()); const c = document.querySelector(".petcard.on .nm"); if (c) c.textContent = name.value; }); // (left empty: back to its own name)
  renderHero();
  try { prog = await invoke("get_progress"); } catch {}
  renderHero();
  buildTabs();
  buildPanels();
  if (T) T.event.listen("settings-changed", (e) => {
    const n = e.payload || {};
    const petChanged = n.species && n.species !== s.species;
    s = { ...s, ...n, ...unsaved };
    const nm = document.getElementById("pet-name"); if (nm && document.activeElement !== nm) nm.value = nameOf(curPet());
    if (petChanged) { renderHero(); refreshWardrobe(); }
    if (petChanged || n.pet_name) refreshFriends();
    if (petChanged) refreshRewards();
  });
  if (T) T.event.listen("settings-tab", (e) => { if (TABS.some(([id]) => id === e.payload)) showTab(e.payload); });
  if (T) T.event.listen("progress", async () => {
    try { prog = await invoke("get_progress"); } catch { return; }
    renderHero();
    clearInterval(rebuildTimer);
    const busy = () => document.querySelector("dialog[open]") || (document.activeElement && document.activeElement.closest && document.activeElement.closest("#sections input, #sections select"));
    const rebuild = () => { if (busy()) return false; clearInterval(rebuildTimer); const y = window.scrollY; buildPanels(); requestAnimationFrame(() => window.scrollTo(0, y)); return true; };
    if (!rebuild()) rebuildTimer = setInterval(rebuild, 1000);
  });
})();

// ---------------------------------------------------------------- demo
function demoInvoke(cmd) {
  if (cmd === "get_settings")
    return Promise.resolve(Object.assign({
      pet_name: "Biscuit", species: "cat", roam: true, roam_level: "curious", size: "m", theme: "system",
      celebrate_exports: true, hand_files: true, auto_update: true, break_reminder_minutes: 90, idle_minutes: 5, track_projects: true, chattiness: "normal", visitors: "sometimes", follow_mouse: false, notices: "idle", focus_minutes: 25, hat: "", seasonal: true, work_outfits: true, display: "", outfits: {}, own_outfits: true, hide_when_recording: true, quiet_in_calls: true, battery_saver: true,
      watch_everywhere: true, watch_folders: [], ignore_apps: ["1Password", "Keychain"],
      anthropic_api_key: "", ai_model: "claude-haiku-5-5", tray_extras: [],
    }, window.DEMO_SETTINGS || {}));
  if (cmd === "screen_permission") return Promise.resolve(false);
  if (cmd === "ax_status") return Promise.resolve(false);
  if (cmd === "get_progress") return Promise.resolve({ level: window.DEMO_LEVEL || 7, xp: 1800, into: 340, need: 480, streak: 4, best_streak: 9,
    achievements: [
      ["hello","Hello there","Meet your desk pet","common","smile",1,1,1,"2026-10-28"],["pet_10","Good pet","Pet your pet 10 times","common","heart",10,10,1,"2026-10-29"],["export_1","Shipped it","Finish your first song, video or image","common","box",1,1,1,"2026-10-30"],["surfer","Window surfer","Your pet hopped onto a window","common","surf",1,1,1,"2026-11-01"],["visit_1","Company!","A friend came to visit","common","house",1,1,1,"2026-11-02"],["focus_1","Deep work","Finish a focus session","common","hourglass",0,1,0,""],
      ["streak_3","On a roll","Use your computer 3 days in a row","rare","flame",3,3,1,"2026-11-03"],["night_owl","Night owl","Be busy between 1 and 4 am","rare","moon",1,1,1,"2026-11-05"],["export_10","Ten and counting","Finish 10 songs, videos or images","rare","rocket",9,10,0,""],["play_10","Playtime","Play 10 games","rare","yarn",3,10,0,""],["early_bird","Early bird","Be busy before 7 am","rare","sun",0,1,0,""],["climber","Wall climber","Your pet climbed a wall","rare","peak",0,1,0,""],
      ["streak_7","Week warrior","Use your computer 7 days in a row","epic","blueflame",7,7,1,"2026-11-04"],["music_10h","Beat maker","Make music for 10 hours","epic","note",29160,36000,0,""],["code_10h","Game dev grind","Code or build games for 10 hours","epic","pad",23400,36000,0,""],["pet_100","Best friends","Pet your pet 100 times","epic","hearts",42,100,0,""],["focus_10","Zen master","Finish 10 focus sessions","epic","lotus",1,10,0,""],
      ["streak_30","Unstoppable","Use your computer 30 days in a row","legendary","crown",9,30,0,""],["export_50","Prolific","Finish 50 songs, videos or images","legendary","trophy",9,50,0,""],["level_10","Double digits","Reach level 10","legendary","gem",7,10,0,""],
      ["flyer","Frequent flyer","Throw your pet 20 times","secret","rocket",4,20,0,""],["stars","Seeing stars","Bonk your pet dizzy","secret","star",0,1,0,""],["fashion","Fashionista","Change hats 10 times","secret","crown",2,10,0,""],
    ].map(([id,name,desc,tier,art,have,need,u,earned])=>({id,name,desc,icon:"",tier,art,have,need,unlocked:!!u,earned,secret:tier==="secret",points:{common:10,rare:25,epic:50,legendary:100,secret:50}[tier],xp:30})),
    counters: { exports: 9, sec_music: 29160, sec_coding: 23400 },
    pets: [["corgi",1,"Reach level 3",3,3],["ren",1,"Reach level 4",3,4],["duck",1,"3-day streak",3,3],["redpanda",0,"Reach level 5",3,5],["kaze",0,"5-day streak",4,5],["hazel",1,"Reach level 6",3,6],["hamster",0,"150 pets",42,150],["ghost",0,"Earn “Night owl”",0,1],["bear",0,"5 focus sessions",1,5],["nova",0,"10 focus sessions",1,10],["rook",0,"10 things you finished",9,10],["shiro",0,"Reach level 16",7,16],["raiden",0,"Reach level 18",7,18],["momo",0,"Reach level 14",7,14],["byte",0,"10 hours of coding / game dev",23400,36000],["capybara",0,"Reach level 8",3,8],["koala",0,"7-day streak",4,7],["panda",0,"Reach level 12",3,12],["sheep",0,"15 focus sessions",1,15],["raccoon",0,"25 things you finished",4,25],["pig",0,"500 pets",42,500],["axolotl",0,"Get any pet to bond level 5",3,5],["lune",0,"30 hours with Desk Pet",90000,108000],["robot",0,"40 hours of coding / game dev",36000,144000],["owl",0,"100 hours with Desk Pet",90000,360000],["slime",0,"Get 3 different pets to bond level 3",1,3,1],["unicorn",0,"Reach level 20 and bond level 10 with a pet",6,30]].map(([id,u,how,have,need,secret])=>({id,unlocked:!!u,how,have,need,secret:!!secret})),
    bonds: Object.keys(window.PETS).map((id, i) => ({ id, level: id === "cat" ? 3 : 1, into: 30 + i * 3, need: id === "cat" ? 140 : 60, title: id === "cat" ? "Buddy" : "New friend" })) });
  if (cmd === "update_status" || cmd === "update_check") return Promise.resolve(window.DEMO_UPDATE || { version: "1.0.0", ready: "", error: "", checked: cmd === "update_check" });
  if (cmd === "backup_status") return Promise.resolve(window.DEMO_BACKUP || { available: true, last: Date.now() / 1000 - 600, error: "", missing: 0 });
  if (cmd === "get_login_item") return Promise.resolve(true);
  if (cmd === "get_history") {
    const n = arguments[1] && arguments[1].days ? arguments[1].days : window.DEMO_DAYS || 90, cats = ["editing", "music", "coding", "gaming", "browsing", "chatting"];
    const days = Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (n - 1 - i) * 864e5), sec = (i * 7919) % 5 === 0 ? 0 : 1800 + ((i * 2654435761) % 18000);
      return { date: d.toISOString().slice(0, 10), seconds: sec, by_category: cats.slice(0, 3 + (i % 3)).map((c, k) => ({ name: c, seconds: Math.round(sec / (k + 2)) })) }; });
    return Promise.resolve({ days, total_seconds: days.reduce((t, d) => t + d.seconds, 0), active_days: days.filter((d) => d.seconds > 300).length, first_date: days[0].date,
      by_category: cats.map((c, i) => ({ name: c, category: c, seconds: 90000 / (i + 1) })), by_project: [["Escape The Backrooms", "Premiere", "editing"], ["Lofi beat 12", "FL Studio", "music"], ["Pong", "Godot", "coding"], ["Thumbnail v3", "Photoshop", "design"]].map(([name, app, category], i) => ({ name, app, category, seconds: 60000 / (i + 1) })),
      by_app: [["Premiere", "editing"], ["FL Studio", "music"], ["Godot", "coding"], ["Safari", "browsing"], ["Discord", "chatting"]].map(([name, category], i) => ({ name, app: "", category, seconds: 70000 / (i + 1) })),
      hours: Array.from({ length: 24 }, (_, i) => (i > 9 && i < 24 ? Math.round(3600 * Math.sin(((i - 9) / 15) * Math.PI) ** 2 * 4) : 0)),
      finished: [{ date: days[n - 1].date, time: "09:35", kind: "Finished a video in OBS", name: "2026-11-26 20-25-03.mp4", size: "1.4 GB", path: "" }, { date: days[n - 2].date, time: "22:10", kind: "Finished a song in FL Studio", name: "lofi beat 12.wav", size: "38 MB", path: "" }] });
  }
  return Promise.resolve(null);
}
