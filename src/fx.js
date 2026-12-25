// Desk Pet: effects. Portals, smoke, bats, magic circles… each is one short entry drawn with
// pixels, so any pet can use any of them and they all match the art.
//
//   Fx.add("name", { ms, w, h, draw(p, t, o) })   t runs 0..1; p.px / p.disc / p.ring / p.line
//   Fx.cue(ctx, { name, x, f, d })                 play one on the stage at a pet's feet
//
// Coordinates are in the characters' own pixels (64 to a pet): 0,0 is between the feet, up is
// minus, a pet's middle is about -26. Canvases exist only while an effect is playing.
window.Fx = (() => {
  const DEF = {}, add = (name, def) => { DEF[name] = def; };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const ease = (t) => 1 - (1 - t) ** 3, bump = (t, a, b) => Math.min(1, t / a, (1 - t) / b);
  function pen(g, ox, oy) {
    const px = (x, y, c, s = 1) => { g.fillStyle = c; g.fillRect(Math.round(x + ox), Math.round(y + oy), s, s); };
    return {
      px,
      disc(x, y, rx, ry, c) { for (let j = -Math.ceil(ry); j <= ry; j++) { const w = Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)) * rx; if (w < 0.5) continue; g.fillStyle = c; g.fillRect(Math.round(x - w + ox), Math.round(y + j + oy), Math.max(1, Math.round(w * 2)), 1); } },
      ring(x, y, rx, ry, c, s = 1, a0 = 0, a1 = 1, gap = 0) { const n = Math.ceil((rx + ry) * 3.4); for (let i = 0; i < n; i++) { const q = i / n; if (q < a0 || q > a1 || (gap && Math.floor(q * gap) % 2)) continue; px(x + Math.cos(q * 6.283) * rx, y + Math.sin(q * 6.283) * ry, c, s); } },
      line(x0, y0, x1, y1, c, s = 1) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, s); },
      stamp(rows, x, y, c, flip) { rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== ".") px(x + (flip ? r.length - 1 - i : i) - r.length / 2, y + j - rows.length / 2, c); })); },
    };
  }

  // ---------------------------------------------------------------- the effects
  const portal = (rim, mid, deep, hot) => ({ ms: 1150, w: 60, h: 76, draw(p, t) {
    const k = t < 0.2 ? ease(t / 0.2) * 1.08 : t > 0.8 ? 1 - ease((t - 0.8) / 0.2) : 1 + Math.sin(t * 40) * 0.015, rx = 19 * k, ry = 30 * (0.35 + 0.65 * k), y = -29;
    if (rx < 1) return;
    p.disc(0, y, rx + 2, ry + 2, rim); p.disc(0, y, rx, ry, mid); p.disc(0, y, rx * 0.8, ry * 0.8, deep);
    for (let a = 0; a < 3; a++) for (let i = 0; i < 26; i++) { const q = i / 26, an = a * 2.094 + q * 3.6 + t * 15; p.px(Math.cos(an) * rx * 0.82 * q, y + Math.sin(an) * ry * 0.82 * q, q > 0.6 ? rim : mid, q > 0.45 ? 2 : 1); }
    p.ring(0, y, rx + 1, ry + 1, hot, 2, (t * 2.1) % 0.8, ((t * 2.1) % 0.8) + 0.2);
    for (let i = 0; i < 9; i++) { const q = (hash(i) + t * 2.4) % 1, an = hash(i + 9) * 6.283; p.px(Math.cos(an) * (rx + 3 + q * 8), y + Math.sin(an) * (ry + 3 + q * 7), q < 0.5 ? hot : rim, q < 0.4 ? 2 : 1); } } });
  add("portal", portal("#46e6d0", "#1c8f9c", "#0d3448", "#eafffb"));
  add("portal-dark", portal("#d65cff", "#7a2bb0", "#260b3f", "#ffe3ff"));
  add("beam", { ms: 760, w: 56, h: 150, draw(p, t) {
    const k = bump(t, 0.16, 0.4), w = 15 * k; if (w < 0.6) return;
    for (let y = -148; y < 0; y += 1) { const f = Math.max(0, (y + 148) / 40), a = Math.min(1, f); if (hash(y) > a) continue; p.disc(0, y, w, 0.6, "#ffe9a8"); p.disc(0, y, w * 0.62, 0.6, "#fffdf2"); }
    p.disc(0, -1, w * 1.6, 3, "#ffd45e"); p.disc(0, -1, w * 1.1, 1.8, "#fffdf2");
    for (let i = 0; i < 16; i++) { const y = -((hash(i) * 120 + t * 170) % 120); p.px((hash(i + 40) - 0.5) * w * 3, y, i % 3 ? "#ffd45e" : "#ffffff", i % 2 + 1); } } });
  const BAT = [["k..k..k", "kkkkkkk", ".kkkkk.", "...k..."], [".......", "..kkk..", "kkkkkkk", "k..k..k"]];
  const bats = (inward) => ({ ms: 800, w: 150, h: 110, draw(p, t) {
    for (let i = 0; i < 13; i++) { const q = inward ? 1 - ease(t) : ease(t), a = hash(i) * 6.283, r = q * (34 + hash(i + 5) * 34), x = Math.cos(a) * r + Math.sin(t * 9 + i) * 3, y = -28 + Math.sin(a) * r * 0.6 - (inward ? 0 : t * 16);
      if ((inward ? 1 - t : t) > 0.86 + hash(i + 2) * 0.12) continue; const f = Math.floor(t * 16 + i) % 2; p.stamp(BAT[f], x, y + 1, "#d43a5c"); p.stamp(BAT[f], x, y, i % 4 ? "#2a1730" : "#4a2450"); } } });
  add("bats", bats(false)); add("bats-in", bats(true));
  add("rune", { ms: 1700, w: 92, h: 84, draw(p, t) {
    const k = ease(Math.min(1, t / 0.25)), out = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1, R = 38 * k; if (hash(Math.floor(t * 40)) > out + 0.25) return;
    const E = (a, r) => [Math.cos(a) * r, Math.sin(a) * r * 0.27 - 2]; p.ring(0, -2, R, R * 0.27, "#ffd23f", 2); p.ring(0, -2, R * 0.78, R * 0.21, "#b98cff", 1);
    for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.2566, [x0, y0] = E(a, R * 0.76), [x1, y1] = E(a + 2.513, R * 0.76); p.line(x0, y0, x1, y1, "#ffe9a8"); }
    for (let i = 0; i < 16; i++) { const q = (hash(i) + t * 1.5) % 1, [x, y] = E(hash(i + 7) * 6.283, R); p.px(x, y - q * 58, q < 0.5 ? "#fff6d8" : i % 2 ? "#ffd23f" : "#b98cff", q < 0.35 ? 2 : 1); } } });
  const aura = (c0, c1, c2) => ({ ms: 1000, w: 80, h: 92, draw(p, t) {
    const k = bump(t, 0.2, 0.15);
    for (let i = 0; i < 30; i++) { const q = (hash(i) + t * 2.6) % 1, s = i % 2 ? 1 : -1, x = s * (15 + hash(i + 3) * 11 - q * 9) , y = -q * (46 + hash(i + 8) * 26) * k; const r = (1 - q) * 4.6 * k; if (r > 0.7) { p.disc(x, y, r, r * 1.7, q > 0.55 ? c2 : c1); if (r > 2.2) p.disc(x, y + 1.5, r * 0.5, r, c0); } }
    for (let i = 0; i < 4; i++) { const q = (t * 3 + i / 4) % 1; p.ring(0, -1, 14 + q * 20, 2 + q * 3, c1, 1, 0, 1, 18); } } });
  add("aura", aura("#fffbe0", "#ffc53d", "#ff7a2f")); add("flame", aura("#ffffff", "#8fe3ff", "#4a7dff"));
  add("burst", { ms: 420, w: 110, h: 104, draw(p, t) {
    const q = ease(t); if (t < 0.45) { p.disc(0, -26, 15 * (1 - t), 15 * (1 - t), "#ffc53d"); p.disc(0, -26, 10 * (1 - t * 1.6), 10 * (1 - t * 1.6), "#ffffff"); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.2, r0 = 12 + q * 28, r1 = r0 + (1 - t) * (i % 2 ? 16 : 9); p.line(Math.cos(a) * r0, -26 + Math.sin(a) * r0, Math.cos(a) * r1, -26 + Math.sin(a) * r1, i % 3 ? "#fff3c4" : "#ff7a2f", 2); } } });
  add("hit", { ms: 340, w: 110, h: 100, draw(p, t) { const q = ease(t), x = 19, y = -30; if (t < 0.4) p.disc(x, y, 6 * (1 - t), 6 * (1 - t), "#ffffff"); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.3, r0 = 5 + q * 11, r1 = r0 + (1 - t) * 8; p.line(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, i % 2 ? "#ffd23f" : "#ffffff", 2); } } });
  add("glint", { ms: 460, w: 40, h: 90, draw(p, t) { const k = bump(t, 0.35, 0.65) * 9, y = -34, x = 11; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.line(x, y, x + dx * k, y + dy * k, "#ffffff"); p.disc(x, y, k * 0.28 + 0.6, k * 0.28 + 0.6, "#ffffff"); } });
  add("slash", { ms: 260, w: 110, h: 90, draw(p, t) { for (let i = 0; i < 34; i++) { const q = i / 34; if (q > t * 1.9 || q < t * 1.9 - 0.8) continue; const a = -1.9 + q * 2.9, w = Math.sin(q * 3.14) * 5; for (let s = 0; s < w; s++) p.px(Math.cos(a) * (34 - s), -28 + Math.sin(a) * (30 - s), s < 2 ? "#ffffff" : "#bfe6ff", 2); } } });
  add("glitch", { ms: 460, w: 78, h: 78, draw(p, t) { const f = Math.floor(t * 9), k = bump(t, 0.2, 0.5); for (let i = 0; i < 22; i++) { const y = -4 - hash(i + f * 31) * 58, w = 3 + hash(i + f * 7) * 20 * k, x = (hash(i * 3 + f) - 0.5) * 34; for (let j = 0; j < (i % 3) + 1; j++) p.line(x - w / 2, y + j, x + w / 2, y + j, ["#46e6d0", "#ff4fa3", "#ffffff"][i % 3]); } } });
  const STAR = ["..y..", ".yyy.", "yyyyy", ".yyy.", ".y.y."], NOTE = ["..yy", "..y.y", "..y..", "yyy..", "yyy.."], HEART = [".y.y.", "yyyyy", "yyyyy", ".yyy.", "..y.."], PETAL = [".yy", "yyy", "yy."];
  const spray = (stamps, cols, up = 34) => ({ ms: 1100, w: 130, h: 110, draw(p, t) { for (let i = 0; i < 14; i++) { if (t > 0.72 + hash(i + 2) * 0.28) continue; const a = (i / 14) * 6.283, q = ease(t), r = q * (26 + hash(i) * 26); p.stamp(stamps[i % stamps.length], Math.cos(a) * r, -28 + Math.sin(a) * r * 0.62 - q * up * hash(i + 4) + t * t * 22, cols[i % cols.length], i % 2); } } });
  add("stars", spray([STAR], ["#ffd23f", "#ffffff", "#ff8ac2"])); add("notes", spray([NOTE, STAR], ["#ffffff", "#ff8ac2", "#ffd23f"])); add("hearts", spray([HEART], ["#ff4d79", "#ff8aa8"], 40)); add("petals", spray([PETAL], ["#d43a5c", "#ff8aa8", "#a31f3f"], 10));
  add("shock", { ms: 380, w: 130, h: 30, draw(p, t) { const q = ease(t); p.ring(0, -2, 10 + q * 50, 2 + q * 7, t < 0.6 ? "#ffffff" : "#d8d2e4", t < 0.4 ? 2 : 1, 0, 1, t > 0.5 ? 26 : 0); } });

  // ---------------------------------------------------------------- feelings, the anime way
  const K0 = "#2a1730", W0 = "#ffffff";
  const stampO = (p, rows, x, y, c, o = K0) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.stamp(rows, x + dx, y + dy, o); p.stamp(rows, x, y, c); }; // (outlined, so it reads on any wallpaper)
  const pop = (t) => (t < 0.12 ? -4 * (t / 0.12) : t < 0.2 ? -4 + 2 * ((t - 0.12) / 0.08) : -2);
  const emote = (rows, c, x, y, ms = 1100) => ({ ms, w: 80, h: 84, draw(p, t) { if (t > 0.86 && Math.floor(t * 60) % 2) return; stampO(p, rows, x, y + pop(t), c); } });
  add("sweat", { ms: 1200, w: 80, h: 84, draw(p, t) { if (t > 0.9) return; const y = -46 + ease(t) * 9; stampO(p, ["..b..", ".bbb.", ".bbb.", "bbbbb", "bbbbb", ".bbb."], -17, y, "#8fdcff"); p.px(-18, y + 1, W0, 1); } });
  add("anger", { ms: 1100, w: 80, h: 84, draw(p, t) { const b = Math.floor(t * 8) % 2; stampO(p, b ? [".r...r.", "rr...rr", ".......", ".......", "rr...rr", ".r...r."] : ["r.....r", "rr...rr", ".r...r.", ".r...r.", "rr...rr", "r.....r"], 13, -50, "#ff3d5a", "#5c0d22"); } });
  add("question", emote([".yyy.", "y...y", "...yy", "..yy.", ".....", "..y.."], "#ffd23f", 16, -54));
  add("bulb", { ms: 1100, w: 80, h: 92, draw(p, t) { const y = -60 + pop(t); if (t > 0.06) for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI, r = 9 + Math.sin(t * 30) * 0.6; p.line(14 + Math.cos(a) * r, y + Math.sin(a) * r, 14 + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), "#fff3c4"); } stampO(p, [".yyy.", "yyyyy", "yyyyy", ".yyy.", ".www.", "..w.."], 14, y, "#ffd23f"); p.px(12, y - 2, W0, 2); } });
  add("dots", { ms: 1500, w: 80, h: 84, draw(p, t) { for (let i = 0; i < Math.min(3, Math.floor(t * 5) + 1); i++) { p.disc(8 + i * 6, -54, 2.4, 2.4, K0); p.disc(8 + i * 6, -54, 1.5, 1.5, W0); } } });
  add("zz", { ms: 1500, w: 80, h: 92, draw(p, t) { for (let i = 0; i < 2; i++) { const q = t * 1.6 - i * 0.5; if (q < 0 || q > 1) continue; stampO(p, i ? ["zzz", ".z.", "zzz"] : ["zzzz", "..z.", ".z..", "zzzz"], 12 + q * 10, -48 - q * 18, "#cfe6ff"); } } });
  add("gloom", { ms: 1300, w: 80, h: 84, draw(p, t) { const k = bump(t, 0.2, 0.25); for (let i = 0; i < 9; i++) { const x = -14 + i * 3.5, l = (7 + hash(i) * 9) * k; p.line(x, -54, x, -54 + l, i % 2 ? "#5b6ea8" : "#39406e"); } } });
  add("sparkle", { ms: 900, w: 90, h: 92, draw(p, t) { for (let i = 0; i < 6; i++) { const q = t * 1.7 - hash(i) * 0.7; if (q < 0 || q > 1) continue; const a = hash(i + 3) * 6.283, x = Math.cos(a) * (20 + hash(i + 5) * 14), y = -34 + Math.sin(a) * (16 + hash(i + 7) * 10), k = Math.sin(q * 3.14) * (3 + (i % 3)); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.line(x, y, x + dx * k, y + dy * k, i % 2 ? "#ffe27a" : W0); p.px(x, y, W0, 1); } } });
  add("speed", { ms: 380, w: 130, h: 80, draw(p, t) { for (let i = 0; i < 9; i++) { const y = -6 - hash(i) * 50, l = 16 + hash(i + 3) * 26, x = -10 - t * 34 - hash(i + 5) * 22; if (t > 0.6 + hash(i) * 0.4) continue; p.line(x, y, x - l * (1 - t), y, i % 2 ? W0 : "#cfe0ff"); } } });
  add("achoo", { ms: 520, w: 100, h: 84, draw(p, t) { const q = ease(t); for (let i = 0; i < 7; i++) { const a = -0.5 + (i / 6), r = (1 - t) * 4.4; if (r > 0.6) p.disc(12 + Math.cos(a) * q * 30, -26 + Math.sin(a) * q * 15, r, r, i % 2 ? W0 : "#d8d2e4"); } } });
  add("crackle", { ms: 900, w: 96, h: 96, draw(p, t) { const f = Math.floor(t * 14); for (let i = 0; i < 4; i++) { if (hash(f * 7 + i) < 0.35) continue; let x = (hash(f + i * 3) - 0.5) * 60, y = -8 - hash(f + i * 5) * 58; for (let k = 0; k < 4; k++) { const nx = x + (hash(f + i + k * 9) - 0.5) * 16, ny = y + 3 + hash(f + i * 2 + k) * 5; p.line(x, y, nx, ny, k % 2 ? "#fff6b0" : "#8fe3ff", k ? 1 : 2); x = nx; y = ny; } } } });
  add("aura-calm", { ms: 1700, w: 92, h: 84, draw(p, t) { const k = bump(t, 0.25, 0.3); for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; p.ring(0, -2, (10 + q * 26) * k, (3 + q * 5) * k, q < 0.6 ? "#a9f0e4" : "#5fc0b4", 1, 0, 1, q > 0.6 ? 20 : 0); } for (let i = 0; i < 8; i++) { const q = (hash(i) + t * 1.2) % 1; p.px((hash(i + 4) - 0.5) * 60, -q * 60, "#d6fff6", q < 0.4 ? 2 : 1); } } });

  // ---------------------------------------------------------------- things
  add("holo", { ms: 1250, w: 130, h: 80, draw(p, t) { const k = bump(t, 0.15, 0.2); for (let y = -44; y < -8; y += 2) { if (hash(y + Math.floor(t * 18)) < 0.12) continue; const w = 17 * k; p.line(28, y, 28 + w * 1.6, y, y % 4 ? "#2f8fb0" : "#46e6d0"); } const sy = -44 + ((t * 3) % 1) * 34; p.line(26, sy, 28 + 29 * k, sy, W0); p.ring(28 + 14 * k, -26, 7 * k, 7 * k, W0, 1); } });
  add("confetti", { ms: 1500, w: 140, h: 120, draw(p, t) { for (let i = 0; i < 26; i++) { const a = hash(i) * 6.283, r = ease(Math.min(1, t * 1.8)) * (16 + hash(i + 4) * 44), x = Math.cos(a) * r + Math.sin(t * 8 + i) * 3, y = -50 + Math.sin(a) * r * 0.6 - 16 + t * t * 66; if (y < -2) p.px(x, y, ["#ff5d8f", "#ffd23f", "#46e6d0", "#8fa8ff", "#ffffff"][i % 5], Math.floor(t * 12 + i) % 3 ? 2 : 1); } } });
  add("steam", { ms: 1000, w: 60, h: 90, draw(p, t) { for (let i = 0; i < 4; i++) { const q = (t + i / 4) % 1; p.disc(-2 + Math.sin(q * 7 + i) * 3, -26 - q * 26, 2.2 * (1 - q) + 0.4, 2.2 * (1 - q) + 0.4, "#ffffff"); } } });
  add("batpet", { ms: 2300, w: 150, h: 110, draw(p, t) { const land = t > 0.42 && t < 0.92, q = t < 0.42 ? t / 0.42 : t > 0.92 ? 1 - (t - 0.92) / 0.08 : 1, x = land ? 19 : 19 + (1 - ease(q)) * 48 * Math.cos(q * 5), y = land ? -26 : -26 - (1 - ease(q)) * 40; stampO(p, land ? [".k.k.", "kkkkk", "kkkkk", ".kkk."] : BAT[Math.floor(t * 40) % 2], x, y, "#4a2450", "#d43a5c"); if (land) { p.px(17, y - 1, "#ffd23f"); p.px(20, y - 1, "#ffd23f"); } } });
  add("moon", { ms: 4600, w: 150, h: 150, draw(p, t) { const k = bump(t, 0.16, 0.16), r = 34 * k; if (r < 1) return; p.disc(0, -62, r + 2.4, r + 2.4, "#6a5aa8"); p.disc(0, -62, r, r, "#fff1c9"); p.disc(-9 * k, -70, 6 * k, 5 * k, "#efdba4"); p.disc(12 * k, -54, 8 * k, 6 * k, "#efdba4"); p.disc(6 * k, -80, 3 * k, 3 * k, "#efdba4"); for (let i = 0; i < 12; i++) { const a = hash(i) * 6.283, d = 40 + hash(i + 2) * 28; if (Math.sin(t * 24 + i * 2) > 0) p.px(Math.cos(a) * d, -62 + Math.sin(a) * d * 0.9, i % 2 ? W0 : "#ffe27a", (i % 2) + 1); } } });
  add("starfall", { ms: 2200, w: 190, h: 150, draw(p, t) { for (let i = 0; i < 12; i++) { const q = t * 1.8 - hash(i) * 0.9; if (q < 0 || q > 1) continue; const x = -84 + hash(i + 2) * 120 + q * 46, y = -146 + q * 140; for (let k = 0; k < 8; k++) p.px(x - k * 1.6, y - k * 4.4, k < 2 ? "#fff6d8" : k < 5 ? "#ffd23f" : "#b98cff", k < 3 ? 2 : 1); p.stamp(STAR, x, y, "#ffffff"); } } });
  add("cauldron", { ms: 2350, w: 120, h: 80, draw(p, t) { const k = Math.min(1, t * 14), x = 22, y = -9 + (1 - k) * 8; p.disc(x, y, 12, 9, K0); p.disc(x, y, 10.6, 7.8, "#4a4560"); p.disc(x, y - 6.4, 10, 2.8, K0); p.disc(x, y - 6.6, 8.6, 2, "#7ee06a"); p.disc(x - 5, y, 2, 3, "#7a7496"); for (let i = 0; i < 7; i++) { const q = (hash(i) + t * 3.4) % 1; p.disc(x + (hash(i + 3) - 0.5) * 14, y - 8 - q * 18, 1.8 * (1 - q) + 0.4, 1.8 * (1 - q) + 0.4, i % 2 ? "#b8ff9a" : "#7ee06a"); } } });
  add("potion", { ms: 900, w: 150, h: 120, draw(p, t) { const q = ease(t); for (let i = 0; i < 16; i++) { const a = hash(i) * 6.283, r = q * (12 + hash(i + 4) * 34), s = (1 - t) * (6 + hash(i + 7) * 7); if (s > 0.8) p.disc(20 + Math.cos(a) * r, -22 + Math.sin(a) * r * 0.8 - q * 14, s, s, ["#7ee06a", "#b98cff", "#ff8ac2", "#d8ffcb"][i % 4]); } } });
  add("petalfall", { ms: 3000, w: 200, h: 130, draw(p, t) { for (let i = 0; i < 18; i++) { const q = (hash(i) + t * 1.3) % 1; if ((t < 0.2 && hash(i + 9) > t * 5) || t > 0.8 + hash(i) * 0.2) continue; p.stamp([".yy", "yyy", "yy."], -96 + hash(i + 3) * 170 + q * 24 + Math.sin(q * 9 + i) * 5, -126 + q * 124, ["#d43a5c", "#ff8aa8", "#ffc2d4"][i % 3], i % 2); } } });
  add("rain", { ms: 3600, w: 210, h: 140, draw(p, t) { const k = bump(t, 0.12, 0.14); for (let i = 0; i < 46; i++) { if (hash(i + 2) > k) continue; const q = (hash(i) + t * 7) % 1, x = -100 + hash(i + 5) * 200 - q * 14, y = -138 + q * 136; p.line(x, y, x - 1, y + 6, i % 3 ? "#8fb0d8" : "#cfe0ff"); if (q > 0.93) p.px(x - 3, -3, "#cfe0ff"), p.px(x + 2, -4, "#cfe0ff"); } } });
  add("spotlight", { ms: 3000, w: 110, h: 150, draw(p, t) { const k = bump(t, 0.08, 0.1); if (k < 0.2) return; for (let y = -148; y < -1; y += 1) if ((y & 1) === 0) { const w = 7 + ((y + 148) / 148) * 24; p.line(-w * k, y, w * k, y, "#fff3c4"); } p.disc(0, -2, 34 * k, 4 * k, "#fff3c4"); } });
  // for the animals
  add("butterfly", { ms: 3400, w: 240, h: 130, draw(p, t) { if (t > 0.97) return; const x = -20 + Math.sin(t * 9) * 26 + t * 44, y = -48 + Math.sin(t * 17) * 11 - (t > 0.8 ? (t - 0.8) * 220 : 0), f = Math.floor(t * 28) % 2; stampO(p, f ? ["bb.bb", "bbkbb", ".bkb."] : [".b.b.", ".bkb.", ".bkb."], x, y, "#7cc6ff"); } });
  add("bug", { ms: 1500, w: 150, h: 40, draw(p, t) { const x = 26 + Math.sin(t * 5) * 4 + (t > 0.62 ? (t - 0.62) * 110 : 0), y = -3 - Math.abs(Math.sin(t * 24)) * (t > 0.62 ? 5 : 1.6); p.disc(x, y, 3, 2.4, K0); p.disc(x, y, 2, 1.5, "#e84a4a"); p.px(x + 2, y - 1, K0); } });
  add("dirt", { ms: 520, w: 100, h: 60, draw(p, t) { for (let i = 0; i < 10; i++) { const a = -2.7 + hash(i) * 0.7, v = 22 + hash(i + 3) * 24; p.px(-10 + Math.cos(a) * v * t * 1.6, -3 + Math.sin(a) * v * t * 1.6 + t * t * 34, i % 2 ? "#8a5a34" : "#c08a54", i % 3 ? 2 : 1); } } });
  add("bone", emote(["w...w", "wwwww", "w...w"], "#fff6e4", 12, -44, 1400)); add("loot", emote(["y.y.y", ".yyy.", "yyyyy", "yyyyy", "yyyyy"], "#ffd23f", 12, -46, 1400));
  add("ember", { ms: 700, w: 160, h: 80, draw(p, t) { for (let i = 0; i < 18; i++) { const q = t * 1.5 - (i / 18) * 0.5; if (q < 0 || q > 1) continue; const r = (1 - q) * 4 + q * 6 * (1 - q); if (r > 0.6) p.disc(18 + q * 46, -26 + (hash(i) - 0.5) * q * 26, r, r, q < 0.3 ? "#fff3b0" : q < 0.62 ? "#ffb02e" : "#ff5a2e"); } } });
  add("rainbow", { ms: 700, w: 60, h: 80, draw(p, t) { ["#ff6b7f", "#ffb02e", "#ffe66b", "#7ee06a", "#6bc6ff", "#b98cff"].forEach((c, i) => { if (t < 0.7 || i % 2 === Math.floor(t * 30) % 2) p.line(-9 * (1 - t * 0.4), -32 + i * 3, 9 * (1 - t * 0.4), -32 + i * 3, c, 3); }); } });
