// Desk Pet — settings window. Every change saves instantly and the pet updates live.

const T = window.__TAURI__;
const DEMO = !T;
const invoke = DEMO ? demoInvoke : T.core.invoke;
const win = DEMO ? null : T.window.getCurrentWindow();
const IS_MAC = /Mac/i.test(navigator.platform || navigator.userAgent);
const PETS = window.PETS;

let s = null;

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
function set(key, val) {
  s[key] = val;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
  if (key === "theme") applyTheme();
}
async function save() {
  const el = document.getElementById("saved");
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
    const b = h("button", { class: s[key] === val ? "on" : "", role: "radio" }, label);
    b.addEventListener("click", () => {
      set(key, val);
      [...el.children].forEach((c) => c.classList.toggle("on", c === b));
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
  return h("div", { class: "row " + extraClass },
    h("div", { class: "txt" }, h("div", { class: "lbl" }, label), desc ? h("div", { class: "desc" }, desc) : null),
    control ? h("div", { class: "ctl" }, control) : null);
}
function section(title, ...rows) {
  return h("section", { class: "sec" }, h("h2", {}, title), h("div", { class: "card" }, rows.filter(Boolean)));
}
const prettyPath = (p) => p;

// ---------------------------------------------------------------- hero
let heroSprite = null;
function renderHero() {
  const id = window.PixelPet.resolve(s.species);
  const def = PETS[id];
  const host = document.getElementById("hero-pet");
  if (!heroSprite) heroSprite = window.PixelPet.create(host, id);
  heroSprite.set({ species: id, mode: "front", eyes: "happy", hat: window.Cosmetics ? window.Cosmetics.wear(s, "") : "" });
  const sub = document.getElementById("hero-sub");
  sub.textContent = `${def.name === s.pet_name ? "" : def.name + " · "}${def.blurb}`;
  if (window.Voice) sub.append(h("div", { class: "hero-trait" }, "Personality: " + window.Voice.trait(id)));
  const b = bondOf(id);
  if (b) sub.append(h("div", { class: "hero-bond" }, h("span", {}, `♥ Bond level ${b.level} · ${b.title}`), bar((b.into / b.need) * 100, "pink")));
  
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
      ? [b ? h("div", { class: "bond" }, h("span", {}, `♥ ${b.level} · ${b.title}`), bar((b.into / b.need) * 100, "pink")) : null]
      : [h("div", { class: "bl" }, secret ? "🔒 Secret. Keep bonding with your pets…" : "🔒 " + howToUnlock(id)),
         !secret && lk && lk.need > 1 ? h("div", { class: "bond" }, h("span", {}, `${fmtHave(lk)}`), bar((lk.have / lk.need) * 100)) : null];
    const card = h("button", { class: "petcard" + (current === id ? " on" : "") + (open ? "" : " locked") + (def.legendary ? " legendary" : ""), title: open ? def.blurb : secret ? "Secret" : howToUnlock(id) },
      pv, h("div", { class: "nm" }, open ? def.name : def.legendary ? "Legendary ???" : "???"), ...info.filter(Boolean));
    const sp = window.PixelPet.create(pv, id);
    sp.set({ mode: "sit" });
    if (!open) { card.disabled = true; lockedGrid.append(card); continue; }
    card.addEventListener("mouseenter", () => sp.set({ mode: "walk", eyes: "happy" }));
    card.addEventListener("mouseleave", () => sp.set({ mode: "sit", eyes: "open" }));
    card.addEventListener("click", () => {
      const names = Object.values(PETS).map((p) => p.name).concat(["Bit", "Sprout"]);
      const nameWasDefault = !s.pet_name || names.includes(s.pet_name);
      set("species", id);
      if (nameWasDefault) {
        set("pet_name", def.name);
        document.getElementById("pet-name").value = def.name;
      }
      [...grid.children].forEach((c) => c.classList.toggle("on", c === card));
      renderHero();
    });
    grid.append(card);
  }
  const unlocked = Object.keys(PETS).filter(isUnlocked).length;
  const sec = h("section", { class: "sec" }, h("h2", {}, `Your pets · ${unlocked}/${Object.keys(PETS).length}`), grid);
  sec.append(h("div", { class: "card gap" },
    row("Surprise me", "Start with a random pet (from the ones you've unlocked) every time Desk Pet opens.", toggle("random_pet"))));
  if (lockedGrid.children.length) sec.append(h("h3", {}, "Still to unlock"), lockedGrid);
  return sec;
}

function progressSection() {
  if (!prog) return null;
  const pct = Math.round((prog.into / prog.need) * 100);
  const got = prog.achievements.filter((a) => a.unlocked).length;
  const head = h("div", { class: "lvcard" },
    h("div", { class: "lvbadge" }, h("small", {}, "LV"), String(prog.level)),
    h("div", { class: "lvtxt" },
      h("div", { class: "lbl" }, `${prog.into} / ${prog.need} XP to level ${prog.level + 1}`),
      h("div", { class: "xpbar" }, h("span", { style: `width:${pct}%` })),
      h("div", { class: "desc" }, `🔥 ${prog.streak || 0}-day streak · best ${prog.best_streak || 0} · ${got}/${prog.achievements.length} achievements`)));
  const grid = h("div", { class: "achs" });
  for (const a of prog.achievements) {
    grid.append(h("div", { class: "ach" + (a.unlocked ? " got" : ""), title: a.desc },
      h("div", { class: "ai" }, a.unlocked ? a.icon : "🔒"), h("div", { class: "an" }, a.name), h("div", { class: "ad" }, a.desc)));
  }
  return h("section", { class: "sec" }, h("h2", {}, "Your level"),
    h("div", { class: "card" }, h("div", { class: "row stack" }, head)),
    h("h3", {}, `Achievements · ${got}/${prog.achievements.length}`), grid,
    h("p", { class: "note" }, "You earn XP by working (creative time counts double), finishing songs, videos and images, focus sessions, streaks, petting and playing chase. Whatever pet is out earns the same XP as bond: each pet has its own bond level. Levels, bonds and achievements unlock new pets, and some take a while."));
}

function wardrobeSection() {
  const C = window.Cosmetics;
  const pet = window.PixelPet.resolve(s.species);
  const grid = h("div", { class: "hats" });
  const cards = [];
  for (const item of C.WARDROBE) {
    const have = C.owned(item, prog);
    const img = h("img", { class: "hatpv", alt: "", src: window.PixelPet.render(pet, { mode: "front", phase: 1, tail: 0, eyes: "happy", hat: item.id }).toDataURL() });
    const card = h("button", { class: "hatcard" + ((s.hat || "") === item.id ? " on" : "") + (have ? "" : " locked"), title: have ? item.name : C.howToGet(item, prog) },
      img, h("div", { class: "an" }, item.name), have ? null : h("div", { class: "ad" }, "🔒 " + C.howToGet(item, prog)));
    if (!have) card.disabled = true;
    card.addEventListener("click", () => {
      set("hat", item.id);
      cards.forEach((c) => c.classList.toggle("on", c === card));
      renderHero();
    });
    cards.push(card);
    grid.append(card);
  }
  const sea = C.seasonInfo();
  return h("section", { class: "sec" }, h("h2", {}, "Wardrobe"),
    h("div", { class: "card" },
      row(`Seasonal looks · now: ${sea.name}`, "Holiday hats on special days (witch hat, Santa hat, maple leaf on Canada Day…), plus falling leaves, snow or petals and seasonal colors in the speech bubbles. If you haven't picked a hat, your pet wears the season's.", toggle("seasonal", () => renderHero())),
      row("Dress for the job", "Headphones in your music app, a director's beret while editing, an artist's beret for design, a hard hat for game dev.", toggle("work_outfits"))),
    h("h3", {}, "Hats"), grid);
}

const LEVEL_DESC = {
  chill: "Mostly naps. Takes a little stroll along the bottom now and then.",
  curious: "Wanders around, hops up onto your Dock, and sometimes jumps up onto your windows (move one and it leaps off).",
  explorer: "Everything Curious does, more often, plus climbing up the sides of your screen. Full-screen a window it's on and it jumps off.",
};

function behaviorSection() {
  const levelDesc = h("div", { class: "desc" }, LEVEL_DESC[s.roam_level] || "");
  const levelRow = h("div", { class: "row" },
    h("div", { class: "txt" }, h("div", { class: "lbl" }, "Adventure level"), levelDesc),
    h("div", { class: "ctl" }, seg("roam_level", [["chill", "Chill"], ["curious", "Curious"], ["explorer", "Explorer"]], (v) => (levelDesc.textContent = LEVEL_DESC[v]))));
  const setLevelVisible = (on) => (levelRow.style.display = on ? "" : "none");
  setLevelVisible(s.roam);
  return [section("Moving around",
    row("Wander around", "Lets your pet roam when you're not busy. It stays put while you edit or code, and turns to look at you when your mouse comes near.", toggle("roam", setLevelVisible)),
    levelRow,
    row("Come to my mouse", "Plays chase when you wiggle your mouse right next to it, and runs over to say hi when you're back. Never while you're working. Off: it stays out of your way (right-click → Play chase any time).", toggle("follow_mouse")),
    row("Size", null, seg("size", [["s", "Small"], ["m", "Medium"], ["l", "Large"]])),
    dockRow(),
  ), section("Talking & friends",
    chatRow(),
    row("Friends visit", "Your other pets drop by now and then to hang out: they chat about your day, race, nap or dance together, then head home. Not while you're deep in work. Right-click your pet → Invite to call one over.", select("visitors", [["off", "Never"], ["sometimes", "Sometimes"], ["often", "Often"]])),
    row("Achievement popups", "Level ups, achievements, bonds and new friends unlocking.", select("notices", [["idle", "When I'm not working"], ["always", "Right away"], ["off", "Never (just a sparkle)"]])),
    row("Focus length", "How long a focus session lasts (right-click your pet → Focus). Your pet sits still, stays quiet and guards you the whole time.", select("focus_minutes", [[15, "15 min"], [25, "25 min"], [45, "45 min"], [60, "1 hour"], [90, "1.5 hours"], [120, "2 hours"]])),
    row("Break reminders", "Nudges you after a long stretch with no break.", select("break_reminder_minutes", [[0, "Off"], [45, "After 45 min"], [60, "After 1 hour"], [90, "After 1.5 hours"], [120, "After 2 hours"]])),
  )];
}

const CHAT_DESC = {
  quiet: "Only speaks up for the important stuff: welcome backs, long sessions, breaks, late nights.",
  normal: "Chats now and then: notices what you're working on, milestones, your streak, plus the odd random thought.",
  chatty: "Lots to say. Comments, facts about your week and random thoughts more often. Still quiet while you're deep in work.",
};
function chatRow() {
  const d = h("div", { class: "desc" }, CHAT_DESC[s.chattiness || "normal"]);
  return h("div", { class: "row" },
    h("div", { class: "txt" }, h("div", { class: "lbl" }, "Chattiness"), d),
    h("div", { class: "ctl" }, seg("chattiness", [["quiet", "Quiet"], ["normal", "Normal"], ["chatty", "Chatty"]], (v) => (d.textContent = CHAT_DESC[v]))));
}

// Exact Dock edges need macOS's Accessibility permission (read-only use: the Dock's position and size)
function dockRow() {
  if (!IS_MAC && !DEMO) return null;
  const pill = h("span", { class: "pill" }, "Checking…");
  const btn = h("button", { class: "btn small" }, "Allow…");
  btn.addEventListener("click", () => invoke("ax_request"));
  const hint = h("div", { class: "hint" }, "Switched on but still says Off? Remove Desk Pet from the list with “–”, then press Allow again.");
  const r = row("Perfect Dock landings",
    ["Lets your pet see exactly where your Dock is, so it lands right on it. macOS calls this “Accessibility”. Desk Pet only reads the Dock's size and position.", hint],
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
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && input.value.trim()) {
        const v = input.value.trim();
        if (!s[key].some((x) => x.toLowerCase() === v.toLowerCase())) set(key, [...s[key], v]);
        render();
        box.querySelector(".chip-input").focus();
      }
    });
    box.append(input);
  };
  render();
  return box;
}

