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

// What each achievement is about, and exactly how to get it.
const ACH_GROUPS = [
  ["start", "Getting started"], ["make", "Making things"], ["hours", "Hours put in"],
  ["habits", "Habits & streaks"], ["pet", "You & your pet"], ["friends", "Friends & collecting"], ["levels", "Levels"],
];
const ACH_INFO = {
  hello: ["start", "Open Desk Pet. Done!"],
  pet_10: ["pet", "Wiggle your mouse back and forth over your pet."],
  pet_100: ["pet", "Wiggle your mouse back and forth over your pet."],
  export_1: ["make", "Export a song, video or image. Your pet notices by itself."],
  export_10: ["make", "Export a song, video or image. Your pet notices by itself."],
  export_50: ["make", "Export a song, video or image. Your pet notices by itself."],
  edit_10h: ["hours", "Time in Premiere, Resolve, After Effects, CapCut…"],
  music_10h: ["hours", "Time in FL Studio, Ableton, Logic, GarageBand…"],
  code_10h: ["hours", "Time in code editors, Godot, Unity, Xcode, terminals…"],
  design_5h: ["hours", "Time in Photoshop, Figma, Blender, Procreate…"],
  night_owl: ["habits", "Be working between 1 and 4 am."],
  early_bird: ["habits", "Be working before 7 am."],
  streak_3: ["habits", "Use your computer on days in a row."],
  streak_7: ["habits", "Use your computer on days in a row."],
  streak_30: ["habits", "Use your computer on days in a row."],
  focus_1: ["habits", "Right-click your pet → Focus, and let the timer run out."],
  focus_10: ["habits", "Right-click your pet → Focus, and let the timer run out."],
  ai_1: ["pet", "Click your pet → AI recap (add a Claude key in General first)."],
  surfer: ["pet", "Adventure level Curious or Explorer, or drop your pet on top of a window."],
  climber: ["pet", "Adventure level Explorer, or let go of your pet at the edge of the screen."],
  play_10: ["pet", "Right-click your pet → Play chase."],
  visit_1: ["friends", "Right-click your pet → Invite a friend."],
  visit_25: ["friends", "Right-click your pet → Invite a friend, or wait for drop-ins."],
  bond_5: ["friends", "Bond grows while a pet is out with you. Keep one out a while."],
  collector_5: ["friends", "Unlock 5 extra pets (see Up next)."],
  level_5: ["levels", "Earn XP: see “How to earn XP” below."],
  level_10: ["levels", "Earn XP: see “How to earn XP” below."],
};
const HOUR_GOALS = new Set(["edit_10h", "music_10h", "code_10h", "design_5h"]);
const LEVEL_TITLES = [[20, "Legend"], [12, "Master"], [8, "Pro"], [5, "Maker"], [3, "Apprentice"], [1, "Sprout"]];
const levelTitle = (l) => LEVEL_TITLES.find(([n]) => l >= n)[1];
let achFilter = "all";

// "3.5 / 10 h", "6 / 10"
function meterText(id, have, need, unit = "") {
  if (HOUR_GOALS.has(id) || unit === "h") {
    const hh = (x) => { const v = x / 3600; return v >= 10 || v === Math.floor(v) ? String(Math.floor(v)) : v.toFixed(1); };
    return `${hh(have)} / ${hh(need)} h`;
  }
  return `${have.toLocaleString()} / ${need.toLocaleString()}`;
}
function meter(have, need, cls = "") {
  const pct = need ? Math.max(0, Math.min(100, (have / need) * 100)) : 0;
  return h("div", { class: "meter " + cls }, h("span", { style: `width:${pct}%` }));
}
function petThumb(id, locked) {
  const c = window.PixelPet.render(window.PixelPet.resolve(id), { mode: "front", phase: 1, tail: 0, eyes: "happy" });
  return h("img", { class: "pthumb" + (locked ? " locked" : ""), alt: "", src: c.toDataURL() });
}
const petName = (id) => (PETS[id] && PETS[id].name) || id;

