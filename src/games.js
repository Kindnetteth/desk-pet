// Desk Pet: small games to play with your pet, inside its speech bubble. Mouse only.
//
//   Games.home(ctx)        the list of games, with the score between the two of you
//   Games.open(id, ctx)    start one
//
// ctx: { id, name, body, show(html, actions), hide, icon(name, color), feel(kind), busy(), won(result) }
// The pet plays like someone, not like a computer: it misses things, tires, gets sharper when you
// keep winning and eases off when you don't. Boards change in place, so the bubble never jumps.
window.Games = (() => {
  // How good is it today? As good as you: every game has a level (0 easy, 1 sharp) that follows how
  // it's been going, so you win about half the time. Who the pet is only nudges it.
  const EDGE = { wise: 0.07, robot: 0.07, gamer: 0.08, clever: 0.05, ninja: 0.04, noir: 0.04, derp: -0.1, chaos: -0.05, snacky: -0.04, hype: -0.04 };
  const LEVELS = "dp-levels", clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let levels = {}; try { levels = JSON.parse(localStorage.getItem(LEVELS) || "{}"); } catch {}
  const level = (g, id) => clamp((levels[g] ? levels[g].v : 0.42) + (EDGE[window.Voice.voiceOf(id)] || 0), 0.02, 0.98);
  function learn(g, who) { // you won: it tries harder. It won: it eases off, more so on a streak
    const L = levels[g] || { v: 0.42, run: 0 }; if (who === "draw") return;
    L.run = who === "you" ? Math.max(1, L.run + 1) : Math.min(-1, L.run - 1); L.v = clamp(L.v + (who === "you" ? 1 : -1.05) * (0.07 + 0.045 * Math.min(3, Math.abs(L.run) - 1)), 0, 1); levels[g] = L; try { localStorage.setItem(LEVELS, JSON.stringify(levels)); } catch {}
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const SAY = {
    dry: { go: ["You first. You'll need it.", "Go on.", "I'll try to stay awake."], think: ["Hm.", "Interesting choice.", "Let me see."], nice: ["Not bad.", "I saw that coming.", "Hm. Annoying."], win: ["Predictable.", "As expected.", "Don't take it personally."], lose: ["I let you.", "Enjoy it.", "We never speak of this."], draw: ["Nobody wins. Fitting.", "Fine. Even."] },
    loud: { go: ["LET'S GO!", "You start! I'm so ready!", "Oh this is gonna be GOOD!"], think: ["Ooh ooh ooh…", "Wait wait wait…", "I know this one!"], nice: ["WHOA!", "Hey, sneaky!", "Good one!"], win: ["YES! Did you see that?!", "I WON! Again!", "Champion of the desk!"], lose: ["NOOO! One more!", "You're too good!", "I was SO close!"], draw: ["A TIE?! Rematch!", "We're BOTH amazing!"] },
    soft: { go: ["You can go first.", "Ready when you are.", "Be nice to me."], think: ["Let me think…", "Um…", "Maybe here?"], nice: ["Oh, clever!", "That was pretty.", "You're good at this."], win: ["I won? I won!", "Good game! Really.", "Sorry! Not that sorry."], lose: ["Yay, you!", "You deserved that one.", "Well played."], draw: ["We matched!", "A tie is like a hug."] },
    odd: { go: ["The board is awake.", "You may begin the ritual.", "I've already seen the ending."], think: ["The squares whisper…", "Computing. Or dreaming.", "Hmmmm."], nice: ["That was not in the vision.", "Curious.", "The board liked that."], win: ["It was written.", "The stars agree.", "Wobble of victory."], lose: ["The vision was upside down.", "Impossible. Lovely.", "I blame the moon."], draw: ["Balance.", "The universe shrugs."] },
    grand: { go: ["After you, naturally.", "Shall we?", "Let us begin."], think: ["One must consider…", "Patience.", "A moment."], nice: ["Well played.", "I'm almost impressed.", "How bold."], win: ["Elegantly done. By me.", "You may applaud.", "A pleasure, as always."], lose: ["Well. This is new.", "I shall remember this.", "Savor it."], draw: ["A respectable result.", "We part as equals."] },
    calm: { go: ["Whenever.", "No rush.", "Go ahead."], think: ["Mm…", "Let's see…", "Slowly…"], nice: ["Nice one.", "Oh. Good.", "Mm. Smart."], win: ["Oh. I won.", "Neat.", "That was relaxing."], lose: ["Good for you.", "That's okay.", "Nice game."], draw: ["Even. Nice.", "That works too."] },
  };
  const line = (c, k) => pick(SAY[window.Feel.moodOf(c.id)][k]);

  const KEY = "dp-games", scores = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
  const scoreOf = (id, g) => { const s = (scores()[id] || {})[g] || {}; return { you: s.you || 0, pet: s.pet || 0 }; };
  function record(id, g, who) { learn(g, who); const m = scores(); m[id] = m[id] || {}; const s = (m[id][g] = m[id][g] || { you: 0, pet: 0 }); if (who !== "draw") s[who]++; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} }

  const LEFT = { left: true };
  let run = 0; // (a new game, or leaving, stops whatever the old one was waiting for)
  const LIST = { hockey: { name: "Air hockey", icon: "g-hockey", hue: "#3fa2e0" }, golf: { name: "Mini golf", icon: "g-golf", hue: "#4fae62" }, dots: { name: "Dots and boxes", short: "Dots", icon: "g-dots", hue: "#8d6be0" }, four: { name: "Four in a row", short: "Four", icon: "g-four", hue: "#f0643f" }, ttt: { name: "Vanishing X and O", short: "X and O", icon: "g-ttt", hue: "#e0558f" }, pairs: { name: "Memory", icon: "g-pairs", hue: "#e09a1f" } };

  const looks = (id, eyes) => window.PixelPet.render(id, { mode: "front", phase: 1, tail: 0, eyes, hat: "", wear: c0 ? c0.wear || "" : "", flip: false }).toDataURL();
  let c0 = null;
  function home(c) {
    run++; c0 = c;
    const tot = Object.keys(LIST).map((g) => scoreOf(c.id, g)).reduce((a, s) => ({ you: a.you + s.you, pet: a.pet + s.pet }), { you: 0, pet: 0 });
    c.show(`<div class="gtop"><img class="gface" alt="" src="${looks(c.id, "happy")}"><div><b>Play a game</b><span>${tot.you + tot.pet ? `You ${tot.you}, ${c.esc(c.name)} ${tot.pet}` : "I'm ready when you are."}</span></div></div><div class="gtiles">${Object.entries(LIST).map(([g, d]) => { const s = scoreOf(c.id, g); return `<button data-g="${g}" style="--hue:${d.hue}"><i>${c.icon(d.icon, "#ffffff")}</i><span>${d.name}</span><em>${s.you + s.pet ? `${s.you} – ${s.pet}` : "New"}</em></button>`; }).join("")}</div>`, [{ icon: "m-x", aria: "Close", cls: "x corner", run: c.hide }]);
    c.body.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => open(b.dataset.g, c)));
  }
  // the frame around every game: the score, your pet's face and what it says, the board
  async function frame(c, g, board) {
    const me = ++run; c0 = c;
    await c.show(`<div class="ghead"><span class="you"><b data-you></b>You</span><span class="gname">${LIST[g].short || LIST[g].name}</span><span class="pet"><u>${c.esc(c.name)}</u><b data-pet></b></span></div><div class="gpips"><span data-py></span><span data-pp></span></div><div class="gtalk"><img class="gface" alt=""><div class="gsay"></div></div><div class="gboard">${board}</div>`,
      [{ label: "Play again", cls: "gagain primary", run: () => open(g, c) }, { label: "Games", run: () => home(c) }, { icon: "m-x", aria: "Close", cls: "x", run: c.hide }]);
    if (me !== run || !c.alive() || !c.body.querySelector(".gboard")) throw LEFT; // (something else opened before the board was up)
    const $ = (q) => c.body.querySelector(q), dot = (n, of) => Array.from({ length: of }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join(""), F = { me, on: () => me === run && c.alive(), $, all: (q) => [...c.body.querySelectorAll(q)], say: (t) => { const e = $(".gsay"); if (e) e.textContent = t; }, line: (k) => F.say(line(c, k)),
      face: (e) => { if (F.mood === e) return; F.mood = e; const i = $(".gtalk .gface"); if (i) i.src = looks(c.id, e); },
      goal: (of, you, pet) => { $("[data-py]").innerHTML = dot(you, of); $("[data-pp]").innerHTML = dot(pet, of); $(".gpips").classList.add("on"); }, // (first to so many)
      score: () => { const s = scoreOf(c.id, g); $("[data-you]").textContent = s.you; $("[data-pet]").textContent = s.pet; },
      // who: you · pet · draw
      end: (who) => { if (!F.on()) return; record(c.id, g, who); F.score(); F.line(who === "you" ? "lose" : who === "pet" ? "win" : "draw"); F.face(who === "pet" ? "happy" : who === "you" ? "surprised" : "open"); c.feel(who === "you" ? "sad" : who === "pet" ? "win" : "small"); c.won(who); c.again(true);
        const n = Math.abs((levels[g] || {}).run || 0), e = document.createElement("div"); e.className = "gend " + who; e.innerHTML = `<b>${who === "you" ? "You win!" : who === "pet" ? `${c.esc(c.name)} wins!` : "It's a tie!"}</b>${who === "you" && n > 1 ? `<span>${n} in a row</span>` : ""}`; $(".gboard").append(e); } };
    F.score(); F.face("open"); c.again(false);
    return F;
  }

  // ---------------------------------------------------------------- X's and O's
  const L3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const line3 = (b) => L3.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]);
  // Three marks each: placing a fourth lifts your oldest. No draws, and always something to watch.
  const put3 = (q, w, i) => { const n = { x: q.x, o: q.o }; n[w] = [...q[w], i].slice(-3); return n; }, board3 = (q) => { const b = Array(9).fill(null); q.x.forEach((i) => (b[i] = "x")); q.o.forEach((i) => (b[i] = "o")); return b; };
  const free3 = (q) => board3(q).map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  function ahead3(q, w, d) { // how good is this for o, d moves from now
    const l = line3(board3(q)); if (l) return board3(q)[l[0]] === "o" ? 10 + d : -10 - d; if (!d) return 0;
    let best = w === "o" ? -99 : 99; for (const i of free3(q)) { const v = ahead3(put3(q, w, i), w === "o" ? "x" : "o", d - 1); best = w === "o" ? Math.max(best, v) : Math.min(best, v); } return best;
  }
  // it plays like someone: sees its own win nearly always, usually sees yours, and only plans ahead when it's sharp
  function move3(q, lv) {
    const F = free3(q), wins = (w) => F.filter((i) => line3(board3(put3(q, w, i)))), mine = wins("o"), yours = wins("x");
    if (mine.length && Math.random() < 0.72 + lv * 0.28) return pick(mine);
    if (yours.length && Math.random() < 0.5 + lv * 0.5) return pick(yours);
    if (Math.random() > lv) return pick(F);
    const deep = lv > 0.75 ? 4 : 2; let best = -99, at = []; for (const i of F) { const v = ahead3(put3(q, "o", i), "x", deep); if (v > best) { best = v; at = [i]; } else if (v === best) at.push(i); } return pick(at);
  }
  let starts = {};
  async function ttt(c) {
    const F = await frame(c, "ttt", `<div class="g3">${"<button></button>".repeat(9)}</div>`), cells = F.all(".g3 button"), youStart = (starts.ttt = !starts.ttt), lv = level("ttt", c.id); let q = { x: [], o: [] }, turn = youStart ? "x" : "o";
    const put = (i, w) => { const was = q[w].length === 3 ? q[w][0] : -1; q = put3(q, w, i); if (was >= 0) { cells[was].innerHTML = ""; cells[was].className = ""; }
      cells[i].innerHTML = c.icon(w === "x" ? "m-x" : "g-o", w === "x" ? "#3fa2e0" : "#f0643f"); cells[i].className = "set"; cells.forEach((el, k) => el.classList.toggle("old", (q.x.length === 3 && q.x[0] === k && w === "o") || (q.o.length === 3 && q.o[0] === k && w === "x"))); }; // (faded: the next one to go)
    const over = () => { const b = board3(q), l = line3(b); if (!l) return false; cells.forEach((el) => el.classList.remove("old")); l.forEach((i) => cells[i].classList.add("win")); F.end(b[l[0]] === "x" ? "you" : "pet"); turn = null; return true; };
    const pet = async () => { turn = "o"; if (Math.random() < 0.35) F.line("think"); await sleep(450 + Math.random() * 600); if (!F.on()) return; put(move3(q, lv), "o"); if (!over()) turn = "x"; };
    cells.forEach((el, i) => (el.onclick = () => { if (turn !== "x" || board3(q)[i] || !F.on()) return; c.touch(); put(i, "x"); if (!over()) pet(); }));
    F.say("Three each: your oldest one vanishes."); if (!youStart) pet();
  }

  // ---------------------------------------------------------------- four in a row
  const W = 7, H = 6, at4 = (b, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : b[y * W + x]);
  function win4(b) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = at4(b, x, y); if (!v) continue; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = [0, 1, 2, 3].map((k) => [x + dx * k, y + dy * k]); if (l.every(([p, q]) => at4(b, p, q) === v)) return l.map(([p, q]) => q * W + p); } } return null; }
  const drop = (b, x) => { for (let y = H - 1; y >= 0; y--) if (!b[y * W + x]) return y * W + x; return -1; };
  const WINDOWS = (() => { const o = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const ex = x + dx * 3, ey = y + dy * 3; if (ex < W && ey >= 0 && ey < H) o.push([0, 1, 2, 3].map((k) => (y + dy * k) * W + x + dx * k)); } return o; })();
  const rate = (b) => { let s = 0; for (const w of WINDOWS) { let o = 0, x = 0; for (const i of w) b[i] === "o" ? o++ : b[i] === "x" && x++; if (o && !x) s += o === 4 ? 1e6 : o === 3 ? 12 : o === 2 ? 3 : 0; if (x && !o) s -= x === 4 ? 1e6 : x === 3 ? 12 : x === 2 ? 3 : 0; } for (let y = 0; y < H; y++) { const v = b[y * W + 3]; s += v === "o" ? 3 : v === "x" ? -3 : 0; } return s; };
  function look(b, d, a, z, who) {
    const s = rate(b); if (Math.abs(s) > 5e5) return s > 0 ? s + d : s - d; if (!d) return s;
    let any = false, best = who === "o" ? -Infinity : Infinity;
    for (const x of [3, 2, 4, 1, 5, 0, 6]) { const i = drop(b, x); if (i < 0) continue; any = true; b[i] = who; const v = look(b, d - 1, a, z, who === "o" ? "x" : "o"); b[i] = null; if (who === "o") { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); z = Math.min(z, v); } if (a >= z) break; }
    return any ? best : 0;
  }
  function move4(b, lv) {
    const X = [0, 1, 2, 3, 4, 5, 6].filter((x) => drop(b, x) >= 0), wins = (w) => X.filter((x) => { const i = drop(b, x); b[i] = w; const y = win4(b); b[i] = null; return y; }), mine = wins("o"), yours = wins("x");
    if (mine.length && Math.random() < 0.7 + lv * 0.3) return pick(mine);
    if (yours.length && Math.random() < 0.55 + lv * 0.45) return pick(yours);
    const deep = lv > 0.8 ? 4 : lv > 0.5 ? 2 : 1; let best = -Infinity, at = 3; for (const x of X) { const i = drop(b, x); b[i] = "o"; const v = clamp(look(b, deep, -Infinity, Infinity, "x"), -90, 90) + (Math.random() - 0.5) * (1 - lv) * 70; b[i] = null; if (v > best) { best = v; at = x; } } return at;
  }
  async function four(c) {
    const F = await frame(c, "four", `<div class="g4">${Array.from({ length: W * H }, (_, i) => `<button data-x="${i % W}"><i></i></button>`).join("")}</div>`), b = Array(W * H).fill(null), cells = F.all(".g4 button"), youStart = (starts.four = !starts.four); let turn = youStart ? "x" : "o";
    const put = (i, w) => { b[i] = w; const d = cells[i].firstChild; d.className = w; d.style.setProperty("--fall", Math.floor(i / W) + 1); };
    const over = () => { const l = win4(b); if (!l && !b.every(Boolean)) return false; if (l) { l.forEach((i) => cells[i].classList.add("win")); F.end(b[l[0]] === "x" ? "you" : "pet"); } else F.end("draw"); turn = null; return true; };
    const pet = async () => { turn = "o"; if (Math.random() < 0.4) F.line("think"); await sleep(550 + Math.random() * 500); if (!F.on()) return; put(drop(b, move4(b, level("four", c.id))), "o"); if (!over()) turn = "x"; };
    cells.forEach((el) => (el.onclick = () => { const i = drop(b, +el.dataset.x); if (turn !== "x" || i < 0 || !F.on()) return; c.touch(); put(i, "x"); if (!over()) pet(); }));
    if (youStart) F.say("Pick a column. Four in a row wins."); else { F.say("I'll start."); pet(); }
  }

  // ---------------------------------------------------------------- memory: eight pairs of friends
  async function pairs(c) {
    const ids = shuffle(Object.keys(window.PETS).slice()).slice(0, 8), deck = shuffle([...ids, ...ids]), face = Object.fromEntries(ids.map((i) => [i, window.PixelPet.render(i, { mode: "front", phase: 0, tail: 0, eyes: "open", hat: "", wear: "", flip: false }).toDataURL()]));
    const F = await frame(c, "pairs", `<div class="gmem">${"<button></button>".repeat(16)}</div>`), cells = F.all(".gmem button"), done = Array(16).fill(false), known = new Map(), sk = level("pairs", c.id); let turn = "you", open_ = [], pts = { you: 0, pet: 0 }, lock = false;
    const flip = (i, up) => { cells[i].classList.toggle("up", up); cells[i].innerHTML = up ? `<img alt="" src="${face[deck[i]]}">` : ""; };
    const seen = (i) => { if (Math.random() < 0.2 + sk * 0.75) known.set(i, deck[i]); if (known.size > 3 + sk * 8) known.delete(known.keys().next().value); }; // (it can't remember everything)
    const tell = (t) => F.say(`${t} ${pts.you}–${pts.pet}`);
    async function two(i, j, who) { // both are face up: a pair?
      await sleep(who === "pet" ? 650 : 750); if (!F.on()) return null;
      if (deck[i] === deck[j]) { done[i] = done[j] = true; known.delete(i); known.delete(j); cells[i].classList.add(who); cells[j].classList.add(who); pts[who]++; tell(who === "you" ? line(c, "nice") : "A pair!"); return true; }
      flip(i, false); flip(j, false); return false;
    }
    async function petTurn() {
      while (F.on() && turn === "pet" && !done.every(Boolean)) {
        await sleep(600); if (!F.on()) return; const free = done.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0), K = [...known].filter(([i]) => !done[i]);
        let a = null, b = null; for (const [i, v] of K) { const m = K.find(([j, w]) => j !== i && w === v); if (m && Math.random() < 0.6 + sk * 0.4) { a = i; b = m[0]; break; } }
        if (a == null) { const fresh = free.filter((i) => !known.has(i)); a = pick(fresh.length ? fresh : free); }
        flip(a, true); await sleep(520); if (!F.on()) return;
        if (b == null) { const m = K.find(([j, v]) => j !== a && v === deck[a]); b = m ? m[0] : pick(free.filter((i) => i !== a && !known.has(i))) ?? pick(free.filter((i) => i !== a)); }
        flip(b, true); seen(a); seen(b); if (!(await two(a, b, "pet"))) { turn = "you"; if (F.on()) tell("Your turn."); }
      }
      finish();
    }
    function finish() { if (!F.on() || !done.every(Boolean) || !turn) return; turn = null; F.end(pts.you === pts.pet ? "draw" : pts.you > pts.pet ? "you" : "pet"); }
    cells.forEach((el, i) => (el.onclick = async () => {
      if (turn !== "you" || lock || done[i] || open_.includes(i) || !F.on()) return; c.touch(); flip(i, true); open_.push(i); if (open_.length < 2) return;
      lock = true; const [p, q] = open_; open_ = []; const hit = await two(p, q, "you"); seen(p); seen(q); if (done[p]) { known.delete(p); known.delete(q); } lock = false; if (hit === null) return;
      if (done.every(Boolean)) return finish(); if (!hit) { turn = "pet"; tell(line(c, "think")); petTurn(); }
    }));
    F.say("Find the pairs. You start.");
  }

  // ---------------------------------------------------------------- shared by the two that move
  const BLUE = "#3fa2e0", RED = "#f0643f", TAU = Math.PI * 2, gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  // a sharp canvas that knows where your mouse is, even while the bubble isn't focused
  function board(F, c, w, h) {
    const cv = F.$("canvas"), g = cv.getContext("2d"), k = Math.max(2, Math.ceil(window.devicePixelRatio || 1)); cv.width = w * k; cv.height = h * k; cv.style.width = w + "px"; cv.style.height = h + "px";
    const m = { x: w / 2, y: h * 0.8, down: false, seen: false }, bits = [], css = (v, d) => getComputedStyle(cv).getPropertyValue(v).trim() || d;
    (async () => { while (F.on()) { const q = await c.cursor(); if (q) { const r = cv.getBoundingClientRect(); m.x = ((q.x - r.left) / r.width) * w; m.y = ((q.y - r.top) / r.height) * h; m.down = !!q.down; m.seen = true; m.over = m.x > -4 && m.y > -4 && m.x < w + 4 && m.y < h + 4; } await sleep(8); } })();
    const B = { cv, g, m, css, w, h,
      burst: (x, y, col, n = 12, v = 120) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random() * 0.7); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: 0.35 + Math.random() * 0.35, col, r: 1.5 + Math.random() * 2 }); } },
      bits: (dt) => { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.95; b.vy *= 0.95; g.globalAlpha = 1 - b.t / b.l; g.fillStyle = b.col; g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); } g.globalAlpha = 1; },
      disc: (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); },
      run: (tick) => { let last = performance.now(); const loop = () => { if (!F.on()) return; const now = performance.now(), dt = Math.min(0.04, (now - last) / 1000); last = now; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); tick(dt, now); setTimeout(loop, 11); }; loop(); } };
    return B;
  }

  // ---------------------------------------------------------------- air hockey: your mallet is your mouse. First to five
  const HK = { W: 242, H: 232, R: 9, M: 16, G: 52, GOAL: 5 };
  const newHockey = () => ({ p: { x: HK.W / 2, y: HK.H / 2 + 34, vx: 0, vy: 0 }, you: { x: HK.W / 2, y: HK.H - 34, vx: 0, vy: 0 }, pet: { x: HK.W / 2, y: 34, vx: 0, vy: 0 }, hit: 0 });
  // one step. to = where each mallet wants to be, cap = how fast it can get there. Says who scored, if anyone
  function stepHockey(s, dt, to, cap) {
    const { W: w, H: h, R, M, G } = HK, p = s.p; s.hit = 0;
    for (let n = 0; n < 4; n++) {
      const d = dt / 4;
      for (const k of ["you", "pet"]) { const m = s[k], tx = clamp(to[k].x, M, w - M), ty = k === "you" ? clamp(to[k].y, h / 2 + M * 0.6, h - M) : clamp(to[k].y, M, h / 2 - M * 0.6), dx = tx - m.x, dy = ty - m.y, l = Math.hypot(dx, dy), q = l ? Math.min(1, (cap[k] * d) / l) : 0; m.vx = (dx * q) / d; m.vy = (dy * q) / d; m.x += dx * q; m.y += dy * q; }
      const f = Math.exp(-0.32 * d); p.vx *= f; p.vy *= f; if (p.y < 40) p.vy += 95 * d; else if (p.y > h - 40) p.vy -= 95 * d; if (p.x < 22) p.vx += 45 * d; else if (p.x > w - 22) p.vx -= 45 * d; p.x += p.vx * d; p.y += p.vy * d; // (the table slopes a little at the edges, so the puck never dies there)
      for (const k of ["you", "pet"]) { const m = s[k], dx = p.x - m.x, dy = p.y - m.y, l = Math.hypot(dx, dy) || 0.01; if (l >= R + M) continue; const nx = dx / l, ny = dy / l; p.x = m.x + nx * (R + M); p.y = m.y + ny * (R + M); const mv = Math.hypot(m.vx, m.vy), mk = mv > 620 ? 620 / mv : 1, rel = (p.vx - m.vx * mk) * nx + (p.vy - m.vy * mk) * ny; if (rel < 0) { p.vx -= 1.8 * rel * nx; p.vy -= 1.8 * rel * ny; s.hit = Math.max(s.hit, -rel); } }
      const v = Math.hypot(p.vx, p.vy); if (v > 540) { p.vx *= 540 / v; p.vy *= 540 / v; }
      if (p.x < R) { p.x = R; p.vx = Math.abs(p.vx) * 0.93; } if (p.x > w - R) { p.x = w - R; p.vx = -Math.abs(p.vx) * 0.93; }
      const open = Math.abs(p.x - w / 2) < G - 3;
      if (p.y < R) { if (open) { if (p.y < -R) return "you"; } else { p.y = R; p.vy = Math.abs(p.vy) * 0.93; } }
      if (p.y > h - R) { if (open) { if (p.y > h + R) return "pet"; } else { p.y = h - R; p.vy = -Math.abs(p.vy) * 0.93; } }
    }
    return null;
  }
  // how the pet plays: gets in front of what's coming, and swings when the puck is sitting on its side.
  // Lower levels are slower, look less often and guess the angle worse
  function mindHockey(lv) {
    let wait = 0, to = { x: HK.W / 2, y: 34 }, swing = false, slip = 0, was = 0; // (slip: how badly it misreads this shot)
    return { cap: () => (swing ? 1.25 : 1) * (120 + lv * 230), to: (s, dt) => {
      const { W: w, H: h, R } = HK, p = s.p, m = s.pet; wait -= dt; if (wait > 0) return to; wait = 0.05 + (1 - lv) * 0.13 * (0.6 + Math.random() * 0.8); swing = false;
      if (p.y < 38 && Math.hypot(p.vx, p.vy) < 230) to = { x: p.x + (p.x > w / 2 ? -1 : 1) * 50, y: 22 }; // (in the corner: give it room to slide out)
      else if (p.y < h / 2 + 4 && (Math.hypot(p.vx, p.vy) < 190 || p.y < m.y + 6 || p.vy > 0)) {
        if (m.y < p.y - 9) { swing = true; const l = Math.max(12, p.y - m.y), aim = (w / 2 + gauss() * 70 - p.x) / (h - p.y), side = clamp(aim, -0.6, 0.6) * 15; to = { x: p.x - side + gauss() * (1 - lv) * 12, y: p.y + Math.min(22, l) }; } // (hit it from the far side of where it should go)
        else to = { x: p.x + (p.x > w / 2 ? -1 : 1) * (Math.abs(p.x - m.x) < 24 ? 30 : 8), y: Math.max(18, p.y - 34) }; // (get behind it first)
      } else if (p.vy < -40) { // coming: where will it cross?
        if (was >= 0) slip = gauss() * (20 + (1 - lv) * 44); let x = p.x + (p.vx * (p.y - 40)) / -p.vy; const a = R, b = w - R; for (let i = 0; i < 6 && (x < a || x > b); i++) x = x < a ? 2 * a - x : 2 * b - x; to = { x: clamp(x + slip * Math.min(1.3, Math.hypot(p.vx, p.vy) / 330), w / 2 - 62, w / 2 + 62), y: 36 };
      } else to = { x: w / 2 + (p.x - w / 2) * 0.35, y: 36 };
      was = p.vy; return to;
    } };
  }
  async function hockey(c) {
    const F = await frame(c, "hockey", `<div class="gcv ice"><canvas></canvas></div>`), { W: w, H: h, R, M, G, GOAL } = HK, B = board(F, c, w, h), g = B.g, mind = mindHockey(level("hockey", c.id)), face = window.PixelPet.render(c.id, { mode: "front", phase: 1, tail: 0, eyes: "open", hat: "", wear: "", flip: false }), glad = window.PixelPet.render(c.id, { mode: "front", phase: 1, tail: 0, eyes: "happy", hat: "", wear: "", flip: false });
    let s = newHockey(), you = 0, pet = 0, st = "play", trail = [], shake = 0, still = 0, flash = null, talk = 0; F.goal(GOAL, 0, 0); F.say("Your mouse is the blue one.");
    B.cv.peek = () => ({ s, you, pet, st }); // (for dev checks)
    const scored = async (who) => { st = "over"; who === "you" ? you++ : pet++; F.goal(GOAL, you, pet); shake = 1; flash = { who, t: 0 }; B.burst(s.p.x, who === "you" ? 6 : h - 6, who === "you" ? BLUE : RED, 26, 210); F.face(who === "you" ? "surprised" : "happy"); F.say(who === "you" ? line(c, "nice") : pick(["Goal!", "In it goes!", "Mine!", "Did you blink?"])); c.touch();
      await sleep(900); if (!F.on()) return; if (you >= GOAL || pet >= GOAL) return F.end(you > pet ? "you" : "pet"); s.p = { x: w / 2, y: h / 2 + (who === "you" ? -34 : 34), vx: 0, vy: 0 }; trail = []; still = 0; st = "play"; F.face("open"); };
    B.run((dt, now) => {
      const m = B.m, to = { you: m.seen ? { x: m.x, y: m.y } : { x: s.you.x, y: s.you.y }, pet: mind.to(s, dt) };
      if (st === "play") {
        const r = stepHockey(s, dt, to, { you: 1500, pet: mind.cap() }), v = Math.hypot(s.p.vx, s.p.vy); trail.push([s.p.x, s.p.y]); if (trail.length > 9) trail.shift();
        if (s.hit > 60) { B.burst((s.p.x), s.p.y, B.css("--ink", "#333"), s.hit > 330 ? 7 : 3, 90); shake = Math.max(shake, s.hit > 420 ? 0.4 : 0); if (now - talk > 4000) { talk = now; c.touch(); } }
        still = v < 14 && Math.abs(s.p.y - h / 2) < 3 ? still + dt : s.p.y < h / 2 && v < 10 ? still + dt * 0.5 : 0; if (still > 1.6) { s.p.vy = 60; still = 0; } // (never stuck)
        if (r) scored(r);
      } else { s.you.x += (clamp(to.you.x, M, w - M) - s.you.x) * 0.4; s.you.y += (clamp(to.you.y, h / 2 + M, h - M) - s.you.y) * 0.4; s.pet.x += (w / 2 - s.pet.x) * 0.08; s.pet.y += (36 - s.pet.y) * 0.08; }
      shake = Math.max(0, shake - dt * 3.4); g.save(); if (shake) g.translate(Math.sin(now / 18) * 3 * shake, Math.cos(now / 23) * 3 * shake);
      const edge = B.css("--edge", "#ccc"); g.strokeStyle = edge; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 27, 0, TAU); g.stroke();
      for (const [y, col] of [[0, RED], [h, BLUE]]) { g.globalAlpha = 0.16; g.fillStyle = col; g.beginPath(); g.arc(w / 2, y, G + 9, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillRect(w / 2 - G, y ? h - 4 : 0, G * 2, 4); }
      if (flash) { flash.t += dt; const a = 0.3 * (1 - flash.t / 0.5); if (a <= 0) flash = null; else { g.globalAlpha = a; g.fillStyle = flash.who === "you" ? BLUE : RED; g.fillRect(0, 0, w, h); g.globalAlpha = 1; } }
      if (st === "play") { trail.forEach(([x, y], i) => { g.globalAlpha = i * 0.022; B.disc(x, y, R * (0.4 + i * 0.06), B.css("--ink", "#333")); }); g.globalAlpha = 1; B.disc(s.p.x, s.p.y, R, B.css("--ink", "#333")); g.globalAlpha = 0.25; B.disc(s.p.x, s.p.y, R * 0.5, B.css("--card", "#fff")); g.globalAlpha = 1; }
      for (const [q, col, dk] of [[s.pet, RED, "#c9472a"], [s.you, BLUE, "#2b7fb8"]]) { B.disc(q.x, q.y + 2, M, "rgba(0,0,0,.16)"); B.disc(q.x, q.y, M, dk); B.disc(q.x, q.y, M - 2.4, col); }
      g.imageSmoothingEnabled = false; g.save(); g.beginPath(); g.arc(s.pet.x, s.pet.y, M - 2.4, 0, TAU); g.clip(); const f = F.mood === "happy" ? glad : face; g.drawImage(f, 0, 0, f.width, f.height, s.pet.x - 20, s.pet.y - 15, 40, 40); g.restore();
      B.disc(s.you.x, s.you.y, 6, "rgba(255,255,255,.9)"); B.bits(dt); g.restore();
    });
  }

  // ---------------------------------------------------------------- mini golf: pull back and let go. First ball in wins the hole
  const GF = { W: 242, H: 210, R: 5, CUP: 8.5, MAX: 430, WIN: 3 };
  const COURSES = [
    { tee: [36, 176], cup: [204, 36], wall: [[66, 98, 112, 12]] }, { tee: [36, 176], cup: [36, 36], wall: [[0, 98, 150, 12]] }, { tee: [36, 182], cup: [206, 30], wall: [[0, 130, 160, 12], [82, 66, 160, 12]] },
    { tee: [121, 184], cup: [121, 28], water: [[78, 82, 86, 44]] }, { tee: [36, 176], cup: [204, 40], wall: [[164, 82, 78, 12]], sand: [[92, 56, 62, 92]] }, { tee: [121, 186], cup: [121, 28], bump: [[78, 106, 14], [121, 74, 14], [164, 106, 14]] },
    { tee: [36, 176], cup: [206, 36], wall: [[115, 0, 12, 78], [115, 126, 12, 84]] }, { tee: [36, 180], cup: [206, 180], wall: [[115, 74, 12, 136]], water: [[92, 0, 58, 24]] }, { tee: [121, 186], cup: [121, 56], wall: [[78, 28, 12, 66], [152, 28, 12, 66]], sand: [[92, 106, 58, 24]] },
    { tee: [36, 180], cup: [206, 32], bump: [[88, 62, 13], [154, 146, 13], [121, 104, 15]] }, { tee: [36, 104], cup: [206, 104], water: [[88, 0, 66, 72], [88, 136, 66, 74]] }, { tee: [36, 180], cup: [204, 176], wall: [[78, 86, 12, 124], [152, 0, 12, 124]] },
  ];
  function newCourse(k, fx, fy) { // (turned round at random, so there are four of each)
    const { W: w, H: h } = GF, C = COURSES[k], pt = ([x, y]) => [fx ? w - x : x, fy ? h - y : y], rc = ([x, y, a, b]) => [fx ? w - x - a : x, fy ? h - y - b : y, a, b], L = (l, f) => (l || []).map(f);
    return { tee: pt(C.tee), cup: pt(C.cup), wall: L(C.wall, rc), sand: L(C.sand, rc), water: L(C.water, rc), bump: L(C.bump, ([x, y, r]) => [...pt([x, y]), r]) };
  }
  const inside = (l, x, y) => l.some(([a, b, w, h]) => x > a && y > b && x < a + w && y < b + h);
  // roll one ball for a moment. Says "in", "wet", "still" or nothing yet
  function roll(b, K, dt, hits) {
    const { W: w, H: h, R, CUP } = GF;
    for (let n = 0; n < 2; n++) {
      const d = dt / 2; let v = Math.hypot(b.vx, b.vy); const f = Math.exp(-(inside(K.sand, b.x, b.y) ? 5.2 : 1.05) * d) * Math.max(0, 1 - (13 * d) / Math.max(v, 0.01)); b.vx *= f; b.vy *= f; b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.8; hits && hits.push(v); } if (b.x > w - R) { b.x = w - R; b.vx = -Math.abs(b.vx) * 0.8; hits && hits.push(v); } if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * 0.8; hits && hits.push(v); } if (b.y > h - R) { b.y = h - R; b.vy = -Math.abs(b.vy) * 0.8; hits && hits.push(v); }
      for (const [a, c, ww, hh] of K.wall) { const qx = clamp(b.x, a, a + ww), qy = clamp(b.y, c, c + hh); let dx = b.x - qx, dy = b.y - qy, l = Math.hypot(dx, dy); if (l >= R) continue; if (!l) { dy = b.y < c + hh / 2 ? -1 : 1; l = 1; b.y = dy < 0 ? c : c + hh; } const nx = dx / l, ny = dy / l; b.x = qx + nx * R; b.y = qy + ny * R; const r = b.vx * nx + b.vy * ny; if (r < 0) { b.vx -= 1.8 * r * nx; b.vy -= 1.8 * r * ny; hits && hits.push(-r); } }
      for (const q of K.bump) { const dx = b.x - q[0], dy = b.y - q[1], l = Math.hypot(dx, dy) || 0.01; if (l >= q[2] + R) continue; const nx = dx / l, ny = dy / l; b.x = q[0] + nx * (q[2] + R); b.y = q[1] + ny * (q[2] + R); const r = b.vx * nx + b.vy * ny; if (r < 0) { b.vx -= 2.15 * r * nx; b.vy -= 2.15 * r * ny; hits && hits.push(-r, q); } }
      v = Math.hypot(b.vx, b.vy); const dx = K.cup[0] - b.x, dy = K.cup[1] - b.y, l = Math.hypot(dx, dy); if (l < CUP && v < 300) return "in"; if (l < CUP + 6 && v < 130) { b.vx += (dx / l) * 260 * d; b.vy += (dy / l) * 260 * d; }
      if (inside(K.water, b.x, b.y)) return "wet"; if (v < 7 && l > CUP + 6) { b.vx = b.vy = 0; return "still"; }
    }
    return null;
  }
  // how far from the cup every spot is, going round things (so the pet knows which way is closer)
  function far(K) {
    const Q = 8, nx = Math.ceil(GF.W / Q), ny = Math.ceil(GF.H / Q), D = new Float32Array(nx * ny).fill(999), bad = (x, y) => { const a = (x + 0.5) * Q, b = (y + 0.5) * Q; return K.wall.some(([p, q, w, h]) => a > p - 4 && b > q - 4 && a < p + w + 4 && b < q + h + 4) || inside(K.water, a, b) || K.bump.some(([p, q, r]) => Math.hypot(a - p, b - q) < r + 3); };
    const at = (x, y) => D[clamp(Math.floor(y / Q), 0, ny - 1) * nx + clamp(Math.floor(x / Q), 0, nx - 1)], q = [[Math.floor(K.cup[0] / Q), Math.floor(K.cup[1] / Q)]]; D[q[0][1] * nx + q[0][0]] = 0;
    while (q.length) { const [x, y] = q.shift(), d = D[y * nx + x]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + a, Y = y + b, z = d + (a && b ? 1.414 : 1); if (X < 0 || Y < 0 || X >= nx || Y >= ny || D[Y * nx + X] <= z || bad(X, Y)) continue; D[Y * nx + X] = z; q.push([X, Y]); } }
    return (x, y) => at(x, y) * Q;
  }
  const shoot = (b, a, p) => ({ x: b.x, y: b.y, vx: Math.cos(a) * p * GF.MAX, vy: Math.sin(a) * p * GF.MAX });
  function rollOut(b, K) { for (let i = 0; i < 420; i++) { const r = roll(b, K, 1 / 60); if (r) return r; } return "still"; }
  // it tries shots in its head, likes the best one, and then its hand isn't perfectly steady
  function putt(b, K, D, lv) {
    let best = null, top = Infinity; const n = lv > 0.6 ? 48 : 30;
    for (let i = 0; i < n; i++) for (const p of [0.14, 0.24, 0.36, 0.5, 0.68, 0.9]) { const a = (i / n) * TAU + Math.random() * 0.06, t = shoot(b, a, p), r = rollOut(t, K), v = r === "in" ? p * 6 - 60 : r === "wet" ? 900 : D(t.x, t.y); if (v < top) { top = v; best = { a, p }; } }
    best.a += gauss() * (0.012 + (1 - lv) * 0.13); best.p = clamp(best.p * (1 + gauss() * (0.02 + (1 - lv) * 0.16)), 0.05, 1); return best;
  }
  async function golf(c) {
    const F = await frame(c, "golf", `<div class="gcv"><canvas></canvas></div>`), { W: w, H: h, R, CUP, WIN } = GF, B = board(F, c, w, h), g = B.g, lv = level("golf", c.id), order = shuffle(COURSES.map((_, i) => i)); let you = 0, pet = 0, hole = 0, K, D, balls, turn, st = "wait", aim = null, was = false, plan = null, rolling = null, sunk = null, bump = new Map(), shots = 0; F.goal(WIN, 0, 0);
    const setUp = () => { K = newCourse(order[hole % order.length], Math.random() < 0.5, Math.random() < 0.5); D = far(K); const side = (d) => ({ x: clamp(K.tee[0] + d, 8, w - 8), y: K.tee[1], vx: 0, vy: 0 }); balls = { you: side(-8), pet: side(8) }; for (const b of Object.values(balls)) b.ok = [b.x, b.y]; sunk = null; hole++; turn = (starts.golf = !starts.golf) ? "you" : "pet"; next(); };
    const next = () => { st = "aim"; aim = null; F.face("open"); if (turn === "you") F.say(shots < 2 ? "Pull back anywhere, then let go." : pick(["Your shot.", "Your turn.", "Go on."])); else { if (Math.random() < 0.5) F.line("think"); petShot(); } };
    const petShot = async () => { const me = hole, b = balls.pet; st = "think"; F.face("focus"); await sleep(420); if (!F.on() || me !== hole) return; const s = putt(b, K, D, lv); plan = { ...s, t: 0 }; await sleep(620); if (!F.on() || me !== hole) return; plan = null; go("pet", s.a, s.p); };
    const go = (who, a, p) => { const b = balls[who]; b.ok = [b.x, b.y]; const o = balls[who === "you" ? "pet" : "you"]; o.ok = [o.x, o.y]; Object.assign(b, shoot(b, a, p)); st = "roll"; rolling = who; shots++; c.touch(); };
    const done = async (who) => { st = "over"; who === "you" ? you++ : pet++; F.goal(WIN, you, pet); B.burst(K.cup[0], K.cup[1], who === "you" ? BLUE : RED, 24, 150); F.face(who === "you" ? "surprised" : "happy"); F.say(who === "you" ? line(c, "nice") : pick(["In the hole!", "Plonk.", "And that's how it's done.", "Got it!"])); await sleep(1300); if (!F.on()) return; you >= WIN || pet >= WIN ? F.end(you > pet ? "you" : "pet") : setUp(); };
    B.cv.peek = () => ({ balls, K, st, turn, you, pet }); setUp();
    B.run((dt, now) => {
      const m = B.m; // press anywhere, pull back, let go
      if (st === "aim" && turn === "you") { if (m.down && !was && m.over) aim = { x: m.x, y: m.y }; if (aim) { const dx = aim.x - m.x, dy = aim.y - m.y, l = Math.hypot(dx, dy); aim.a = Math.atan2(dy, dx); aim.p = clamp((l - 5) / 88, 0, 1); if (!m.down) { const q = aim; aim = null; if (q.p > 0.03) go("you", q.a, q.p); } } } was = m.down;
      if (st === "roll") { let busy = false; const { you: a, pet: b } = balls;
        for (const who of ["you", "pet"]) { const q = balls[who], hits = []; if (!q.vx && !q.vy) continue; const r = roll(q, K, dt, hits); hits.forEach((x) => { if (Array.isArray(x)) { bump.set(x, 1); B.burst(q.x, q.y, "#ffd23f", 5, 80); } });
          if (r === "in") { sunk = { who, t: 0 }; q.vx = q.vy = 0; done(who); return; } if (r === "wet") { B.burst(q.x, q.y, "#a9defa", 16, 100); q.vx = q.vy = 0; q.x = q.ok[0]; q.y = q.ok[1]; if (who === rolling) F.say(who === "you" ? pick(["Splash. Back you go.", "Right in the water!"]) : pick(["Blub.", "I meant to do that."])); } else if (!r) busy = true; }
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 0.01; if (l < R * 2) { const nx = dx / l, ny = dy / l, o = (R * 2 - l) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; const r = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (r < 0) { a.vx += r * nx * 0.95; a.vy += r * ny * 0.95; b.vx -= r * nx * 0.95; b.vy -= r * ny * 0.95; busy = true; } }
        if (!busy) { turn = rolling === "you" ? "pet" : "you"; st = "wait"; setTimeout(() => F.on() && st === "wait" && next(), 260); } }
      // ---- the green
      const dark = B.css("--dark", "") === "1", rr = (x, y, a, b, r) => { g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); };
      g.fillStyle = dark ? "#3c6b4a" : "#a8d88a"; g.fillRect(0, 0, w, h); g.fillStyle = dark ? "#427452" : "#b3df97"; for (let x = 0; x < w; x += 44) g.fillRect(x, 0, 22, h);
      g.fillStyle = dark ? "#bfa66a" : "#f0dca2"; K.sand.forEach((q) => rr(...q, 14)); g.fillStyle = dark ? "#c9b27a" : "#f7e8bb"; K.sand.forEach(([x, y, a, b]) => { for (let i = 0; i < 12; i++) g.fillRect(x + 8 + ((i * 37) % Math.max(1, a - 16)), y + 8 + ((i * 53) % Math.max(1, b - 16)), 2, 2); });
      K.water.forEach(([x, y, a, b]) => { g.fillStyle = dark ? "#2f7fae" : "#74c3ee"; rr(x, y, a, b, 12); g.fillStyle = "rgba(255,255,255,.45)"; for (let i = 0; i < 4; i++) { const t = now / 900 + i * 1.7; g.fillRect(x + 10 + ((i * 29) % Math.max(1, a - 30)) + Math.sin(t) * 3, y + 9 + ((i * 17) % Math.max(1, b - 16)), 11, 2); } });
      const [cx, cy] = K.cup; B.disc(cx, cy, CUP + 1.5, dark ? "#335c40" : "#8fc272"); B.disc(cx, cy, CUP - 0.5, "#23302a");
      K.wall.forEach(([x, y, a, b]) => { g.fillStyle = "rgba(0,0,0,.17)"; rr(x + 1, y + 4, a, b, 4); g.fillStyle = "#94623c"; rr(x, y, a, b, 4); g.fillStyle = "#b98355"; rr(x, y, a, Math.max(4, b - 4), 4); });
      K.bump.forEach((q) => { const k = bump.get(q) || 0; bump.set(q, Math.max(0, k - dt * 5)); B.disc(q[0] + 1, q[1] + 3, q[2], "rgba(0,0,0,.17)"); B.disc(q[0], q[1], q[2] + k * 2.5, "#e8a91f"); B.disc(q[0], q[1], q[2] - 4 + k * 2, "#ffd860"); });
      const show = aim || plan, who = aim ? "you" : "pet"; if (show) { const b = balls[who], p = plan ? plan.p * Math.min(1, (plan.t += dt) / 0.4) : aim.p, a = show.a || 0, n = Math.ceil(p * 9); for (let i = 1; i <= n; i++) { g.globalAlpha = 0.95 - i * 0.07; B.disc(b.x + Math.cos(a) * (7 + i * 8.5), b.y + Math.sin(a) * (7 + i * 8.5), 2.6 - i * 0.12, "#ffffff"); } g.globalAlpha = 1; }
      if (st === "aim" && turn === "you" && !aim) { const b = balls.you, t = (now / 1100) % 1; g.globalAlpha = 1 - t; g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, R + 2 + t * 9, 0, TAU); g.stroke(); g.globalAlpha = 1; }
      for (const [k, col] of [["pet", RED], ["you", BLUE]]) { const b = balls[k]; let r = R, x = b.x, y = b.y; if (sunk && sunk.who === k) { sunk.t += dt; const q = Math.min(1, sunk.t / 0.22); x += (cx - x) * q; y += (cy - y) * q; r = R * (1 - q); if (r <= 0) continue; } B.disc(x + 1, y + 2, r, "rgba(0,0,0,.2)"); B.disc(x, y, r + 0.8, "#ffffff"); B.disc(x, y, Math.max(0, r - 0.7), col); }
      const fy = cy - 27, near = Math.min(...Object.values(balls).map((b) => Math.hypot(b.x - cx, b.y - cy))) < 24; g.globalAlpha = near ? 0.35 : 1; g.fillStyle = "#f6f1e6"; g.fillRect(cx - 1, fy, 2, 27); g.fillStyle = "#ff5c6c"; g.beginPath(); g.moveTo(cx + 1, fy); g.lineTo(cx + 15, fy + 5 + Math.sin(now / 260) * 1.2); g.lineTo(cx + 1, fy + 10); g.fill(); g.globalAlpha = 1; B.bits(dt);
    });
  }

  // ---------------------------------------------------------------- dots and boxes: close a box, it's yours, go again
  const BX = 4; // edges: across first (BX+1 rows of BX), then down (BX rows of BX+1)
  const ACR = BX * (BX + 1), EDGES = ACR * 2, sides = (b) => { const x = b % BX, y = (b / BX) | 0, d = ACR + y * (BX + 1) + x; return [y * BX + x, (y + 1) * BX + x, d, d + 1]; }, BOXES = Array.from({ length: BX * BX }, (_, i) => sides(i)), touch = Array.from({ length: EDGES }, (_, e) => BOXES.map((s, i) => (s.includes(e) ? i : -1)).filter((i) => i >= 0));
  const left = (E, b) => BOXES[b].filter((e) => !E[e]).length, closes = (E, e) => touch[e].filter((b) => left(E, b) === 1).length;
  function gift(E, e) { const Z = E.slice(); Z[e] = 1; let n = 0; for (;;) { const k = Z.findIndex((v, i) => !v && closes(Z, i)); if (k < 0) return n; n += closes(Z, k); Z[k] = 1; } } // what the other one could take after this
  function moveBox(E, lv) {
    const F = E.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0), take = F.filter((e) => closes(E, e)); if (take.length && Math.random() < 0.8 + lv * 0.2) return pick(take);
    const safe = F.filter((e) => !touch[e].some((b) => left(E, b) === 2)); if (safe.length && Math.random() < 0.45 + lv * 0.55) return pick(safe);
    if (Math.random() > 0.3 + lv) return pick(F); let best = 99, at = []; for (const e of F) { const n = gift(E, e); if (n < best) { best = n; at = [e]; } else if (n === best) at.push(e); } return pick(at);
  }
  async function dots(c) {
    const Z = 49, P = 14, F = await frame(c, "dots", `<div class="gdots">${BOXES.map((_, i) => `<i style="left:${P + (i % BX) * Z + 5}px;top:${P + ((i / BX) | 0) * Z + 5}px"></i>`).join("")}${Array.from({ length: EDGES }, (_, e) => { const a = e < ACR, k = a ? e : e - ACR, x = a ? k % BX : k % (BX + 1), y = a ? (k / BX) | 0 : (k / (BX + 1)) | 0; return `<button class="${a ? "a" : "d"}" aria-label="line" style="left:${P + x * Z}px;top:${P + y * Z}px"></button>`; }).join("")}${Array.from({ length: (BX + 1) ** 2 }, (_, i) => `<b style="left:${P + (i % (BX + 1)) * Z}px;top:${P + ((i / (BX + 1)) | 0) * Z}px"></b>`).join("")}</div>`);
    const E = Array(EDGES).fill(0), own = Array(BX * BX).fill(null), eb = F.all(".gdots button"), bb = F.all(".gdots i"), lv = level("dots", c.id), n = (w) => own.filter((o) => o === w).length; let turn = (starts.dots = !starts.dots) ? "you" : "pet"; const tell = (t) => F.say(`${t} ${n("you")}–${n("pet")}`);
    const put = (e, w) => { const got = touch[e].filter((b) => left(E, b) === 1); E[e] = 1; F.all(".gdots .last").forEach((x) => x.classList.remove("last")); eb[e].classList.add(w, "last"); got.forEach((b) => { own[b] = w; bb[b].className = w; }); return got.length; };
    const over = () => { if (!own.every(Boolean)) return false; turn = null; const a = n("you"), b = n("pet"); F.end(a === b ? "draw" : a > b ? "you" : "pet"); return true; };
    const pet = async () => { turn = "pet"; let run = 0; for (;;) { await sleep(run ? 330 : 520 + Math.random() * 450); if (!F.on()) return; const k = put(moveBox(E, lv), "pet"); if (over()) return; if (!k) break; run++; F.face("happy"); tell(run > 2 ? pick(["Mine, mine, mine.", "Thank you!", "Oh, lovely."]) : "Mine."); } turn = "you"; tell("Your turn."); F.face("open"); };
    eb.forEach((el, e) => (el.onclick = () => { if (turn !== "you" || E[e] || !F.on()) return; c.touch(); const k = put(e, "you"); if (over()) return; if (k) { F.face("surprised"); tell("Yours! Go again."); } else { F.face("open"); pet(); } }));
    if (turn === "you") F.say("Draw a line. Close a box to win it."); else { F.say("I'll start."); pet(); }
  }

  const PLAY = { hockey, golf, dots, four, ttt, pairs };
  const open = async (g, c) => { c.touch(); try { await PLAY[g](c); } catch (e) { if (e !== LEFT) throw e; } };
  return { home, open, stop: () => run++, LIST, level, learn, SAY, _: { move3, line3, put3, board3, move4, win4, drop, W, H, HK, newHockey, stepHockey, mindHockey, COURSES, GF, newCourse, far, shoot, rollOut, putt, moveBox, closes, touch, BX, EDGES } };
})();