function privacySection() {
  const rows = [
    row("Remember project names", "Reads window titles (like “Vlog ep 12.prproj”) so recaps say what you worked on, not just which app. Browser and chat titles are never saved.", toggle("track_projects")),
  ];

  if (IS_MAC || DEMO) {
    const pill = h("span", { class: "pill" }, "Checking…");
    const btn = h("button", { class: "btn small" }, "Allow…");
    const ctl = h("div", { class: "ctl" }, pill, btn);
    const permRow = h("div", { class: "row" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Window title access"),
        h("div", { class: "desc" }, "macOS lists this under “Screen Recording”. Desk Pet never records or captures your screen. It only reads the text of window titles.")),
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
    rows.push(permRow);
  }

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
    await invoke("clear_history").catch(() => {});
    clearBtn.classList.remove("armed");
    clearBtn.textContent = "Erased ✓";
    setTimeout(() => (clearBtn.textContent = "Clear history"), 2000);
  });
  rows.push(row("Activity history", "Stored only on this computer, one small file per day.", clearBtn));

  const sec = section("Activity & privacy", ...rows);
  sec.insertBefore(h("div", { class: "privacy" }, h("div", { style: "font-size:18px" }, "🔒"),
    h("div", {}, h("b", {}, "What Desk Pet sees"),
      "Which app is in front, its window title, and when you're idle. That's all. No screenshots, no keystrokes, no file contents. Nothing leaves your computer unless you click AI recap.")), sec.children[1]);
  return sec;
}