// drops thrown up from the floor: out, over and down again, and gone where they land
  const drops = (cols, wide = 30, high = 34) => ({ ms: 720, w: 130, h: 80, draw(p, t) { for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, vx = s * (6 + hash(i) * wide), vy = 14 + hash(i + 3) * high, q = t * 1.5, y = vy * 2.6 * q * (1 - q); if (q > 1 || y < 0) continue; p.px(s * 9 + vx * q * 1.3, -1 - y, cols[i % cols.length], i % 3 && q < 0.75 ? 2 : 1); } p.ring(0, -1, 12 + ease(t) * 26, 1.6 + ease(t) * 2.4, cols[0], 1, 0, 1, t > 0.45 ? 18 : 0); } });
  add("splash", drops(["#8fdcff", W0, "#5fb8ee"])); add("goo", drops(["#8fe39a", "#c8ffd0", "#5fbf74"], 22, 20));
  add("puddle", { ms: 5200, w: 90, h: 14, draw(p, t) { const k = t < 0.05 ? t / 0.05 : t > 0.9 ? (1 - t) / 0.1 : 1, r = 29 * k; if (r < 2) return; p.disc(0, -1, r, 3.6 * k, "#3f8fc9"); p.disc(0, -1, r - 1.6, 2.6 * k, "#6fc0ee"); const q = (t * 6) % 1; p.ring(0, -1, r * q * 0.86, 2.4 * q * k, "#c9efff", 1); p.line(-r * 0.6, -2, -r * 0.3, -2, W0); } });
  // a good shake: little arcs either side, with whatever was in the fur
  const shaken = (cols) => ({ ms: 820, w: 120, h: 80, draw(p, t) { for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, q = t * 1.9 - (i / 16) * 0.8; if (q < 0 || q > 1) continue; p.px(s * (15 + q * (12 + hash(i) * 16)), -16 - hash(i + 2) * 18 - Math.sin(q * 2.4) * 9 + q * q * 16, cols[i % cols.length], q < 0.5 && i % 3 ? 2 : 1); } } });
  add("shaken", shaken(["#fff6e4", "#e6d6bd"])); add("shakewet", shaken(["#8fdcff", W0]));
  add("wheel", { ms: 1950, w: 84, h: 78, draw(p, t) { const k = t < 0.08 ? t / 0.08 : t > 0.93 ? (1 - t) / 0.07 : 1, R = 32 * k, y = -R + 1; if (R < 3) return; p.line(0, y, -20 * k, 1, "#7a6a8c", 2); p.line(0, y, 20 * k, 1, "#7a6a8c", 2); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + t * 26; p.line(0, y, Math.cos(a) * R, y + Math.sin(a) * R, "#d9cfe6"); } p.ring(0, y, R, R, K0, 3); p.ring(0, y, R - 0.5, R - 0.5, "#ff9ab8", 2); p.disc(0, y, 3, 3, "#ff9ab8"); } });

  // ---------------------------------------------------------------- too fast to see
  // One stroke as long as the dash (o.len): there all at once, then it thins out from where it began.
  add("slashline", { ms: 340, w: 420, h: 80, draw(p, t, o) { const L = (o.len || 150) + 14, a = t < 0.3 ? 0 : ease((t - 0.3) / 0.7), h = t < 0.3 ? 3 : 2.4 * (1 - a); for (let x = -8 + L * a; x < L; x++) { const q = (x + 8) / (L + 8), w = Math.max(0.5, Math.sin(Math.min(1, q * 1.06) * 3.14) * h), y = -25 - q * 5; for (let s = -Math.ceil(w); s <= w; s++) p.px(x, y + s, Math.abs(s) < w * 0.6 ? W0 : "#8fdcff"); } } });
  add("streak", { ms: 240, w: 420, h: 80, draw(p, t, o) { const L = o.len || 120; for (let i = 0; i < 7; i++) { const y = -7 - i * 7 - hash(i) * 4, a = L * (hash(i + 2) * 0.25 + t * 0.8), b = L * (0.7 + hash(i + 5) * 0.3); if (a < b) p.line(a, y, b, y, i % 3 ? W0 : "#8fdcff"); } } });
  // the cuts you only see once the sword is away
  add("cuts", { ms: 420, w: 120, h: 96, draw(p, t) { [[-24, -50, 22, -10], [24, -46, -20, -8], [-28, -26, 28, -34], [4, -58, -8, -2]].forEach(([x0, y0, x1, y1], i) => { const q = t * 1.9 - i * 0.22; if (q < 0 || q > 1) return; const a = q < 0.35 ? 0 : (q - 0.35) / 0.65; p.line(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x1, y1, "#8fdcff", q < 0.35 ? 3 : 2); p.line(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x1, y1, W0, q < 0.35 ? 2 : 1); }); } });
  // ---- Raiden's lightning. One jagged path, drawn fat and violet, then yellow, then white-hot
  const Y0 = "#fffbe0", Y1 = "#ffdc3c", Y2 = "#8a5cff";
  const jag = (x0, y0, x1, y1, n, amp, seed) => Array.from({ length: n + 1 }, (_, i) => { const q = i / n, k = i === 0 || i === n ? 0 : (hash(i * 7.3 + seed) - 0.5) * 2 * amp, L = Math.hypot(x1 - x0, y1 - y0) || 1; return [x0 + (x1 - x0) * q - ((y1 - y0) / L) * k, y0 + (y1 - y0) * q + ((x1 - x0) / L) * k]; });
  const strike = (p, pts, w) => { for (const [c, s] of [[Y2, w + (w < 2 ? 1 : 2)], [Y1, w], [Y0, w - 2]]) if (s > 0) for (let i = 1; i < pts.length; i++) p.line(pts[i - 1][0] - s / 2, pts[i - 1][1] - s / 2, pts[i][0] - s / 2, pts[i][1] - s / 2, c, s); };
  add("bolt", { ms: 440, w: 150, h: 230, draw(p, t) { if (t > 0.34 && t < 0.44) return; const s = t < 0.34 ? 3 : 11, w = t < 0.34 ? 5 : 4 * (1 - t) + 0.6, P = jag(hash(s) * 30 - 15, -228, 0, -2, 9, 15, s); strike(p, P, Math.max(1, Math.round(w)));
    for (const i of [3, 5, 6]) { const [x, y] = P[i], d = i % 2 ? 1 : -1; strike(p, jag(x, y, x + d * (18 + hash(i + s) * 14), y + 26, 3, 5, i + s), Math.max(1, Math.round(w) - 3)); } const r = 26 * (1 - t) + 6; p.disc(0, -2, r, 3.4 * (1 - t) + 0.6, Y1); p.disc(0, -2, r * 0.6, 2 * (1 - t) + 0.5, Y0); } });
  // the same bolt, meeting a sword: it comes down in two halves, one either side
  add("boltsplit", { ms: 760, w: 170, h: 230, draw(p, t) { const y0 = -62; if (t < 0.42) { if (Math.floor(t * 30) % 4 !== 3) strike(p, jag(4, -228, 6, y0, 7, 13, 5 + Math.floor(t * 12)), 5); p.disc(6, y0, 9 - t * 8, 9 - t * 8, Y0); }
    if (t < 0.62) for (const d of [-1, 1]) if (Math.floor(t * 34 + d) % 4 !== 3) { strike(p, jag(6, y0, d * 58, -3, 6, 8, 20 + d + Math.floor(t * 12)), 3); p.disc(d * 58, -2, 10, 2.4, Y1); }
    for (let i = 0; i < 26; i++) { const q = t * 1.5 - hash(i) * 0.5; if (q < 0 || q > 1) continue; const d = i % 2 ? 1 : -1; p.px(6 + d * q * (14 + hash(i + 3) * 50), y0 - 10 * Math.sin(q * 3) + q * q * 56, i % 3 ? Y1 : Y0, q < 0.5 ? 2 : 1); } } });
  // where he was, to where he is (o.len)
  add("zip", { ms: 300, w: 620, h: 80, draw(p, t, o) { const L = o.len || 120, a = t < 0.35 ? 0 : ease((t - 0.35) / 0.65) * L * 0.96, n = Math.max(3, Math.round(L / 15)), P = jag(0, -24, L, -26, n, 9, Math.round(L)).filter(([x]) => x >= a - 12); strike(p, P, t < 0.35 ? 4 : t < 0.7 ? 3 : 1); } });
  add("static", { ms: 620, w: 96, h: 92, draw(p, t) { const f = Math.floor(t * 12); for (let i = 0; i < 5; i++) { if (hash(i + f * 3) < 0.35) continue; const a = hash(i * 5 + f) * 6.283, x = Math.cos(a) * 20, y = -28 + Math.sin(a) * 25; strike(p, jag(x, y, x + Math.cos(a + 1.2) * 11, y + Math.sin(a + 1.2) * 11, 3, 3.6, i + f), 1); p.px(x, y, Y1, 2); } } });
  add("zap", { ms: 340, w: 120, h: 110, draw(p, t) { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.2, r0 = 17 + ease(t) * 16, r1 = r0 + 15 * (1 - t); strike(p, jag(Math.cos(a) * r0, -28 + Math.sin(a) * r0 * 0.9, Math.cos(a) * r1, -28 + Math.sin(a) * r1 * 0.9, 3, 3, i), 1); } } });
  add("arc", { ms: 1150, w: 60, h: 70, draw(p, t) { const f = Math.floor(t * 20), x = 14.6, y = -20.6, k = bump(t, 0.1, 0.2) * 7; if (f % 5 === 4) return; for (let i = 0; i < 3; i++) { const a = -2.4 + i * 0.85 + hash(f + i) * 0.5; strike(p, jag(x, y, x + Math.cos(a) * k, y + Math.sin(a) * k * 1.3, 3, 2, f + i), 1); } p.disc(x, y, 1.6, 1.6, Y0); } });
  add("farstorm", { ms: 3100, w: 130, h: 130, draw(p, t) { const k = bump(t, 0.08, 0.12), lit = (t > 0.1 && t < 0.13) || (t > 0.15 && t < 0.19), x = 34 + t * 5, y = -92, c = lit ? "#fff6c4" : "#6a6488", d = lit ? "#ffdc3c" : "#4c4768"; for (const [a, b, r, col] of [[-11, 2, 7, d], [10, 2, 8, d], [0, 3, 8, d], [-10, 0, 6, c], [9, 0, 7, c], [0, -4, 9, c]]) if (r * k > 0.6) p.disc(x + a, y + b, r * k * 1.15, r * k * 0.8, col); if (lit) strike(p, jag(x, y + 8, x + 3, y + 28, 4, 4, 2), 1); } });
  add("stormcuts", { ms: 460, w: 130, h: 100, draw(p, t) { [[-28, -52, 26, -8], [28, -48, -24, -6], [-34, -28, 34, -32]].forEach(([a, b, c, d], i) => { const q = t * 1.7 - i * 0.2; if (q < 0 || q > 1) return; const k = q < 0.35 ? 0 : (q - 0.35) / 0.65; strike(p, jag(a + (c - a) * k, b + (d - b) * k, c, d, 5, 4 * (1 - k), i), q < 0.4 ? 3 : 1); }); } });
  // ---- Momo's fists: the floor cracks and jumps, the air rings, and a boulder meets its match
  const rock = (p, x, y, r) => { p.disc(x, y, r + 1, r + 1, "#2b2a33"); p.disc(x, y, r, r, "#7d8192"); if (r > 1.4) { p.disc(x - r * 0.25, y - r * 0.3, r * 0.62, r * 0.5, "#a9aebd"); p.disc(x + r * 0.35, y + r * 0.5, r * 0.45, r * 0.3, "#5a5d6d"); } };
  add("quake", { ms: 900, w: 150, h: 70, draw(p, t) { const k = ease(Math.min(1, t / 0.16)), out = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1; for (const [x, s] of [[-52, 1], [-30, 2], [34, 3], [56, 4]]) { const P = jag(8, -1, 8 + x * k, -1 + (s % 2 ? 3 : -2), 5, 2.6, s); if (out > hash(s)) for (let i = 1; i < P.length; i++) p.line(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], "#2a1730", i < 3 && out > 0.6 ? 2 : 1); }
    for (let i = 0; i < 9; i++) { const q = t * 1.7 - hash(i + 4) * 0.1; if (q < 0 || q > 1) continue; const d = i % 2 ? 1 : -1, y = -Math.sin(q * Math.PI) * (18 + hash(i) * 34) - 2; rock(p, 8 + d * (8 + q * (10 + hash(i + 7) * 38)), y, 1.2 + hash(i + 2) * 2); } } });
  add("airpunch", { ms: 300, w: 170, h: 90, draw(p, t) { const q = ease(t), x = 22 + q * 44; p.ring(x, -19, 3 + q * 5, 7 + q * 9, "#ffffff", t < 0.5 ? 2 : 1); if (t < 0.6) p.ring(x - 9, -19, 2 + q * 3, 4 + q * 6, "#ffe27a", 1); for (let i = 0; i < 4; i++) p.line(x - 22 + i * 3, -27 + i * 5.4, x - 8 - t * 6, -27 + i * 5.4, "#ffffff"); } });
  // falls for 0.9 s, then a fist (o: always at the same spot) turns it to gravel
  add("boulder", { ms: 1800, w: 180, h: 240, draw(p, t) { const s = t * 1.8, y0 = -84; if (s < 0.9) { const q = s / 0.9; p.disc(3, -1, 5 + q * 15, 1 + q * 1.6, "#2a1730"); const y = y0 - 190 * (1 - q * q); p.disc(3, y, 19, 17, "#2b2a33"); p.disc(3, y, 17.6, 15.6, "#7d8192"); p.disc(-2, y - 5, 10, 7, "#a9aebd"); p.disc(8, y + 8, 8, 4, "#5a5d6d"); p.line(-5, y + 2, 2, y + 6, "#5a5d6d"); p.line(2, y + 6, 0, y + 11, "#5a5d6d"); return; }
    const q = (s - 0.9) / 0.9; if (q < 0.16) { p.disc(3, y0, 26 * (1 - q * 3), 26 * (1 - q * 3), "#ffffff"); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.line(3 + Math.cos(a) * 20, y0 + Math.sin(a) * 20, 3 + Math.cos(a) * 40, y0 + Math.sin(a) * 40, i % 2 ? "#ffe27a" : "#ffffff", 2); } }
    for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.283, v = 30 + hash(i) * 46, x = 3 + Math.cos(a) * (12 + v * q * 1.3), y = Math.min(-2, y0 + Math.sin(a) * (11 + v * q) - 20 * q + 130 * q * q); if (q > 0.78 && Math.floor(q * 40 + i) % 2) continue; rock(p, x, y, (1.6 + hash(i + 3) * 3.4) * (1 - q * 0.3)); } } });
  add("rumble", { ms: 900, w: 90, h: 70, draw(p, t) { const f = Math.floor(t * 14) % 2; for (const d of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) p.px(d * (14 + k * 6) + (Math.floor((i + f) / 2) % 2 ? 2 : 0) * d, -17 + i - (k ? 0 : 1), k ? "#ffffff" : "#ffc93c", 2 - k); } });
  add("crumbs", { ms: 480, w: 70, h: 60, draw(p, t) { for (let i = 0; i < 6; i++) p.px(9 + (hash(i) - 0.4) * 18 * t * 1.4, -24 - Math.sin(t * 3) * 5 * hash(i + 2) + t * t * 22, i % 2 ? "#fffaf0" : "#e8c79a", i % 3 ? 1 : 2); } });
  // a leaf drifts past, and only comes apart when the blade clicks home (o.at: when, 0..1)
  add("leaf", { ms: 3300, w: 110, h: 90, draw(p, t, o) { const at = o.at || 0.64, y0 = -64, y1 = -31, L = ["..gg.", ".gggg", "gggg.", ".gg.."]; if (t < at) { const q = t / at; stampO(p, L, Math.sin(q * 8) * 9 * (1 - q), y0 + (y1 - y0) * ease(q), "#7ecb5a"); return; }
    const q = (t - at) / (1 - at); if (q > 0.8 && Math.floor(q * 40) % 2) return; for (const s of [-1, 1]) stampO(p, s < 0 ? ["..g", ".gg", "gg."] : ["gg.", "gg.", "g.."], s * (2 + Math.min(1, q * 1.5) * 9), Math.min(-3, y1 + Math.min(1, q * 1.5) ** 2 * 30), s < 0 ? "#7ecb5a" : "#5fae42"); } });
  // the frame where it connects: a white star with ink around it, gone before you've really seen it
  add("impact", { ms: 130, w: 150, h: 130, draw(p, t) { const x = 25, y = -20; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + (t < 0.5 ? 0 : 0.2), r = i % 2 ? 20 : 32; p.line(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a) * r, y + Math.sin(a) * r, t < 0.5 ? K0 : W0, i % 2 ? 2 : 3); } p.disc(x, y, 9, 9, t < 0.5 ? W0 : "#ffe27a"); } });
  add("reboot", { ms: 1500, w: 90, h: 92, draw(p, t) { const w = Math.round(t * 1.25 * 22); p.line(-13, -60, 13, -60, K0, 6); p.line(-11, -58, -11 + Math.min(22, w), -58, "#7ee06a", 2); } });

  // ---------------------------------------------------------------- putting them on the stage
  // ctx: { layer, x, y (the stage's corner on screen), S, sprite() (the pet's canvas), over }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function small(ctx, name, x, f, d) { // dust, sparks, little puffs: a plain icon and a CSS drift
    const { S } = ctx, low = name === "dust", el = window.PixelPet.icon(low ? "dust" : name === "puff" ? "smoke" : name, Math.max(2, Math.round(S / (low ? 48 : 40))));
    el.classList.add(low ? "dust" : "pt");
    el.style.left = x - ctx.x - (low ? d * S * 0.2 : 0) + "px"; el.style.top = f - ctx.y - (low ? S * 0.07 : S * 0.75) + "px";
    el.style.setProperty("--dx", (low ? -d * rnd(8, 22) : rnd(-12, 12)) + "px"); el.style.setProperty("--dy", (low ? -rnd(3, 11) : -rnd(20, 34)) + "px");
    ctx.layer.appendChild(el); setTimeout(() => el.remove(), low ? 560 : 1600);
  }
  function ghost(ctx, x, f, d) { // an afterimage: the pet as it is right now, left behind to fade
    const src = ctx.sprite && ctx.sprite(); if (!src) return; const { S } = ctx, cv = document.createElement("canvas"), g = cv.getContext("2d");
    cv.width = src.width; cv.height = src.height; g.drawImage(src, 0, 0); g.globalCompositeOperation = "source-atop"; g.globalAlpha = 0.75; g.fillStyle = "#7fc4ff"; g.fillRect(0, 0, cv.width, cv.height);
    cv.className = "after"; Object.assign(cv.style, { left: x - S / 2 - ctx.x + "px", top: f - S - ctx.y + "px", width: S + "px", height: S + "px", transform: `scaleX(${d})` });
    ctx.layer.appendChild(cv); setTimeout(() => cv.remove(), 300);
  }
  function poof(ctx, x, f) {
    const { S } = ctx, fr = window.PixelPet.poofFrames(), cv = document.createElement("canvas"), c = cv.getContext("2d"); cv.width = cv.height = 32; cv.className = "poof";
    Object.assign(cv.style, { left: x - S / 2 - ctx.x + "px", top: f - S - ctx.y + "px", width: S + "px", height: S + "px" }); ctx.over.appendChild(cv);
    fr.forEach((im, i) => setTimeout(() => { c.clearRect(0, 0, 32, 32); c.drawImage(im, 0, 0); }, i * 55)); setTimeout(() => cv.remove(), fr.length * 55 + 40);
  }
  // ---- Shiro's spirit flames
  const F0 = "#ffffff", F1 = "#8fe6ff", F2 = "#4a7dff", F3 = "#2c4bd0";
  const lick = (p, x, y, r, t, i = 0) => { if (r < 0.7) return p.px(x, y, F1, 1); const b = Math.round(Math.sin(t * 34 + i * 2)); p.disc(x, y, r, r, F2); p.disc(x + b * 0.4, y - r * 0.9, r * 0.66, r * 0.8, F2); if (r > 1.6) p.px(x + b, y - r * 2, F2, r > 2.6 ? 2 : 1); p.disc(x, y + r * 0.1, r * 0.62, r * 0.7, F1); if (r > 2) p.disc(x, y + r * 0.3, r * 0.3, r * 0.34, F0); };
  add("wisp", { ms: 620, w: 24, h: 40, draw(p, t) { lick(p, Math.sin(t * 5) * 1.6, -20 - t * 9, 2.8 * (1 - t), t); } });
  add("palm", { ms: 1500, w: 50, h: 56, draw(p, t) { lick(p, 13.4, -27 - Math.sin(t * 9) * 0.8, 3.6 * bump(t, 0.12, 0.16), t * 1.6); for (let i = 0; i < 4; i++) { const q = (t * 2 + i / 4) % 1; if (t > 0.1 && t < 0.86) p.px(13.4 + Math.sin(q * 7 + i) * 3, -34 - q * 12, q < 0.5 ? F1 : F2); } } });
  const orbit = (front) => ({ ms: 2100, w: 96, h: 90, draw(p, t) { const k = bump(t, 0.16, 0.16); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + t * 8.4, z = Math.sin(a); if (z > 0 !== front) continue; lick(p, Math.cos(a) * 31 * k, -24 + z * 8 * k - t * 5, (2.7 + z * 0.9) * k, t * 2, i); } } });
  add("orbit", orbit(true)); add("orbit-back", orbit(false));
  const scatter = (inward) => ({ ms: 720, w: 150, h: 116, draw(p, t) { for (let i = 0; i < 12; i++) { const q = inward ? 1 - ease(t) : ease(t), a = i * 0.5236 + q * 1.5, r = q * (30 + hash(i + 5) * 28); lick(p, Math.cos(a) * r, -28 + Math.sin(a) * r * 0.7 - (inward ? 0 : t * 12), (inward ? 0.35 + t * 0.75 : 1.1 - t) * 3.6, t * 2, i); } const c = inward ? (t - 0.7) / 0.3 : 1 - t / 0.34; if (c > 0) lick(p, 0, -20, 15 * Math.sqrt(c), t * 2); /* (one big flame, where Shiro was or will be) */ } });
  add("wisps-out", scatter(false)); add("wisps-in", scatter(true));
  // nine tails of flame, fanned out behind for a moment
  add("tails", { ms: 1500, w: 150, h: 116, draw(p, t) { const k = Math.min(1, t / 0.07) * Math.min(1, (1 - t) / 0.2); for (const [grow, col] of [[1.5, F3], [0.6, F2], [-1.1, F1], [-2.9, F0]]) for (let i = 0; i < 9; i++) { const a = -1.5708 + (i - 4) * 0.31, len = (50 - Math.abs(i - 4) * 2.2) * k; for (let j = 0; j <= 26; j++) { const q = j / 26, sway = Math.sin(t * 13 + i * 1.3 - q * 3) * 5 * q, bend = (i - 4) * q * q * 2.4, r = Math.sin(Math.PI * Math.min(1, q * 0.86 + 0.12)) * 5 + grow; if (r > 0.6) p.disc(Math.cos(a) * len * q + sway + bend, -20 + Math.sin(a) * len * q + Math.abs(i - 4) * q * q * 2.6, r * k, r * k, col); } } } });
  add("stray", { ms: 2900, w: 40, h: 60, draw(p, t) { lick(p, Math.sin(t * 9) * 5, -22 - Math.sin(t * 13) * 4, 3.4 * bump(t, 0.06, 0.05), t * 3); } });
  add("lights", { ms: 3600, w: 170, h: 130, draw(p, t) { for (let i = 0; i < 14; i++) { const q = t * 1.35 - (i / 14) * 0.35; if (q < 0 || q > 1) continue; lick(p, (hash(i) - 0.5) * 140 + Math.sin(q * 6 + i) * 5, -6 - q * 100, 2.8 * bump(q, 0.12, 0.3), t * 3, i); } } });

  const UNDER = new Set(["zip", "orbit-back", "tails", "lights", "rune", "aura", "flame", "shock", "aura-calm", "moon", "spotlight", "speed", "puddle", "wheel", "rainbow", "dirt", "streak", "quake"]); // (behind the pet; the rest go in front)
  // a double of the pet, exactly as it is right now, standing next to it for a moment
  function clone(ctx, x, f, d, ms) { const src = ctx.sprite && ctx.sprite(); if (!src) return; const { S } = ctx, cv = document.createElement("canvas"); cv.width = src.width; cv.height = src.height; const g = cv.getContext("2d"), copy = () => { if (!cv.isConnected) return; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0); setTimeout(copy, 60); };
    Object.assign(cv.style, { position: "absolute", imageRendering: "pixelated", left: x - S / 2 - ctx.x + "px", top: f - S - ctx.y + "px", width: S + "px", height: S + "px", transform: `scaleX(${d})` }); ctx.layer.appendChild(cv); copy(); setTimeout(() => { cv.remove(); poof(ctx, x, f); }, ms); }
  // ---------------------------------------------------------------- props: small things that fly, land and stay a moment
  // Each is a few hand-placed pictures of it turning. The path comes worked out (moves.js, toss).
  const PROPS = {
    star: { w: 9, turn: 0.39, c: { k: "#23202e", s: "#cfd8e8", w: "#ffffff", d: "#8d99b3" }, f: [["....k....", "...ksk...", "...ksk...", ".kkkwkkk.", "kssw.dssk", ".kkkdkkk.", "...ksk...", "...ksk...", "....k...."], [".........", ".kk...kk.", ".kskkksk.", "..kswsk..", "..kw.dk..", "..ksdsk..", ".kskkksk.", ".kk...kk.", "........."]] },
    pebble: { w: 6, turn: 0.78, c: { k: "#2b2a33", s: "#8f93a3", w: "#c3c7d4", d: "#6a6d7c" }, f: [["......", ".kkkk.", "kwsssk", "kssddk", ".kkkk.", "......"], [".kkk..", "kwssk.", "ksssdk", ".ksddk", "..kkk.", "......"], ["..kk..", ".kwsk.", ".kssk.", ".ksdk.", ".kddk.", "..kk.."]] },
    coin: { w: 8, turn: 0.6, c: { k: "#5b3a12", s: "#ffd23f", w: "#fff6d8", d: "#e39a1f" }, f: [["..kkkk..", ".kwsssk.", "kwsddssk", "ksdssdsk", "ksdssdsk", "kssddsdk", ".ksssdk.", "..kkkk.."], ["...kk...", "..kwsk..", ".kwsssk.", ".ksdssk.", ".ksdssk.", ".kssddk.", "..ksdk..", "...kk..."], ["...kk...", "...ksk..", "...ksk..", "...ksk..", "...ksk..", "...ksk..", "...ksk..", "...kk..."]] },
    pad: { w: 12, turn: 0.78, c: { k: "#1d1b2a", s: "#4b4f68", w: "#8ff0d0", d: "#ff6f91" }, f: [["............", "............", "............", ".kkkkkkkkkk.", "ksssssssssdk", "kswssssssdsk", "kssskkkksssk", "ksk......ksk", ".k........k.", "............", "............", "............"], ["....kkkk....", "...ksssk....", "...kwsskk...", "...ksssk....", "...kssk.....", "...kssk.....", "...kssk.....", "...ksssk....", "...ksdskk...", "...ksssk....", "....kkkk....", "............"]] },
    ball: { w: 10, turn: 0.78, c: { k: "#23202e", s: "#ff7a59", w: "#fff6e4", d: "#d9533a" }, f: [["...kkkk...", "..ksswsk..", ".ksswwssk.", "kssswwsssk", "kssswwsssk", "ksssswwssk", "kssssswsdk", ".ksssswdk.", "..kssddk..", "...kkkk..."], ["...kkkk...", "..kssssk..", ".ksssswwk.", "kssswwwssk", "ksswwwsssk", "kswwssssdk", "kwwsssssdk", ".ksssssdk.", "..kssddk..", "...kkkk..."], ["...kkkk...", "..kssssk..", ".kssssssk.", "kwwsssssdk", "kswwwwwwwk", "ksswwwwwwk", "kssssssddk", ".ksssssdk.", "..kssddk..", "...kkkk..."], ["...kkkk...", "..kwsssk..", ".kwwssssk.", "ksswwssssk", "ksswwsssdk", "kssswwssdk", "kssswwssdk", ".ksssswdk.", "..kssdwk..", "...kkkk..."]] },
    bone: { w: 10, turn: 0.78, c: { k: "#4a4152", s: "#fff6e4", w: "#ffffff", d: "#ddcfc0" }, f: [["..........", "..........", ".kk....kk.", "kwskkkkssk", ".kswssssk.", ".kssssddk.", "ksskkkkdsk", ".kk....kk.", "..........", ".........."], [".kk.......", "kwsk......", "kssskk....", ".ksssk....", "..ksssk...", "...ksssk..", "....ksssk.", "....kksssk", "......ksdk", ".......kk."]] },
  };
  const SIZE = {}; for (const k in PROPS) { const F = PROPS[k].f[0]; let low = 0; F.forEach((r, y) => { if (/[^.]/.test(r)) low = y; }); SIZE[k] = low + 1 - F.length / 2; }
  DEF.prop = { prop: true };
  function prop(ctx, q) {
    const D = PROPS[q.kind], u = ctx.S / 64, n = D.w, cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = n; cv.className = "fx prop";
    Object.assign(cv.style, { left: "0", top: "0", width: n * u + "px", height: n * u + "px", willChange: "transform" }); ctx.over.appendChild(cv);
    const t0 = performance.now(); let was = -1;
    const step = () => {
      const t = ((performance.now() - t0) / 1000) * 60, i = Math.floor(t); if (i >= q.n || !cv.isConnected) return cv.remove();
      const L = q.pts.length - 1, a = q.pts[Math.min(i, L)], b = q.pts[Math.min(i + 1, L)], k = i < L ? t - i : 0, fr = ((Math.round(Math.abs(a[2]) / D.turn) % D.f.length) + D.f.length) % D.f.length;
      if (fr !== was) { was = fr; g.clearRect(0, 0, n, n); D.f[fr].forEach((r, y) => [...r].forEach((c, x) => { if (D.c[c]) { g.fillStyle = D.c[c]; g.fillRect(x, y, 1, 1); } })); }
      cv.style.transform = `translate(${(a[0] + (b[0] - a[0]) * k - ctx.x - (n / 2) * u).toFixed(1)}px, ${(a[1] + (b[1] - a[1]) * k - ctx.y - (n / 2) * u).toFixed(1)}px)`;
      cv.style.opacity = q.fade && q.n - i < 26 && (i >> 2) % 2 ? "0" : "1"; // (blinks out at the end, like things do in games)
      setTimeout(step, i > L ? 60 : 15);
    };
    step();
  }
  function cue(ctx, q) {
    const { name, x, f, d } = q;
    if (name === "prop") return prop(ctx, q);
    if (name === "land") { for (let i = 0; i < 3; i++) small(ctx, "dust", x + rnd(-ctx.S * 0.2, ctx.S * 0.2), f, i % 2 ? 1 : -1); return; }
    if (name === "smoke") return poof(ctx, x, f);
    if (name === "ghost") return ghost(ctx, x, f, d);
    if (name === "clone") return clone(ctx, x, f, d, 1500);
    const D = DEF[name]; if (!D) return small(ctx, name, x, f, d);
    const u = ctx.S / 64, cv = document.createElement("canvas"), g = cv.getContext("2d"), H = D.h + 8; cv.width = D.w; cv.height = H; cv.className = "fx";
    Object.assign(cv.style, { left: x - ctx.x - (D.w / 2) * u + "px", top: f - ctx.y - D.h * u + "px", width: D.w * u + "px", height: H * u + "px", transform: d < 0 ? "scaleX(-1)" : "" });
    (UNDER.has(name) || name.startsWith("portal") ? ctx.layer : ctx.over).appendChild(cv); // (behind the pet, or in front)
    const p = pen(g, D.w / 2, D.h), t0 = performance.now();
    const tick = () => { const t = (performance.now() - t0) / D.ms; if (t >= 1 || !cv.isConnected) return cv.remove(); g.clearRect(0, 0, D.w, H); D.draw(p, t, { ...q, u }); setTimeout(tick, D.ms < 450 ? 16 : 42); }; tick();
  }
  return { add, cue, DEF, pen, UNDER, SIZE, PROPS };
})();
