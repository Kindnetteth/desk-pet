// The week card: one picture of your week (the last 7 days), drawn here and shown by pet.js.
// draw() gives a canvas 1080 wide and as tall as the week needs. Everything on it comes from the get_week command.
(() => {
  const W = 1080, PAD = 72, INK = "#2b2235", MUTED = "#776c83", PAPER = "#fffaf3";
  const COLORS = { editing: "#8a6cf6", music: "#ff8a3d", design: "#f2508f", coding: "#38b874", gaming: "#f2c13d", browsing: "#4aa3df", chatting: "#9aa0b5", listening: "#2fc4c4", watching: "#ff7a59", reading: "#8fb573", writing: "#4f63d2", office: "#a9744f", learning: "#d64545", other: "#c9bfa8" };
  const VERB = { editing: "editing", music: "making music", design: "designing", coding: "building", gaming: "gaming", watching: "watching", reading: "reading", browsing: "browsing", chatting: "chatting", listening: "listening", writing: "writing", office: "getting work done", learning: "studying" };
  const day = (s) => new Date(s + "T12:00:00");
  const iso = (d) => d.toLocaleDateString("en-CA");
  const dur = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`; };
  const mix = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, "0")).join("");

  // is it time to bring the card? From Sunday evening until Wednesday, once: gives the Sunday it's for
  function due(now) {
    const wd = now.getDay(), d = new Date(now);
    if (wd === 0 ? now.getHours() < 17 : wd > 3) return null;
    d.setDate(d.getDate() - wd);
    return iso(d);
  }
  // too little to make a picture of
  const enough = (w) => !!w && w.week.total_seconds >= 3600 && w.week.active_days >= 2;

  function dates(w) {
    const a = day(w.from), b = day(w.to), m = { month: "short", day: "numeric" };
    return a.getMonth() === b.getMonth() ? `${a.toLocaleDateString([], m)} – ${b.getDate()}` : `${a.toLocaleDateString([], m)} – ${b.toLocaleDateString([], m)}`;
  }
  const PASSIVE = ["other", "browsing", "chatting", "listening"], REST = [...PASSIVE, "watching", "reading"];
  const LABEL = { editing: "Editing", music: "Music", design: "Design", coding: "Code", gaming: "Gaming", browsing: "Browsing", chatting: "Chatting", listening: "Listening", watching: "Watching", reading: "Reading", writing: "Writing", office: "Office work", learning: "Studying", other: "Other" };
  // what a thing is, for someone who has never heard of it: "Song in Ableton"
  const NOUN = { editing: ["Video", "videos"], music: ["Song", "songs"], design: ["Design", "designs"], coding: ["Code", "projects"], gaming: ["Game", "games"], reading: ["Reading", "reads"], watching: ["Watching", "shows"], writing: ["Writing", "documents"], office: ["Office work", "documents"], learning: ["Studying", "subjects"] };
  const about = (p) => { const n = (NOUN[p.category] || [LABEL[p.category] || ""])[0]; return !p.app ? LABEL[p.category] || "" : p.app === p.name ? n : `${n} in ${p.app}`; };
  // when most of it happens: the best four hours in a row, by name
  function bestTime(hours) {
    let at = -1, most = 0;
    for (let i = 0; i < 24; i++) { const n = [0, 1, 2, 3].reduce((t, k) => t + hours[(i + k) % 24], 0); if (n > most) { most = n; at = i; } }
    if (at < 0) return "";
    const mid = (at + 2) % 24;
    return mid >= 5 && mid < 12 ? "Mornings" : mid >= 12 && mid < 17 ? "Afternoons" : mid >= 17 && mid < 22 ? "Evenings" : "Nights";
  }
  // "2 songs, 1 video" from the finished files (sound made in a video app is a clip, not a song)
  function made(list) {
    const n = {}; const seen = new Set();
    for (const f of list) {
      if (seen.has(f.name)) continue; seen.add(f.name);
      const k = /video/i.test(f.kind || "") ? "video" : /song/i.test(f.kind || "") ? (/premiere|davinci|resolve|final cut|after effects|capcut|vegas/i.test(f.kind) ? "audio clip" : "song") : /image|picture|design|photo/i.test(f.kind || "") ? "image" : "file";
      n[k] = (n[k] || 0) + 1;
    }
    return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${c} ${k}${c > 1 ? "s" : ""}`).join(", ");
  }
  // the words on the card
  function facts(w) {
    const h = w.week, cats = h.by_category, all = h.total_seconds;
    // the big number is what you made or did most, not the time spent on chats and web pages
    const big = (skip) => cats.find((c) => !skip.includes(c.name) && c.seconds >= 1800 && c.seconds >= all * 0.1), top = big(REST) || big(PASSIVE);
    // what counts beside it: things you make or play (films and reading only when they're the main thing)
    const counts = (k) => (top && k === top.name) || !REST.includes(k);
    // more of it than last week (by the same weekday) is worth saying; less isn't anyone's business
    const was = top ? ((w.before_by_category || []).find((c) => c.name === top.name) || { seconds: 0 }).seconds : w.before_seconds, more = Math.floor(((top ? top.seconds : all) - was) / 1800) * 1800;
    const than = w.before_seconds >= 3600 && was >= 600 && more > 0 ? `${dur(more)} more than the week before` : "";
    // what you worked on: named projects, and apps with time that has no name to it
    const named = {}; for (const p of h.by_project) named[p.app] = (named[p.app] || 0) + p.seconds;
    const loose = h.by_app.map((a) => ({ name: a.name, app: "", category: a.category, seconds: a.seconds - (named[a.name] || 0) }));
    const found = [...h.by_project, ...loose].filter((x) => x.seconds >= 600).sort((a, b) => b.seconds - a.seconds);
    const play = !!top && top.name === "gaming", work = found.filter((x) => counts(x.category) && (x.category === "gaming") === play), names = [];
    for (const f of h.finished) { const n = f.name.replace(/\.[a-z0-9]{2,5}$/i, ""); if (!names.includes(n)) names.push(n); }
    const list = (work.length ? work : found).slice(0, 3);
    // three little stats about the main thing
    const rh = top && (w.rhythm || []).find((x) => x.name === top.name), tiles = [];
    if (rh && rh.longest_seconds >= 900) tiles.push([dur(rh.longest_seconds), "longest session"]);
    if (rh && bestTime(rh.hours)) tiles.push([bestTime(rh.hours), "best time"]);
    if (top) { const n = h.by_project.filter((p) => p.category === top.name && p.seconds >= 300).length; if (n > 1) tiles.push([String(n), (NOUN[top.name] || ["", "projects"])[1]]); }
    const on = h.days.filter((d) => (top ? d.by_category.reduce((t, c) => t + (counts(c.name) ? c.seconds : 0), 0) : d.seconds) >= 300).length; // (the days that have a bar)
    if (tiles.length < 3 && on > 1) tiles.push([`${on} days`, "active"]);
    if (tiles.length < 2) tiles.length = 0;
    // the bars: what you made or played, not every chat and web page
    const shown = top ? cats.filter((c) => counts(c.name) && (c === top || c.seconds >= 600)).slice(0, 3) : cats.filter((c) => c.name !== "other").slice(0, 3);
    return {
      total: dur(top ? top.seconds : all), did: top ? VERB[top.name] : "on the computer", sub: than || (top ? `${dur(all)} on the computer` : ""),
      color: COLORS[(top || cats[0] || {}).name] || COLORS.other, work: !work.length || (top && REST.includes(top.name)) ? "Time went to" : play ? "Played" : "Worked on", list, names, tiles, shown, made: made(h.finished),
    };
  }

  function draw(w, pet) {
    const F = facts(w), ROW = 124, legend = F.shown.length > 1;
    const tilesY = legend ? 868 : 806, listY = F.tiles.length ? tilesY + 176 : tilesY - 10, madeY = F.list.length ? listY + 84 + F.list.length * ROW : listY, H = F.made ? madeY + 176 : madeY + 14;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), FONT = getComputedStyle(document.body).fontFamily || "sans-serif";
    const text = (s, x, y, size, weight, color, { max = 0, right = false, shrink = false } = {}) => {
      g.textAlign = right ? "right" : "left"; g.fillStyle = color; g.textBaseline = "alphabetic";
      const set = () => { g.font = `${weight} ${size}px ${FONT}`; }; set();
      if (max && shrink) while (g.measureText(s).width > max && size > 40) { size -= 4; set(); }
      if (max && g.measureText(s).width > max) { const a = Array.from(s); while (a.length > 1 && g.measureText(a.join("").trimEnd() + "…").width > max) a.pop(); s = a.join("").trimEnd() + "…"; }
      g.fillText(s, x, y); return g.measureText(s).width;
    };
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    // the scene: a flat sky in the week's main colour, with the pet standing on the page below
    const floor = 484, px = 12;
    g.fillStyle = mix(F.color, 0.62); g.fillRect(0, 0, W, floor);
    g.fillStyle = mix(F.color, 0.8);
    for (const [x, y, n] of [[48, 5, 5], [45, 6, 11], [43, 7, 15]]) g.fillRect(x * px, y * px, n * px, px);
    g.fillStyle = mix(F.color, 0.42); g.fillRect(0, floor - px, W, px);
    text(dates(w), PAD, 108, 48, 700, INK);
    text(F.total, PAD, 256, 148, 850, INK, { max: 560, shrink: true });
    text(F.did, PAD, 330, 62, 750, INK, { max: 560, shrink: true });
    if (F.sub) text(F.sub, PAD, 400, 46, 600, mix(INK, 0.12), { max: 580, shrink: true });
    if (pet) { const k = Math.max(1, Math.floor(400 / pet.width)), s = pet.width * k; g.imageSmoothingEnabled = false;
      // stand it on its feet, whatever empty space its picture has below them
      const d = pet.getContext("2d").getImageData(0, 0, pet.width, pet.height).data; let feet = pet.height;
      out: for (let y = pet.height - 1; y >= 0; y--) for (let x = 0; x < pet.width; x++) if (d[(y * pet.width + x) * 4 + 3] > 40) { feet = y + 1; break out; }
      g.drawImage(pet, W - 48 - s, floor - feet * k, s, pet.height * k); }
    // seven days
    const names = F.shown.map((k) => k.name), days = w.week.days.map((d) => { const by = F.shown.length ? names.map((n) => d.by_category.find((k) => k.name === n)).filter(Boolean) : d.by_category; return { date: d.date, by, seconds: by.reduce((t, k) => t + k.seconds, 0) }; });
    const max = Math.max(...days.map((d) => d.seconds), 1), base = 706, tall = 150, gap = 24, bw = (W - PAD * 2 - gap * 6) / 7, today = iso(new Date()), best = days.reduce((a, b) => (b.seconds > a.seconds ? b : a));
    const middle = (s, x, wide, y, size, weight, color) => { g.font = `${weight} ${size}px ${FONT}`; const k = Math.min(1, (wide - 8) / g.measureText(s).width), z = Math.floor(size * k); g.font = `${weight} ${z}px ${FONT}`; text(s, x + (wide - g.measureText(s).width) / 2, y, z, weight, color); };
    days.forEach((d, i) => {
      const x = PAD + i * (bw + gap), hh = d.seconds >= 60 ? Math.max(14, (d.seconds / max) * tall) : 8;
      g.save(); g.beginPath(); g.roundRect(x, base - hh, bw, hh, Math.min(18, hh / 2)); g.clip();
      if (d.seconds < 60) { g.fillStyle = "#ece2d4"; g.fillRect(x, base - hh, bw, hh); }
      else { let y = base; for (const k of d.by) { const s = (k.seconds / d.seconds) * hh; g.fillStyle = COLORS[k.name] || COLORS.other; g.fillRect(x, y - s - 0.5, bw, s + 1); y -= s; } }
      g.restore();
      if (d === best && d.seconds >= 600) middle(dur(d.seconds), x - 16, bw + 32, base - hh - 14, 38, 750, INK);
      middle(day(d.date).toLocaleDateString([], { weekday: "short" }).slice(0, 3), x, bw, base + 56, 44, 600, d.date > today ? "#b9afc2" : MUTED);
    });
    // what the colours mean, when there's more than one
    if (legend) {
      let size = 44; const lab = (k) => `${LABEL[k.name] || k.name} ${dur(k.seconds)}`;
      const wide = () => { g.font = `650 ${size}px ${FONT}`; return F.shown.reduce((t, k) => t + 44 + g.measureText(lab(k)).width, 0); };
      while (wide() > W - PAD * 2 - 24 * (F.shown.length - 1) && size > 30) size -= 2;
      const room = Math.min(56, (W - PAD * 2 - wide()) / (F.shown.length - 1)); let lx = PAD;
      for (const k of F.shown) { g.fillStyle = COLORS[k.name] || COLORS.other; g.beginPath(); g.arc(lx + 14, 820, 14, 0, 7); g.fill(); lx += 44 + text(lab(k), lx + 44, 835, size, 650, INK) + room; }
    }
    // three little stats
    const tw = (W - PAD * 2 - 24 * (F.tiles.length - 1)) / Math.max(1, F.tiles.length);
    F.tiles.forEach(([big, small], i) => {
      const x = PAD + i * (tw + 24); g.fillStyle = mix(F.color, 0.82); g.beginPath(); g.roundRect(x, tilesY, tw, 148, 28); g.fill();
      middle(big, x + 14, tw - 28, tilesY + 74, 56, 800, INK); middle(small, x + 14, tw - 28, tilesY + 122, 38, 600, mix(INK, 0.2));
    });
    // what you worked on, each with what it is, then what you finished
    if (F.list.length) {
      text(F.work, PAD, listY + 48, 44, 600, MUTED);
      F.list.forEach((p, i) => {
        const y = listY + 84 + i * ROW, x = PAD + 34; g.fillStyle = COLORS[p.category] || COLORS.other; g.beginPath(); g.roundRect(PAD, y - 2, 10, 98, 5); g.fill();
        const sw = text(dur(p.seconds), W - PAD, y + 40, 50, 700, INK, { right: true });
        text(p.name, x, y + 40, 54, 800, INK, { max: W - PAD - x - sw - 36 }); text(about(p), x, y + 90, 42, 600, MUTED, { max: W - PAD - x });
      });
    }
    if (F.made) {
      g.fillStyle = "#eee4d6"; g.fillRect(PAD, madeY, W - PAD * 2, 3);
      text("Finished", PAD, madeY + 58, 44, 600, MUTED); text(F.made, PAD, madeY + 124, 54, 800, INK, { max: W - PAD * 2, shrink: true });
    }
    return c;
  }
  window.Story = { draw, due, enough, facts, dates };
})();