function progressSection() {
  if (!prog) return null;
  const achs = prog.achievements || [];
  const got = achs.filter((a) => a.unlocked).length;
  const cnt = prog.counters || {};
  const worked = ["sec_editing", "sec_music", "sec_design", "sec_coding"].reduce((t, k) => t + (cnt[k] || 0), 0);
  const extra = prog.pets || [];
  const starters = Object.keys(PETS).filter((id) => !extra.some((p) => p.id === id)).length;
  const petsHave = starters + extra.filter((p) => p.unlocked).length, petsAll = starters + extra.length;
  const pct = Math.round((prog.into / prog.need) * 100);

  // ---- the hero: level, title, XP bar, the next reward
  const nextReward = extra.filter((p) => !p.unlocked && /^Reach level \d+$/.test(p.how)).sort((a, b) => a.need - b.need)[0];
  const hero = h("div", { class: "pg-hero" },
    h("div", { class: "lvbadge big" }, h("small", {}, "LEVEL"), String(prog.level)),
    h("div", { class: "lvtxt" },
      h("div", { class: "pg-title" }, levelTitle(prog.level)),
      h("div", { class: "pg-xpline" }, h("b", {}, `${prog.into.toLocaleString()} / ${prog.need.toLocaleString()} XP`), h("span", {}, `${(prog.need - prog.into).toLocaleString()} to level ${prog.level + 1}`)),
      meter(prog.into, prog.need, "xp"),
      nextReward ? h("div", { class: "pg-next" }, petThumb(nextReward.id, true), h("span", {}, `Level ${nextReward.need} unlocks `, h("b", {}, petName(nextReward.id)))) : null));
  void pct;

  // ---- stat tiles
  const tile = (icon, big, small) => h("div", { class: "pg-stat" }, h("div", { class: "pi" }, icon), h("div", { class: "pv" }, big), h("div", { class: "pl" }, small));
  const stats = h("div", { class: "pg-stats" },
    tile("🔥", `${prog.streak || 0}`, `day streak · best ${prog.best_streak || 0}`),
    tile("🏆", `${got}/${achs.length}`, "achievements"),
    tile("🐾", `${petsHave}/${petsAll}`, "pets unlocked"),
    tile("📦", `${(cnt.exports || 0).toLocaleString()}`, "things finished"),
    tile("⏱", `${Math.floor(worked / 3600)}h`, "of real work"));

  // ---- up next: whatever you're closest to (achievements + pets)
  const goals = [
    ...achs.filter((a) => !a.unlocked && a.need > 0 && !/^level_/.test(a.id)).map((a) => ({
      kind: "ach", id: a.id, icon: a.icon, name: a.name, tip: (ACH_INFO[a.id] || [])[1] || a.desc, have: a.have || 0, need: a.need || 1,
      reward: `+${a.xp} XP`,
    })),
    ...extra.filter((p) => !p.unlocked && !p.secret).map((p) => ({
      kind: "pet", id: p.id, name: `Unlock ${petName(p.id)}`, tip: p.how, have: p.have || 0, need: p.need || 1,
      reward: "New pet", unit: /hours/.test(p.how) ? "h" : "",
    })),
  ].map((g) => ({ ...g, ratio: g.have / g.need }))
    .sort((a, b) => b.ratio - a.ratio || a.need - b.need)
    .slice(0, 3);
  const upNext = h("div", { class: "pg-next-list" }, goals.length ? goals.map((g) =>
    h("div", { class: "pg-goal" },
      h("div", { class: "gi" }, g.kind === "pet" ? petThumb(g.id, true) : h("span", {}, g.icon)),
      h("div", { class: "gt" },
        h("div", { class: "gn" }, g.name, h("span", { class: "chip" + (g.kind === "pet" ? " pink" : "") }, g.reward)),
        h("div", { class: "gd" }, g.tip),
        h("div", { class: "grow" }, meter(g.have, g.need, g.kind === "pet" ? "pink" : ""), h("span", { class: "gm" }, meterText(g.id, g.have, g.need, g.unit))))))
    : h("div", { class: "empty" }, "You've done it all. Legend. 👑"));

  // ---- how XP works
  const xp = (what, amount, note) => h("div", { class: "xprow" }, h("span", { class: "xw" }, what, note ? h("small", {}, note) : null), h("span", { class: "xa" }, amount));
  const xpGuide = h("div", { class: "card xpguide" },
    xp("Creating (editing, music, design, code)", "2 XP / min", "counts double"),
    xp("Gaming", "1 XP / min"),
    xp("Finishing a song, video or image", "+40 XP"),
    xp("Finishing a focus session", "+30 XP"),
    xp("Your first hello each day", "+20 XP", "keeps your streak going"),
    xp("A friend visiting", "+8 XP"),
    xp("Playing chase · AI recap", "+3 · +5 XP"),
    xp("Petting your pet", "+2 XP", "first 20 a day"),
    xp("Every achievement", "bonus XP", "shown on each one"),
    h("div", { class: "xpfoot" }, "Watching, browsing and music in the background count as time together, but don't level you up. Whatever pet is out earns the same XP as bond."));

  // ---- achievements, grouped, with a filter
  const grid = h("div", {});
  const counts = { all: achs.length, todo: achs.length - got, done: got };
  const filter = h("div", { class: "seg pg-filter" }, [["all", "All"], ["todo", "To do"], ["done", "Earned"]].map(([v, l]) => {
    const b = h("button", { class: achFilter === v ? "on" : "" }, `${l} · ${counts[v]}`);
    b.addEventListener("click", () => { achFilter = v; [...filter.children].forEach((c) => c.classList.toggle("on", c === b)); drawGrid(); });
    return b;
  }));
  const drawGrid = () => {
    grid.replaceChildren();
    for (const [gid, gname] of ACH_GROUPS) {
      const list = achs.filter((a) => ((ACH_INFO[a.id] || ["start"])[0] === gid) && (achFilter === "all" || (achFilter === "done") === a.unlocked));
      if (!list.length) continue;
      const done = list.filter((a) => a.unlocked).length;
      grid.append(h("div", { class: "pg-group" }, h("span", {}, gname), h("span", { class: "gc" }, `${done}/${list.length}`)));
      grid.append(h("div", { class: "achs" }, list.map((a) => {
        const tip = (ACH_INFO[a.id] || [])[1] || "";
        const need = a.need || 1, have = a.unlocked ? need : a.have || 0;
        return h("div", { class: "ach" + (a.unlocked ? " got" : "") + (!a.unlocked && have > 0 ? " started" : ""), title: tip },
          a.unlocked ? h("div", { class: "badge-done" }, "✓") : null,
          h("div", { class: "ai" }, a.icon),
          h("div", { class: "an" }, a.name),
          h("div", { class: "ad" }, a.desc),
          a.unlocked ? h("div", { class: "ar" }, `+${a.xp || 0} XP earned`)
            : h("div", { class: "aprog" }, need > 1 ? meter(have, need) : null, h("div", { class: "ah" }, need > 1 ? meterText(a.id, have, need) : tip)));
      })));
    }
    if (!grid.children.length) grid.append(h("div", { class: "empty" }, achFilter === "done" ? "Nothing yet. Your first one is close!" : "All done! 🎉"));
  };
  drawGrid();

  return h("section", { class: "sec" }, h("h2", {}, "Your progress"),
    h("div", { class: "card" }, h("div", { class: "row stack" }, hero)),
    stats,
    h("h3", {}, "Up next"), upNext,
    h("div", { class: "pg-achhead" }, h("h3", {}, `Achievements · ${got}/${achs.length}`), filter), grid,
    h("h3", {}, "How to earn XP"), xpGuide);
}

