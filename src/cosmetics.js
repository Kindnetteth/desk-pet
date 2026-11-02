// Desk Pet: the wardrobe and the seasons.
//
// Hats you earn (by achievements and levels), outfits pets put on for the job
// (headphones in your music app, a beret while editing...), and seasonal looks
// that switch on by themselves: a leaf in the fall, a beanie and snow in winter,
// a witch hat for Halloween, a Santa hat for the holidays, a maple leaf on Canada Day...

(() => {
  // id, name, how you get it (achievement id, or level), and a short hint
  const WARDROBE = [
    { id: "", name: "No hat", need: null },
    { id: "beanie", name: "Beanie", need: null },
    { id: "flower", name: "Daisy", need: null },
    { id: "bow", name: "Bow", need: { ach: "pet_10" } },
    { id: "cap", name: "Cap", need: { ach: "export_1" } },
    { id: "party", name: "Party hat", need: { ach: "streak_3" } },
    { id: "headphones", name: "Headphones", need: { ach: "music_10h" } },
    { id: "beret", name: "Director's beret", need: { ach: "edit_10h" } },
    { id: "artist", name: "Artist's beret", need: { ach: "design_5h" } },
    { id: "hardhat", name: "Hard hat", need: { ach: "code_10h" } },
    { id: "wizard", name: "Wizard hat", need: { ach: "focus_10" } },
    { id: "tophat", name: "Top hat", need: { ach: "export_50" } },
    { id: "crown", name: "Crown", need: { level: 10 } },
  ];

  // what the pet wears for the job (when "Dress for the job" is on)
  const WORK = { music: "headphones", editing: "beret", design: "artist", coding: "hardhat", gaming: "headphones" };

  // the seasons (and a few special days)
  const SEASONS = {
    halloween: { name: "Spooky season", hat: "witch", fx: ["pumpkin"], accent: "#ff8a1f", line: "halloween" },
    xmas:      { name: "Holidays", hat: "santa", fx: ["snow"], accent: "#e2403f", line: "xmas" },
    newyear:   { name: "New Year", hat: "party", fx: ["spark"], accent: "#ffd23f", line: "newyear" },
    valentine: { name: "Valentine's", hat: "hearts", fx: ["heart"], accent: "#ff5f8f", line: "valentine" },
    patrick:   { name: "St. Patrick's", hat: "clover", fx: [], accent: "#3fae5a", line: "patrick" },
    canada:    { name: "Canada Day", hat: "maple", fx: ["maple"], accent: "#e2403f", line: "canada" },
    winter:    { name: "Winter", hat: "wbeanie", fx: ["snow"], accent: "#5aa8e0", line: "winter" },
    spring:    { name: "Spring", hat: "flower", fx: ["petal"], accent: "#ff7fb0", line: "spring" },
    summer:    { name: "Summer", hat: "sunhat", fx: [], accent: "#ffb21f", line: "summer" },
    fall:      { name: "Fall", hat: "leaf", fx: ["leaf", "leaf2"], accent: "#ff7a2a", line: "fall" },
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

  function owned(item, progress) {
    if (!item.need) return true;
    if (!progress) return false;
    if (item.need.ach) return !!(progress.achievements || []).find((a) => a.id === item.need.ach && a.unlocked);
    if (item.need.level) return progress.level >= item.need.level;
    return false;
  }
  function howToGet(item, progress) {
    if (!item.need) return "";
    if (item.need.level) return `Reach level ${item.need.level}`;
    const a = progress && (progress.achievements || []).find((x) => x.id === item.need.ach);
    return a ? `Earn “${a.name}”` : "Keep going";
  }

  // what the pet actually wears right now
  //   special days > dress for the job > the hat you picked > the season's hat
  function wear(settings, category) {
    const sid = season();
    const sea = SEASONS[sid];
    if (settings.seasonal !== false && special(sid)) return sea.hat;
    if (settings.work_outfits !== false && WORK[category]) return WORK[category];
    if (settings.hat) return settings.hat;
    if (settings.seasonal !== false) return sea.hat;
    return "";
  }

  window.Cosmetics = { WARDROBE, WORK, SEASONS, season, owned, howToGet, wear, seasonInfo: () => SEASONS[season()] };
})();
