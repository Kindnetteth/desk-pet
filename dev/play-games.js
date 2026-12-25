// Dev tool: paste into /src/index.html (or fetch + eval). Plays every game to the end, clicks at the wrong moments too,
// and collects anything that breaks. window.__games = { log, bad, done }
(async () => {
  const R = (window.__games = { log: [], bad: [], done: false }), slow = window.setTimeout, nap = (ms) => new Promise((r) => slow(r, ms)), q = (s) => bubbleBody.querySelector(s), all = (s) => [...bubbleBody.querySelectorAll(s)], any = (l) => l[Math.floor(Math.random() * l.length)];
  window.addEventListener("error", (e) => R.bad.push("error " + e.message)); window.addEventListener("unhandledrejection", (e) => R.bad.push("rejection " + (e.reason && e.reason.stack || e.reason)));
  const tot = () => { const [a, b] = [q("[data-you]"), q("[data-pet]")]; return a ? +a.textContent + +b.textContent : NaN; };
  const over = () => !!q(".gend"), fits = (g) => { const b = bubble.getBoundingClientRect(); for (const el of all("*")) { const r = el.getBoundingClientRect(); if (r.width && (r.right > b.right + 1 || r.left < b.left - 1)) { R.bad.push(g + " sticks out: " + el.className); break; } } };
  const quick = (f) => { window.setTimeout = (fn, ms, ...a) => slow(fn, (ms || 0) * f, ...a); };
  const board = { ttt: ".g3 button", four: ".g4 button", dots: ".gdots button", pairs: ".gmem button" };
  async function play(g) {
    const t0 = performance.now(), was = window.Games.LIST[g] && tot(); let n = 0; fits(g);
    while (!over() && performance.now() - t0 < (board[g] ? 40000 : 120000)) {
      if (board[g]) { const c = any(all(board[g])); c && c.click(); n++; if (g === "ttt") { const s = all(".g3 .set").length; if (s > 6) R.bad.push("ttt has " + s + " marks"); } await nap(12); }
      else { const cv = q("canvas"), r = cv && cv.getBoundingClientRect(), P = cv && cv.peek && cv.peek(); if (!P) { await nap(30); continue; }
        const at = (x, y, down) => { Object.assign(demoMouse, { x: r.left + (x * r.width) / 242, y: r.top + (y * r.height) / (g === "golf" ? 210 : 232), down }); };
        if (g === "hockey") { const p = P.s.p; if (![p.x, p.y, p.vx, p.vy].every(Number.isFinite)) { R.bad.push("hockey puck lost"); break; } at(p.x + (Math.random() - 0.5) * 10, p.y > 116 ? p.y - 4 : 200); await nap(16); }
        else if (P.st === "aim" && P.turn === "you") { const G = window.Games._, b = P.balls.you, s = G.putt(b, P.K, G.far(P.K), 0.9), L = 5 + s.p * 88; at(121, 105, false); await nap(40); at(121, 105, true); await nap(60); at(121 - Math.cos(s.a) * L, 105 - Math.sin(s.a) * L, true); await nap(60); at(121 - Math.cos(s.a) * L, 105 - Math.sin(s.a) * L, false); n++; await nap(80); }
        else await nap(30); }
    }
    if (!over()) return R.bad.push(g + " never ended"); await nap(60); fits(g);
    const txt = q(".gend b").textContent, d = tot() - was; if (d !== (/tie/.test(txt) ? 0 : 1)) R.bad.push(`${g} score went up by ${d} after "${txt}"`);
    R.log.push(`${g}: ${txt} ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  }
  quick(0.12);
  const only = window.__only; for (const g of only ? [] : ["ttt", "four", "dots", "pairs"]) for (let k = 0; k < 3; k++) { await window.Games.open(g, gameCtx()); await play(g); }
  quick(1);
  for (const g of ["golf", "hockey"]) { await window.Games.open(g, gameCtx()); await play(g); }
  // leaving halfway, and jumping between games, leaves nothing running behind
  quick(0.12); for (let k = 0; k < 12; k++) { window.Games.open(any(Object.keys(window.Games.LIST)), gameCtx()); await nap(60); } await window.Games.home(gameCtx()); await nap(600); if (all("[data-g]").length !== 6) R.bad.push("the list of games got overwritten"); await hideBubble(); await nap(400); if (bubbleOpen) R.bad.push("a closed game came back");
  window.setTimeout = slow; R.done = true;
})();