function wardrobeSection() {
  const C = window.Cosmetics;
  const grid = h("div", { class: "hats" });
  const cards = [];
  for (const item of C.WARDROBE) {
    const have = C.owned(item, prog);
    // just the hat itself (the pet up top shows it on)
    const ic = window.PixelPet.hatIcon(item.id), k = Math.max(1, Math.floor(60 / ic.width)); // whole pixels stay crisp
    const img = h("img", { class: "hatpv", alt: "", src: ic.toDataURL(), style: `width:${ic.width * k}px;height:${ic.height * k}px;margin:${(64 - ic.height * k) / 2}px 0` });
    const card = h("button", { class: "hatcard" + ((s.hat || "") === item.id ? " on" : "") + (have ? "" : " locked"), title: have ? item.name : C.howToGet(item, prog) },
      h("div", { class: "hatwrap" }, img), h("div", { class: "an" }, item.name), have ? null : h("div", { class: "ad" }, "🔒 " + C.howToGet(item, prog)));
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
    displayRow(),
    dockRow(),
  ), section("Staying out of the way",
    row("Hide when recording or sharing", "Your pet (and any friend visiting) ducks out of sight while you record or share your screen: OBS open, ⌘⇧5 or QuickTime recordings, screenshots, and screen sharing in Zoom, Teams, Meet or Discord. It pops back when you're done.", toggle("hide_when_recording")),
    row("Quiet in calls", "No talking and no friends dropping by while you're in a call or meeting.", toggle("quiet_in_calls")),
    row("Battery saver", "On battery or in Low Power Mode, your pet moves and animates less and friends don't drop by, so it barely touches your battery.", toggle("battery_saver")),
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
// Which screen the pet lives on (only shows up with more than one display).
// Same naming as pet.js: two identical monitors are "#1" / "#2", left to right.
function monKey(m, all) {
  const same = all.filter((o) => o.name === m.name).sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
  return same.length > 1 ? `${m.name} #${same.indexOf(m) + 1}` : m.name || "Display";
}
function displayRow() {
  if (DEMO) return null;
  const sel = h("select", {});
  const r = row("Show on", "Which screen your pet and its friends live on. “Wherever I put it” follows the pet: drag it to another screen and it stays there.", sel);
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
    row("Look everywhere", "Notices finished songs, videos and images in any of your folders and external drives, wherever you save them. It only celebrates new files that match what you were just doing: a video after Premiere, a song after FL Studio or Ableton, an image after Photoshop. Files you copy or move around, downloads, samples, caches and previews are ignored, and the mp3 + wav of one bounce count once.", toggle("watch_everywhere")),
    h("div", { class: "row stack" },
      h("div", { class: "txt" }, h("div", { class: "lbl" }, "Extra places"),
        h("div", { class: "desc" }, "For places “Look everywhere” skips, like a NAS or a render drive. Files here count if you used a matching app in the last few hours. Copied or moved files, samples and sound packs never count.")),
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
      celebrate_exports: true, break_reminder_minutes: 90, idle_minutes: 5, track_projects: true, chattiness: "normal", visitors: "sometimes", follow_mouse: false, notices: "idle", focus_minutes: 25, hat: "", seasonal: true, work_outfits: true, display: "", hide_when_recording: true, quiet_in_calls: true, battery_saver: true,
      watch_everywhere: true, watch_folders: [], ignore_apps: ["1Password", "Keychain"],
      anthropic_api_key: "", ai_model: "claude-haiku-5-5",
    }, window.DEMO_SETTINGS || {}));
  if (cmd === "screen_permission") return Promise.resolve(false);
  if (cmd === "ax_status") return Promise.resolve(false);
  if (cmd === "get_progress") return Promise.resolve({ level: 3, xp: 400, into: 70, need: 240, streak: 4, best_streak: 4,
    achievements: [["hello","Hello there","Meet your desk pet","👋",1],["pet_10","Good pet","Pet your pet 10 times","💕",1],["export_1","Shipped it","Finish your first song, video or image","📦",1],["night_owl","Night owl","Be busy between 1 and 4 am","🦉",0],["streak_3","On a roll","3 days in a row","🔥",1],["focus_1","Deep work","Finish a focus session","⏱️",0],["surfer","Window surfer","Your pet hopped onto a window","🏄",1],["level_5","Level 5","Reach level 5","⭐",0]].map(([id,name,desc,icon,u])=>({id,name,desc,icon,unlocked:!!u,xp:30,have:u?10:({night_owl:0,focus_1:0,level_5:3})[id]??0,need:({pet_10:10,level_5:5})[id]||1})).concat([{id:"pet_100",name:"Best friends",desc:"Pet your pet 100 times",icon:"💞",unlocked:false,xp:120,have:42,need:100},{id:"music_10h",name:"Beat maker",desc:"Make music for 10 hours",icon:"🎧",unlocked:false,xp:150,have:29000,need:36000},{id:"export_10",name:"Ten and counting",desc:"Finish 10 songs, videos or images",icon:"🚀",unlocked:false,xp:120,have:4,need:10}]),
    counters: { exports: 4, sec_music: 29000, sec_coding: 9000 },
    pets: [["corgi",1,"Reach level 3",3,3],["duck",1,"3-day streak",3,3],["redpanda",0,"Reach level 5",3,5],["hamster",0,"150 pets",42,150],["ghost",0,"Earn “Night owl”",0,1],["bear",0,"5 focus sessions",1,5],["capybara",0,"Reach level 8",3,8],["koala",0,"7-day streak",4,7],["panda",0,"Reach level 12",3,12],["sheep",0,"15 focus sessions",1,15],["raccoon",0,"25 things you finished",4,25],["pig",0,"500 pets",42,500],["axolotl",0,"Get any pet to bond level 5",3,5],["robot",0,"40 hours of coding / game dev",36000,144000],["owl",0,"100 hours with Desk Pet",90000,360000],["slime",0,"Get 3 different pets to bond level 3",1,3,1],["unicorn",0,"Reach level 20 and bond level 10 with a pet",6,30]].map(([id,u,how,have,need,secret])=>({id,unlocked:!!u,how,have,need,secret:!!secret})),
    bonds: Object.keys(window.PETS).map((id, i) => ({ id, level: id === "cat" ? 3 : 1, into: 30 + i * 3, need: id === "cat" ? 140 : 60, title: id === "cat" ? "Buddy" : "New friend" })) });
  if (cmd === "get_login_item") return Promise.resolve(true);
  return Promise.resolve(null);
}
