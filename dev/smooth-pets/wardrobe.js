// Desk Pet: the wardrobe.
//
// Every item draws itself from the skeleton's anchors, so it fits every pet:
//   head  drawn in "hat space": origin on top of the skull, 20 units = half the head's
//         width (a hat drawn once fits a hamster and a unicorn). Gets { t: turn, rx, ry }.
//   face  drawn in head space at the eyes the face just drew.
//   neck  around S.neck (a ring: { x, y, a, b, rot }) with S.chest under the chin.
//   body  painted inside the torso's own shape (the clip it's handed).
//   back  from S.back (the shoulders), behind everything.
// An item may list `plans` it fits (a cape needs shoulders). Names show in the wardrobe.

(() => {
  const A = window.PetArt, G = A.GROUND;
  const { mix, shadeOf, lightOf, lum } = A;
  const I = A.items;
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------------ helpers
  // the top of an ellipse, cut flat at y = cut
  function dome(pen, cx, cy, rx, ry, cut) {
    const p = new Path2D(), s = Math.max(-1, Math.min(1, (cut - cy) / ry)), a0 = Math.asin(s);
    for (let i = 0; i <= 32; i++) { const th = Math.PI - a0 + (i / 32) * (Math.PI + 2 * a0); const x = cx + rx * Math.cos(th), y = cy + ry * Math.sin(th); i ? p.lineTo(x, y) : p.moveTo(x, y); }
    p.closePath();
    return p;
  }
  const front = (pen, cx, cy, rx, ry) => { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); p.closePath(); return p; };
  // a hat brim: the back half, then whatever sits on it, then the front half over it
  function brim(pen, cx, cy, rx, ry, col, middle) {
    pen.part(pen.ell(cx, cy, rx, ry), col, { shade: 0.5 });
    middle();
    pen.part(front(pen, cx, cy, rx, ry), col, { shade: 0.5, line: false });
    pen.stroke(front(pen, cx, cy, rx, ry), null, pen.lw);
  }
  function star(pen, x, y, r, col) { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } pen.part(pen.poly(pts), col, { lw: 0.7, shade: 0.3 }); }
  function shaded(pen, clip, col, k = 1) { const c = pen.c; c.save(); c.clip(clip); c.fillStyle = shadeOf(col); c.fill(clip); c.translate(-0.5 * k, -2.1 * k); c.fillStyle = col; c.fill(clip); c.restore(); }
  const pom = (pen, x, y, r, col) => { const p = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; p.push(pen.circle(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.62)); } pen.part(p, col, { shade: 0.5 }); };
  const beanie = (col, cuff, pattern) => (pen, o) => {
    const d = dome(pen, 0, 8.5, 20, 14.5, 7.5);
    pen.part(d, col, { shade: 1, hi: [-8, -2, 6, 2.6], hiA: 0.3 });
    pen.within(d, (c) => { c.strokeStyle = shadeOf(col, 0.6); c.lineWidth = 1.1; for (let x = -14; x <= 14; x += 4.7) { c.beginPath(); c.moveTo(x * 0.5, -6); c.quadraticCurveTo(x * 0.9, 0, x, 8); c.stroke(); } if (pattern) pattern(c); });
    pen.part(pen.rrect(-21, 4, 42, 6.6, 3.3), cuff, { shade: 0.6, inside: (c) => { c.strokeStyle = shadeOf(cuff, 0.8); c.lineWidth = 0.9; for (let x = -18; x <= 18; x += 3.2) { c.beginPath(); c.moveTo(x, 5.4); c.lineTo(x, 9.2); c.stroke(); } } });
    pom(pen, 0, -7.5, 4.2, cuff);
  };
  const beret = (col) => (pen, o) => {
    const t = o.t;
    pen.part(pen.ell(2 + t * 2, -0.5, 22, 7.6, -0.12), col, { shade: 0.7, hi: [-4, -4, 8, 2.2], hiA: 0.3 });
    pen.part(pen.cap(1 + t * 2, -7.5, 1.6 + t * 2, -10.5, 1.4, 1.1), col, { lw: 0.9, shade: 0.4 });
  };
  const deco = (dx, dy, fn) => (pen, o) => { const c = pen.c; c.save(); c.translate(dx - o.t * 3, dy); fn(pen, o); c.restore(); };

  // ------------------------------------------------------------------ head
  Object.assign(I.head, {
    beanie: { name: "Beanie", draw: beanie("#e8484a", "#f6f1ea") },
    wbeanie: { name: "Winter beanie", draw: beanie("#4f86e0", "#f6f1ea", (c) => { c.fillStyle = "#ffffff"; for (const [x, y] of [[-9, -1], [0, -4], [9, -1]]) { c.fillRect(x - 0.6, y - 2.2, 1.2, 4.4); c.fillRect(x - 2.2, y - 0.6, 4.4, 1.2); } }) },
    cap: { name: "Cap", draw(pen, o) {
      const t = o.t, col = "#3f72d8";
      const d = dome(pen, 0, 10, 19.5, 16.5, 9);
      const bx = t * 17, brx = 15 - t * 3.5, bry = 3.6 - t * 0.6;
      if (t > 0.5) pen.part(pen.ell(bx, 8.6, brx, bry, -0.05), "#24438c", { shade: 0.4 });
      pen.part(d, col, { shade: 1, hi: [-7, -3, 6, 3], hiA: 0.3 });
      pen.within(d, (c) => { c.fillStyle = lightOf(col, 0.5); c.fill(pen.ell(t * 5, 2, 6, 12)); c.strokeStyle = shadeOf(col, 0.7); c.lineWidth = 0.9; c.beginPath(); c.moveTo(t * 4, -6.5); c.lineTo(t * 4, 9); c.stroke(); });
      pen.part(pen.circle(t * 2, -6.4, 1.8), "#24438c", { lw: 0.7, shade: false });
      if (t <= 0.5) pen.part(front(pen, bx, 8.4, brx, bry + 1.6), "#24438c", { shade: 0.4 });
    } },
    crown: { name: "Crown", draw(pen, o) {
      const g = "#ffd23f", P = [[-13, 4.5], [-14.5, -7], [-7.5, -1.5], [0, -10.5], [7.5, -1.5], [14.5, -7], [13, 4.5]];
      pen.part(pen.poly(P), g, { shade: 0.8, hi: [-6, -1, 5, 2], hiA: 0.5 });
      pen.part(pen.rrect(-13.5, 0.5, 27, 5, 1.6), "#f2b51f", { shade: 0.5 });
      for (const [x, y] of [[-14.5, -7.5], [0, -11], [14.5, -7.5]]) pen.part(pen.circle(x, y, 1.9), g, { lw: 0.7, shade: 0.3 });
      for (const [x, col] of [[-7, "#4f86e0"], [0, "#e8484a"], [7, "#4f86e0"]]) pen.part(pen.ell(x, 3, 1.7, 1.5), col, { lw: 0.6, shade: false, hi: [x - 0.5, 2.4, 0.6, 0.4], hiA: 0.9 });
    } },
    tophat: { name: "Top hat", draw(pen, o) {
      const k = "#3a3150";
      brim(pen, 0, 4.5, 24, 4.6, k, () => {
        const cyl = pen.rrect(-13.5, -23, 27, 27.5, 3);
        pen.part(cyl, k, { shade: 0.6, inside: (c) => { c.fillStyle = "#e8484a"; c.fillRect(-14, -3.5, 28, 4.6); c.fillStyle = lightOf(k, 0.4); c.fillRect(-10, -21, 3, 16); } });
      });
    } },
    wizard: { name: "Wizard hat", draw(pen, o) {
      const u = "#8a5cd6";
      brim(pen, 0, 5, 25, 4.8, mix(u, "#3a2a6a", 0.2), () => {
        const cone = pen.smooth([[-18, 6], [-12, -6], [-4, -20], [6, -34], [6, -34], [4, -22], [10, -8], [18, 6], [0, 8]]);
        pen.part(cone, u, { shade: 0.9, hi: [-6, -8, 3, 8], hiA: 0.3 });
        star(pen, -3, -7, 3.2, "#ffd23f"); star(pen, 4, -19, 2.4, "#ffd23f"); pen.flat(pen.circle(8, -4, 1), "#ffd23f");
      });
    } },
    witch: { name: "Witch hat", draw(pen, o) {
      const k = "#2f2840";
      brim(pen, 0, 5, 27, 5, k, () => {
        const cone = pen.smooth([[-17, 6], [-10, -8], [-2, -22], [6, -30], [18, -28], [18, -28], [8, -22], [10, -8], [17, 6], [0, 8]]);
        pen.part(cone, k, { shade: 0.9, hi: [-5, -8, 3, 7], hiA: 0.25 });
        pen.within(cone, (c) => { c.fillStyle = "#ff8a1f"; c.fillRect(-20, -1, 40, 4); });
        pen.part(pen.rrect(-3, -1.6, 6, 5.2, 1), "#ffd23f", { lw: 0.6, shade: false });
      });
    } },
    party: { name: "Party hat", draw(pen, o) {
      const cone = pen.smooth([[-11, 6.5], [-5.5, -9], [0, -24], [0, -24], [5.5, -9], [11, 6.5], [0, 8.5]]);
      pen.part(cone, "#ff7fb0", { shade: 0.8 });
      pen.within(cone, (c) => { c.fillStyle = "#ffd23f"; for (let k = -2; k < 4; k++) { c.beginPath(); c.moveTo(-14, k * 8 - 6); c.lineTo(14, k * 8 - 12); c.lineTo(14, k * 8 - 9); c.lineTo(-14, k * 8 - 3); c.closePath(); c.fill(); } c.fillStyle = "#4f86e0"; for (const [x, y] of [[-4, 2], [3, -8], [-1, -15]]) c.fill(pen.circle(x, y, 1.2)); });
      pom(pen, 0, -24.5, 3.8, "#ffd23f");
    } },
    santa: { name: "Santa hat", draw(pen, o) {
      const p = new Path2D();
      p.moveTo(-20, 7); p.bezierCurveTo(-21, -10, -6, -20, 8, -16); p.bezierCurveTo(16, -13, 22, -6, 24, 3); p.bezierCurveTo(19, -3, 15, -5, 12, -2); p.lineTo(19, 7); p.closePath();
      pen.part(p, "#e2403f", { shade: 0.9, hi: [-8, -8, 6, 3], hiA: 0.3 });
      pen.part(pen.rrect(-22.5, 3.5, 45, 8, 4), "#fbf7f0", { shade: 0.6 });
      pom(pen, 24, 4.5, 4.6, "#fbf7f0");
    } },
    beret: { name: "Director's beret", draw: beret("#3a3150") },
    artist: { name: "Artist's beret", draw: beret("#e2403f") },
    hardhat: { name: "Hard hat", draw(pen, o) {
      const y = "#ffc93f", t = o.t;
      const d = dome(pen, 0, 8.5, 18.5, 15.5, 7.5);
      pen.part(pen.rrect(-22 + t * 1.5, 5, 44 + t * 4, 4.4, 2.2), mix(y, "#d99a1f", 0.4), { shade: 0.4 });
      pen.part(d, y, { shade: 0.9, hi: [-7, -3, 5, 3], hiA: 0.4 });
      pen.part(pen.rrect(-2.6 + t * 2, -7.6, 5.2, 14.5, 2.4), lightOf(y, 0.6), { lw: 0.8, shade: 0.3 });
    } },
    sunhat: { name: "Sun hat", draw(pen, o) {
      const s = "#f2d27a";
      brim(pen, 0, 6, 32, 6.2, s, () => {
        const d = dome(pen, 0, 7, 15.5, 13, 6);
        pen.part(d, s, { shade: 0.8, inside: (c) => { c.fillStyle = "#e8484a"; c.fillRect(-16, 0.5, 32, 4.4); } });
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; pen.part(pen.circle(11 + Math.cos(a) * 1.8, 2.5 + Math.sin(a) * 1.8, 1.6), "#ffffff", { lw: 0.6, shade: false }); }
        pen.flat(pen.circle(11, 2.5, 1.2), "#ffc93f");
      });
    } },
    headphones: { name: "Headphones", draw(pen, o) {
      const R = o.rx, Y = o.ry, t = o.t, c = pen.c, band = "#3a3150", cup = "#e8484a";
      const arc = new Path2D();
      if (t < 0.5) arc.ellipse(0, Y + 1, R + 2.6, Y + 3.4, 0, Math.PI * 1.02, Math.PI * 1.98);
      else { arc.moveTo(-10, Y - 2); arc.quadraticCurveTo(-8, -6, 8, -3); arc.quadraticCurveTo(14, -1, 16, 3); }
      c.lineCap = "round"; c.strokeStyle = pen.ink; c.lineWidth = 6; c.stroke(arc); c.strokeStyle = band; c.lineWidth = 3.6; c.stroke(arc);
      const cups = t < 0.5 ? [-(R + 1.8), R + 1.8] : [-10];
      for (const x of cups) { pen.part(pen.ell(x, Y + 2, 4.6, 6.4), cup, { shade: 0.6, hi: [x - 1.2, Y - 1.5, 1.4, 1.8], hiA: 0.5 }); pen.part(pen.ell(x + (x < 0 ? 2.2 : -2.2), Y + 2, 1.6, 4.4), band, { lw: 0.6, shade: false }); }
    } },
    bow: { name: "Bow", draw: deco(12.5, 3, (pen) => {
      const c = pen.c; c.save(); c.rotate(0.35);
      for (const s of [-1, 1]) pen.part(pen.smooth([[0, 0], [s * 7, -5], [s * 9, -1], [s * 8, 4], [0, 0]]), "#ff7fb0", { shade: 0.6, lw: 1 });
      pen.part(pen.ell(0, 0, 2.4, 2.6), "#e0558f", { lw: 0.8, shade: false });
      c.restore();
    }) },
    flower: { name: "Daisy", draw: deco(13, 3, (pen) => {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; pen.part(pen.ell(Math.cos(a) * 3.6, Math.sin(a) * 3.6, 2.8, 1.9, a), "#ffffff", { lw: 0.8, shade: 0.3 }); }
      pen.part(pen.circle(0, 0, 2.4), "#ffc93f", { lw: 0.7, shade: 0.4 });
    }) },
    leaf: { name: "Leaf", draw: deco(9, 0, (pen) => {
      pen.line([[-1, 4], [1, 0]], "#8a5a2a", 1.2, false);
      pen.part(pen.smooth([[1, 1], [-1, -5], [4, -10], [4, -10], [8, -4], [5, 1]]), "#ff8a2a", { shade: 0.5, lw: 0.9, inside: (c) => { c.strokeStyle = "#d9661a"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(2, 0); c.lineTo(4, -8); c.stroke(); } });
    }) },
    maple: { name: "Maple leaf", draw: deco(10, 0, (pen) => {
      const P = []; const n = 10; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * TAU, r = i % 2 ? 3.4 : 7; P.push([Math.cos(a) * r, Math.sin(a) * r * 0.95]); }
      pen.part(pen.poly(P), "#e2403f", { shade: 0.5, lw: 0.9 }); pen.line([[0, 2], [0, 8]], "#b02a33", 1.2, false);
    }) },
    clover: { name: "Clover", draw: deco(11, 1, (pen) => {
      pen.line([[0, 2], [1.5, 7]], "#2f8a43", 1.2, false);
      for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) pen.part(A.heartPath(pen, Math.cos(a) * 3.2, Math.sin(a) * 3.2, 2.6), "#4fb862", { lw: 0.8, shade: 0.4 });
    }) },
    hearts: { name: "Hearts", draw: deco(9, 0, (pen) => {
      pen.part(A.heartPath(pen, 0, -2, 3.6), "#ff5f8f", { lw: 0.9, shade: 0.4 });
      pen.part(A.heartPath(pen, 7, 3, 2.6), "#ff8fb3", { lw: 0.8, shade: 0.4 });
    }) },
  });

  // ------------------------------------------------------------------ face
  function specs(pen, S, H, fi, dark) {
    const E = fi.eyes; if (!E || !E.length) return;
    const fur = S.d.headColor || S.pal.fur || "#888";
    const frame = dark ? "#2a2236" : lum(fur) < 0.32 ? "#f4e7c8" : "#2a2236";
    const c = pen.c;
    const rings = E.map((e) => ({ x: e.x, y: e.y, rx: e.r * 1.5 * e.sx, ry: e.r * 1.38 }));
    const PX = A.pix();
    if (PX) {
      // pixel glasses: a 1px frame round each eye's box, a bridge, an arm going back side on
      // (the same box the pixel eye uses, plus a pixel all round)
      const k = A.gridScale(c), boxes = E.map((e) => { const g = A.toGrid(c, e.x, e.y), r = e.r * k; let ew = Math.max(2, Math.round(r * 1.55 * e.sx)); const eh = Math.max(3, Math.round(r * 2.1)); if (e.far && ew > 2) ew--; const w = ew + 2, h = eh + 2; return { x0: Math.round(g.x - ew / 2) - 1, y0: Math.round(g.y - eh / 2) - 1, w, h }; }).sort((a, b) => a.x0 - b.x0);
      for (const b of boxes) PX.fx.push({ t: "ring", ...b, col: frame, dark });
      if (boxes.length > 1) { const [a, b] = boxes, y = a.y0 + 1; PX.fx.push({ t: "line", x1: a.x0 + a.w, y1: y, x2: b.x0 - 1, y2: y, col: frame }); }
      if (H.turn > 0.4 && boxes.length) { const a = boxes[0], back = A.toGrid(c, -H.rx * 0.8, 0); PX.fx.push({ t: "line", x1: a.x0 - 1, y1: a.y0 + 1, x2: back.x, y2: a.y0 + 1, col: frame }); }
      return;
    }
    for (const r of rings) {
      const p = pen.ell(r.x, r.y, r.rx, r.ry);
      if (dark) { c.fillStyle = "#1d1726"; c.fill(p); c.save(); c.clip(p); c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.moveTo(r.x - r.rx, r.y - r.ry * 0.2); c.lineTo(r.x - r.rx * 0.2, r.y - r.ry); c.lineTo(r.x + r.rx * 0.2, r.y - r.ry); c.lineTo(r.x - r.rx * 0.6, r.y + r.ry * 0.3); c.closePath(); c.fill(); c.restore(); }
      else { c.fillStyle = "rgba(220,240,255,.22)"; c.fill(p); }
      pen.stroke(p, frame, 1.25);
    }
    if (rings.length > 1) { const [a, b] = rings[0].x < rings[1].x ? rings : [rings[1], rings[0]]; pen.line([[a.x + a.rx, a.y - a.ry * 0.25], [(a.x + b.x) / 2, a.y - a.ry * 0.45], [b.x - b.rx, b.y - b.ry * 0.25]], frame, 1.2); }
    if (H.turn > 0.4) { const a = rings[0].x < rings[1].x ? rings[0] : rings[1]; pen.line([[a.x - a.rx, a.y - a.ry * 0.2], [-H.rx * 0.82, a.y - a.ry * 0.5]], frame, 1.1, false); }
  }
  Object.assign(I.face, {
    glasses: { name: "Glasses", draw: (pen, S, H, fi) => specs(pen, S, H, fi, false) },
    shades: { name: "Sunglasses", draw: (pen, S, H, fi) => specs(pen, S, H, fi, true) },
  });

  // ------------------------------------------------------------------ neck
  // the visible half of the collar ring, as points
  function ring(S, from = 0.06, to = 0.94, b2) {
    const N = S.neck, pts = [], r = N.rot + (S.view === "side" && Math.abs(N.rot) > 0.5 ? Math.PI : 0), b = b2 ?? N.b;
    for (let i = 0; i <= 16; i++) { const th = Math.PI * (from + (to - from) * (i / 16)); const x = N.a * Math.cos(th), y = b * Math.sin(th); pts.push([N.x + x * Math.cos(r) - y * Math.sin(r), N.y + x * Math.sin(r) + y * Math.cos(r)]); }
    return pts;
  }
  function band(pen, pts, col, w, dash) {
    const c = pen.c, p = pen.smooth(pts, false);
    c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = pen.ink; c.lineWidth = w + pen.lw * 2; c.stroke(p);
    c.strokeStyle = col; c.lineWidth = w; c.stroke(p);
    c.strokeStyle = shadeOf(col, 0.8); c.lineWidth = w * 0.35; c.save(); c.translate(0, w * 0.28); c.stroke(p); c.restore();
    if (dash) { c.setLineDash(dash[0]); c.strokeStyle = dash[1]; c.lineWidth = w * 0.9; c.lineCap = "butt"; c.stroke(p); c.setLineDash([]); }
  }
  function bell(pen, x, y) {
    pen.part(pen.circle(x, y + 2.4, 3.1), "#ffd23f", { lw: 0.9, shade: 0.5, hi: [x - 1, y + 1.4, 1, 0.8], hiA: 0.9 });
    pen.line([[x - 1.8, y + 3.2], [x + 1.8, y + 3.2]], "#a87a10", 0.7, false);
    pen.flat(pen.circle(x, y + 4.2, 0.8), "#6a4a08");
  }
  function scarf(col, stripe) {
    return (pen, S) => {
      const pts = ring(S, 0.02, 0.98, S.neck.b + 1);
      const sway = S.sway, mv = S.pose.mode, run = mv === "run" || mv === "air" || mv === "walk";
      if (S.view === "side") {
        // the tail flies out behind from the nape
        const [nx, ny] = pts[0], w = (S.pose.phase % 2) * 1.5;
        const L = run ? 13 : 9;
        const tail = run ? [[nx, ny], [nx - L * 0.5, ny + 1 + w], [nx - L, ny + 3 - w], [nx - L, ny + 3 - w], [nx - L * 0.9, ny + 7], [nx - L * 0.4, ny + 5 + w], [nx + 1, ny + 4]]
          : [[nx + 1, ny], [nx - 3, ny + 3], [nx - 3.5 + sway, ny + L], [nx - 3.5 + sway, ny + L], [nx + 0.5 + sway, ny + L], [nx + 1.5, ny + 3]];
        pen.part(pen.smooth(tail), col, { shade: 0.6, lw: 1 });
      }
      band(pen, pts, col, 5.4, stripe ? [[2, 3.2], stripe] : null);
      if (S.view === "front") {
        const [ex, ey] = pts[Math.round(pts.length * 0.72)];
        const p = pen.smooth([[ex - 2.6, ey - 1], [ex - 3, ey + 6], [ex - 2.4 + sway * 0.6, ey + 11], [ex - 2.4 + sway * 0.6, ey + 11], [ex + 2.6 + sway * 0.6, ey + 11], [ex + 3, ey + 6], [ex + 2.6, ey - 1]]);
        pen.part(p, col, { shade: 0.6, lw: 1, inside: stripe ? (c) => { c.fillStyle = stripe; c.fillRect(ex - 5, ey + 3.5, 10, 1.6); c.fillRect(ex - 5, ey + 7, 10, 1.6); } : null });
      }
    };
  }
  Object.assign(I.neck, {
    scarf: { name: "Scarf", draw: scarf("#e8484a", "#fbf7f0") },
    pipscarf: { name: "Pip's scarf", hidden: true, draw: scarf("#ff6b81", null) },
    bowtie: { name: "Bow tie", draw(pen, S) {
      const { x, y } = S.chest, sx = S.view === "front" ? 1 : 0.62, col = "#3a3150";
      for (const s of [-1, 1]) pen.part(pen.smooth([[x, y], [x + s * 5.5 * sx, y - 3.2], [x + s * 6 * sx, y + 0.2], [x + s * 5.5 * sx, y + 3.4]]), col, { shade: 0.5, lw: 1 });
      pen.part(pen.ell(x, y + 0.1, 1.9 * sx + 0.4, 2), "#e8484a", { lw: 0.8, shade: false });
    } },
    bandana: { name: "Bandana", draw(pen, S) {
      const pts = ring(S, 0.04, 0.96), col = "#e8484a";
      const tri = S.view === "front"
        ? (() => { const a = pts[2], b = pts[pts.length - 3]; return [a, [S.chest.x, S.chest.y + 9], [S.chest.x, S.chest.y + 9], b, [S.chest.x, S.chest.y - 1]]; })()
        : (() => { const a = pts[Math.round(pts.length * 0.35)], b = pts[pts.length - 1]; return [a, [S.chest.x + 1, S.chest.y + 7.5], [S.chest.x + 1, S.chest.y + 7.5], b]; })();
      const p = pen.smooth(tri);
      pen.part(p, col, { shade: 0.6, lw: 1, inside: (c) => { c.fillStyle = "#fbf7f0"; for (let i = -3; i <= 3; i++) for (let j = 0; j < 4; j++) c.fill(pen.circle(S.chest.x + i * 3.2 + (j % 2) * 1.6, S.chest.y - 2 + j * 3, 0.65)); } });
      band(pen, pts, col, 3.4);
    } },
    bell: { name: "Bell collar", draw(pen, S) { band(pen, ring(S), "#e8484a", 3); bell(pen, S.chest.x, S.chest.y - 0.6); } },
  });

  // ------------------------------------------------------------------ body
  // everything is painted inside the torso's own outline, so it fits any body
  const torso = (S, clip) => {
    // upright pets with a face on their body: only below the neck
    if (S.d.merged && S.neck) { const r = new Path2D(); r.rect(0, S.neck.y - 1, 100, 100); return [clip, r]; }
    return [clip];
  };
  function paint(pen, S, clip, fn) {
    const c = pen.c; c.save();
    for (const k of torso(S, clip)) c.clip(k);
    fn(c);
    c.restore();
  }
  const frontX = (S) => (S.view === "front" ? S.chest.x : S.chest.x + 1);
  Object.assign(I.body, {
    sweater: { name: "Striped sweater", draw(pen, S, clip) {
      paint(pen, S, clip, (c) => { shaded(pen, clip, "#e8504a", 1.2); c.fillStyle = "#fbf7f0"; for (let y = (S.neck ? S.neck.y : 50) + 3; y < 100; y += 6) c.fillRect(0, y, 100, 2.4); c.fillStyle = "rgba(60,30,80,.12)"; c.fillRect(0, 90, 100, 10); });
    } },
    hoodie: { name: "Hoodie", draw(pen, S, clip) {
      const col = "#8a6cf0", dk = "#6a4fd6";
      if (S.neck) { const n = S.neck, hx = S.view === "front" ? n.x : n.x - 5; pen.part(pen.ell(hx, n.y - 1.5, S.view === "front" ? n.a * 0.95 : 7, 4.6, S.view === "front" ? 0 : -0.5), dk, { shade: 0.5 }); }
      paint(pen, S, clip, (c) => {
        shaded(pen, clip, col, 1.2);
        const x = frontX(S), y = S.chest.y;
        if (S.view === "front") { c.fillStyle = dk; c.fill(pen.rrect(x - 6, y + 8, 12, 5.5, 2)); c.strokeStyle = "#ffffff"; c.lineWidth = 1; c.lineCap = "round"; for (const s of [-1.8, 1.8]) { c.beginPath(); c.moveTo(x + s, y); c.lineTo(x + s, y + 5); c.stroke(); } }
        else { c.fillStyle = dk; c.fill(pen.rrect(x - 9, y + 6, 8, 5, 2)); }
      });
    } },
    raincoat: { name: "Raincoat", draw(pen, S, clip) {
      paint(pen, S, clip, (c) => {
        shaded(pen, clip, "#ffcc3f", 1.2);
        const x = frontX(S), y = S.chest.y;
        c.fillStyle = "#e0a414"; if (S.view === "front") c.fillRect(x - 0.6, y, 1.2, 40); else c.fillRect(x - 2, y - 2, 1.2, 40);
        c.fillStyle = "#7a5a10"; for (let k = 0; k < 4; k++) c.fill(pen.circle(S.view === "front" ? x + 2 : x - 3.6, y + 3 + k * 4.4, 0.9));
      });
    } },
    tuxedo: { name: "Tuxedo", draw(pen, S, clip) {
      paint(pen, S, clip, (c) => {
        shaded(pen, clip, "#4b4366", 1.2); c.fillStyle = "rgba(255,255,255,.10)"; c.fill(pen.ell(S.body ? S.body.x || 50 : 50, (S.body && S.body.y ? S.body.y - S.body.ry * 0.6 : 60), 14, 4));
        const x = frontX(S), y = S.chest.y;
        c.fillStyle = "#fbf7f0";
        if (S.view === "front") { c.beginPath(); c.moveTo(x - 4.5, y - 2); c.lineTo(x + 4.5, y - 2); c.lineTo(x, y + 13); c.closePath(); c.fill(); c.fillStyle = "#3a3150"; for (const k of [5, 8.5]) c.fill(pen.circle(x, y + k, 0.7)); }
        else { c.beginPath(); c.moveTo(x - 4, y - 3); c.lineTo(x + 6, y - 3); c.lineTo(x + 6, y + 12); c.closePath(); c.fill(); }
      });
      if (!S.wearsNeck && S.chest) I.neck.bowtie.draw(pen, S);
    } },
  });

  // ------------------------------------------------------------------ back
  function wing(pen, x, y, s, flip, a, col) {
    const c = pen.c; c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.rotate(a);
    const P = [[0, 0], [-4, -8], [-11, -15], [-17, -17], [-15, -12], [-19, -10], [-15, -6], [-17, -3], [-12, -1], [-12, 2], [-6, 2]];
    const p = pen.smooth(P);
    pen.part(p, col, { shade: 0.6, lw: 1.1 / s, inside: (cc) => { cc.strokeStyle = shadeOf(col, 0.9); cc.lineWidth = 0.9 / s; for (const [a2, b2] of [[[-6, -3], [-14, -10]], [[-5, 0], [-13, -4]]]) { cc.beginPath(); cc.moveTo(...a2); cc.lineTo(...b2); cc.stroke(); } } });
    c.restore();
  }
  Object.assign(I.back, {
    cape: { name: "Hero cape", plans: ["quad", "upright", "person"],
    // side on, the cape drapes over the back (over the body, under the head)
    over(pen, S) {
      const b = S.body, col = "#e2403f", mv = S.pose.mode, fly = mv === "run" || mv === "air" || mv === "flail" || mv === "walk";
      const w = S.pose.phase % 2 ? 1 : -1, sw = S.sway;
      const L = (x, y) => { const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0); return [b.x + (x * b.rx) * c - (y * b.ry) * s, b.y + (x * b.rx) * s + (y * b.ry) * c]; };
      let P;
      if (S.d.plan === "quad" && S.mode !== "sit") P = [L(0.5, -0.9), L(0.1, -1.1), L(-0.5, -1.0), L(-0.95, -0.6), fly ? L(-1.5, -0.6 + w * 0.15) : L(-1.12, 0.1), fly ? L(-1.45, 0.05 - w * 0.1) : L(-1.05, 0.55 + sw * 0.05), L(-0.6, 0.2), L(-0.1, 0.0), L(0.42, -0.35)];
      else P = [L(0.35, -0.95), L(-0.1, -1.05), L(-0.75, -0.75), fly ? L(-1.4, -0.3 + w * 0.12) : L(-1.12, -0.1), fly ? L(-1.45, 0.4 - w * 0.12) : L(-1.15, 0.7 + sw * 0.05), L(-0.85, 0.95), L(-0.4, 0.75), L(-0.05, -0.2), L(0.3, -0.55)];
      pen.part(pen.smooth(P), col, { shade: 0.8, inside: (c) => { c.fillStyle = "#b02a33"; c.fill(pen.circle(...L(0.42, -0.72), 1.6)); } });
      pen.part(pen.circle(...L(0.42, -0.72), 1.6), "#ffd23f", { lw: 0.7, shade: false });
    },
    draw(pen, S) {
      const B = S.back, col = "#e2403f", sw = S.sway, mv = S.pose.mode, fly = mv === "run" || mv === "air" || mv === "flail";
      if (S.view === "front") {
        const w = (S.body ? S.body.rx : 14) + 4;
        const p = pen.smooth([[B.x - w * 0.55, B.y - 3], [B.x + w * 0.55, B.y - 3], [B.x + w, G - 6], [B.x + w * 1.05, G - 2], [B.x + sw, G - 0.5], [B.x - w * 1.05, G - 2], [B.x - w, G - 6]]);
        pen.part(p, col, { shade: 0.8 });
        return;
      }
      const w2 = S.pose.phase % 2 ? 1.5 : -1.5;
      const P = fly ? [[B.x + 4, B.y - 2], [B.x - 8, B.y - 4 + w2], [B.x - 22, B.y - 6 - w2], [B.x - 30, B.y - 2 + w2], [B.x - 28, B.y + 6], [B.x - 16, B.y + 8 - w2], [B.x - 4, B.y + 8], [B.x + 4, B.y + 4]]
        : [[B.x + 4, B.y - 2], [B.x - 6, B.y - 3], [B.x - 15, B.y + 2], [B.x - 19 + sw, B.y + 15], [B.x - 19 + sw, G - 6], [B.x - 9 + sw * 0.5, G - 5], [B.x - 2, B.y + 10], [B.x + 4, B.y + 4]];
      pen.part(pen.smooth(P), col, { shade: 0.8 });
    } },
    wings: { name: "Angel wings", draw(pen, S) {
      const B = S.back, mv = S.pose.mode, flap = mv === "walk" || mv === "run" || mv === "air" || mv === "flail" ? (S.pose.phase % 2 ? 0.25 : -0.12) : [0, 0.06, 0.1, 0.06][S.pose.tail % 4];
      const col = "#fbf7ff";
      if (S.view === "front") { for (const f of [false, true]) wing(pen, B.x + (f ? 7 : -7), B.y, 1.3, f, -flap, col); return; }
      wing(pen, B.x + 4, B.y - 1, 1.0, false, -0.2 - flap * 0.8, shadeOf(col, 0.6));
      wing(pen, B.x - 1, B.y + 1, 1.25, false, -flap, col);
    } },
  });

  // ------------------------------------------------------------------ hooks for the body plans
  const ITEM_INK = "#2e2236"; // accessories keep their own outline colour on every pet
  A.wearHooks = (pen0, S, wear) => {
    const W = {}, d = S.d, pen = new A.Pen(pen0.c, ITEM_INK, pen0.lw);
    S.wearsBack = !!wear.back; S.wearsNeck = !!wear.neck;
    let neckId = wear.neck;
    if (!neckId && d.neckDefault && !wear.body) neckId = "pipscarf";
    if (wear.back && I.back[wear.back]) {
      const it = I.back[wear.back];
      if (it.over && S.view === "side" && S.body && S.body.ry && d.plan !== "person" && S.mode !== "sleep") W.backOver = () => it.over(pen, S);
      else W.back = () => it.draw(pen, S);
    }
    if (wear.body && I.body[wear.body]) W.outfit = (clip) => I.body[wear.body].draw(pen, S, clip);
    if (neckId && I.neck[neckId] && S.neck) W.neck = () => I.neck[neckId].draw(pen, S);
    if (wear.head && I.head[wear.head]) {
      W.hasHat = true;
      W.hat = (H) => {
        const it = I.head[wear.head], s = (H.rx / 20) * (d.hatScale || 1), c = pen.c;
        c.save();
        c.translate(H.turn * H.rx * 0.1, -H.ry - (d.crownDy || 0));
        c.scale(s, s);
        const hp = new A.Pen(c, pen.ink, pen.lw / s);
        it.draw(hp, { t: H.turn, rx: H.rx / s, ry: (H.ry + (d.crownDy || 0)) / s, S });
        c.restore();
      };
    }
    if (wear.face && I.face[wear.face]) W.face = (H, fi) => I.face[wear.face].draw(pen, S, H, fi);
    return W;
  };

  // ------------------------------------------------------------------ an item on its own (wardrobe tiles)
  A.wearIcon = (slot, id, fit = 48, fitH) => {
    const R = 240, cv = document.createElement("canvas"); cv.width = cv.height = R;
    const c = cv.getContext("2d"); c.scale(R / 100, R / 100);
    const ink = "#3a2a4a", pen = new A.Pen(c, ink, 1.15);
    const d = A.species.cat;
    const S = A.plans.quad.skeleton(d, { mode: "front", phase: 0, tail: 1, eyes: "open" });
    Object.assign(S, { pal: d.pal, ink, d, pose: { mode: "front", phase: 0, tail: 1, eyes: "open" } });
    const W = A.wearHooks(pen, S, { [slot]: id });
    const H = { x: 0, y: 0, rx: 20, ry: 18, turn: 0 };
    if (slot === "head" && W.hat) { c.save(); c.translate(50, 62); W.hat(H); c.restore(); }
    else if (slot === "face" && W.face) { c.save(); c.translate(50, 50); W.face(H, { eyes: [{ x: -8, y: 0, r: 3.6, sx: 1 }, { x: 8, y: 0, r: 3.6, sx: 1 }] }); c.restore(); }
    else if (slot === "neck" && W.neck) { S.neck = { x: 50, y: 40, a: 13, b: 3, rot: 0 }; S.chest = { x: 50, y: 43 }; W.neck(); }
    else if (slot === "body" && W.outfit) {
      const shirt = pen.smooth([[38, 30], [44, 28], [50, 31], [56, 28], [62, 30], [70, 38], [66, 44], [62, 41], [62, 66], [38, 66], [38, 41], [34, 44], [30, 38]]);
      S.neck = { x: 50, y: 30, a: 6, b: 2, rot: 0 }; S.chest = { x: 50, y: 33 }; S.wearsNeck = true;
      pen.part(shirt, "#ffffff", { shade: false });
      W.outfit(shirt);
    } else if (slot === "back" && W.back) { S.back = { x: 50, y: 40 }; S.body = { rx: 12 }; S.pose.mode = "front"; W.back(); }
    // pixel mode: snap the item to the same 48px grid the pets use, then scale it up in whole pixels
    if (A.pixel) {
      const g = A.pixelize(cv, 48, "#2e2236"), gd = g.getContext("2d").getImageData(0, 0, 48, 48).data;
      let x0 = 48, y0 = 48, x1 = -1, y1 = -1;
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (gd[(y * 48 + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const out = document.createElement("canvas");
      if (x1 < 0) { out.width = out.height = 1; return out; }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.max(2, Math.floor(Math.min(fit / bw, (fitH || fit) / bh)));
      out.width = bw; out.height = bh;
      out.getContext("2d").drawImage(g, x0, y0, bw, bh, 0, 0, bw, bh);
      out.className = "pixelated";
      out.style.width = bw * k + "px"; out.style.height = bh * k + "px";
      return out;
    }
    // crop to what was drawn, then fit the tile
    const data = c.getImageData(0, 0, R, R).data;
    let x0 = R, y0 = R, x1 = -1, y1 = -1;
    for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) if (data[(y * R + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const out = document.createElement("canvas");
    if (x1 < 0) { out.width = out.height = 1; return out; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min((fit * 2) / bw, ((fitH || fit) * 2) / bh);
    out.width = Math.ceil(bw * k); out.height = Math.ceil(bh * k);
    out.getContext("2d").drawImage(cv, x0, y0, bw, bh, 0, 0, out.width, out.height);
    out.style.width = out.width / 2 + "px"; out.style.height = out.height / 2 + "px";
    return out;
  };
})();
