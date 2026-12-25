// Desk Pet: the wardrobe and the seasons.
//
// Hats you earn (by achievements and levels), outfits pets put on for the job
// (a beret while editing, a hard hat while coding...), and seasonal looks
// that switch on by themselves: a leaf in the fall, a beanie and snow in winter,
// a witch hat for Halloween, a Santa hat for the holidays, falling leaves in the fall...

(() => {
  // id, name, how you get it (achievement id, or level), and a short hint
  const WARDROBE = [
    // head
    { slot: "head", id: "", name: "Nothing", need: null },
    { slot: "head", id: "beanie", name: "Beanie", need: null },
    { slot: "head", id: "cap", name: "Cap", need: { ach: "export_1" } },
    { slot: "head", id: "party", name: "Party hat", need: { ach: "streak_3" } },
    { slot: "head", id: "sunhat", name: "Sun hat", need: { level: 3 } },
    { slot: "head", id: "beret", name: "Director's beret", need: { ach: "edit_10h" } },
    { slot: "head", id: "artist", name: "Artist's beret", need: { ach: "design_5h" } },
    { slot: "head", id: "hardhat", name: "Hard hat", need: { ach: "code_10h" } },
    { slot: "head", id: "wizard", name: "Wizard hat", need: { ach: "focus_10" } },
    { slot: "head", id: "tophat", name: "Top hat", need: { ach: "export_50" } },
    { slot: "head", id: "crown", name: "Crown", need: { level: 10 } },
    // face
    { slot: "face", id: "", name: "Nothing", need: null },
    { slot: "face", id: "glasses", name: "Glasses", need: null },
    { slot: "face", id: "shades", name: "Sunglasses", need: { ach: "streak_7" } },
    // neck
    { slot: "neck", id: "", name: "Nothing", need: null },
    { slot: "neck", id: "scarf", name: "Scarf", need: null },
    { slot: "neck", id: "bowtie", name: "Bow tie", need: { ach: "export_10" } },
    { slot: "neck", id: "bandana", name: "Bandana", need: { ach: "play_10" } },
    { slot: "neck", id: "bell", name: "Bell collar", need: { ach: "pet_100" } },
    // body: outfits that recolour the torso
    { slot: "body", id: "", name: "Nothing", need: null },
    { slot: "body", id: "sweater", name: "Striped sweater", need: null },
    { slot: "body", id: "hoodie", name: "Hoodie", need: { level: 4 } },
    { slot: "body", id: "raincoat", name: "Raincoat", need: { ach: "focus_1" } },
    { slot: "body", id: "tuxedo", name: "Tuxedo", need: { ach: "export_10" } },
    // back
    { slot: "back", id: "", name: "Nothing", need: null },
    { slot: "back", id: "cape", name: "Hero cape", need: { level: 8 } },
    { slot: "back", id: "wings", name: "Angel wings", need: { ach: "bond_5" } },
    // colours: a new coat for the animals, a new hair colour for the characters
    { slot: "color", id: "", name: "Natural", need: null },
    // (one for every rank: these shine)
    { slot: "color", id: "bronze", name: "Bronze", need: { level: 5 }, rank: true },
    { slot: "color", id: "silver", name: "Silver", need: { level: 10 }, rank: true },
    { slot: "color", id: "gold", name: "Gold", need: { level: 20 }, rank: true },
    { slot: "color", id: "platinum", name: "Platinum", need: { level: 30 }, rank: true },
    { slot: "color", id: "diamond", name: "Diamond", need: { level: 40 }, rank: true },
    { slot: "color", id: "galaxy", name: "Galaxy", need: { level: 50 }, rank: true },
    { slot: "color", id: "aurora", name: "Aurora", need: { level: 60 }, rank: true },
    // (in presents, in this order: one present every second level)
    { slot: "color", id: "midnight", name: "Midnight", need: { gift: 0 } },
    { slot: "color", id: "strawberry", name: "Strawberry", need: { gift: 1 } },
    { slot: "color", id: "mint", name: "Mint choc", need: { gift: 2 } },
    { slot: "color", id: "lavender", name: "Lavender", need: { gift: 3 } },
    { slot: "color", id: "caramel", name: "Caramel", need: { gift: 4 } },
    { slot: "color", id: "ocean", name: "Ocean", need: { gift: 5 } },
    { slot: "color", id: "sakura", name: "Sakura", need: { gift: 6 } },
    { slot: "color", id: "bee", name: "Bumblebee", need: { gift: 7 } },
    { slot: "color", id: "storm", name: "Thunderstorm", need: { gift: 8 } },
    { slot: "color", id: "peach", name: "Peach", need: { gift: 9 } },
    { slot: "color", id: "watermelon", name: "Watermelon", need: { gift: 10 } },
    { slot: "color", id: "matcha", name: "Matcha", need: { gift: 11 } },
    { slot: "color", id: "koi", name: "Koi", need: { gift: 12 } },
    { slot: "color", id: "candy", name: "Cotton candy", need: { gift: 13 } },
    { slot: "color", id: "cocoa", name: "Hot cocoa", need: { gift: 14 } },
    { slot: "color", id: "cherry", name: "Cherry", need: { gift: 15 } },
    { slot: "color", id: "snow", name: "Snow", need: { gift: 16 } },
    { slot: "color", id: "sunset", name: "Sunset", need: { gift: 17 } },
    { slot: "color", id: "grape", name: "Grape", need: { gift: 18 } },
    { slot: "color", id: "lemon", name: "Lemon", need: { gift: 19 } },
    { slot: "color", id: "toxic", name: "Toxic", need: { gift: 20 } },
    { slot: "color", id: "rose", name: "Rose", need: { gift: 21 } },
    { slot: "color", id: "ink", name: "Ink", need: { gift: 22 } },
    { slot: "color", id: "berry", name: "Blueberry", need: { gift: 23 } },
    { slot: "color", id: "lava", name: "Lava", need: { gift: 24 } },
    { slot: "color", id: "vinyl", name: "Vinyl", need: { ach: "music_100h" } },
    { slot: "color", id: "film", name: "Old film", need: { ach: "edit_50h" } },
    { slot: "color", id: "terminal", name: "Terminal", need: { ach: "code_50h" } },
    { slot: "color", id: "blueprint", name: "Blueprint", need: { ach: "design_25h" } },
    { slot: "color", id: "jade", name: "Jade", need: { ach: "export_250" } },
    { slot: "color", id: "ember", name: "Ember", need: { ach: "streak_60" } },
    { slot: "color", id: "rosegold", name: "Rose gold", need: { ach: "bond_10" } },
  ];
  // what your pet sets off when you finish something (each one is an effect from fx.js)
  const PARTY = [["confetti", "Confetti", null], ["hearts", "Hearts", "pet_10"], ["petals", "Petals", "visit_1"], ["splash", "Splash", "surfer"], ["sparkle", "Sparkles", "ai_1"], ["shock", "Shockwave", "climber"], ["starfall", "Shooting stars", "early_bird"], ["notes", "Music notes", "music_10h"],
    ["butterfly", "Butterfly", "visit_25"], ["potion", "Magic smoke", "collector_5"], ["flame", "Spirit flame", "streak_30"], ["burst", "Fireworks", "flyer"], ["stars", "Stars", "stars"], ["crackle", "Lightning", "fashion"]];
  // each one as a little picture (the rest borrow a badge's art)
  const P = { k: "#2B2235", w: "#FFFFFF", y: "#FFD23F", o: "#FF8A2A", p: "#FF8FB8", P: "#E0558F", b: "#7CC6FF", B: "#3A8BD6", g: "#6BD07A", u: "#9B7BFF", U: "#6A4CD6" };
  const ART = {
    confetti: ["..p.....y...", "p....b....g.", "...y....p...", ".g....u....y", "....p....b..", "b.....y.....", "..u.g....p..", "p......b...u", "...y..p...g.", ".b...u..y..."],
    splash: ["......k.....", ".....kbk....", "....kbbbk...", "....kbbbk...", "...kbwbbbk..", "..kbwbbbbbk.", "..kbwbbbbBk.", "..kbbbbbbBk.", "...kbbbbBk..", "....kBBBk...", ".....kkk...."],
    sparkle: [".....yy.....", ".....yy.....", "....ywwy....", "...ywwwwy...", "yyywwwwwwyyy", "yyywwwwwwyyy", "...ywwwwy...", "....ywwy....", ".....yy.....", ".....yy....."],
    shock: ["....kkkk....", "..kkwwwwkk..", ".kwwkkkkwwk.", "kwwk....kwwk", "kwk..ww..kwk", "kwk..ww..kwk", "kwwk....kwwk", ".kwwkkkkwwk.", "..kkwwwwkk..", "....kkkk...."],
    butterfly: [".kkk....kkk.", "kbbbk..kbbbk", "kbwbbkkbbwbk", "kbbbbkkbbbbk", ".kbbbkkbbbk.", "..kBBkkBBk..", ".kBBBkkBBBk.", ".kBBk..kBBk.", "..kk....kk.."],
    potion: ["....kkkk....", "....kwwk....", ".....kk.....", "....k..k....", "...k....k...", "..kuuuuuuk..", ".kuwuupuuuk.", ".kuuuuuuuUk.", ".kuupuuuUUk.", "..kUUUUUUk..", "...kkkkkk..."],
    crackle: [".....kkkkk..", "....kyyyk...", "...kyyyk....", "..kyyyk.....", ".kyyyykkk...", "..kkyyyyk...", "...kyyyk....", "..kyyyk.....", "..kyyk......", ".kyyk.......", ".kkk........"],
  };
  const LIKE = { hearts: "hearts", petals: "lotus", starfall: "moon", notes: "note", flame: "blueflame", burst: "rocket", stars: "star" };
  function partyIcon(id) {
    if (LIKE[id]) return window.PixelPet.badge(LIKE[id]);
    const rows = ART[id] || ART.confetti, cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = 14; const y0 = Math.floor((14 - rows.length) / 2);
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (P[c]) { g.fillStyle = P[c]; g.fillRect(x + 1, y + y0, 1, 1); } })); return cv.toDataURL();
  }
  // pets that come with the same goal as a badge
  const FRIENDS = { night_owl: "ghost", streak_3: "duck", streak_7: "koala", focus_10: "nova", export_10: "rook", code_10h: "byte", bond_5: "axolotl", level_5: "redpanda" };
  // everything a badge gives you
  function gives(ach) {
    const L = []; if (FRIENDS[ach]) L.push({ type: "pet", id: FRIENDS[ach], name: ((window.PETS || {})[FRIENDS[ach]] || {}).name || FRIENDS[ach] });
    for (const w of WARDROBE) if (w.need && (w.need.ach === ach || (ach === "level_10" && w.need.level === 10))) L.push({ type: "wear", slot: w.slot, id: w.id, name: w.name });
    if (ach === "hello") L.push({ type: "wear", slot: "head", id: "beanie", name: "Beanie" });
    for (const [id, name, need] of PARTY) if (need === ach) L.push({ type: "party", id, name });
    return L;
  }
  const partyOwned = (id, progress) => { const p = PARTY.find((x) => x[0] === id); return !!p && (!p[2] || !!((progress && progress.achievements) || []).find((a) => a.id === p[2] && a.unlocked)); };
  const SLOTS = [["head", "Head"], ["body", "Body"], ["face", "Face"], ["neck", "Neck"], ["back", "Back"], ["color", "Color"]];
  // ---- ranks: a medal, and a shiny coat of the same stuff. Nothing ever resets
  const RANKS = WARDROBE.filter((w) => w.rank).map((w) => ({ id: w.id, name: w.name, level: w.need.level, reward: { type: "wear", slot: "color", id: w.id, name: w.name } }));
  const rankOf = (level) => [...RANKS].reverse().find((r) => level >= r.level) || null, nextRank = (level) => RANKS.find((r) => level < r.level) || null;
  // ---- presents: every second level your pet brings you one. How many you've opened is in the settings
  const GIFTS = WARDROBE.filter((w) => w.need && w.need.gift != null).map((w) => ({ type: "wear", slot: "color", id: w.id, name: w.name }));
  const earned = (level) => Math.min(GIFTS.length, Math.floor((level || 0) / 2));
  // (-1: from before there were presents, when levels 20 to 25 simply gave you the first six)
  const opened = (settings, level) => { const n = settings.gifts_opened; return n == null ? 0 : n >= 0 ? n : Math.max(0, Math.min(6, level - 19)); };
  const waiting = (settings, level) => Math.max(0, earned(level) - opened(settings, level));
  const nextGift = (level) => (earned(level) >= GIFTS.length ? null : (Math.floor(level / 2) + 1) * 2);
  // opens the next one: what was inside, and what to save
  const openGift = (settings, level) => { const n = opened(settings, level); return n < earned(level) ? { reward: GIFTS[n], save: { gifts_opened: n + 1 } } : null; };
  // small pictures: a present, and a medal in the colours of its rank
  const pics = new Map(), paint = (key, rows, pal) => { if (pics.has(key)) return pics.get(key); const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = rows[0].length; cv.height = rows.length; rows.forEach((r, y) => [...r].forEach((c, x) => { if (pal[c]) { g.fillStyle = pal[c]; g.fillRect(x, y, 1, 1); } })); const u = cv.toDataURL(); pics.set(key, u); return u; };
  const presentPic = () => paint("present", ["...kk......kk...", "..kyyk....kyyk..", "..kyoyk..kyoyk..", "...kyyykkyyyk...", "....kkyyyykk....", ".kkkkkkyykkkkkk.", "kpppppkyykpppppk", "krrrrrkyykrrrrrk", "krrrrrkyykrrrrRk", "kkkkkkkyykkkkkkk", ".kprrrkyykrrrRk.", ".kprrrkyykrrrRk.", ".kprrrkyykrrrRk.", ".kprrrkyykrrrRk.", ".kRRRRkYYkRRRRk.", ".kkkkkkkkkkkkkk."], { k: "#3a1530", y: "#ffd84f", Y: "#d99a22", o: "#b8741a", r: "#f0587c", R: "#b8335c", p: "#ff9ab4" });
  const MEDAL = ["...kkkkkkkkkk...", "..kllllllllllk..", ".kllmmmmmmmmmdk.", ".klmmmmwwmmmmdk.", ".klmmmmwwmmmmdk.", ".klmmmwwwwmmmdk.", ".klmwwwwwwwwmdk.", ".klmmwwwwwwmmdk.", ".klmmmwwwwmmmdk.", ".klmmwwwwwwmmdk.", ".klmmwwmmwwmmdk.", "..klmmmmmmmmdk..", "..klmmmmmmmddk..", "...kkmmmmmdkk...", ".....kkddkk.....", ".......kk......."];
  const medalPic = (id) => { const c = window.PixelPet.coat(id); return paint("medal" + id, MEDAL, c ? { k: c.o, l: c.main[0], m: c.main[1], d: c.main[2], w: "#ffffff" } : { k: "#4a4458", l: "#a59fb5", m: "#8b859c", d: "#6d6880", w: "#d8d4e2" }); };

  // what the pet wears for the job (when "Dress for the job" is on)
  // (only hats that look right on every pet: one-sided decorations and headphones were retired)
  const WORK = { editing: "beret", design: "artist", coding: "hardhat" };

  // ---- names: every pet has its own, and keeps it when another one is out
  const stock = (n) => !n || n === "Bit" || n === "Sprout" || Object.values(window.PETS || {}).some((p) => p.name === n);
  function nameOf(settings, id) {
    const own = (settings.pet_names || {})[id]; if (own) return own;
    if (window.PixelPet.resolve(settings.species) === id && !stock(settings.pet_name)) return settings.pet_name; // (named before every pet had its own)
    return ((window.PETS || {})[id] || {}).name || id;
  }
  // what to save when another pet comes out: the old one keeps its name, the new one brings its own
  function bringOut(settings, id) {
    const was = window.PixelPet.resolve(settings.species), names = { ...(settings.pet_names || {}) };
    if (!names[was] && !stock(settings.pet_name)) names[was] = settings.pet_name;
    return { species: id, pet_names: names, pet_name: names[id] || window.PETS[id].name };
  }

  // the seasons (and a few special days)
  const SEASONS = {
    halloween: { name: "Spooky season", hat: "witch", fx: ["pumpkin"], accent: "#ff8a1f", line: "halloween" },
    xmas:      { name: "Holidays", hat: "santa", fx: ["snow"], accent: "#e2403f", line: "xmas" },
    newyear:   { name: "New Year", hat: "party", fx: ["spark"], accent: "#ffd23f", line: "newyear" },
    valentine: { name: "Valentine's", hat: "", fx: ["heart"], accent: "#ff5f8f", line: "valentine" },
    patrick:   { name: "St. Patrick's", hat: "", fx: [], accent: "#3fae5a", line: "patrick" },
    canada:    { name: "Canada Day", hat: "", fx: ["maple"], accent: "#e2403f", line: "canada" },
    winter:    { name: "Winter", hat: "wbeanie", fx: ["snow"], accent: "#5aa8e0", line: "winter" },
    spring:    { name: "Spring", hat: "", fx: ["petal"], accent: "#ff7fb0", line: "spring" },
    summer:    { name: "Summer", hat: "sunhat", fx: [], accent: "#ffb21f", line: "summer" },
    fall:      { name: "Fall", hat: "", fx: ["leaf", "leaf2"], accent: "#ff7a2a", line: "fall" },
  };
  function season(d = new Date()) {
    const m = d.getMonth() + 1, day = d.getDate();
    if (m === 10 && day >= 24) return "halloween";
    if (m === 12 && day >= 18 && day <= 26) return "xmas";
    if ((m === 12 && day === 31) || (m === 1 && day === 1)) return "newyear";
    if (m === 2 && day >= 12 && day <= 14) return "valentine";
    if (m === 3 && day === 17) return "patrick";
    if (m === 7 && day === 1) return "canada";
    if (m === 12 || m <= 2) return "winter";
    if (m <= 5) return "spring";
    if (m <= 8) return "summer";
    return "fall";
  }
  const special = (id) => !["winter", "spring", "summer", "fall"].includes(id);

  function owned(item, progress, settings) {
    if (!item.need) return true;
    if (!progress) return false;
    if (item.need.ach) return !!(progress.achievements || []).find((a) => a.id === item.need.ach && a.unlocked);
    if (item.need.level) return progress.level >= item.need.level;
    if (item.need.gift != null) return item.need.gift < opened(settings || {}, progress.level);
    return false;
  }
  function howToGet(item, progress) {
    if (!item.need) return "";
    if (item.need.gift != null) return "Inside a present";
    if (item.need.level) return `Reach level ${item.need.level}`;
    const a = progress && (progress.achievements || []).find((x) => x.id === item.need.ach);
    return a ? `Earn “${a.name}”` : "Keep going";
  }

  // what the pet actually wears right now, as "head:x,face:y,neck:z,back:w"
  //   head: the hat you picked (always: your choice wins) > special days > dress for the job > the season's hat
  // each pet keeps its own outfit (older saves had one outfit for everyone: that's the fallback)
  function outfitOf(settings, species) {
    const R = (x) => (window.PixelPet ? window.PixelPet.resolve(x) : x);
    const all = settings.outfits || {}, mine = !species || R(species) === R(settings.species);
    // one outfit for your pet whichever animal it is (friends who visit still wear their own)
    if (mine && settings.own_outfits === false && all["*"]) return all["*"];
    const o = all[species] || all[R(species || settings.species)];
    if (o) return o;
    // (the old one-outfit-for-everyone save belongs to the pet you had then; others start bare)
    if (mine) return { head: settings.hat || "", face: settings.face || "", neck: settings.neck || "", back: settings.back || "", body: "" };
    return { head: "", face: "", neck: "", back: "", body: "" };
  }
  function headOf(settings, category, outfit) {
    const sid = season();
    const sea = SEASONS[sid];
    if (outfit.head) return outfit.head;
    if (settings.seasonal !== false && special(sid)) return sea.hat;
    if (settings.work_outfits !== false && WORK[category]) return WORK[category];
    if (settings.seasonal !== false) return sea.hat;
    return "";
  }
  // what a pet wears right now, as "head:x,body:y,face:z,…"
  function wear(settings, category, species) {
    const o = outfitOf(settings, species || settings.species);
    const parts = [];
    const head = headOf(settings, category, o);
    if (head) parts.push("head:" + head);
    for (const k of ["body", "face", "neck", "back", "color"]) if (o[k]) parts.push(k + ":" + o[k]);
    return parts.join(",");
  }

  window.Cosmetics = { nameOf, bringOut, RANKS, rankOf, nextRank, GIFTS, waiting, nextGift, openGift, presentPic, medalPic, WARDROBE, SLOTS, PARTY, FRIENDS, gives, partyOwned, partyIcon, WORK, SEASONS, season, owned, howToGet, wear, outfitOf, seasonInfo: () => SEASONS[season()] };
})();
