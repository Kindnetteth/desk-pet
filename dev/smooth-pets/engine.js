// Desk Pet art engine.
//
// Every pet is drawn from smooth shapes on a skeleton (body, head, legs, tail) in a
// 100x100 box with the ground at y=96, facing right. A pose only moves the bones.
// The skeleton also reports exact anchor points (top of the head, eyes, neck, chest,
// shoulders, torso shape) and every wardrobe item is drawn from those anchors, so an
// item fits every pet in every pose without guessing.
//
//   pets/engine.js    this file: colours, the pen, faces, outlines, cache, the public API
//   pets/animals.js   the body plans (quad, upright, blob, robot) and every animal
//   pets/people.js    the chibi people
//   pets/wardrobe.js  hats, glasses, collars, outfits, capes and wings
//
// Adding a pet: one entry in animals.js. Adding an item: one entry in wardrobe.js.

(() => {
  const GROUND = 96;
  const Art = (window.PetArt = { GROUND, species: {}, plans: {}, items: { head: {}, face: {}, neck: {}, body: {}, back: {} } });
  // Pixel art: every frame is drawn from the same skeleton, then snapped to a pixel grid
  // (animals 48x48, people 64x64) with a 1px outline, and the face is placed pixel by pixel.
  // Art.pixel = false gives the smooth version instead.
  Art.pixel = true;
  let PIX = null; // while a pixel frame is being drawn: { fx: [...] } (faces and glasses to place after snapping)
  Art.pix = () => PIX;

  // ------------------------------------------------------------------ colour
  const hexRGB = (h) => {
    h = String(h || "#000").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h.slice(0, 6), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
  const rgbHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => { const A = hexRGB(a), B = hexRGB(b); return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  const lum = (c) => { const [r, g, b] = hexRGB(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  // cool, slightly purple shadows and warm highlights read as "soft light from above"
  const shadeOf = (c, k = 1) => mix(c, lum(c) < 0.25 ? "#000000" : "#4b3772", (lum(c) < 0.25 ? 0.35 : 0.24) * k);
  const lightOf = (c, k = 1) => mix(c, "#fffaf0", 0.42 * k);
  const inkOf = (c) => mix(c, "#1c1226", 0.82);
  Object.assign(Art, { mix, lum, shadeOf, lightOf, inkOf, hexRGB });

  // ------------------------------------------------------------------ the pen
  // Parts are drawn "stroke under, fill over": the outline is stroked twice as thick,
  // then the fill covers its inner half. Several shapes drawn as one part merge with a
  // single clean outline (a muzzle on a head, cheeks on a face).
  class Pen {
    constructor(ctx, ink, lw = 1.25) { this.c = ctx; this.ink = ink; this.lw = lw; }
    ell(cx, cy, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(cx, cy, Math.max(0.05, rx), Math.max(0.05, ry), rot, 0, Math.PI * 2); return p; }
    circle(cx, cy, r) { return this.ell(cx, cy, r, r); }
    // a capsule with a radius at each end (a leg, a tail, an arm)
    cap(x1, y1, x2, y2, r1, r2 = r1) {
      const p = new Path2D(), dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 0.001;
      const a = Math.atan2(dy, dx), k = Math.asin(Math.max(-1, Math.min(1, (r1 - r2) / d)));
      p.arc(x1, y1, r1, a + Math.PI / 2 + k, a - Math.PI / 2 - k);
      p.arc(x2, y2, r2, a - Math.PI / 2 - k, a + Math.PI / 2 + k);
      p.closePath();
      return p;
    }
    rrect(x, y, w, h, r) { const p = new Path2D(); r = Math.min(r, w / 2, h / 2); p.roundRect ? p.roundRect(x, y, w, h, r) : p.rect(x, y, w, h); return p; }
    poly(pts) { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; }
    // a smooth closed (or open) curve through the midpoints of these points
    smooth(pts, closed = true) {
      const p = new Path2D(), n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (closed) {
        const s = m(pts[n - 1], pts[0]);
        p.moveTo(s[0], s[1]);
        for (let i = 0; i < n; i++) { const q = pts[i], e = m(q, pts[(i + 1) % n]); p.quadraticCurveTo(q[0], q[1], e[0], e[1]); }
        p.closePath();
      } else {
        p.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < n - 1; i++) { const e = m(pts[i], pts[i + 1]); p.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); }
        p.lineTo(pts[n - 1][0], pts[n - 1][1]);
      }
      return p;
    }
    // a tapered tube along a curve (tails): points with a radius each
    tube(pts) {
      // left side forward, right side back, round caps
      const L = [], R = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let nx = -(b[1] - a[1]), ny = b[0] - a[0];
        const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
        const r = pts[i][2];
        L.push([pts[i][0] + nx * r, pts[i][1] + ny * r]);
        R.push([pts[i][0] - nx * r, pts[i][1] - ny * r]);
      }
      const p = new Path2D(), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const side = (S, first) => {
        if (first) p.moveTo(S[0][0], S[0][1]); else p.lineTo(S[0][0], S[0][1]);
        for (let i = 1; i < S.length - 1; i++) { const e = m(S[i], S[i + 1]); p.quadraticCurveTo(S[i][0], S[i][1], e[0], e[1]); }
        p.lineTo(S[S.length - 1][0], S[S.length - 1][1]);
      };
      side(L, true);
      const e = pts[pts.length - 1], s = pts[0];
      const ae = Math.atan2(L[L.length - 1][1] - e[1], L[L.length - 1][0] - e[0]);
      p.arc(e[0], e[1], e[2], ae, ae - Math.PI, true);
      side(R.reverse(), false);
      const as = Math.atan2(R[R.length - 1][1] - s[1], R[R.length - 1][0] - s[0]);
      p.arc(s[0], s[1], s[2], as, as - Math.PI, true);
      p.closePath();
      return p;
    }
    union(paths) { const p = new Path2D(); for (const q of paths) if (q) p.addPath(q); return p; }
    // one part: outline, fill, soft shading (shadow along the bottom, optional highlight)
    part(paths, col, o = {}) {
      const c = this.c, list = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
      if (!list.length) return;
      const U = list.length > 1 ? this.union(list) : list[0];
      if (PIX && PIX.ids && o.line !== false) { // which part is where (for the inner outlines)
        const id = ++PIX.n, ic = PIX.ids;
        ic.setTransform(c.getTransform()); ic.fillStyle = "rgb(" + (id >> 8) + "," + (id & 255) + ",7)"; ic.fill(U, "nonzero");
      }
      if (o.line !== false && !PIX) {
        c.lineJoin = "round"; c.lineCap = "round"; c.strokeStyle = o.ink || this.ink; c.lineWidth = (o.lw || this.lw) * 2;
        for (const p of list) c.stroke(p);
      }
      c.save();
      c.clip(U, "nonzero");
      if (o.shade === false) { c.fillStyle = col; c.fill(U); }
      else {
        const k = o.shade || 1;
        c.fillStyle = o.shadeCol || shadeOf(col); c.fill(U);
        c.translate(-0.5 * k, -2.1 * k); c.fillStyle = col; c.fill(U); c.translate(0.5 * k, 2.1 * k);
      }
      if (o.hi) { c.globalAlpha = o.hiA || 0.55; c.fillStyle = lightOf(col, 1.2); c.fill(this.ell(...o.hi)); c.globalAlpha = 1; }
      if (o.inside) o.inside(c);
      c.restore();
    }
    // flat fill, no outline (markings, patches, inner ears)
    flat(path, col, alpha = 1) { const c = this.c; c.globalAlpha = alpha; c.fillStyle = col; c.fill(path); c.globalAlpha = 1; }
    // a clipped flat fill: markings that stay inside a part
    within(clip, fn) { const c = this.c; c.save(); c.clip(clip); fn(c); c.restore(); }
    // a stroked line (whiskers, mouths, closed eyes)
    line(pts, col, w, smooth = true) {
      const c = this.c, p = smooth && pts.length > 2 ? this.smooth(pts, false) : this.poly(pts);
      c.lineJoin = "round"; c.lineCap = "round"; c.strokeStyle = col || this.ink; c.lineWidth = PIX ? Math.max(w || this.lw, 2.3) : w || this.lw;
      if (!(smooth && pts.length > 2)) { const q = new Path2D(); pts.forEach((pt, i) => (i ? q.lineTo(pt[0], pt[1]) : q.moveTo(pt[0], pt[1]))); c.stroke(q); return; }
      c.stroke(p);
    }
    stroke(path, col, w) { if (PIX) return; const c = this.c; c.lineJoin = "round"; c.lineCap = "round"; c.strokeStyle = col || this.ink; c.lineWidth = w || this.lw; c.stroke(path); }
  }
  Art.Pen = Pen;

  // ------------------------------------------------------------------ faces
  // eyes: open · blink · closed · happy · love · focus · surprised · dizzy
  function heartPath(pen, x, y, s) {
    const p = new Path2D();
    p.moveTo(x, y + s * 0.95);
    p.bezierCurveTo(x - s * 1.5, y + s * 0.1, x - s * 1.0, y - s * 1.05, x, y - s * 0.35);
    p.bezierCurveTo(x + s * 1.0, y - s * 1.05, x + s * 1.5, y + s * 0.1, x, y + s * 0.95);
    p.closePath();
    return p;
  }
  Art.heartPath = heartPath;
  function eye(pen, x, y, r, kind, pal, sx = 1) {
    const c = pen.c, ink = pal.eye || "#1d1424", w = Math.max(0.9, r * 0.42);
    switch (kind) {
      case "blink":
        pen.line([[x - r * 0.75 * sx, y + r * 0.1], [x, y + r * 0.28], [x + r * 0.75 * sx, y + r * 0.1]], ink, w); return;
      case "closed": // content, sleepy: a soft downward curve
        pen.line([[x - r * 0.8 * sx, y - r * 0.05], [x, y + r * 0.45], [x + r * 0.8 * sx, y - r * 0.05]], ink, w); return;
      case "happy":
        pen.line([[x - r * 0.8 * sx, y + r * 0.35], [x, y - r * 0.45], [x + r * 0.8 * sx, y + r * 0.35]], ink, w); return;
      case "love": {
        const h = heartPath(pen, x, y, r * 0.95);
        pen.part(h, "#ff4f7d", { lw: 0.7, ink: "#9a1f45", shade: 0.4 });
        c.fillStyle = "#ffffff"; c.fill(pen.circle(x - r * 0.38, y - r * 0.28, r * 0.2));
        return;
      }
      case "dizzy": {
        const p = new Path2D();
        for (let i = 0; i <= 40; i++) { const a = i * 0.42, rr = (i / 40) * r; const px = x + Math.cos(a) * rr * sx, py = y + Math.sin(a) * rr; i ? p.lineTo(px, py) : p.moveTo(px, py); }
        pen.stroke(p, ink, Math.max(0.7, r * 0.26)); return;
      }
      case "surprised": {
        pen.part(pen.ell(x, y, r * 0.95 * sx, r * 1.12), "#ffffff", { lw: 0.65, ink, shade: 0.3 });
        c.fillStyle = ink; c.fill(pen.ell(x, y + r * 0.1, r * 0.42 * sx, r * 0.5));
        c.fillStyle = "#ffffff"; c.fill(pen.circle(x + r * 0.14, y - r * 0.12, r * 0.15));
        return;
      }
    }
    // open (and focus: a lid across the top)
    c.save();
    if (kind === "focus") { const k = new Path2D(); k.rect(x - r * 2, y - r * 0.18, r * 4, r * 3); c.clip(k); }
    c.fillStyle = ink; c.fill(pen.ell(x, y, r * 0.8 * sx, r));
    if (pal.iris) {
      c.fillStyle = pal.iris; c.fill(pen.ell(x, y + r * 0.12, r * 0.64 * sx, r * 0.78));
      c.fillStyle = mix(pal.iris, "#ffffff", 0.35); c.fill(pen.ell(x, y + r * 0.5, r * 0.46 * sx, r * 0.32));
      c.fillStyle = ink;
      if (pal.slit) c.fill(pen.ell(x, y + r * 0.1, r * 0.17 * sx, r * 0.66)); else c.fill(pen.ell(x, y + r * 0.08, r * 0.36 * sx, r * 0.46));
    } else {
      // a soft lighter bottom on dark eyes, so they don't read as holes
      c.fillStyle = mix(ink, "#8a7aa8", 0.35); c.fill(pen.ell(x, y + r * 0.55, r * 0.5 * sx, r * 0.3));
    }
    c.fillStyle = pal.eyeHL || "#ffffff";
    c.fill(pen.circle(x + r * 0.26 * sx, y - r * 0.36, r * 0.34));
    c.fill(pen.circle(x - r * 0.3 * sx, y + r * 0.38, r * 0.14));
    c.restore();
    if (kind === "focus") pen.line([[x - r * 0.95 * sx, y - r * 0.12], [x + r * 0.95 * sx, y - r * 0.22]], ink, w * 0.9, false);
  }
  // mouths: cat "w", a smile, a small open mouth
  function mouth(pen, x, y, s, style, kind, pal) {
    const ink = pal.mouth || pal.eye || "#1d1424", w = Math.max(0.7, s * 0.24);
    const open = kind === "happy" || kind === "love" || kind === "surprised";
    if (kind === "surprised") { pen.part(pen.ell(x, y + s * 0.5, s * 0.42, s * 0.55), "#7a2a3c", { lw: 0.55, ink, shade: false }); return; }
    if (open && style !== "beak") {
      const p = new Path2D(); p.moveTo(x - s * 0.75, y + s * 0.05); p.quadraticCurveTo(x, y + s * 0.05, x + s * 0.75, y + s * 0.05); p.quadraticCurveTo(x + s * 0.55, y + s * 1.15, x, y + s * 1.15); p.quadraticCurveTo(x - s * 0.55, y + s * 1.15, x - s * 0.75, y + s * 0.05); p.closePath();
      pen.part(p, "#8c2f45", { lw: 0.55, ink, shade: false, inside: (c) => { c.fillStyle = "#ff8aa3"; c.fill(pen.ell(x, y + s * 1.05, s * 0.45, s * 0.35)); } });
      return;
    }
    if (style === "cat") { pen.line([[x - s * 0.8, y + s * 0.05], [x - s * 0.4, y + s * 0.42], [x, y + s * 0.05]], ink, w); pen.line([[x, y + s * 0.05], [x + s * 0.4, y + s * 0.42], [x + s * 0.8, y + s * 0.05]], ink, w); return; }
    if (style === "wide") { pen.line([[x - s * 1.3, y - s * 0.1], [x, y + s * 0.55], [x + s * 1.3, y - s * 0.1]], ink, w); return; }
    if (style === "none") return;
    pen.line([[x - s * 0.55, y], [x, y + s * 0.42], [x + s * 0.55, y]], ink, w);
  }
  Object.assign(Art, { eye, mouth });

  // A standard face, laid out in head space (origin at the head's centre, unrotated).
  //   F: { eyeY, sep, r, noseY, mouthY, nose, mouth, blush } overrides, all in fractions of the head
  // returns the eye positions (head space) so glasses can find them
  function face(pen, H, pal, pose, F = {}) {
    const t = H.turn, rx = H.rx, ry = H.ry;
    const shift = t * rx * (F.shift ?? 0.27);
    const sep = rx * (F.sep ?? 0.4), r = rx * (F.r ?? 0.175), ey = ry * (F.eyeY ?? 0.1);
    const far = { x: -sep * (1 - 0.32 * t) + shift, y: ey, r: r * (1 - 0.06 * t), sx: 1 - 0.18 * t, far: t > 0.3 };
    const near = { x: sep * (1 - 0.04 * t) + shift, y: ey, r, sx: 1 };
    const cx = (far.x + near.x) / 2 + t * rx * 0.03;
    const kind = pose.mode === "sleep" ? "closed" : pose.eyes || "open";
    if (PIX) {
      const ny = ry * (F.noseY ?? 0.4), my = ry * (F.mouthY ?? 0.5);
      const at = (x, y) => Art.toGrid(pen.c, x, y), k = Art.gridScale(pen.c);
      for (const e of [far, near]) { const g = at(e.x, e.y); PIX.fx.push({ t: "eye", x: g.x, y: g.y, r: e.r * k, sx: e.sx, kind, pal, far: e === far && t > 0.3 }); if (pal.blush && kind !== "closed") { const b = at(e.x + (e === near ? 0.15 : -0.15) * r, e.y + r * 1.6); PIX.fx.push({ t: "blush", x: b.x, y: b.y, w: e === far && t > 0.3 ? 1 : 2, col: pal.blush }); } }
      if (F.nose !== false) { const g = at(cx + t * rx * 0.05, ny); PIX.fx.push({ t: "nose", x: g.x, y: g.y, w: rx * (F.noseW ?? 0.085) * 2 * k, col: pal.nose || "#3a2420" }); }
      if (F.mouth !== "none") { const g = at(cx + t * rx * 0.05, my); PIX.fx.push({ t: "mouth", x: g.x, y: g.y, style: F.mouth || "smile", kind, col: pal.mouth || pal.eye || "#1d1424" }); }
      return { eyes: [far, near], cx, ny, my };
    }
    if (pal.blush && kind !== "closed") for (const e of [far, near]) pen.flat(pen.ell(e.x + (e === near ? 0.4 : -0.4) * r * 0.4, e.y + r * 1.55, r * 0.78 * e.sx, r * 0.42), pal.blush, 0.65);
    for (const e of [far, near]) eye(pen, e.x, e.y, e.r, kind, pal, e.sx);
    const ny = ry * (F.noseY ?? 0.4), my = ry * (F.mouthY ?? 0.5), s = rx * 0.11;
    if (F.nose !== false) {
      const nw = rx * (F.noseW ?? 0.085), nh = nw * 0.75, nx = cx + t * rx * 0.05;
      const p = new Path2D(); p.moveTo(nx - nw, ny - nh * 0.6); p.quadraticCurveTo(nx, ny - nh * 1.0, nx + nw, ny - nh * 0.6); p.quadraticCurveTo(nx + nw * 0.4, ny + nh * 0.8, nx, ny + nh * 0.8); p.quadraticCurveTo(nx - nw * 0.4, ny + nh * 0.8, nx - nw, ny - nh * 0.6); p.closePath();
      pen.part(p, pal.nose || "#3a2420", { lw: 0.5, shade: false });
      pen.c.fillStyle = "rgba(255,255,255,.55)"; pen.c.fill(pen.ell(nx - nw * 0.35, ny - nh * 0.3, nw * 0.3, nh * 0.22));
    }
    if (F.mouth !== "none") mouth(pen, cx + t * rx * 0.05, my, s, F.mouth || "smile", kind, pal);
    return { eyes: [far, near], cx, ny, my };
  }
  Art.face = face;

  // ------------------------------------------------------------------ pixel art
  // canvas units -> grid pixels (the frame canvas is the grid times SS)
  let GRID = 48, SS = 6;
  Art.toGrid = (c, x, y) => { const m = c.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f; return { x: X / SS, y: Y / SS }; };
  Art.gridScale = (c) => { const m = c.getTransform(); return Math.hypot(m.a, m.b) / SS; };
  // each grid cell takes the colour that covers most of it; then a 1px outline goes round the silhouette
  function pixelize(src, G, ink, idc) {
    const n = src.width, k = n / G, d = src.getContext("2d").getImageData(0, 0, n, n).data;
    const idd = idc && idc.getContext("2d").getImageData(0, 0, n, n).data, ids = new Int32Array(G * G);
    const out = document.createElement("canvas"); out.width = out.height = G;
    const o = out.getContext("2d"), img = o.createImageData(G, G), od = img.data;
    const filled = new Uint8Array(G * G);
    const step = Math.max(1, Math.floor(k / 4)), need = Math.ceil(k / step) ** 2 * 0.42;
    for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
      const tally = new Map(), it = new Map(); let solid = 0, best = 0, bestK = 0, ib = 0, bestI = 0;
      for (let y = gy * k + (step >> 1); y < (gy + 1) * k; y += step) for (let x = gx * k + (step >> 1); x < (gx + 1) * k; x += step) {
        const i = (y * n + x) * 4; if (d[i + 3] < 150) continue;
        solid++;
        const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2], v = (tally.get(key) || 0) + 1;
        tally.set(key, v); if (v > best) { best = v; bestK = key; }
        if (idd && idd[i + 3] > 200 && idd[i + 2] === 7) { const id = (idd[i] << 8) | idd[i + 1], u = (it.get(id) || 0) + 1; it.set(id, u); if (u > ib) { ib = u; bestI = id; } }
      }
      if (solid < need) continue;
      const j = (gy * G + gx) * 4;
      od[j] = bestK >> 16; od[j + 1] = (bestK >> 8) & 255; od[j + 2] = bestK & 255; od[j + 3] = 255; filled[gy * G + gx] = 1; ids[gy * G + gx] = bestI;
    }
    const [ir, ig, ib] = hexRGB(ink);
    // inner outlines: where a part lies in front of another, the pixel behind it darkens
    if (idd) {
      const dark = new Uint8Array(G * G);
      for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
        const i = y * G + x, a = ids[i]; if (!filled[i] || !a) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) continue; const b = ids[Y * G + X]; if (filled[Y * G + X] && b > a) { dark[i] = 1; break; } }
      }
      for (let i = 0; i < G * G; i++) if (dark[i]) { const j = i * 4; od[j] = od[j] * 0.45 + ir * 0.55; od[j + 1] = od[j + 1] * 0.45 + ig * 0.55; od[j + 2] = od[j + 2] * 0.45 + ib * 0.55; }
    }
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      if (filled[y * G + x]) continue;
      if ((x > 0 && filled[y * G + x - 1]) || (x < G - 1 && filled[y * G + x + 1]) || (y > 0 && filled[(y - 1) * G + x]) || (y < G - 1 && filled[(y + 1) * G + x])) {
        const j = (y * G + x) * 4; od[j] = ir; od[j + 1] = ig; od[j + 2] = ib; od[j + 3] = 255;
      }
    }
    o.putImageData(img, 0, 0);
    return out;
  }
  Art.pixelize = pixelize;
  // faces, pixel by pixel (eyes the size the face asked for, so every expression reads)
  const EYE4 = (I, W) => [[I[0], W, W, I[0]], [I[0], W, I[1], I[0]], [I[1], I[1], I[1], I[1]], [I[1], I[2], I[2], I[1]], [null, I[2], I[2], null]];
  const EYE3 = (I, W) => [[I[0], W, I[0]], [I[0], I[1], I[0]], [I[1], I[2], I[1]], [null, I[2], null]];
  function paintFx(cv, fx) {
    const o = cv.getContext("2d"), G = cv.width;
    const P = (x, y, col) => { if (!col) return; x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= G || y >= G) return; o.fillStyle = col; o.fillRect(x, y, 1, 1); };
    for (const f of fx) {
      if (f.t === "blush") { for (let i = 0; i < f.w; i++) P(f.x - f.w / 2 + i + 0.5, f.y, f.col); continue; }
      if (f.t === "nose") { const w = f.w >= 1.6 ? 2 : 1; for (let i = 0; i < w; i++) P(f.x - w / 2 + i + 0.5, f.y, f.col); continue; }
      if (f.t === "mouth") {
        const x = Math.round(f.x - 0.5), y = Math.round(f.y), c = f.col, open = f.kind === "happy" || f.kind === "love";
        if (f.kind === "surprised") { P(x, y, "#7a2a3c"); P(x, y + 1, "#7a2a3c"); continue; }
        if (f.style === "wide") { P(x - 2, y, c); P(x - 1, y + 1, c); P(x, y + 1, c); P(x + 1, y + 1, c); P(x + 2, y, c); continue; }
        if (open) { P(x, y, "#8c2f45"); P(x + 1, y, "#8c2f45"); P(x, y + 1, "#ff8aa3"); P(x + 1, y + 1, "#ff8aa3"); continue; }
        continue; // (resting: just the nose, like classic pixel pets)
      }
      if (f.t === "ring") { // glasses / sunglasses
        const { x0, y0, w, h } = f;
        if (f.dark) { for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) P(x, y, "#1d1726"); P(x0 + 1, y0 + 1, "#8e84a8"); }
        for (let x = x0 + 1; x < x0 + w - 1; x++) { P(x, y0, f.col); P(x, y0 + h - 1, f.col); }
        for (let y = y0 + 1; y < y0 + h - 1; y++) { P(x0, y, f.col); P(x0 + w - 1, y, f.col); }
        continue;
      }
      if (f.t === "line") { const n = Math.max(1, Math.round(Math.hypot(f.x2 - f.x1, f.y2 - f.y1))); for (let i = 0; i <= n; i++) P(f.x1 + ((f.x2 - f.x1) * i) / n, f.y1 + ((f.y2 - f.y1) * i) / n, f.col); continue; }
      if (f.t !== "eye") continue;
      // an eye: its box on the grid
      const pal = f.pal, D = pal.eye || "#1d1424", HL = pal.eyeHL || "#ffffff";
      let w = Math.max(2, Math.round(f.r * 1.55 * f.sx)), h = Math.max(3, Math.round(f.r * 2.1));
      if (f.far && w > 2) w--;
      const x0 = Math.round(f.x - w / 2), y0 = Math.round(f.y - h / 2), xr = x0 + w - 1, yb = y0 + h - 1;
      switch (f.kind) {
        case "blink": for (let x = x0; x <= xr; x++) P(x, yb - 1, D); break;
        case "closed": for (let x = x0; x <= xr; x++) P(x, yb - (x === x0 || x === xr ? 1 : 0), D); break;
        case "happy": for (let x = x0; x <= xr; x++) P(x, y0 + 1 + (x === x0 || x === xr ? 1 : 0), D); if (w === 2) { P(x0, y0 + 2, D); P(xr, y0 + 1, D); } break;
        case "love": { const R = "#ff3d6e"; if (w >= 3) { P(x0, y0 + 1, R); P(xr, y0 + 1, R); for (let x = x0; x <= xr; x++) P(x, y0 + 2, R); for (let x = x0 + 1; x < xr; x++) P(x, y0 + 3, R); if (w > 3) { P(x0 + 1, y0 + 1, R); P(xr - 1, y0 + 1, R); } } else { for (let y = y0 + 1; y <= y0 + 2; y++) { P(x0, y, R); P(xr, y, R); } } break; }
        case "dizzy": for (let x = x0; x <= xr; x++) { P(x, y0, D); P(x, yb, D); } for (let y = y0; y <= yb; y++) { P(x0, y, D); P(xr, y, D); } P((x0 + xr) / 2, (y0 + yb) / 2, pal.iris || D); break;
        case "surprised": for (let x = x0; x <= xr; x++) for (let y = y0 - 1; y <= yb; y++) P(x, y, D); P(xr, y0 - 1, HL); if (w > 2) P(xr - 1, y0 - 1, HL); break;
        default: {
          const focus = f.kind === "focus", top = focus ? y0 + 1 : y0;
          if (pal.grad) {
            const I = [pal.grad[0], pal.grad[1], pal.grad[2]], rows = w >= 4 ? EYE4(I, HL) : EYE3(I, HL);
            const ww = rows[0].length;
            for (let x = x0 - 1; x <= x0 + ww; x++) P(x, top - 1, D); // lash
            rows.forEach((r, j) => { if (focus && j === rows.length - 1) return; r.forEach((col, i) => P(x0 + i, top + j, col)); });
            break;
          }
          for (let x = x0; x <= xr; x++) for (let y = top; y <= yb; y++) P(x, y, D);
          if (pal.iris && w >= 3) { for (let y = top + 1; y <= yb; y++) { P(x0, y, pal.iris); P(xr, y, pal.iris); } if (pal.slit) for (let y = top + 1; y <= yb; y++) { if (w > 3) P(x0 + 1, y, pal.iris); } }
          else if (pal.iris) for (let y = top + 1; y <= yb; y++) P(x0, y, pal.iris);
          if (w >= 3 && h >= 4 && !focus) { P(x0, y0, null); }
          P(xr, top, HL); if (w >= 3 && h >= 5) P(xr - 1, top, HL);
          if (focus) for (let x = x0; x <= xr; x++) P(x, y0, pal.lid || D);
        }
      }
    }
  }

  // ------------------------------------------------------------------ outline pass
  let scratch = null;
  function withOutline(src, ink, rpx) {
    const R = src.width;
    if (!scratch || scratch.width !== R) { scratch = document.createElement("canvas"); scratch.width = scratch.height = R; }
    const t = scratch.getContext("2d");
    t.globalCompositeOperation = "source-over";
    t.clearRect(0, 0, R, R);
    const n = 16;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; t.drawImage(src, Math.cos(a) * rpx, Math.sin(a) * rpx); }
    t.globalCompositeOperation = "source-in";
    t.fillStyle = ink; t.fillRect(0, 0, R, R);
    t.globalCompositeOperation = "source-over";
    const out = document.createElement("canvas"); out.width = out.height = R;
    const o = out.getContext("2d");
    o.drawImage(scratch, 0, 0); o.drawImage(src, 0, 0);
    return out;
  }

  // ------------------------------------------------------------------ species + wear lookups
  const ALIASES = { kitty: "cat", sprout: "cat", pup: "shiba" };
  const resolve = (id) => (Art.species[id] ? id : ALIASES[id] || "cat");
  const parseWear = (w) => {
    const o = {};
    for (const part of String(w || "").split(",")) { if (!part) continue; const [k, v] = part.includes(":") ? part.split(":") : ["head", part]; if (v) o[k] = v; }
    return o;
  };
  // the body each pet has decides what it can wear (a slime has no neck for a scarf)
  function fits(species, slot, id) {
    const d = Art.species[resolve(species)];
    const it = Art.items[slot] && Art.items[slot][id];
    if (!d) return false;
    if (!id) return true;
    if (!it) return slot === "head"; // (seasonal bits drawn by name)
    const can = d.wears || (Art.plans[d.plan] && Art.plans[d.plan].wears) || ["head", "face", "neck", "body", "back"];
    if (!can.includes(slot)) return false;
    if (d.noWear && d.noWear.includes(id)) return false;
    if (it.plans && !it.plans.includes(d.plan)) return false;
    return true;
  }

  // ------------------------------------------------------------------ drawing a frame
  // pose: { mode, phase (0..7), tail (0..3), eyes, wear }
  const MODES = ["stand", "walk", "run", "sit", "sleep", "front", "crouch", "air", "flail", "bow"];
  function drawFrame(species, pose, R) {
    const id = resolve(species), d = Art.species[id];
    const plan = Art.plans[d.plan];
    const pixel = Art.pixel;
    const G = d.plan === "person" ? 64 : 48;
    let idc = null;
    if (pixel) { R = G * SS; idc = document.createElement("canvas"); idc.width = idc.height = R; PIX = { fx: [], n: 0, ids: idc.getContext("2d") }; }
    const cv = document.createElement("canvas"); cv.width = cv.height = R;
    const c = cv.getContext("2d");
    c.scale(R / 100, R / 100);
    const pal = d.pal;
    const ink = pal.ink || inkOf(pal.fur || pal.body || "#806070");
    const pen = new Pen(c, ink, 1.15);
    const p = { mode: MODES.includes(pose.mode) ? pose.mode : "stand", phase: pose.phase || 0, tail: pose.tail || 0, eyes: pose.eyes || "open" };
    const wear = parseWear(pose.wear || (pose.hat ? "head:" + pose.hat : ""));
    for (const k of Object.keys(wear)) if (!fits(id, k, wear[k])) delete wear[k];
    if (p.mode === "sleep") delete wear.face;
    // the plan works out the skeleton, then draws in order and calls back at each layer
    const S = plan.skeleton(d, p);
    S.pal = pal; S.ink = ink; S.pose = p; S.d = d;
    const W = Art.wearHooks ? Art.wearHooks(pen, S, wear) : {};
    try { plan.draw(pen, d, S, W); }
    finally { var fx = PIX && PIX.fx; PIX = null; }
    if (pixel) { const g = pixelize(cv, G, ink, idc); paintFx(g, fx); return g; }
    return withOutline(cv, ink, (R / 100) * 1.25);
  }

  // LRU frame cache (a walking pet only draws each frame once)
  const cache = new Map();
  const MAX = 260;
  function frame(species, pose, R) {
    const id = resolve(species);
    if (Art.pixel) R = 0; // (pixel frames are always grid-sized)
    const key = id + "|" + pose.mode + "|" + (pose.phase || 0) + "|" + (pose.tail || 0) + "|" + pose.eyes + "|" + (pose.wear || pose.hat || "") + "|" + R;
    let f = cache.get(key);
    if (f) { cache.delete(key); cache.set(key, f); return f; }
    f = drawFrame(id, pose, R);
    cache.set(key, f);
    if (cache.size > MAX) cache.delete(cache.keys().next().value);
    return f;
  }

  // a still frame (settings tiles, menu portraits): pose.size = pixels (default 192)
  function render(species, pose = {}) {
    const R = pose.size || 192;
    return frame(species, { mode: "stand", eyes: "open", ...pose, phase: pose.phase === 1 && pose.mode !== "walk" ? 0 : pose.phase || 0 }, R);
  }

  // ------------------------------------------------------------------ live controller
  // mode: stand walk run sit sleep front crouch air flail bow · eyes: open happy love focus surprised closed dizzy
  function create(container, species) {
    const canvas = document.createElement("canvas");
    canvas.className = "pixel-pet pet-canvas";
    container.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const st = { species: resolve(species), mode: "stand", eyes: "open", hat: "", wear: "", flip: false };
    let R = 0, frameNo = 0, lastKey = "", nextBlink = Date.now() + 2500, blinkUntil = 0;
    canvas.classList.toggle("pixelated", !!Art.pixel);
    const size = () => {
      if (Art.pixel) { if (R !== -1) { R = -1; lastKey = ""; } return; } // (pixel frames bring their own size)
      const w = container.clientWidth || container.offsetWidth || 128;
      const want = Math.min(640, Math.max(128, Math.ceil((w * (window.devicePixelRatio || 1)) / 32) * 32));
      if (want !== R) { R = want; canvas.width = canvas.height = R; lastKey = ""; }
    };
    const draw = () => {
      size();
      const now = Date.now();
      if (now > nextBlink) { blinkUntil = now + 150; nextBlink = now + 2400 + Math.random() * 4200; }
      const moving = st.mode === "walk" || st.mode === "run" || st.mode === "flail";
      if (moving) frameNo++;
      const phase = moving ? frameNo % 8 : 0;
      const tail = moving ? frameNo % 4 : Math.floor(now / 420) % 4;
      let eyes = st.eyes;
      if ((eyes === "open" || eyes === "focus") && now < blinkUntil) eyes = "blink";
      const pose = { mode: st.mode, phase, tail, eyes, wear: st.wear || (st.hat ? "head:" + st.hat : "") };
      const key = st.species + "|" + pose.mode + "|" + phase + "|" + tail + "|" + eyes + "|" + pose.wear + "|" + R;
      canvas.classList.toggle("breathing", !Art.pixel && !moving && st.mode !== "air" && st.mode !== "crouch");
      if (key === lastKey) return;
      lastKey = key;
      const f = frame(st.species, pose, R);
      if (canvas.width !== f.width) canvas.width = canvas.height = f.width;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(f, 0, 0);
    };
    draw();
    let timer = null;
    const loop = () => { draw(); timer = setTimeout(loop, st.mode === "run" ? 55 : st.mode === "walk" ? 85 : st.mode === "flail" ? 110 : window.__petSaver ? 600 : 140); };
    timer = setTimeout(loop, 100);
    let ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(() => draw()); ro.observe(container); }
    return {
      canvas,
      set(next) {
        const was = st.mode;
        Object.assign(st, next);
        if (next.species) st.species = resolve(next.species);
        if (next.mode && next.mode !== was) frameNo = 0;
        draw();
      },
      get state() { return { ...st }; },
      destroy() { clearTimeout(timer); if (ro) ro.disconnect(); canvas.remove(); },
    };
  }

  // ------------------------------------------------------------------ movement styles
  // bound: cats, fox (stretch-and-tuck) · dog: same, head up · scurry: short legs going like mad
  // lumber: heavy rolling run · prance: high steps · hop · waddle · float · bounce · march · stride
  const gait = (s) => (Art.species[resolve(s)] || {}).gait || "bound";
  // how it flies when thrown: pose held in the air; tilt = follows the arc nose-first; wobble = flails side to side
  const FLIGHT = {
    bound: { pose: "air", tilt: 25 }, dog: { pose: "air", tilt: 25 }, prance: { pose: "air", tilt: 20 },
    scurry: { pose: "flail", wobble: 8 }, lumber: { pose: "flail", wobble: 7 }, hop: { pose: "air", wobble: 6 },
    waddle: { pose: "air", wobble: 7 }, float: { pose: "air", wobble: 4 }, bounce: { pose: "air" }, march: { pose: "air", wobble: 5 }, stride: { pose: "air", wobble: 6 },
  };
  const flight = (s) => (Art.species[resolve(s)] || {}).flight || FLIGHT[gait(s)] || FLIGHT.bound;

  // ------------------------------------------------------------------ public API (same shape the app always used)
  Art.ready = () => {
    const PETS = {};
    for (const [id, d] of Object.entries(Art.species)) PETS[id] = { name: d.name, blurb: d.blurb, color: d.color, unlock: !!d.unlock, person: !!d.person, plan: d.plan };
    const WEAR = {};
    for (const [slot, items] of Object.entries(Art.items)) { WEAR[slot] = {}; for (const [k, it] of Object.entries(items)) WEAR[slot][k] = { name: it.name }; }
    window.PETS = PETS;
    window.resolvePet = resolve;
    const UI = window.PixelArt || {};
    window.PixelPet = {
      ...UI,
      create, render, fits, resolve, gait, flight,
      wearIcon: (...a) => Art.wearIcon(...a),
      WEAR, DECOR: [], HATS: {}, BODY: Object.fromEntries(Object.entries(Art.species).map(([k, d]) => [k, d.plan])),
    };
  };
})();