function foldersSection() {
  const list = h("div", { class: "list" });
  const render = () => {
    list.innerHTML = "";
    if (!s.watch_folders.length) list.append(h("div", { class: "empty" }, "None. Add a folder or drive outside your home folder (like a NAS) if you save your work there."));
    for (const f of s.watch_folders) {
      const rm = h("button", { class: "rm", "aria-label": "Remove folder" }, "✕");
      rm.addEventListener("click", () => { set("watch_folders", s.watch_folders.filter((x) => x !== f)); render(); });
      list.append(h("div", { class: "item" }, h("span", {}, "📁"), h("span", { class: "path", title: f }, f), rm));
    }
  };
  render();
  const add = h("button", { class: "btn" }, "Add folder…");
  add.addEventListener("click", async () => {
    const p = await invoke("pick_folder").catch(() => null);
    if (p && !s.watch_folders.includes(p)) { set("watch_folders", [...s.watch_folders, p]); render(); }
  });
  return section("Finished work",
    row("Celebrate finished work", "Your pet cheers when you finish a song, video or image, and knows which is which.", toggle("celebrate_exports")),
    row("Look everywhere", "Notices finished songs, videos and images in any of your folders and external drives, wherever you save them. It only celebrates files that match what you were just doing: a video after Premiere, a song after FL Studio, an image after Photoshop. Downloads, caches and previews are ignored.", toggle("watch_everywhere")),
    h("div", { class: "row stack" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Extra places"),
        h("div", { class: "desc" }, "Anything new in these always counts, even without a matching app.")),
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
    row("Model", null, select("ai_model", [["claude-haiku-5-5", "Haiku · fast & cheap"], ["claude-sonnet-5-5", "Sonnet · smarter"]])),
  );
}

function generalSection() {
  const login = h("button", { class: "toggle", role: "switch" }, h("span"));
  (async () => {
    try { const on = await invoke("get_login_item"); login.classList.toggle("on", !!on); } catch { login.disabled = true; }
  })();
  login.addEventListener("click", async () => {
    const want = !login.classList.contains("on");
    try { await invoke("set_login_item", { enabled: want }); login.classList.toggle("on", want); } catch (e) { console.error(e); }
  });
  const dataBtn = h("button", { class: "btn" }, "Open");
  dataBtn.addEventListener("click", () => invoke("open_data_folder"));
  return section("General",
    row("Appearance", "Applies to this window and the pet's speech bubbles.", seg("theme", [["system", "Auto"], ["light", "Light"], ["dark", "Dark"]])),
    row("Open at login", "Start Desk Pet automatically when you log in.", login),
    row("Data folder", "Your daily activity files and settings.", dataBtn),
  );
}

// ---------------------------------------------------------------- tabs
const TABS = [
  ["pet", "Pet", () => [petPicker()]],
  ["wardrobe", "Wardrobe", () => [wardrobeSection()]],
  ["progress", "Progress", () => [progressSection() || h("div", { class: "empty" }, "Your progress shows up here once Desk Pet is running.")]],
  ["behavior", "Behavior", () => behaviorSection()],
  ["tracking", "Tracking", () => [privacySection(), foldersSection()]],
  ["general", "General", () => [generalSection(), aiSection()]],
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
function buildPanels() {
  const sections = document.getElementById("sections");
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
  name.value = s.pet_name;
  name.addEventListener("input", () => { set("pet_name", name.value.trim() || PETS[window.PixelPet.resolve(s.species)].name); renderHero(); });
  renderHero();
  try { prog = await invoke("get_progress"); } catch {}
  renderHero();
  buildTabs();
  buildPanels();
  if (T) T.event.listen("progress", async () => {
    try { prog = await invoke("get_progress"); } catch { return; }
    renderHero();
    buildPanels();
  });
})();

// ---------------------------------------------------------------- demo
function demoInvoke(cmd) {
  if (cmd === "get_settings")
    return Promise.resolve(Object.assign({
      pet_name: "Biscuit", species: "cat", roam: true, roam_level: "curious", size: "m", theme: "system",
      celebrate_exports: true, break_reminder_minutes: 90, idle_minutes: 5, track_projects: true, chattiness: "normal", visitors: "sometimes", follow_mouse: false, notices: "idle", focus_minutes: 25, hat: "", seasonal: true, work_outfits: true,
      watch_everywhere: true, watch_folders: [], ignore_apps: ["1Password", "Keychain"],
      anthropic_api_key: "", ai_model: "claude-haiku-5-5",
    }, window.DEMO_SETTINGS || {}));
  if (cmd === "screen_permission") return Promise.resolve(false);
  if (cmd === "ax_status") return Promise.resolve(false);
  if (cmd === "get_progress") return Promise.resolve({ level: 3, xp: 400, into: 70, need: 240, streak: 4, best_streak: 4,
    achievements: [["hello","Hello there","Meet your desk pet","👋",1],["pet_10","Good pet","Pet your pet 10 times","💕",1],["export_1","Shipped it","Finish your first song, video or image","📦",1],["night_owl","Night owl","Be busy between 1 and 4 am","🦉",0],["streak_3","On a roll","3 days in a row","🔥",1],["focus_1","Deep work","Finish a focus session","⏱️",0],["surfer","Window surfer","Your pet hopped onto a window","🏄",1],["level_5","Level 5","Reach level 5","⭐",0]].map(([id,name,desc,icon,u])=>({id,name,desc,icon,unlocked:!!u})),
    pets: [["corgi",1,"Reach level 3",3,3],["duck",1,"3-day streak",3,3],["redpanda",0,"Reach level 5",3,5],["hamster",0,"150 pets",42,150],["ghost",0,"Earn “Night owl”",0,1],["bear",0,"5 focus sessions",1,5],["capybara",0,"Reach level 8",3,8],["koala",0,"7-day streak",4,7],["panda",0,"Reach level 12",3,12],["sheep",0,"15 focus sessions",1,15],["raccoon",0,"25 things you finished",4,25],["pig",0,"500 pets",42,500],["axolotl",0,"Get any pet to bond level 5",3,5],["robot",0,"40 hours of coding / game dev",36000,144000],["owl",0,"100 hours with Desk Pet",90000,360000],["slime",0,"Get 3 different pets to bond level 3",1,3,1],["unicorn",0,"Reach level 20 and bond level 10 with a pet",6,30]].map(([id,u,how,have,need,secret])=>({id,unlocked:!!u,how,have,need,secret:!!secret})),
    bonds: Object.keys(window.PETS).map((id, i) => ({ id, level: id === "cat" ? 3 : 1, into: 30 + i * 3, need: id === "cat" ? 140 : 60, title: id === "cat" ? "Buddy" : "New friend" })) });
  if (cmd === "get_login_item") return Promise.resolve(true);
  return Promise.resolve(null);
}
