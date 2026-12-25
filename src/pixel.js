// Pixel-art pets. Each pet is a little "rig" of shapes drawn into a 32×32
// grid; the engine adds the outline + shading automatically, then the face.
// Poses: stand, walk (4-frame cycle), sit, sleep (curled up). Eyes: open,
// blink, happy, love, focus, surprised, closed. Frames are cached, so a pet
// costs almost nothing to animate.

(function () {
  const N = 32;

  // ---------------------------------------------------------------- grid + shapes
  // which body part is being drawn right now: every pixel remembers it, so
  // outfits know the torso from the head, legs and tail on any pet
  let PART = "body";
  const asPart = (name, fn) => (fn ? (...a) => { const was = PART; PART = name; try { return fn(...a); } finally { PART = was; } } : fn);
  class Grid {
    constructor() { this.m = new Array(N * N).fill(null); this.p = new Array(N * N).fill(null); }
    get(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? null : this.m[y * N + x]; }
    set(x, y, v) { if (x >= 0 && y >= 0 && x < N && y < N) { this.m[y * N + x] = v; this.p[y * N + x] = PART; } else { this.oob = (this.oob || 0) + 1; if (y >= N && x >= 0 && x < N) this.oobGround = (this.oobGround || 0) + 1; } }
    part(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? null : this.p[y * N + x]; }
  }
  function ellipse(g, cx, cy, rx, ry, mat) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) g.set(x, y, mat);
      }
  }
  function capsule(g, x1, y1, x2, y2, r, mat) {
    const minx = Math.floor(Math.min(x1, x2) - r - 1), maxx = Math.ceil(Math.max(x1, x2) + r + 1);
    const miny = Math.floor(Math.min(y1, y2) - r - 1), maxy = Math.ceil(Math.max(y1, y2) + r + 1);
    const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy || 1;
    for (let y = miny; y <= maxy; y++)
      for (let x = minx; x <= maxx; x++) {
        const px = x + 0.5, py = y + 0.5;
        let t = ((px - x1) * vx + (py - y1) * vy) / len2;
        t = Math.max(0, Math.min(1, t));
        const qx = x1 + t * vx - px, qy = y1 + t * vy - py;
        if (qx * qx + qy * qy <= r * r) g.set(x, y, mat);
      }
  }
  function poly(g, pts, mat) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        const px = x + 0.5, py = y + 0.5;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) g.set(x, y, mat);
      }
  }
  function rect(g, x, y, w, h, mat) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, mat);
  }
  const px = (g, x, y, color) => g.set(Math.floor(x), Math.floor(y), { raw: color });
  let EYE_LOG = null; // while a frame's face is drawn, where its eyes went (for glasses)
  let FACE = null; // and every pixel the face drew (eyes, nose, mouth, cheeks): nothing may cover these
  let AUDIT = null; // (debug) when set, drawWear records each item's footprint here

  // outline + top-light/bottom-shadow shading
  function finish(g, pal) {
    const out = new Grid();
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const m = g.get(x, y);
        if (m) {
          if (typeof m === "object") { out.set(x, y, m.raw); continue; }
          if (x === 0 || x === N - 1) { out.set(x, y, pal.o); continue; } // (a tail as long as the picture is wide: its tip still gets an outline)
          const sw = pal[m];
          if (typeof sw === "string") { out.set(x, y, sw); continue; }
          const below = g.get(x, y + 1), above = g.get(x, y - 1);
          out.set(x, y, !below ? sw[2] : !above ? sw[0] : sw[1]);
        } else if (g.get(x - 1, y) || g.get(x + 1, y) || g.get(x, y - 1) || g.get(x, y + 1)) {
          out.set(x, y, pal.o);
        }
      }
    return out;
  }

  // ---------------------------------------------------------------- faces
  function eyes(g, x, y, kind, pal) {
    if (EYE_LOG) EYE_LOG.push([Math.floor(x), Math.floor(y)]);
    const D = pal.eye || "#1b1420", HL = pal.eyeHL || "#ffffff", IR = pal.iris;
    x = Math.floor(x); y = Math.floor(y);
    switch (kind) {
      case "blink": case "closed":
        px(g, x, y + 1, D); px(g, x + 1, y + 1, D); break;
      case "focus":
        px(g, x, y + 1, IR || D); px(g, x + 1, y + 1, D); px(g, x, y, pal.lid || D); px(g, x + 1, y, pal.lid || D); break;
      case "happy":
        px(g, x - 1, y + 1, D); px(g, x, y, D); px(g, x + 1, y + 1, D); break;
      case "love":
        px(g, x - 1, y, "#ff3d6e"); px(g, x + 1, y, "#ff3d6e"); px(g, x - 1, y + 1, "#ff3d6e");
        px(g, x, y + 1, "#ff3d6e"); px(g, x + 1, y + 1, "#ff3d6e"); px(g, x, y + 2, "#ff3d6e"); break;
      case "dizzy": // big round swirly eyes (not x's: those look like it died)
        for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) px(g, x + dx, y + dy, D);
        px(g, x, y, IR || HL); break;
      case "surprised":
        px(g, x, y - 1, D); px(g, x + 1, y - 1, D); px(g, x, y, IR || D); px(g, x + 1, y, HL); px(g, x, y + 1, D); px(g, x + 1, y + 1, D); break;
      default:
        px(g, x, y, IR || D); px(g, x + 1, y, HL); px(g, x, y + 1, D); px(g, x + 1, y + 1, IR || D);
    }
  }

  // ---------------------------------------------------------------- legs
  // walk phase 0..3: diagonal pairs step forward/back, lifted pair is 1px shorter
  function legs(g, xs, top, phase, near, far, paw, w = 2) {
    const was = PART; PART = "legs";
    const off = [[1, -1], [0, 0], [-1, 1], [0, 0]][phase] || [0, 0];
    const lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase] || [0, 0];
    // xs: [backFar, backNear, frontFar, frontNear]; pair A = backNear+frontFar, pair B = backFar+frontNear
    const spec = [
      [xs[0], off[1], lift[1], far], [xs[2], off[0], lift[0], far],
      [xs[1], off[0], lift[0], near], [xs[3], off[1], lift[1], near],
    ];
    for (const [x, dx, up, mat] of spec) {
      const h = 31 - top - up + 1;
      rect(g, x + dx, top, w, h, mat);
      if (paw) rect(g, x + dx, top + h - 1, w, 1, paw);
    }
    PART = was;
  }

  // ---------------------------------------------------------------- four-legged rig (cats, dogs, fox, dragon)
  // Stand pose: body centred (14, 22.5), head centred (23, 16.5), facing right.
  // a leg as an angled stick (for running, jumping, dangling): from hip/shoulder to paw
  function stick(g, x1, y1, x2, y2, w, mat, paw) {
    const was = PART; PART = "legs";
    capsule(g, x1, y1, x2, y2, w / 2, mat);
    if (paw) rect(g, Math.round(x2 - w / 2), Math.round(y2 - 0.5), w, 1, paw);
    PART = was;
  }
  // the body + head for the action poses; dx/dy move the body, hx/hy the head
  function actionBody(g, p, o, by, hx, hy, rx) {
    const oy = o.dy || 0;
    ellipse(g, 14, by + oy, (o.bodyRx || 8) + (rx || 0), o.bodyRy || 4.4, "fur");
    if (o.belly) ellipse(g, 15, by + oy + 3.3, 5.5, 1.4, "belly");
    o.extra && o.extra(g, p, "stand", by - 22.5);
    const H = { x: (o.headX || 23) + hx, y: 16.5 + oy + (o.headDy || 0) + hy };
    o.ears(g, H.x, H.y, p);
    ellipse(g, H.x, H.y, o.headRx || 5.3, o.headRy || 4.7, o.headMat || "fur");
    o.muzzle && o.muzzle(g, H.x, H.y);
    return H;
  }

  function quad(g, p, o) {
    o = { ...o, tail: asPart("tail", o.tail), ears: asPart("ears", o.ears), muzzle: asPart("head", o.muzzle), top: asPart("head", o.top), back: asPart("back", o.back), extra: asPart("body", o.extra), sleepTail: asPart("tail", o.sleepTail) };
    const bob = p.mode === "walk" && (p.phase === 1 || p.phase === 3) ? -1 : 0;
    let H; // head centre
    const L = 31 - (o.legTop || 25) + 1;                 // leg length (short for corgis, hamsters…)
    const w = o.legW || 2, near = o.legNear || "fur", far = o.legFar || "fur2";
    const lx = o.legX || [8, 10, 18, 20];
    if (p.mode === "run" && (p.gait === "scurry" || p.gait === "lumber")) {
      // short legs going like mad / a heavy rolling run: the walk cycle, just much faster
      return quad(g, { ...p, mode: "walk" }, o);
    }
    if (p.mode === "run" && p.gait === "prance") {
      // high knees: one front leg lifted up and forward, head and tail held high
      const ph = p.phase % 4, by = [21.5, 21, 21.5, 21][ph], top = by + 2.5 + (o.dy || 0);
      o.tail(g, p, "stand", -2);
      o.back && o.back(g, p, "stand", by - 22.5);
      const up = ph < 2 ? 2 : 3; // which front leg is raised
      lx.forEach((x, i) => {
        const front = i >= 2, raised = i === up;
        const ex = raised ? x + w / 2 + 3 : x + w / 2 + (front ? 0.5 : (ph % 2 ? -1.5 : 0.5));
        const ey = raised ? top + L * 0.45 : 31;
        stick(g, x + w / 2, top, ex, ey, w, i % 2 ? near : far, o.paw);
      });
      H = actionBody(g, p, o, by, 0, -1.5, 0);
    } else if (p.mode === "run") {
      // a gallop: stretch out, fly with legs tucked, gather under, push off
      const ph = p.phase % 4;
      const by = [22, 20.5, 22.5, 21.2][ph], top = by + 2.5 + (o.dy || 0);
      o.tail(g, { ...p, tail: ph % 2 }, "stand", by - 22.5 - 3); // tail streams out behind
      o.back && o.back(g, p, "stand", by - 22.5);
      const reach = Math.min(L, 6) * 0.9;
      const legsAt = [
        // [backFar, backNear, frontFar, frontNear] paw offsets (dx, dy) from each hip
        [[-reach, L - 1], [-reach + 1, L - 1.5], [reach, L - 1.5], [reach - 0.5, L - 1]], // stretched out
        [[1.5, L * 0.55], [2.5, L * 0.5], [-1.5, L * 0.55], [-0.5, L * 0.5]],             // tucked, airborne
        [[reach * 0.7, L], [reach * 0.5, L - 0.5], [-reach * 0.6, L], [-reach * 0.4, L - 0.5]], // gathered under
        [[-reach * 0.6, L - 0.5], [-reach * 0.3, L], [reach * 0.3, L - 0.5], [reach * 0.6, L]],  // pushing off
      ][ph];
      lx.forEach((x, i) => stick(g, x + w / 2, top, x + w / 2 + legsAt[i][0], Math.min(31, top + legsAt[i][1]), w, i % 2 ? near : far, o.paw));
      H = actionBody(g, p, o, by, ph === 0 ? 1 : 0.5, [0.5, -1.5, 0.5, -0.8][ph] - (p.gait === "dog" ? 1 : 0), ph === 0 ? 0.6 : 0);
    } else if (p.mode === "air") {
      return quad(g, { ...p, mode: "run", phase: 0, gait: "bound" }, o); // flying: a full stretched-out leap
    } else if (p.mode === "flail") {
      // flying, the stubby-legged way: all four legs splayed out and kicking, head up, tail up
      const ph = p.phase % 2, by = 20.5, top = by + 2.5 + (o.dy || 0);
      const reach = Math.max(3, Math.min(L, 5.5)), kick = ph ? 1.4 : -1.4;
      o.tail(g, p, "stand", -3);
      o.back && o.back(g, p, "stand", -2);
      // [backFar, backNear, frontFar, frontNear]: back legs kick out behind, front legs reach forward
      const ends = [[-reach, reach * 0.7 + kick], [-reach + 1, reach * 0.9 - kick], [reach, reach * 0.5 - kick], [reach + 0.5, reach * 0.8 + kick]];
      lx.forEach((x, i) => stick(g, x + w / 2, top, x + w / 2 + ends[i][0], Math.min(31, top + ends[i][1]), w, i % 2 ? near : far, o.paw));
      H = actionBody(g, p, o, by, 0.5, -2.5, 0);
    } else if (p.mode === "dangle") {
      // (old in-the-air shape, kept for reference: legs hanging down)
      const by = 19;
      o.tail(g, p, "stand", -4);
      o.back && o.back(g, p, "stand", -3.5);
      const top = by + 2.5 + (o.dy || 0), hang = Math.min(L, 6);
      [[-1, hang], [0.5, hang - 0.5], [1, hang], [-0.5, hang - 0.5]].forEach(([dx, dy], i) => stick(g, lx[i] + w / 2, top, lx[i] + w / 2 + dx, top + dy, w, i % 2 ? near : far, o.paw));
      H = actionBody(g, p, o, by, -0.5, -3.5, -0.4);
    } else if (p.mode === "crouch") {
      // winding up for a jump: low to the ground, legs bent
      const by = 24.6;
      o.tail(g, p, "stand", 1);
      o.back && o.back(g, p, "stand", 2);
      const top = by + 2.4 + (o.dy || 0);
      lx.forEach((x, i) => rect(g, x, Math.min(top, 30), w, Math.max(1, 32 - Math.min(top, 30)), i % 2 ? near : far));
      H = actionBody(g, p, o, by, 0, 2.2, 0.8);
    } else if (p.mode === "bow") {
      // the play bow: chest down, rear up, tail high. "let's play!"
      o.tail(g, p, "stand", -3);
      o.back && o.back(g, p, "stand", -2);
      const oy = o.dy || 0;
      rect(g, lx[0], 23 + oy, w, 9 - oy, far); rect(g, lx[1], 23 + oy, w, 9 - oy, near);   // back legs, straight
      stick(g, lx[2] + 1, 28, lx[2] + 5, 30.5, w, far, o.paw); stick(g, lx[3] + 1, 28.5, lx[3] + 6, 30.8, w, near, o.paw); // front legs flat out
      ellipse(g, 11, 20.5 + oy, (o.bodyRx || 8) * 0.6, o.bodyRy || 4.4, "fur");
      ellipse(g, 17, 25 + oy, (o.bodyRx || 8) * 0.6, (o.bodyRy || 4.4) - 0.3, "fur");
      const Hh = { x: (o.headX || 23) + 0.5, y: 22.5 + oy };
      o.ears(g, Hh.x, Hh.y, p);
      ellipse(g, Hh.x, Hh.y, o.headRx || 5.3, o.headRy || 4.7, o.headMat || "fur");
      o.muzzle && o.muzzle(g, Hh.x, Hh.y);
      H = Hh;
    } else if (p.mode === "sleep") {
      H = { x: 21.5, y: 26.8 };
      o.tail(g, p, "sleep", 0);
      o.back && o.back(g, p, "sleep", 0);
      ellipse(g, 14, 26.8, 7.6, 4.8, "fur");
      ellipse(g, 9.5, 28.6, 3.6, 3, "fur2");
      o.extra && o.extra(g, p, "sleep", 0);
      o.ears(g, H.x, H.y, p);
      ellipse(g, H.x, H.y, o.headRx || 5.3, (o.headRy || 4.7) - 0.4, o.headMat || "fur");
      o.muzzle && o.muzzle(g, H.x, H.y);
      if (o.sleepTail) o.sleepTail(g);
    } else if (p.mode === "sit") {
      H = { x: 19.5, y: 14.5 };
      o.tail(g, p, "sit", 0);
      o.back && o.back(g, p, "sit", 0);
      rect(g, 18, 23, 2, 9, "fur2");
      ellipse(g, 14, 23.5, 6, 6.2, "fur");
      ellipse(g, 11.5, 28.5, 4.5, 3, "fur");
      if (o.belly) ellipse(g, 17.6, 24.5, 2.4, 4.2, "belly");
      rect(g, 20, 23, 2, 9, "fur");
      if (o.paw) { rect(g, 18, 31, 2, 1, o.paw); rect(g, 20, 31, 2, 1, o.paw); }
      o.extra && o.extra(g, p, "sit", 0);
      o.ears(g, H.x, H.y, p);
      ellipse(g, H.x, H.y, o.headRx || 5.3, o.headRy || 4.7, o.headMat || "fur");
      o.muzzle && o.muzzle(g, H.x, H.y);
    } else {
      const oy = o.dy || 0;
      H = { x: o.headX || 23, y: 16.5 + bob + oy + (o.headDy || 0) };
      const ph = p.mode === "walk" ? p.phase : 1;
      o.tail(g, p, "stand", bob + oy);
      o.back && o.back(g, p, "stand", bob + oy);
      legs(g, o.legX || [8, 10, 18, 20], o.legTop || 25, ph, o.legNear || "fur", o.legFar || "fur2", o.paw, o.legW || 2);
      ellipse(g, 14, 22.5 + bob + oy, o.bodyRx || 8, o.bodyRy || 4.4, "fur");
      if (o.belly) ellipse(g, 15, 26 + bob + oy, 5.5, 1.4, "belly");
      o.extra && o.extra(g, p, "stand", bob);
      o.ears(g, H.x, H.y, p);
      ellipse(g, H.x, H.y, o.headRx || 5.3, o.headRy || 4.7, o.headMat || "fur");
      o.muzzle && o.muzzle(g, H.x, H.y);
    }
    o.top && o.top(g, H, p);
    H.top = H.y - (o.headRy || 4.7) + (p.mode === "sleep" ? 0.4 : 0);
    H.rx = o.headRx || 5.3;
    H.ry = (o.headRy || 4.7) - (p.mode === "sleep" ? 0.4 : 0);
    return H;
  }

  // ---------------------------------------------------------------- front-facing ("looking at you") pose
  // Sitting, facing the viewer. Head centred at (16, 13).
  function quadFront(g, p, o) {
    const f0 = o.front || {};
    const f = { ...f0, tail: asPart("tail", f0.tail), ears: asPart("ears", f0.ears), muzzle: asPart("head", f0.muzzle), top: asPart("head", f0.top), back: asPart("back", f0.back) };
    const sway = p.tail ? 1 : 0;
    PART = "tail";
    (f.tail || ((g) => { capsule(g, 21, 29.5, 25.5, 27.5, 1.1, "fur"); capsule(g, 25.5, 27.5, 26.5 + sway, 22, 1.1, "fur"); }))(g, sway);
    PART = "body";
    f.back && f.back(g, sway);
    PART = "legs";
    ellipse(g, 10.5, 28.8, 3.2, 2.6, "fur2");
    ellipse(g, 21.5, 28.8, 3.2, 2.6, "fur2");
    PART = "body";
    ellipse(g, 16, 24.5, 6.4, 6.2, "fur");
    if (o.belly) ellipse(g, 16, 25.5, 3, 4.2, "belly");
    PART = "legs";
    rect(g, 12, 27, 3, 5, o.frontLeg || "fur"); rect(g, 17, 27, 3, 5, o.frontLeg || "fur");
    if (o.paw) { rect(g, 12, 31, 3, 1, o.paw); rect(g, 17, 31, 3, 1, o.paw); }
    if (o.legNear === "sock") { rect(g, 12, 28, 3, 4, "sock"); rect(g, 17, 28, 3, 4, "sock"); }
    PART = "ears";
    (f.ears || ((g) => {
      poly(g, [[9.5, 11], [10.5, 3.5], [15, 7.5]], "fur");
      poly(g, [[22.5, 11], [21.5, 3.5], [17, 7.5]], "fur");
    }))(g, p);
    PART = "head";
    ellipse(g, 16, 13, o.frontHeadRx || 6.6, 5.4, o.headMat || "fur");
    (f.muzzle || ((g) => ellipse(g, 16, 16.3, 2.7, 1.8, "belly")))(g);
    f.top && f.top(g);
    PART = "body";
    return { x: 16, y: 13, front: true, top: 7.6, rx: o.frontHeadRx || 6.6, ry: 5.4, wool: !!f0.wool }; // (a hat sinks into wool)
  }
  function frontFace(g, p, H, o, pal) {
    const f = o.front || {};
    f.marks && f.marks(g, p);
    const e = p.eyes;
    eyes(g, 12, 11.5, e, pal);
    eyes(g, 18, 11.5, e, pal);
    if (o.nose !== false) { px(g, 15, 15, pal.nose || "#2a1a14"); px(g, 16, 15, pal.nose || "#2a1a14"); }
    if (pal.blush) { px(g, 11, 14.5, pal.blush); px(g, 20, 14.5, pal.blush); }
  }

  // details drawn after outlining
  function quadFace(g, p, H, o, pal) {
    const sleeping = p.mode === "sleep";
    if (p.mode === "run" && (p.gait === "dog" || p.gait === "scurry")) { px(g, H.x + 4, H.y + 2.6, "#ff6f8e"); px(g, H.x + 4, H.y + 3.5, "#ff6f8e"); } // tongue out, happy dog
    o.marks && o.marks(g, H, p);
    const ex = H.x + 1, ey = H.y - 1.5 + (sleeping ? 0.5 : 0);
    eyes(g, ex, ey, sleeping ? "closed" : p.eyes, pal);
    if (o.nose !== false) px(g, H.x + 5, H.y + 1, pal.nose || "#2a1a14");
    if (pal.blush && !sleeping) px(g, H.x + 1, H.y + 1.6, pal.blush);
  }

  const pointyEars = (inner) => (g, hx, hy, p) => {
    poly(g, [[hx - 4.5, hy - 1.5], [hx - 3.4, hy - 8], [hx - 0.4, hy - 4]], "fur2");
    poly(g, [[hx + 0.2, hy - 4.2], [hx + 3.4, hy - 8.4], [hx + 4.4, hy - 1.8]], "fur");
  };
  const earInner = (g, H, color) => { px(g, H.x + 2.8, H.y - 6, color); px(g, H.x + 2.6, H.y - 5, color); };

  // ---------------------------------------------------------------- how each animal moves fast
  // bound: cats, fox, red panda (stretch-and-tuck)   dog: same idea, head up, tongue out
  // scurry: short legs going like mad                 lumber: heavy, rolling bear-ish run
  // prance: high-stepping unicorn                     hop: bunny, frog   waddle: penguin, duck
  // float: ghost, owl (glide / flutter)               bounce: slime      march: robot
  // stride: people (a plain run)
  const GAITS = {
    cat: "bound", blackcat: "bound", fox: "bound", redpanda: "bound", dragon: "bound",
    shiba: "dog", corgi: "scurry", hamster: "scurry", raccoon: "scurry", axolotl: "scurry",
    bear: "lumber", panda: "lumber", koala: "lumber", capybara: "lumber", pig: "lumber", sheep: "lumber",
    unicorn: "prance", bunny: "hop", frog: "hop", penguin: "waddle", duck: "waddle",
    ghost: "float", owl: "float", slime: "bounce", robot: "march",
    ren: "stride", nova: "stride", rook: "stride", kaze: "stride", lune: "stride", sunny: "stride", hazel: "stride", byte: "stride", shiro: "stride", raiden: "stride", momo: "stride",
  };
  const gaitOf = (species) => GAITS[species] || "bound";
  // how each one flies when you throw it:
  //   pose: which pose it holds in the air ("air" = its leap / wings-out shape, "front" = startled, facing you)
  //   tilt: follows the arc nose-first, up to this many degrees (leapers)
  //   wobble: flails side to side by this many degrees instead (round, stubby, floaty things)
  const FLIGHT = {
    bound: { pose: "air", tilt: 25 }, dog: { pose: "air", tilt: 25 }, prance: { pose: "air", tilt: 20 },
    scurry: { pose: "flail", wobble: 8 }, lumber: { pose: "flail", wobble: 7 },
    waddle: { pose: "air", wobble: 7 }, float: { pose: "air", wobble: 4 }, bounce: { pose: "air" }, march: { pose: "air", wobble: 5 }, stride: { pose: "air", wobble: 6 },
  };
  function flightOf(species) {
    const k = speciesKey(resolve(species));
    if (k === "frog") return { pose: "air", tilt: 20 };
    if (k === "bunny") return { pose: "air", wobble: 6 }; // its stretched-out hop
    return FLIGHT[gaitOf(k)] || FLIGHT.bound;
  }

  // ---------------------------------------------------------------- the pets
  const PETS = {
    cat: {
      name: "Biscuit", blurb: "Orange tabby. Judges you lovingly.", color: "#f4993f",
      pal: { o: "#3b2014", fur: ["#ffc17a", "#f4993f", "#cf6f25"], fur2: ["#e48a36", "#d27a2c", "#ad5c1c"], belly: ["#fff6ea", "#ffe7c8", "#efcc9f"], nose: "#ff8a9a", blush: "#ffb3a7", eye: "#2a1a10", iris: "#57b33d" },
      rig: {
        ears: pointyEars(),
        tail(g, p, mode, bob) {
          const sway = p.tail ? 1 : 0;
          if (mode === "sleep") { return; }
          if (mode === "sit") { capsule(g, 9, 30.6, 3, 30.6, 1, "fur"); capsule(g, 3, 30.6, 2 + sway, 26.5, 1, "fur"); return; }
          capsule(g, 7, 21 + bob, 4, 16 + bob, 1.1, "fur"); capsule(g, 4, 16 + bob, 4.5 + sway, 10.5 + bob, 1.1, "fur");
        },
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.5, hy + 2, 2.3, 1.7, "belly"),
        sleepTail: (g) => capsule(g, 7, 30.6, 17, 30.8, 1.1, "fur2"),
        front: {
          marks(g) { const c = "#c4641b"; px(g, 14, 8.5, c); px(g, 16, 8, c); px(g, 16, 9, c); px(g, 18, 8.5, c); px(g, 11.5, 6, "#ff9fb0"); px(g, 20.5, 6, "#ff9fb0"); },
        },
        belly: true,
        marks(g, H, p) {
          const c = "#c4641b";
          px(g, H.x - 1, H.y - 4, c); px(g, H.x - 1, H.y - 3, c); px(g, H.x - 3, H.y - 3, c);
          earInner(g, H, "#ff9fb0");
          if (p.mode === "stand" || p.mode === "walk") { const b = p.bob || 0; px(g, 11, 19 + b, c); px(g, 11, 20 + b, c); px(g, 14, 18 + b, c); px(g, 14, 19 + b, c); px(g, 8, 20 + b, c); }
        },
      },
    },

    blackcat: {
      name: "Midnight", blurb: "Sleek black cat. Glowing eyes.", color: "#3a3550",
      pal: { o: "#0c0a12", fur: ["#4a4560", "#2b2838", "#1b1924"], fur2: ["#25222f", "#1e1b27", "#15131c"], belly: ["#3a3650", "#33304a", "#2a273d"], nose: "#ff8fb0", eye: "#0c0a12", iris: "#ffd23f", eyeHL: "#fff7b0", lid: "#2b2838" },
      rig: {
        ears: pointyEars(),
        tail(g, p, mode, bob) {
          const sway = p.tail ? 1 : 0;
          if (mode === "sleep") { return; }
          if (mode === "sit") { capsule(g, 9, 30.6, 3, 30.6, 0.9, "fur"); capsule(g, 3, 30.6, 2 + sway, 25.5, 0.9, "fur"); return; }
          capsule(g, 7, 21 + bob, 3.5, 15 + bob, 1, "fur"); capsule(g, 3.5, 15 + bob, 5 + sway, 9.5 + bob, 1, "fur");
        },
        marks(g, H) { earInner(g, H, "#6b4a72"); },
        front: {
          marks(g) { px(g, 11.5, 6, "#6b4a72"); px(g, 20.5, 6, "#6b4a72"); },
          muzzle() {},
          tail: (g, s) => { capsule(g, 21, 29.5, 25.5, 27.5, 1, "fur"); capsule(g, 25.5, 27.5, 26 + s, 21, 1, "fur"); },
        },
        sleepTail: (g) => capsule(g, 7, 30.6, 17, 30.8, 1, "fur2"),
        legX: [8, 10, 18, 20], bodyRy: 4.1,
      },
    },

    shiba: {
      name: "Kuma", blurb: "Shiba. Curly tail, zero thoughts.", color: "#e39b4f",
      pal: { o: "#3a2210", fur: ["#f5b56d", "#e39b4f", "#bf7631"], fur2: ["#d48a40", "#c67c35", "#a15f22"], belly: ["#fffaf0", "#fbefd9", "#e8d3ae"], nose: "#2a1a12", blush: "#ffb59e", eye: "#2a1a12" },
      rig: {
        ears: (g, hx, hy) => {
          poly(g, [[hx - 4, hy - 2], [hx - 3, hy - 7], [hx - 0.5, hy - 3.6]], "fur2");
          poly(g, [[hx + 0.4, hy - 4], [hx + 3, hy - 7.4], [hx + 4.2, hy - 2]], "fur");
        },
        tail(g, p, mode, bob) {
          if (mode === "sleep") { return; }
          if (mode === "sit") { capsule(g, 9, 27, 6, 24, 1.4, "fur"); capsule(g, 6, 24, 8, 21.5, 1.3, "fur"); return; }
          const s = p.tail ? 0.6 : 0;
          capsule(g, 7, 19 + bob, 5, 15.5 + bob, 1.5, "fur"); capsule(g, 5, 15.5 + bob, 8 + s, 13 + bob, 1.4, "fur"); capsule(g, 8 + s, 13 + bob, 10, 15 + bob, 1.2, "belly");
        },
        muzzle: (g, hx, hy) => { ellipse(g, hx + 3.4, hy + 1.8, 2.6, 2, "belly"); ellipse(g, hx - 0.5, hy + 2.6, 3, 1.4, "belly"); },
        belly: true, paw: "belly",
        sleepTail: (g) => capsule(g, 7, 25, 9, 23, 1.3, "fur"),
        front: {
          tail: (g, s) => { capsule(g, 21, 26, 25, 22.5, 1.5, "fur"); capsule(g, 25, 22.5, 23 + s * 0.5, 19.5, 1.3, "fur"); },
          ears: (g) => { poly(g, [[10, 10], [11, 4.5], [14.5, 7.5]], "fur"); poly(g, [[22, 10], [21, 4.5], [17.5, 7.5]], "fur"); },
          muzzle: (g) => { ellipse(g, 16, 16, 3.6, 2.4, "belly"); ellipse(g, 11.5, 15.5, 1.8, 1.4, "belly"); ellipse(g, 20.5, 15.5, 1.8, 1.4, "belly"); },
          marks(g, p) { if (p.noCollar) return; for (let x = 12; x <= 19; x++) px(g, x, 19, "#e2403f"); px(g, 15, 20, "#ffd23f"); px(g, 16, 20, "#ffd23f"); },
        },
        marks(g, H, p) {
          // red collar (it takes it off to wear something else round its neck)
          if (p.mode !== "sleep" && !p.noCollar) { const y = Math.floor(H.y + 4.2); for (let x = Math.floor(H.x - 4); x <= H.x - 1; x++) px(g, x, y, "#e2403f"); px(g, H.x - 2, y + 1, "#ffd23f"); }
        },
      },
    },

    fox: {
      name: "Rusty", blurb: "Clever fox. Big fluffy tail.", color: "#ee7a2f",
      pal: { o: "#33160a", fur: ["#ff9c52", "#ee7a2f", "#c75a19"], fur2: ["#d86b25", "#c9611f", "#a44c14"], belly: ["#ffffff", "#f7f2ec", "#ded4ca"], sock: "#3b2116", nose: "#1c120e", eye: "#1c120e" },
      rig: {
        ears: (g, hx, hy) => {
          poly(g, [[hx - 4.6, hy - 1.4], [hx - 3.6, hy - 9], [hx - 0.2, hy - 3.8]], "fur2");
          poly(g, [[hx + 0, hy - 4], [hx + 3.4, hy - 9.6], [hx + 4.6, hy - 1.6]], "fur");
        },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { return; }
          if (mode === "sit") { capsule(g, 9, 29.5, 3, 29, 2.4, "fur"); capsule(g, 3, 29, 1.5, 25.5 - s, 2.1, "belly"); return; }
          capsule(g, 7, 21 + bob, 3, 18.5 + bob - s, 2.7, "fur"); capsule(g, 3, 18.5 + bob - s, 1.2, 17.5 + bob - s, 2.1, "belly");
        },
        muzzle: (g, hx, hy) => { poly(g, [[hx + 1, hy + 0.2], [hx + 6.6, hy + 1.6], [hx + 1, hy + 4]], "belly"); },
        sleepTail: (g) => { capsule(g, 6, 29.6, 14, 30.4, 2.2, "fur"); capsule(g, 14, 30.4, 18, 30.6, 1.7, "belly"); },
        front: {
          tail: (g, s) => { capsule(g, 21, 29, 26, 26, 2.4, "fur"); capsule(g, 26, 26, 27 + s * 0.5, 21.5, 2.1, "belly"); },
          ears: (g) => { poly(g, [[9.5, 10.5], [10, 1.5], [15, 7]], "fur"); poly(g, [[22.5, 10.5], [22, 1.5], [17, 7]], "fur"); },
          muzzle: (g) => { ellipse(g, 12, 15.6, 2.8, 2.2, "belly"); ellipse(g, 20, 15.6, 2.8, 2.2, "belly"); ellipse(g, 16, 16.6, 2, 1.6, "belly"); },
          marks(g) { px(g, 10, 2, "#33160a"); px(g, 10, 3, "#33160a"); px(g, 22, 2, "#33160a"); px(g, 22, 3, "#33160a"); },
        },
        belly: true, legNear: "sock", legFar: "sock", bodyRy: 4, headRx: 5,
        marks(g, H) {
          px(g, H.x + 3.2, H.y - 8.6, "#33160a"); px(g, H.x + 3.0, H.y - 7.6, "#33160a"); px(g, H.x - 3.4, H.y - 8.2, "#33160a");
        },
      },
    },

    dragon: {
      name: "Ember", blurb: "Baby dragon. Tiny wings, big plans.", color: "#3cc4a0",
      pal: { o: "#0f3a32", fur: ["#6fe0bf", "#3cc4a0", "#24987a"], fur2: ["#2eaa89", "#279a7c", "#1b7a61"], belly: ["#ffeaa8", "#ffd77a", "#e3b14f"], wing: ["#ff9a6a", "#f2744a", "#c75434"], horn: "#fff1c9", nose: "#0f3a32", eye: "#0f3a32", iris: "#ffb52e" },
      rig: {
        ears: (g, hx, hy) => {
          capsule(g, hx - 2.4, hy - 3.6, hx - 4.4, hy - 7.6, 0.8, "horn");
          capsule(g, hx + 0.6, hy - 4, hx - 0.6, hy - 8.4, 0.9, "horn");
        },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { capsule(g, 7, 29, 2, 30.5, 1.3, "fur"); poly(g, [[0, 28], [3, 30.5], [0, 31.5]], "wing"); return; }
          if (mode === "sit") { capsule(g, 9, 30.5, 3, 30.5, 1.3, "fur"); poly(g, [[0.5, 27.5 - s], [3.5, 29.5], [0.5, 31.5]], "wing"); return; }
          capsule(g, 7, 23 + bob, 2, 25.5 + bob - s, 1.4, "fur"); poly(g, [[-0.5, 22.5 + bob - s], [3, 25 + bob - s], [-0.5, 28.5 + bob - s]], "wing");
        },
        back(g, p, mode, bob) {
          if (mode === "sleep") { poly(g, [[11, 24], [8, 18.5], [17, 23]], "wing"); return; }
          const flap = p.mode === "walk" || p.mode === "run" ? (p.phase % 2 ? 1.5 : 0) : (p.tail ? 0.8 : 0);
          const by = mode === "sit" ? 2 : 0;
          poly(g, [[11, 20 + bob + by], [6.5, 11.5 + bob + by - flap], [10.5, 13 + bob + by - flap], [13.5, 11 + bob + by - flap], [16, 19 + bob + by]], "wing");
        },
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.6, hy + 1.6, 2.6, 2, "fur"),
        front: {
          back: (g, s) => { poly(g, [[11, 22], [3.5, 13 - s], [6, 21]], "wing"); poly(g, [[21, 22], [28.5, 13 - s], [26, 21]], "wing"); },
          tail: (g, s) => { capsule(g, 21, 30, 27, 30, 1.3, "fur"); poly(g, [[26.5, 27 - s], [30, 29.5], [26.5, 31.5]], "wing"); },
          ears: (g) => { capsule(g, 12, 8.5, 10, 3, 0.9, "horn"); capsule(g, 20, 8.5, 22, 3, 0.9, "horn"); },
          muzzle: (g) => ellipse(g, 16, 16.4, 3, 2, "fur"),
          marks(g) { px(g, 15, 16, "#0f3a32"); px(g, 17, 16, "#0f3a32"); px(g, 15, 7, "#ffb52e"); px(g, 16, 7, "#ffb52e"); },
        },
        belly: true,
        marks(g, H, p) {
          if (p.mode === "stand" || p.mode === "walk") { const b = p.bob || 0; for (const x of [9, 12, 15]) px(g, x, 17 + b, "#ffb52e"); }
          px(g, H.x + 4.5, H.y + 0.5, "#0f3a32");
        },
        nose: false,
      },
    },

    bunny: {
      name: "Mochi", blurb: "Fluffy bunny. Hops everywhere.", color: "#f2e9ee", hop: true,
      pal: { o: "#4a3340", fur: ["#ffffff", "#f3eaee", "#d9c8d1"], fur2: ["#e6dbe1", "#ddd0d7", "#c5b3bd"], belly: ["#ffffff", "#ffffff", "#efe6ea"], pink: "#ffb0c4", nose: "#ff7fa3", blush: "#ffc0cf", eye: "#2b1b24" },
      custom: true,
    },

    penguin: {
      name: "Pip", blurb: "Penguin in a scarf. Waddles.", color: "#33456f",
      pal: { o: "#0e1426", fur: ["#4e64a0", "#33456f", "#232f52"], fur2: ["#2a3a62", "#25335a", "#1c2846"], belly: ["#ffffff", "#f6f7fb", "#d9dde9"], beak: "#ffaa33", scarf: ["#ff6b81", "#e8475f", "#b8334a"], eye: "#0e1426" },
      custom: true,
    },

    frog: {
      name: "Ribbit", blurb: "Frog. Hops. Ribbits. Vibes.", color: "#6cc24c", hop: true,
      pal: { o: "#173d14", fur: ["#9be27a", "#6cc24c", "#4b9a33"], fur2: ["#5aae3e", "#4f9d36", "#3c7e28"], belly: ["#f4ffd9", "#e4f6c9", "#c8e2a6"], eye: "#173d14", blush: "#ff9f8a" },
      custom: true,
    },

    // ---------------------------------------------------------------- unlockable pets
    corgi: {
      name: "Toast", blurb: "Corgi. Tiny legs, huge heart.", color: "#f0a04f", unlock: true,
      pal: { o: "#3a2210", fur: ["#ffc07a", "#f0a04f", "#c8792e"], fur2: ["#de8d3f", "#d0813a", "#a8642a"], belly: ["#fffaf2", "#fbf0de", "#e6d2b0"], nose: "#2a1a12", blush: "#ffb59e", eye: "#2a1a12" },
      rig: {
        dy: 2, legTop: 28, bodyRx: 9, headDy: 0.5, paw: "belly", belly: true,
        ears: (g, hx, hy) => {
          poly(g, [[hx - 4.4, hy - 2], [hx - 3.4, hy - 9], [hx - 0.2, hy - 4]], "fur2");
          poly(g, [[hx + 0, hy - 4.2], [hx + 3.2, hy - 9.6], [hx + 4.6, hy - 2]], "fur");
        },
        tail(g, p, mode, bob) {
          if (mode === "stand") capsule(g, 6, 22 + bob, 4.5, 21 + bob, 1.6, "fur");
        },
        muzzle: (g, hx, hy) => { ellipse(g, hx + 3.2, hy + 1.8, 2.8, 2.1, "belly"); rect(g, Math.floor(hx), Math.floor(hy - 4), 1, 4, "belly"); },
        marks(g, H) { px(g, H.x + 2.6, H.y - 7, "#ffb3bf"); px(g, H.x + 2.6, H.y - 6, "#ffb3bf"); },
        front: {
          tail: () => {},
          ears: (g) => { poly(g, [[9, 10.5], [9.5, 1.5], [14.5, 7]], "fur"); poly(g, [[23, 10.5], [22.5, 1.5], [17.5, 7]], "fur"); },
          muzzle: (g) => { ellipse(g, 16, 16.2, 3.6, 2.4, "belly"); rect(g, 15, 7, 2, 8, "belly"); },
          marks(g) { px(g, 10.5, 5, "#ffb3bf"); px(g, 21.5, 5, "#ffb3bf"); },
        },
      },
    },

    redpanda: {
      name: "Maple", blurb: "Red panda. Fluffy striped tail.", color: "#de6a2c", unlock: true,
      pal: { o: "#2a140a", fur: ["#f59a5c", "#de6a2c", "#a84a1a"], fur2: ["#4a2a20", "#3b2018", "#2a160f"], belly: ["#ffffff", "#f6efe8", "#dccfc2"], ring: ["#8a3e18", "#7a3414", "#56240c"], nose: "#1c0f0a", eye: "#1c0f0a" },
      rig: {
        legNear: "fur2", legFar: "fur2", bodyRy: 4.3,
        ears: (g, hx, hy) => {
          poly(g, [[hx - 4.4, hy - 2], [hx - 3.6, hy - 7.6], [hx - 0.6, hy - 3.6]], "fur");
          poly(g, [[hx + 0, hy - 4], [hx + 3, hy - 8], [hx + 4.4, hy - 2.2]], "fur");
        },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { capsule(g, 6, 29.5, 16, 30.5, 2.2, "fur"); capsule(g, 9, 29.8, 10.5, 30.2, 2.3, "ring"); capsule(g, 13, 30.2, 14.3, 30.4, 2.3, "ring"); return; }
          if (mode === "sit") { capsule(g, 9, 29.5, 2.5, 28.5, 2.2, "fur"); capsule(g, 6.5, 29.2, 5.3, 29, 2.3, "ring"); capsule(g, 3.6, 28.7, 2.6, 28.5, 2.2, "ring"); return; }
          capsule(g, 7, 22 + bob, 2, 18.5 + bob - s, 2.4, "fur");
          capsule(g, 5.3, 20.8 + bob - s * 0.3, 4.6, 20.3 + bob - s * 0.4, 2.5, "ring");
          capsule(g, 2.9, 19.3 + bob - s * 0.7, 2.3, 18.8 + bob - s * 0.8, 2.4, "ring");
        },
        muzzle: (g, hx, hy) => { ellipse(g, hx + 3.4, hy + 1.8, 2.5, 1.9, "belly"); ellipse(g, hx - 0.5, hy + 1.6, 1.6, 1.3, "belly"); },
        marks(g, H) {
          px(g, H.x + 0.6, H.y - 3.6, "#ffffff"); px(g, H.x + 1.6, H.y - 3.6, "#ffffff");
          px(g, H.x + 2.6, H.y - 6.6, "#ffffff"); px(g, H.x - 3.2, H.y - 6.4, "#ffffff");
        },
        front: {
          tail: (g, s) => { capsule(g, 21, 29, 26, 25, 2.4, "fur"); capsule(g, 23.4, 27.2, 24.2, 26.6, 2.5, "ring"); capsule(g, 25.8, 24.6 - s * 0.5, 26.2, 23.6 - s * 0.5, 2.3, "ring"); },
          ears: (g) => { poly(g, [[9.5, 10.5], [10, 3.5], [14.5, 7.5]], "fur"); poly(g, [[22.5, 10.5], [22, 3.5], [17.5, 7.5]], "fur"); },
          muzzle: (g) => { ellipse(g, 16, 16.4, 3, 2, "belly"); ellipse(g, 11.4, 15, 1.7, 1.4, "belly"); ellipse(g, 20.6, 15, 1.7, 1.4, "belly"); },
          marks(g) { for (const [x, y] of [[12, 9], [13, 9], [19, 9], [20, 9], [10, 5], [22, 5]]) px(g, x, y, "#ffffff"); },
        },
      },
    },

    hamster: {
      name: "Peanut", blurb: "Hamster. Cheeks full of snacks.", color: "#f3b968", unlock: true,
      pal: { o: "#3d2410", fur: ["#ffe0a8", "#f3b968", "#cc8f40"], fur2: ["#e3a554", "#d9994a", "#b37a34"], belly: ["#fffaf0", "#fff1d8", "#ead2a8"], nose: "#ff8fa3", blush: "#ffb0a0", eye: "#22140a" },
      rig: {
        dy: 3, legTop: 30, bodyRx: 8.6, bodyRy: 5.6, headX: 21.5, headDy: 1, headRx: 5, headRy: 4.6, belly: true,
        legX: [9, 11, 17, 19],
        ears: (g, hx, hy) => { ellipse(g, hx - 2.4, hy - 4.2, 1.7, 1.7, "fur2"); ellipse(g, hx + 1, hy - 4.6, 1.7, 1.7, "fur"); },
        tail() {},
        muzzle: (g, hx, hy) => ellipse(g, hx + 2.2, hy + 2, 3, 2.3, "belly"),
        marks(g, H) { px(g, H.x + 1, H.y - 4.6, "#ffb3bf"); },
        front: {
          tail: () => {},
          ears: (g) => { ellipse(g, 11, 8.5, 2, 2, "fur"); ellipse(g, 21, 8.5, 2, 2, "fur"); },
          muzzle: (g) => { ellipse(g, 11.6, 16, 2.8, 2.3, "belly"); ellipse(g, 20.4, 16, 2.8, 2.3, "belly"); ellipse(g, 16, 16.5, 2, 1.6, "belly"); },
          marks(g) { px(g, 11, 8, "#ffb3bf"); px(g, 21, 8, "#ffb3bf"); },
        },

      },
    },

    capybara: {
      name: "Yuzu", blurb: "Capybara. Unbothered. Has an orange.", color: "#a97c50", unlock: true,
      pal: { o: "#2e1e10", fur: ["#c9a072", "#a97c50", "#7f5a35"], fur2: ["#94693f", "#8a6038", "#6b4a2a"], belly: ["#c9a072", "#b88d60", "#94693f"], nose: "#3a2616", eye: "#1e140a" },
      rig: {
        dy: 1, legTop: 26, bodyRx: 9.6, bodyRy: 4.8, headX: 22.5, headRx: 6, headRy: 4, legW: 2,
        ears: (g, hx, hy) => { ellipse(g, hx - 3, hy - 3.6, 1.4, 1.4, "fur2"); },
        tail() {},
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.4, hy + 0.8, 3, 3, "fur2"),
        marks(g, H, p) {
          if (p && p.hat) return;
          // the iconic orange on its head
          const x = Math.floor(H.x - 1), y = Math.floor(H.y - 6);
          for (const [dx, dy, c] of [[0, 0, "#ffa22a"], [1, 0, "#ffb84a"], [2, 0, "#ffa22a"], [0, 1, "#f08a1a"], [1, 1, "#ffa22a"], [2, 1, "#f08a1a"], [1, -1, "#5aa83a"], [-1, 0, "#2e1e10"], [3, 0, "#2e1e10"], [-1, 1, "#2e1e10"], [3, 1, "#2e1e10"], [0, -1, "#2e1e10"], [2, -1, "#2e1e10"]]) px(g, x + dx, y + dy, c);
        },
        nose: false,
        front: {
          tail: () => {},
          ears: (g) => { ellipse(g, 10.5, 9, 1.5, 1.5, "fur2"); ellipse(g, 21.5, 9, 1.5, 1.5, "fur2"); },
          muzzle: (g) => ellipse(g, 16, 16.6, 3.6, 2.6, "fur2"),
          marks(g, p) {
            if (!(p && p.hat)) for (const [x, y, c] of [[15, 6, "#ffa22a"], [16, 6, "#ffb84a"], [17, 6, "#ffa22a"], [15, 7, "#f08a1a"], [16, 7, "#ffa22a"], [17, 7, "#f08a1a"], [16, 5, "#5aa83a"], [14, 6, "#2e1e10"], [18, 6, "#2e1e10"], [15, 5, "#2e1e10"], [17, 5, "#2e1e10"]]) px(g, x, y, c);
            px(g, 15, 16, "#3a2616"); px(g, 17, 16, "#3a2616");
          },
        },
      },
    },

    bear: {
      name: "Honey", blurb: "Bear cub. Sleepy, snuggly.", color: "#946038", unlock: true,
      pal: { o: "#2a160a", fur: ["#b9845a", "#946038", "#704426"], fur2: ["#84552f", "#7a4e2b", "#5e3a1f"], belly: ["#f2d3a8", "#e8c49a", "#c9a272"], nose: "#2a160a", blush: "#f2a08a", eye: "#1a0e06" },
      rig: {
        dy: 1, legTop: 26, bodyRx: 8.6, bodyRy: 5, headRx: 5.6, headRy: 5, legW: 3, legX: [7, 10, 17, 20], belly: true,
        ears: (g, hx, hy) => { ellipse(g, hx - 3.2, hy - 4.2, 2, 2, "fur2"); ellipse(g, hx + 1.6, hy - 4.8, 2, 2, "fur"); },
        tail(g, p, mode, bob) { if (mode === "stand") ellipse(g, 5.5, 21.5 + bob, 1.6, 1.6, "fur"); },
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.4, hy + 1.6, 2.6, 2, "belly"),
        marks(g, H) { px(g, H.x + 1.6, H.y - 4.8, "#e8c49a"); },
        front: {
          tail: () => {},
          ears: (g) => { ellipse(g, 10.5, 8.5, 2.4, 2.4, "fur"); ellipse(g, 21.5, 8.5, 2.4, 2.4, "fur"); },
          muzzle: (g) => ellipse(g, 16, 16.2, 3.4, 2.4, "belly"),
          marks(g) { px(g, 10.5, 8.5, "#e8c49a"); px(g, 21.5, 8.5, "#e8c49a"); },
        },
      },
    },

    ghost: {
      name: "Boo", blurb: "A friendly little ghost. Floats.", color: "#d8d0ff", unlock: true,
      pal: { o: "#3f3470", fur: ["#ffffff", "#f1edff", "#cfc6f2"], fur2: ["#e2dbff", "#d8d0ff", "#b9aeea"], eye: "#2b2350", blush: "#ffb3d0" },
      custom: true,
    },

    duck: {
      name: "Pudding", blurb: "Duckling. Waddles, peeps.", color: "#ffd84a", unlock: true,
      pal: { o: "#4a3410", fur: ["#fff3a0", "#ffd84a", "#e0ae20"], fur2: ["#f2c63a", "#e8b830", "#c49420"], beak: "#ff9a2a", eye: "#2a1a08", blush: "#ffb08a" },
      custom: true,
    },

    // ---------------------------------------------------------------- harder to find
    panda: {
      name: "Bao", blurb: "Panda. Eats, sits, rolls.", color: "#2c2c34", unlock: true,
      pal: { o: "#121218", fur: ["#ffffff", "#f1f1f4", "#cfcfd8"], fur2: ["#3a3a46", "#2c2c34", "#1d1d24"], belly: ["#ffffff", "#f1f1f4", "#d8d8e0"], nose: "#121218", blush: "#ffb6c4", eye: "#07070a", iris: "#07070a" },
      rig: {
        dy: 1, legTop: 26, bodyRx: 8.8, bodyRy: 5, headRx: 5.8, headRy: 5, legW: 3, legX: [7, 10, 17, 20], legNear: "fur2", legFar: "fur2", paw: "fur2", frontLeg: "fur2",
        ears: (g, hx, hy) => { ellipse(g, hx - 3.4, hy - 4.2, 2, 2, "fur2"); ellipse(g, hx + 1.8, hy - 4.8, 2, 2, "fur2"); },
        tail(g, p, mode, bob) { if (mode === "stand") ellipse(g, 5.5, 21 + bob, 1.4, 1.4, "fur"); },
        extra(g, p, mode, bob) { if (mode === "stand") ellipse(g, 17, 21 + bob + 1, 3.2, 3.8, "fur2"); },
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.5, hy + 1.8, 2.5, 1.8, "fur"),
        marks(g, H, p) {
          if (p.mode === "sleep") return;
          const x = Math.floor(H.x + 0.5), y = Math.floor(H.y - 2.5);
          for (const [dx, dy] of [[-1, 0], [0, -1], [1, -1], [2, 0], [-1, 1], [2, 1], [-1, 2], [0, 3], [1, 3], [2, 2], [0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]) px(g, x + dx, y + dy, "#2c2c34");
        },
        front: {
          tail: () => {},
          ears: (g) => { ellipse(g, 10.5, 8.5, 2.4, 2.4, "fur2"); ellipse(g, 21.5, 8.5, 2.4, 2.4, "fur2"); },
          muzzle: (g) => ellipse(g, 16, 16.2, 3, 2.2, "fur"),
          marks(g) {
            for (const cx of [12, 18]) for (let y = 10; y <= 14; y++) for (let x = cx - 1; x <= cx + 2; x++) if (!((y === 10 || y === 14) && (x === cx - 1 || x === cx + 2))) px(g, x, y, "#2c2c34");
            for (let x = 10; x <= 21; x++) px(g, x, 21, "#2c2c34");
          },
        },
      },
    },

    sheep: {
      name: "Cloud", blurb: "Sheep. Mostly fluff.", color: "#f3efe6", unlock: true,
      pal: { o: "#3a3030", fur: ["#ffffff", "#f3efe6", "#d6cfc0"], fur2: ["#ebe5d8", "#e2dbcc", "#c8bfac"], face: ["#7a6560", "#5b4a44", "#43352f"], belly: ["#ffffff", "#f3efe6", "#d6cfc0"], nose: "#2a1e1a", blush: "#ffadb5", eye: "#140e0c" },
      rig: {
        headMat: "face", legNear: "face", legFar: "face", headRx: 4.6, headRy: 4.2, headX: 23, bodyRy: 5, legTop: 26,
        ears: (g, hx, hy) => { ellipse(g, hx - 4.2, hy - 1.4, 2, 1, "face"); },
        tail(g, p, mode, bob) { if (mode === "stand") ellipse(g, 5.5, 20 + bob, 1.8, 1.8, "fur"); },
        extra(g, p, mode, bob) {
          const y = mode === "stand" ? 22.5 + bob : mode === "sit" ? 23.5 : 26.8;
          if (mode === "sleep") { for (const [x, y] of [[7.5, 24.4], [11, 22.8], [15, 22.4], [18.6, 23.6]]) ellipse(g, x, y, 2.6, 2.3, "fur"); return; }
          for (const [x, dy] of [[8, -3.5], [12, -4.6], [16, -4.6], [19.5, -3], [6.5, 0], [21, 0.5]]) ellipse(g, x, y + dy, 2.6, 2.4, "fur");
        },
        top(g, H, p) { if (p.mode !== "sleep") { ellipse(g, H.x - 1, H.y - 4.2, 2.6, 2, "fur"); ellipse(g, H.x + 1.4, H.y - 4.6, 2, 1.8, "fur"); } },
        muzzle: (g, hx, hy) => ellipse(g, hx + 2.6, hy + 1.6, 2.2, 1.8, "face"),
        nose: false,
        front: {
          wool: true,
          tail: () => {},
          ears: (g) => { ellipse(g, 8.5, 12, 2.4, 1.2, "face"); ellipse(g, 23.5, 12, 2.4, 1.2, "face"); },
          back: () => {},
          muzzle: (g) => ellipse(g, 16, 16, 2.6, 1.8, "face"),
          top: (g) => { for (const [x, y] of [[12, 8.5], [16, 7.4], [20, 8.5]]) ellipse(g, x, y, 2.8, 2.4, "fur"); },
          marks(g) { px(g, 15, 16, "#2a1e1a"); px(g, 16, 16, "#2a1e1a"); },
        },
        frontLeg: "face", frontHeadRx: 5.4,
      },
    },

    pig: {
      name: "Truffle", blurb: "Piglet. Snout first.", color: "#ffaec0", unlock: true,
      pal: { o: "#5a2635", fur: ["#ffd0db", "#ffaec0", "#e2849a"], fur2: ["#f29cb0", "#ea92a7", "#cf7590"], belly: ["#ffd8e2", "#ffc4d2", "#eea2b6"], snout: ["#ff9ab2", "#f28aa4", "#d66e8a"], blush: "#ff7a9a", eye: "#2a1018" },
      rig: {
        dy: 1, legTop: 26, bodyRx: 9, bodyRy: 5, headRx: 5.6, headRy: 4.8,
        ears: (g, hx, hy) => { poly(g, [[hx - 3.8, hy - 2.6], [hx - 2.6, hy - 7], [hx - 0.4, hy - 4]], "fur2"); poly(g, [[hx + 0.2, hy - 4.4], [hx + 2.6, hy - 7.6], [hx + 3.6, hy - 3]], "fur"); },
        tail(g, p, mode, bob) {
          if (mode !== "stand") return;
          const s = p.tail ? 1 : 0; bob = Math.max(bob, 0); // (a short curl: it stays on the body)
          capsule(g, 5.5, 20 + bob, 4, 18 + bob, 0.7, "fur"); capsule(g, 4, 18 + bob, 5.5 + s, 17 + bob, 0.7, "fur");
        },
        muzzle: (g, hx, hy) => ellipse(g, hx + 5, hy + 1.2, 1.8, 1.9, "snout"),
        nose: false,
        marks(g, H) { px(g, H.x + 5, H.y + 0.5, "#a8445e"); px(g, H.x + 5, H.y + 1.8, "#a8445e"); },
        front: {
          tail: (g, s) => { capsule(g, 21, 29, 24, 27, 0.7, "fur"); capsule(g, 24, 27, 23 + s, 25.5, 0.7, "fur"); },
          ears: (g) => { poly(g, [[9.5, 10], [9.5, 4], [14, 7.5]], "fur"); poly(g, [[22.5, 10], [22.5, 4], [18, 7.5]], "fur"); },
          muzzle: (g) => ellipse(g, 16, 16, 3, 2.2, "snout"),
          marks(g) { px(g, 15, 16, "#a8445e"); px(g, 17, 16, "#a8445e"); },
        },
      },
    },

    koala: {
      name: "Eucy", blurb: "Koala. Big ears, bigger naps.", color: "#9aa3ad", unlock: true,
      pal: { o: "#262a30", fur: ["#c2c9d1", "#9aa3ad", "#737c87"], fur2: ["#8a939e", "#7f8893", "#646c76"], belly: ["#ffffff", "#eef0f3", "#ccd2d8"], nosem: ["#3d3a40", "#2b282e", "#1c1a1e"], blush: "#ffb3c1", eye: "#121014" },
      rig: {
        dy: 1, legTop: 26, bodyRx: 8.4, bodyRy: 5, headRx: 5.8, headRy: 5, legW: 3, legX: [7, 10, 17, 20], belly: true, nose: false,
        ears: (g, hx, hy) => { ellipse(g, hx - 4, hy - 3.6, 3, 3, "fur2"); ellipse(g, hx + 1, hy - 4.6, 3.2, 3, "fur"); },
        tail() {},
        muzzle: (g, hx, hy) => ellipse(g, hx + 4.2, hy + 1, 1.6, 2.2, "nosem"),
        marks(g, H) { px(g, H.x + 1, H.y - 4.6, "#ffffff"); px(g, H.x + 1.8, H.y - 5, "#ffffff"); },
        front: {
          tail: () => {},
          ears: (g) => { ellipse(g, 9, 9, 3.6, 3.4, "fur"); ellipse(g, 23, 9, 3.6, 3.4, "fur"); },
          muzzle: (g) => ellipse(g, 16, 15.2, 1.8, 2.6, "nosem"),
          marks(g) { for (const [x, y] of [[8, 9], [9, 8], [9, 9], [23, 9], [22, 8], [22, 9]]) px(g, x, y, "#eef0f3"); },
        },
        frontHeadRx: 6.4,
      },
    },

    raccoon: {
      name: "Bandit", blurb: "Raccoon. Steals your snacks (and focus).", color: "#8d8a90", unlock: true,
      pal: { o: "#1c1a1e", fur: ["#b3b0b6", "#8d8a90", "#68656c"], fur2: ["#7a777e", "#706d74", "#56535a"], belly: ["#e8e6ea", "#d8d6da", "#b8b6bc"], ring: ["#3a383c", "#2e2c30", "#201e22"], nose: "#121014", eye: "#ffffff", iris: "#121014", eyeHL: "#ffffff" },
      rig: {
        legNear: "ring", legFar: "ring", bodyRy: 4.4,
        ears: (g, hx, hy) => { poly(g, [[hx - 4.2, hy - 2], [hx - 3.4, hy - 7], [hx - 0.6, hy - 3.8]], "fur2"); poly(g, [[hx + 0, hy - 4], [hx + 3, hy - 7.6], [hx + 4.2, hy - 2.2]], "fur"); },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { capsule(g, 6, 29.5, 16, 30.5, 2.1, "fur"); capsule(g, 9, 29.8, 10.4, 30.2, 2.2, "ring"); capsule(g, 13, 30.2, 14.4, 30.4, 2.2, "ring"); return; }
          if (mode === "sit") { capsule(g, 9, 29.5, 2.5, 28.5, 2.1, "fur"); capsule(g, 6.5, 29.2, 5.3, 29, 2.2, "ring"); capsule(g, 3.6, 28.7, 2.6, 28.5, 2.1, "ring"); return; }
          capsule(g, 7, 22 + bob, 2, 18.5 + bob - s, 2.3, "fur");
          capsule(g, 5.3, 20.8 + bob - s * 0.3, 4.6, 20.3 + bob - s * 0.4, 2.4, "ring");
          capsule(g, 2.9, 19.3 + bob - s * 0.7, 2.3, 18.8 + bob - s * 0.8, 2.3, "ring");
        },
        muzzle: (g, hx, hy) => { poly(g, [[hx + 1, hy + 0.4], [hx + 6.4, hy + 1.6], [hx + 1, hy + 3.6]], "belly"); },
        marks(g, H, p) {
          if (p.mode === "sleep") return;
          const y = Math.floor(H.y - 2);
          for (let x = Math.floor(H.x - 1); x <= H.x + 3; x++) { px(g, x, y, "#2e2c30"); px(g, x, y + 1, "#2e2c30"); }
          px(g, H.x - 1, y - 1, "#e8e6ea"); px(g, H.x, y - 1, "#e8e6ea"); px(g, H.x + 1, y - 1, "#e8e6ea");
        },
        front: {
          tail: (g, s) => { capsule(g, 21, 29, 26, 25, 2.3, "fur"); capsule(g, 23.4, 27.2, 24.2, 26.6, 2.4, "ring"); capsule(g, 25.8, 24.6 - s * 0.5, 26.2, 23.6 - s * 0.5, 2.2, "ring"); },
          ears: (g) => { poly(g, [[9.5, 10.5], [10, 4], [14.5, 7.5]], "fur"); poly(g, [[22.5, 10.5], [22, 4], [17.5, 7.5]], "fur"); },
          muzzle: (g) => ellipse(g, 16, 16.2, 3.2, 2.2, "belly"),
          marks(g) {
            for (let x = 10; x <= 21; x++) for (const y of [11, 12, 13]) if (!(x >= 15 && x <= 16 && y === 13)) px(g, x, y, "#2e2c30");
            for (let x = 12; x <= 19; x++) px(g, x, 9, "#e8e6ea");
          },
        },
        frontLeg: "ring",
      },
    },

    axolotl: {
      name: "Lotl", blurb: "Axolotl. Always smiling. Frilly.", color: "#ffb3d1", unlock: true,
      pal: { o: "#5a2440", fur: ["#ffd3e4", "#ffb3d1", "#ea8db3"], fur2: ["#f6a2c4", "#ee98bb", "#d97aa3"], belly: ["#fff0f6", "#ffe0ec", "#f5c3d7"], gill: ["#ff7aa8", "#f2578e", "#cc3f72"], blush: "#ff6f9a", eye: "#2a0f1e" },
      rig: {
        dy: 3, legTop: 30, bodyRx: 9.4, bodyRy: 4, headX: 22, headDy: 0.5, headRx: 5.8, headRy: 4.4, legX: [8, 10, 17, 19], belly: true, nose: false,
        ears: (g, hx, hy) => {
          // three feathery gills fanning out from the back of the head (like the front view)
          for (const [dx, dy, ex, ey] of [[-3.5, -2.5, -7.5, -8], [-4, 0, -10, -1.5], [-3.5, 2.2, -8.5, 4.6]]) capsule(g, hx + dx, hy + dy, hx + ex, hy + ey, 1, "gill");
        },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { poly(g, [[7, 27.5], [0.5, 29 + s], [7, 31]], "fur2"); return; }
          if (mode === "sit") { poly(g, [[8, 27], [1, 29 + s], [8, 31]], "fur2"); return; }
          poly(g, [[7, 22.5 + bob], [0, 22 + bob + s], [1, 25 + bob + s], [7, 27.5 + bob]], "fur2");
        },
        muzzle() {},
        marks(g, H, p) { if (p.mode === "sleep") return; const y = Math.floor(H.y + 2); px(g, H.x + 2, y, "#5a2440"); px(g, H.x + 3, y + 0.6, "#5a2440"); px(g, H.x + 4, y + 0.6, "#5a2440"); px(g, H.x + 5, y, "#5a2440"); },
        front: {
          tail: (g, s) => poly(g, [[21, 27], [28, 24 + s], [27.5, 28], [21, 30.5]], "fur2"),
          ears: (g) => {
            for (const [x, y, ex, ey] of [[10, 10, 5, 6], [9.5, 13, 4, 12.5], [10, 15.5, 5, 18]]) capsule(g, x, y, ex, ey, 1, "gill");
            for (const [x, y, ex, ey] of [[22, 10, 27, 6], [22.5, 13, 28, 12.5], [22, 15.5, 27, 18]]) capsule(g, x, y, ex, ey, 1, "gill");
          },
          muzzle: () => {},
          marks(g) { for (const x of [13, 14, 17, 18]) px(g, x, 16, "#5a2440"); px(g, 15, 17, "#5a2440"); px(g, 16, 17, "#5a2440"); },
        },
        frontHeadRx: 7,
      },
    },

    unicorn: {
      name: "Sparkle", blurb: "Unicorn. Legendary. Extremely rare.", color: "#f6e9ff", unlock: true, legendary: true,
      pal: { o: "#4a2f6a", fur: ["#ffffff", "#f6efff", "#d9caef"], fur2: ["#ece2fb", "#e3d7f6", "#c8b5e6"], belly: ["#ffffff", "#f6efff", "#e5d9f6"], horn: "#ffd35a", mane1: "#ff8fc7", mane2: "#b58cff", mane3: "#7fd4ff", nose: "#c79ab0", blush: "#ffb3d6", eye: "#2b1840", iris: "#7a4cc2", paw: "#b58cff" },
      rig: {
        legTop: 24, bodyRy: 4.2, headX: 23.5, headDy: -1, headRx: 4.8, headRy: 4.4, paw: "mane2",
        ears(g, hx, hy, p) {
          poly(g, [[hx - 3.4, hy - 2], [hx - 2.6, hy - 6.5], [hx - 0.6, hy - 3.6]], "fur2");
          if (!p.hat) capsule(g, hx + 1, hy - 4, hx + 3, hy - 10, 0.8, "horn");
          for (const [i, m] of [[0, "mane1"], [1, "mane2"], [2, "mane3"]]) capsule(g, hx - 3.6 - i * 0.6, hy - 3 + i * 2.6, hx - 6 - i * 0.6, hy - 1 + i * 2.6, 1.2, m);
        },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { capsule(g, 6, 28, 2, 30, 1.2, "mane1"); capsule(g, 6, 29.5, 2, 31, 1, "mane3"); return; }
          if (mode === "sit") { capsule(g, 9, 29, 3, 28 - s, 1.2, "mane1"); capsule(g, 9, 30.5, 3, 30.5, 1.1, "mane2"); return; }
          capsule(g, 6.5, 20 + bob, 3, 22 + bob + s, 1.2, "mane1"); capsule(g, 6, 21.5 + bob, 3, 25 + bob + s, 1.2, "mane2"); capsule(g, 6, 23 + bob, 4, 27 + bob, 1.1, "mane3");
        },
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.6, hy + 1.6, 2.4, 2, "fur"),
        marks(g, H, p) { if (p && p.hat) return; px(g, H.x + 2.2, H.y - 8.8, "#fff4c2"); px(g, H.x + 1.6, H.y - 6.6, "#fff4c2"); },
        front: {
          tail: (g, s) => { capsule(g, 21, 29, 26, 26 - s, 1.2, "mane1"); capsule(g, 21, 30.5, 27, 29, 1.1, "mane3"); },
          ears: (g, p) => { poly(g, [[9.5, 10.5], [10, 5], [14, 8]], "fur"); poly(g, [[22.5, 10.5], [22, 5], [18, 8]], "fur"); if (!p.hat) capsule(g, 16, 8, 16, 1.5, 0.9, "horn"); },
          top: (g) => { ellipse(g, 13.5, 8, 2.4, 1.6, "mane1"); ellipse(g, 17, 7.6, 2, 1.5, "mane2"); ellipse(g, 9.4, 12.5, 1.4, 2.6, "mane3"); },
          muzzle: (g) => ellipse(g, 16, 16.4, 2.8, 1.9, "belly"),
          marks(g, p) { if (p && p.hat) return; px(g, 16, 3, "#fff4c2"); px(g, 16, 5, "#fff4c2"); },
        },
      },
    },

    owl: {
      name: "Hoot", blurb: "Owl. Up all night. Very wise.", color: "#9c7350", unlock: true,
      pal: { o: "#2a180c", fur: ["#bf9468", "#9c7350", "#73522f"], fur2: ["#86603e", "#7c5838", "#5c3f25"], belly: ["#f6e4c6", "#ecd6b0", "#d3b98c"], disc: "#fff6e2", beak: "#ffb340", eye: "#1a0f05", iris: "#ff9d1c" },
      custom: true,
    },

    slime: {
      name: "Gloop", blurb: "Slime. Bouncy. Mysterious origins.", color: "#7be08a", unlock: true, secret: true,
      pal: { o: "#1c5a2a", fur: ["#a8f5b1", "#7be08a", "#4fb862"], fur2: ["#6ad27a", "#5ec66f", "#46a858"], eye: "#103a1a", blush: "#ff9fb0" },
      custom: true,
    },

    robot: {
      name: "Bolt", blurb: "Tiny robot. Beeps. Compiles.", color: "#8fa2b8", unlock: true,
      pal: { o: "#1a2230", fur: ["#c4d2e2", "#8fa2b8", "#62758c"], fur2: ["#7488a0", "#6a7e96", "#52647a"], screen: "#16202e", glow: "#5cf2c2", led: "#ff5a6a", eye: "#5cf2c2" },
      custom: true,
    },

    // people: original anime-style characters (drawn from smooth shapes at 64px, see vecRender())
    ren: {
      name: "Ren", blurb: "Hero in training. Never, ever gives up.", color: "#e2403f", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c84e6", eyeHL: "#ffffff" }, // (only the frame pipeline's fallback)
      vpal: { o: "#1a1420", H: "#4cc3cf", S: "#2a8a9e", W: "#d8fbfa", s: "#fff1e6", f: "#f5bfa0", w: "#ffffff", x: "#d6dbe6", n: "#323a56", r: "#e83f45", R: "#a82a33", eK: "#1a1420", eD: "#b25a10", eB: "#e8901e", eL: "#ffd27a", eW: "#ffffff", m: "#b5505e", p: "#ffb3b3", g: "#ffcf40" },
    },
    nova: {
      name: "Nova", blurb: "Starship captain. Course plotted, snacks packed.", color: "#8b74ee", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c84e6", eyeHL: "#ffffff" }, // (only the frame pipeline's fallback)
      vpal: { o: "#1c1636", H: "#c9b8ff", S: "#8e74e6", W: "#f6f1ff", s: "#fff3ea", f: "#f6bfa2", w: "#ffffff", x: "#cfd6ee", k: "#2a3878", K: "#3d4f9e", g: "#ffcf40", n: "#1b2350", eK: "#1c1636", eD: "#9a5208", eB: "#e89a1a", eL: "#ffd977", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" },
    },
    rook: {
      name: "Rook", blurb: "Noir detective. Always on the case.", color: "#c9a46a", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c84e6", eyeHL: "#ffffff" }, // (only the frame pipeline's fallback)
      vpal: { o: "#17131f", H: "#3d3a58", S: "#262338", W: "#8682b4", s: "#fff1e6", f: "#f2b998", w: "#ffffff", c: "#d8b47a", C: "#9c7a48", t: "#7a563f", T: "#55392a", n: "#3e3c4a", r: "#d8344a", b: "#4a2e1a", eK: "#17131f", eD: "#2f6a40", eB: "#4c9a5e", eL: "#a8dcae", eW: "#ffffff", m: "#a8505a", g: "#ffd23f" },
    },
    kaze: {
      name: "Kaze", blurb: "Ninja. You won't hear a thing.", color: "#4a5fae", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c84e6", eyeHL: "#ffffff" }, // (only the frame pipeline's fallback)
      vpal: { o: "#12121c", H: "#3a4a86", h: "#3a3f68", s: "#fff1e6", f: "#f2b998", k: "#2b2f4e", K: "#6a74a8", n: "#1a1c30", r: "#8fdcff", x: "#cfd3e0", eK: "#12121c", eD: "#9a5a08", eB: "#f0a51e", eL: "#ffe08a", eW: "#ffffff", S: "#26305e", W: "#8fa6e8", R: "#4fa3dc" },
    },
    lune: {
      name: "Lune", blurb: "A tiny vampire. Up all night, sweet as can be.", color: "#ff7fb6", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c84e6", eyeHL: "#ffffff" }, // (only the frame pipeline's fallback)
      vpal: { o: "#1c0b17", H: "#ffcfe5", S: "#ea8bbb", W: "#fff7fb", s: "#fff3ea", f: "#f6bfa2", w: "#ffffff", k: "#352a46", K: "#544468", r: "#ff4d6d", R: "#b81d40", l: "#ffffff", b: "#cc3354", eK: "#1c0b17", eD: "#1d3c8c", eB: "#3c84e6", eL: "#9ae8ff", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" },
    },
    sunny: {
      name: "Sunny", blurb: "Pop idol in training. Sings to your code.", color: "#ffd25a", person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c9a5a", eyeHL: "#ffffff" },
      vpal: { o: "#24160c", H: "#ffd76a", S: "#e59a2e", W: "#fff8dc", s: "#fff3ea", f: "#f6bfa2", w: "#ffffff", q: "#ff7fae", Q: "#e2508a", g: "#ffd23f", l: "#ffffff", eK: "#24160c", eD: "#1f6a3a", eB: "#3fae5e", eL: "#a8f0b4", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" },
    },
    hazel: {
      name: "Hazel", blurb: "A little witch. Brews tea, not trouble. Mostly.", color: "#7a4fb0", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c9a5a", eyeHL: "#ffffff" },
      vpal: { o: "#160d1e", H: "#c8703c", S: "#8f4524", W: "#f4b27a", s: "#fff3ea", f: "#f2b998", k: "#3a2560", K: "#5b4185", v: "#6a45ab", V: "#8a63cf", g: "#ffc23d", n: "#2a2238", b: "#6a4428", eK: "#160d1e", eD: "#1f6a3a", eB: "#3fae5e", eL: "#b2f2a0", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" },
    },
    byte: {
      name: "Byte", blurb: "Gamer girl. Speedruns your to-do list.", color: "#6fe0c0", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#8a5ae0", eyeHL: "#ffffff" },
      vpal: { o: "#151824", H: "#e6e9f6", S: "#a3abca", W: "#ffffff", s: "#fff3ea", f: "#f2b998", j: "#8ae8cc", J: "#4fbfa0", n: "#2c2f44", y: "#5ad8ff", w: "#ffffff", eK: "#151824", eD: "#4a2a9a", eB: "#8a5ae0", eL: "#d6b8ff", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" },
    },
    shiro: {
      name: "Shiro", blurb: "Spirit keeper. Quiet, kind, followed by small blue flames.", color: "#7fc4ff", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#3c84e6", eyeHL: "#ffffff" },
      vpal: { o: "#141830", H: "#dfe7fa", S: "#8c9fd6", W: "#ffffff", s: "#fff3ea", f: "#efbfae", k: "#2b3568", K: "#4a5a9e", w: "#f8f9ff", x: "#c3cce6", n: "#1d2344", b: "#3f8cf2", B: "#8fe6ff", u: "#4a7dff", r: "#e8455a", g: "#ffcf5c", eK: "#141830", eD: "#174a9c", eB: "#2f9cf0", eL: "#a8f0ff", eW: "#fffffe", m: "#b5505e", p: "#ffc4c8" },
    },
    raiden: {
      name: "Raiden", blurb: "Storm swordsman. Half asleep, until you blink.", color: "#8a5cff", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#d9d916", eyeHL: "#ffffff" },
      vpal: { o: "#130f1e", H: "#322c52", S: "#1f1a36", W: "#8c84d0", s: "#fff1e6", f: "#f2b998", k: "#6c3fd4", K: "#9a72f4", y: "#ffdc3c", Y: "#e8960f", w: "#f8f4ff", n: "#262040", b: "#443a66", l: "#dfeaff", eK: "#130f1e", eD: "#5d6a06", eB: "#c3d60e", eL: "#f4ff7a", eW: "#ffffff", m: "#b5505e", p: "#ffb3b3" },
    },
    momo: {
      name: "Momo", blurb: "Tiny brawler. Giant fists, bigger appetite.", color: "#ff6a3d", unlock: true, person: true, vec: true,
      pal: { o: "#1a1420", eye: "#1a1420", iris: "#d83a78", eyeHL: "#ffffff" },
      vpal: { o: "#240f16", H: "#ee4a30", S: "#a81f2c", W: "#ffb27a", s: "#fff1e6", f: "#f2b998", k: "#1f8a7c", K: "#14625e", y: "#ffc93c", Y: "#d9861a", l: "#fff0a8", w: "#fffaf0", n: "#2b2438", b: "#7a2030", eK: "#240f16", eD: "#7a1240", eB: "#e0407e", eL: "#ffb0c8", eW: "#ffffff", m: "#b5404e", p: "#ff9f9a" },
    },
  };


  // ---------------------------------------------------------------- custom rigs
  // with a hat on, a bunny's long ears hang down beside its head (seen from the side)
  function lopEar(g, H, flop) { PART = "ears"; capsule(g, H.x - 3, H.y - 2, H.x - 4.6 - flop, H.y + 5, 1.5, "fur"); PART = "body"; H.lop = flop; }
  // an ear, row by row: [row, first pixel, how wide]
  function ear(g, x, y, mat, rows) { for (const [r, a, w] of rows) rect(g, x + a, y + r, w, 1, mat); }
  function bunny(g, p) {
    if (p.mode === "front") {
      PART = "tail"; ellipse(g, 21, 29, 2.4, 2.2, "belly");
      PART = "legs"; ellipse(g, 11.5, 30.2, 3, 1.8, "fur2"); ellipse(g, 20.5, 30.2, 3, 1.8, "fur2"); PART = "body";
      ellipse(g, 16, 25, 6.4, 6, "fur");
      ellipse(g, 16, 26, 3.4, 4, "belly");
      const f = p.tail ? 0.6 : 0;
      PART = "ears";
      if (p.hat) { capsule(g, 10.5, 11, 8 - f, 21, 1.6, "fur"); capsule(g, 21.5, 11, 24 + f, 21, 1.6, "fur"); }
      else { const k = p.tail ? 1 : 0; // (rounded tips, clear of the top edge; now and then one ear flicks)
        ear(g, 0, 0, "fur", [[2, 11, 2], [3, 11, 3], [4, 11, 3], [5, 11, 3], [6, 11, 3], [7, 11, 3], [8, 11, 3], [9, 12, 3], [10, 12, 3]]);
        ear(g, 0, 0, "fur", [[2, 19 + k, 2], [3, 18 + k, 3], [4, 18 + k, 3], [5, 18, 3], [6, 18, 3], [7, 18, 3], [8, 18, 3], [9, 17, 3], [10, 17, 3]]); }
      PART = "head"; ellipse(g, 16, 14.5, 6, 5.2, "fur"); PART = "body";
      return { x: 16, y: 14.5, front: true, top: 9.3, rx: 6, ry: 5.2 };
    }
    if (p.mode === "air") return bunny(g, { ...p, mode: "walk", phase: 2 }); // flying: its stretched-out hop
    if (p.mode === "dangle") { // (unused: back legs dangling long)
      ellipse(g, 7, 20, 2.5, 2.4, "belly");
      capsule(g, 11, 23, 9, 30.5, 1.6, "fur2"); capsule(g, 13.5, 24, 14, 31, 1.4, "fur2");
      ellipse(g, 13, 20, 6.2, 5.6, "fur");
      capsule(g, 17, 22, 19.5, 27.5, 1, "fur");
      const H = { x: 20, y: 14 };
      capsule(g, H.x - 1.5, H.y - 3, H.x - 5.5, H.y - 10.5, 1.4, "fur2"); capsule(g, H.x + 0.5, H.y - 3, H.x - 2.5, H.y - 11, 1.5, "fur");
      ellipse(g, H.x, H.y, 4.8, 4.3, "fur");
      H.top = H.y - 4.3; return H;
    }
    if (p.mode === "crouch") { // low and tucked, ears flat: about to spring
      ellipse(g, 7, 25.5, 2.5, 2.4, "belly"); rect(g, 7, 30, 9, 2, "fur2");
      ellipse(g, 13, 26.5, 7.4, 4.6, "fur"); rect(g, 18, 28, 2, 4, "fur");
      const H = { x: 20.5, y: 22 };
      if (!p.hat) { capsule(g, H.x - 1.5, H.y - 2.5, H.x - 8, H.y - 5, 1.4, "fur2"); capsule(g, H.x, H.y - 3, H.x - 6.5, H.y - 6.8, 1.5, "fur"); }
      ellipse(g, H.x, H.y, 4.8, 4.3, "fur");
      if (p.hat) lopEar(g, H, 0);
      H.top = H.y - 4.3; return H;
    }
    const hop = p.mode === "walk" ? [0, -3, -4, -1][p.phase] : 0;
    let H;
    if (p.mode === "sleep") {
      H = { x: 22, y: 26.5, rx: 4.6, ry: 4 };
      PART = "tail"; ellipse(g, 7.5, 27, 2.4, 2.2, "belly");
      PART = "body"; ellipse(g, 15, 27.5, 8.5, 4.2, "fur");
      if (p.hat) { PART = "ears"; capsule(g, H.x - 2, H.y - 2, H.x - 8, H.y - 3.5, 1.4, "fur2"); }
      PART = "head"; ellipse(g, H.x, H.y, 4.6, 4, "fur");
      if (!p.hat) { PART = "ears"; ear(g, 0, 0, "fur", [[22, 13, 7], [23, 12, 9]]); } PART = "body"; // folded down along its back
    } else {
      const sit = p.mode === "sit" || p.mode === "stand";
      const y = hop;
      PART = "tail"; ellipse(g, 7, 22 + y + (sit ? 1 : 0), 2.5, 2.4, "belly"); PART = "legs";
      // back foot
      const stretch = p.mode === "walk" && (p.phase === 1 || p.phase === 2);
      if (stretch) capsule(g, 11, 26 + y, 6, 29 + y, 1.3, "fur2");
      else rect(g, 8, 30 + Math.min(0, y), 7, 2, "fur2");
      PART = "body";
      ellipse(g, 13, 24 + y, 7, 5.4, "fur");
      ellipse(g, 10.5, 27 + y, 4, 3, "fur");
      PART = "legs"; rect(g, 17, 27 + y, 2, 5 - Math.max(0, -y) + (y < 0 ? 0 : 0), "fur");
      H = { x: 20, y: 18 + y, rx: 4.8, ry: 4.3 };
      // ears
      const flop = p.tail ? 0.6 : 0;
      PART = "ears";
      if (!p.hat) {
        const k = p.tail ? 1 : 0;
        if (p.mode === "walk" && (p.phase === 1 || p.phase === 2)) { // mid-hop: streaming back
          ear(g, H.x, H.y, "fur2", [[-8, -7, 2], [-7, -7, 3], [-6, -6, 3], [-5, -5, 3], [-4, -4, 3], [-3, -3, 3]]);
          ear(g, H.x, H.y, "fur", [[-10, -5, 2], [-9, -5, 3], [-8, -4, 3], [-7, -3, 3], [-6, -2, 3], [-5, -2, 3], [-4, -1, 3], [-3, -1, 3]]);
        } else {
          ear(g, H.x, H.y, "fur2", [[-10, -5 - k, 2], [-9, -5 - k, 3], [-8, -5, 3], [-7, -4, 2], [-6, -4, 2], [-5, -3, 2], [-4, -3, 2], [-3, -3, 2]]);
          ear(g, H.x, H.y, "fur", [[-11, -1, 2], [-10, -1, 3], [-9, -1, 3], [-8, -1, 3], [-7, -1, 3], [-6, -1, 3], [-5, -1, 3], [-4, -1, 3], [-3, 0, 3]]);
        }
      }
      PART = "head"; ellipse(g, H.x, H.y, 4.8, 4.3, "fur"); PART = "body";
      if (p.hat) lopEar(g, H, flop);
    }
    H.top = H.y - (p.mode === "sleep" ? 4 : 4.3);
    return H;
  }
  function bunnyFace(g, p, H, pal) {
    if (H.front) {
      if (p.hat) {
        for (const [d, y] of [[0, 15], [0, 16], [0, 17], [-1, 18], [-1, 19], [-1, 20], [-1, 21]]) { px(g, 8 + d, y, pal.pink); px(g, 23 - d, y, pal.pink); }
        for (const [d, y] of [[1, 12], [1, 13], [1, 14], [1, 15], [0, 16], [0, 17], [0, 18], [0, 19]]) { px(g, 10 + d, y, "#b7a2ae"); px(g, 21 - d, y, "#b7a2ae"); }
      }
      else for (const y of [5, 6, 7, 8]) { px(g, 12, y, pal.pink); px(g, 19, y, pal.pink); }
      eyes(g, 12, 13, p.eyes, pal); eyes(g, 18, 13, p.eyes, pal);
      px(g, 15, 16, pal.nose); px(g, 16, 16, pal.nose);
      if (!p.hat) { px(g, 11, 16, pal.blush); px(g, 20, 16, pal.blush); }
      return;
    }
    const sleeping = p.mode === "sleep";
    if (H.lop != null) { // the hanging ear: a soft edge so it stands out from the fur, pink inside
      const f = H.lop;
      for (const [dx, dy] of [[-1.2, -1], [-1.4, 0], [-1.6, 1], [-1.8, 2], [-2, 3], [-2.2, 4], [-2.4, 5], [-3.6, 6.6], [-4.6, 6.6], [-6.2, 5], [-6, 4], [-5.8, 3]]) px(g, H.x + dx - (dy > 2 ? f : 0), H.y + dy, "#b7a2ae");
      for (const [dx, dy] of [[-3.4, 1], [-3.7, 2], [-4, 3], [-4.2, 4]]) px(g, H.x + dx - (dy > 2 ? f : 0), H.y + dy, pal.pink);
    }
    if (sleeping && !p.hat) { for (let x = 13; x < 20; x++) px(g, x, 24, "#b7a2ae"); for (const x of [14, 15, 16, 17]) px(g, x, 23, pal.pink); }
    if (!sleeping && !p.hat && p.mode !== "crouch") {
      if (p.mode === "air" || (p.mode === "walk" && (p.phase === 1 || p.phase === 2))) for (const [dx, dy] of [[-4, -9], [-3, -8], [-2, -7], [-1, -6]]) px(g, H.x + dx, H.y + dy, pal.pink);
      else for (const dy of [-9, -8, -7, -6]) px(g, H.x, H.y + dy, pal.pink);
    }
    eyes(g, H.x + 1, H.y - 1.5 + (sleeping ? 0.5 : 0), sleeping ? "closed" : p.eyes, pal);
    px(g, H.x + 4.4, H.y + 0.6, pal.nose);
    if (!sleeping) px(g, H.x + 1.6, H.y + 1.6, pal.blush);
  }

  // Pip's scarf: wound around the neck right under the chin, following its curve, three folds
  // thick, with the loose end hanging from it. `at(x)` is the top of the band at that column.
  function pipScarf(g, x0, x1, at, end) {
    const put = (x, y, k) => g.set(x, y, { raw: PETS.penguin.pal.scarf[k] });
    for (const [x, y, k] of end) put(x, y, k);
    for (let x = x0; x <= x1; x++) { const y = at(x); for (let i = 0; i < 3; i++) put(x, y + i, i); }
  }
  function penguin(g, p) {
    if (p.mode === "front") {
      rect(g, 11, 31, 4, 1, "beakm"); rect(g, 17, 31, 4, 1, "beakm");
      PART = "legs"; ellipse(g, 8.6, 22.5, 1.9, 5.2, "fur2"); ellipse(g, 23.4, 22.5, 1.9, 5.2, "fur2"); PART = "body";
      ellipse(g, 16, 21, 7.2, 9.8, "fur");
      ellipse(g, 16, 24, 4.8, 7, "belly");
      ellipse(g, 13.2, 14.5, 2.6, 2.6, "belly"); ellipse(g, 18.8, 14.5, 2.6, 2.6, "belly");
      const t = p.tail ? 1 : 0;
      const at = (x) => (x < 11 || x > 20 ? 17 : 18), collar = { x0: 9, x1: 22, at: (x) => at(x) + 2 }; // (other neckwear stays clear of the beak)
      if (!p.noCollar) pipScarf(g, 9, 22, at, [[18, 21, 1], [19, 21, 1], [20, 21, 2], [18, 22, 1], [19, 22, 1], [20, 22, 2], [19, 23, 1], [20, 23, 1], [21, 23, 2], [19, 24, 1], [20, 24, 1], [21, 24, 2], [19 + t, 25, 0], [20 + t, 25, 0], [21 + t, 25, 1]]);
      return { x: 16, y: 14, front: true, top: 11.2, neckY: 18, rim: 10, collar };
    }
    const air = p.mode === "air", crouch = p.mode === "crouch";
    const w = p.mode === "walk" ? [0, -1, 0, -1][p.phase] : 0;
    const sleep = p.mode === "sleep";
    const y = sleep ? 1 : air ? -3 : crouch ? 2 : w;
    const H = { x: 18, y: 14 + y + (sleep ? 1 : 0) };
    // feet (dangling in the air)
    const lift = p.mode === "walk" ? [[1, 0], [0, 0], [0, 1], [0, 0]][p.phase] : [0, 0];
    if (air) { rect(g, 13, 30, 3, 2, "beakm"); rect(g, 18, 29, 3, 2, "beakm"); }
    else { rect(g, 13, 31 - lift[0], 4, 1, "beakm"); rect(g, 18, 31 - lift[1], 4, 1, "beakm"); }
    if (air) capsule(g, 12, 18 + y, 5.5, 13.5 + y, 1.7, "fur2"); // far flipper, flapping out
    ellipse(g, 16, 21 + y + (crouch ? 0.6 : 0), crouch ? 7.2 : 6.6, crouch ? 10.2 : 9.6, "fur");
    ellipse(g, 18.6, 23.5 + y, 4, crouch ? 5.8 : 6.8, "belly");
    ellipse(g, 19.4, 14.5 + y + (sleep ? 1 : 0), 2.6, 2.4, "belly");
    // flipper
    const fl = p.mode === "walk" ? (p.phase % 2 ? 1 : -1) : 0;
    if (air) capsule(g, 14, 20 + y, 8, 14 + y, 1.7, "fur2"); // near flipper up and out
    else { PART = "legs"; ellipse(g, 13.5 + fl * 0.4, 22.5 + y, 1.8, 5, "fur2"); PART = "body"; }
    // beak
    poly(g, [[22, 14.2 + y + (sleep ? 2 : 0)], [26.2, 15.6 + y + (sleep ? 2.2 : 0)], [22, 17.2 + y + (sleep ? 2 : 0)]], "beakm");
    // the scarf: higher at the nape than under the chin, its end trailing off behind
    const n = y + (sleep ? 1 : 0), t = p.tail ? 1 : 0;
    H.collar = { x0: 10, x1: 22, at: (x) => n + (x < 13 ? 16 : x < 18 ? 17 : 18) };
    if (!p.noCollar) pipScarf(g, 10, 22, H.collar.at, [[9, 17 + n, 0], [9, 18 + n, 1], [8, 18 + n, 0], [9, 19 + n, 2], [8, 19 + n, 1], [7, 19 + n, 1], [8, 20 + n, 2], [7, 20 + n, 1], [6, 20 + n + t, 1], [7, 21 + n, 2], [6, 21 + n + t, 2], [5, 21 + n + t, 0], [5, 22 + n + t, 1]]);
    H.top = 11.4 + y;
    H.neckY = 17 + n; // its scarf line
    return H;
  }
  function penguinFace(g, p, H, pal) {
    if (H.front) {
      eyes(g, 12, 13, p.eyes, pal); eyes(g, 18, 13, p.eyes, pal);
      px(g, 15, 16, pal.beak); px(g, 16, 16, pal.beak); px(g, 15, 17, "#e08a1e"); px(g, 16, 17, "#e08a1e");
      px(g, 11, 16, "#ffb3c1"); px(g, 20, 16, "#ffb3c1");
      return;
    }
    const sleeping = p.mode === "sleep";
    eyes(g, H.x + 1, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    px(g, H.x + 1.6, H.y + 1.4, "#ffb3c1");
  }

  function frog(g, p) {
    if (p.mode === "front") {
      ellipse(g, 7.5, 30.5, 3.2, 1.6, "fur2"); ellipse(g, 24.5, 30.5, 3.2, 1.6, "fur2");
      ellipse(g, 11, 20.5, 3.6, 3.3, "fur"); ellipse(g, 21, 20.5, 3.6, 3.3, "fur");
      ellipse(g, 16, 26, 9.2, 5.6, "fur");
      ellipse(g, 16, 28.4, 5.6, 2.6, "belly");
      rect(g, 11, 29, 2, 3, "fur"); rect(g, 19, 29, 2, 3, "fur");
      return { x: 16, y: 20, front: true, top: 18.6, mouthDy: 6, rim: 17, hatW: 15, lids: 19 }; // (a hat rests on both eye bumps)
    }
    if (p.mode === "air") {
      // a real frog leap: long and streamlined, nose up a little, both back legs
      // stretched straight out behind with webbed feet, arms reaching forward to land
      capsule(g, 13.5, 23, 8.5, 26.3, 1.5, "fur2"); capsule(g, 8.5, 26.3, 4.5, 27.3, 1.1, "fur2");  // far back leg
      poly(g, [[2, 25.8], [4.8, 27], [2, 29]], "fur2");
      capsule(g, 13, 21.5, 8, 23.4, 1.7, "fur"); capsule(g, 8, 23.4, 4.2, 23.6, 1.2, "fur");       // near back leg
      poly(g, [[1.5, 22], [4.2, 23.6], [1.5, 25.6]], "fur");
      ellipse(g, 15, 21.2, 5.8, 4.2, "fur");                                                         // body: rear
      ellipse(g, 21, 18.8, 6.4, 4.6, "fur");                                                         // body: front + head, nose up
      ellipse(g, 21, 21.8, 4.8, 1.8, "belly");
      ellipse(g, 23, 14.8, 3.1, 2.7, "fur");                                                         // eye bump
      capsule(g, 22.5, 22, 26.5, 25, 1, "fur2"); capsule(g, 24.5, 21.5, 28.5, 23.5, 1, "fur");      // arms reaching forward
      return { x: 22.5, y: 15.4, top: 12, spotDy: -2, rim: 10, hatX: 20.5, hatW: 9, lids: 14, tilt: 1 };
    }
    if (p.mode === "crouch") { // squashed down, legs bunched under: about to leap
      ellipse(g, 11, 28, 4.8, 3, "fur2"); rect(g, 6, 30, 11, 2, "fur2");
      ellipse(g, 16, 27.4, 9, 4.4, "fur"); ellipse(g, 19, 29.8, 5.6, 1.8, "belly");
      ellipse(g, 20.5, 23, 3.4, 3, "fur"); rect(g, 21, 29, 3, 3, "fur");
      return { x: 19.5, y: 23.5, top: 20, rim: 19, hatX: 18.5, hatW: 9, lids: 22, tilt: 1 };
    }
    const jump = p.mode === "walk" ? [1, -3, -4, -1][p.phase] : 0;
    const sleep = p.mode === "sleep";
    const y = sleep ? 1 : jump;
    const stretched = p.mode === "walk" && (p.phase === 1 || p.phase === 2);
    // back leg
    if (stretched) { capsule(g, 12, 25 + y, 6, 30 + y, 1.6, "fur2"); rect(g, 3, 30 + y, 5, 1, "fur2"); }
    else { ellipse(g, 11, 27 + y, 4.2, 3.4, "fur2"); rect(g, 8, 30 + Math.min(1, y), 8, 2, "fur2"); }
    ellipse(g, 16, 25.5 + y, 8.4, 5.2, "fur");
    ellipse(g, 19, 28.6 + y, 5.4, 2.4, "belly");
    // eye bump
    ellipse(g, 20.5, 20 + y, 3.4, 3, "fur");
    // front leg
    rect(g, 21, 28 + y, 2, 4 - Math.max(0, y > 0 ? y : 0), "fur");
    return { x: 19.5, y: 20.5 + y, top: 17 + y, rim: 16 + y, hatX: 18.5, hatW: 9, lids: 19 + y, tilt: 1 };
  }
  function frogFace(g, p, H, pal) {
    if (H.front) {
      for (const [x, y] of [[10, 19], [11, 19], [10, 20], [11, 20], [20, 19], [21, 19], [20, 20], [21, 20]]) px(g, x, y, "#ffffff");
      eyes(g, 10, 19, p.eyes, pal); eyes(g, 20, 19, p.eyes, pal);
      for (let x = 12; x <= 19; x++) px(g, x, 25, pal.o);
      px(g, 11, 24, pal.o); px(g, 20, 24, pal.o);
      px(g, 10, 23, pal.blush); px(g, 21, 23, pal.blush);
      return;
    }
    const sleeping = p.mode === "sleep";
    // white eyeball under the pupil
    px(g, H.x, H.y - 1.5, "#ffffff"); px(g, H.x + 1, H.y - 1.5, "#ffffff"); px(g, H.x, H.y - 0.5, "#ffffff"); px(g, H.x + 1, H.y - 0.5, "#ffffff");
    eyes(g, H.x, H.y - 1.5, sleeping ? "closed" : p.eyes, pal);
    // wide mouth
    const my = Math.floor(H.y + 3.5);
    for (let x = Math.floor(H.x - 1); x <= H.x + 4; x++) px(g, x, my, pal.o);
    px(g, H.x + 5, my - 1, pal.o);
    if (!sleeping) px(g, H.x + 2, H.y + 2.5, pal.blush);
    // spots
    const b = H.spotDy != null ? H.spotDy : H.y - 20.5;
    px(g, 11, 22 + b, "#4b9a33"); px(g, 14, 21 + b, "#4b9a33"); px(g, 9, 24 + b, "#4b9a33");
  }

  // ghost: floats, always faces you a little, wavy tail
  function ghost(g, p) {
    const sleep = p.mode === "sleep";
    const air = p.mode === "air", crouch = p.mode === "crouch";
    const bob = sleep ? 2 : air ? -2 : crouch ? 2 : p.mode === "walk" ? [0, -1, -2, -1][p.phase] : (p.tail ? -1 : 0);
    const y = bob;
    ellipse(g, 16, 17 + y, crouch ? 8.8 : 8, crouch ? 7 : 7.6, "fur");
    rect(g, 8, 17 + y, 16, crouch ? 7 : air ? 9 : 8, "fur");
    // wavy bottom (wiggles while moving)
    const w = p.mode === "walk" ? p.phase % 2 : p.tail ? 1 : 0;
    for (let i = 0; i < 4; i++) ellipse(g, 9.5 + i * 4.3, 25 + y + ((i + w) % 2 ? 0.8 : 0), 2.2, 1.8, "fur");
    // little arms (thrown up in the air: wheee)
    if (air) { capsule(g, 8, 18 + y, 4.5, 12 + y, 1.4, "fur2"); capsule(g, 24, 18 + y, 27.5, 12 + y, 1.4, "fur2"); }
    else { ellipse(g, 7.6, 20.5 + y, 1.6, 2.4, "fur2"); ellipse(g, 24.4, 20.5 + y, 1.6, 2.4, "fur2"); }
    return { x: 16, y: 16 + y, ghost: true, top: 9.4 + y };
  }
  function ghostFace(g, p, H, pal) {
    const sleeping = p.mode === "sleep";
    eyes(g, 12, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    eyes(g, 18, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    px(g, 15.5, H.y + 2.5, pal.eye); px(g, 16.5, H.y + 2.5, pal.eye);
    px(g, 10.5, H.y + 1.6, pal.blush); px(g, 21.5, H.y + 1.6, pal.blush);
  }

  // duckling: waddles on little orange feet
  function duck(g, p) {
    const sleep = p.mode === "sleep";
    if (p.mode === "front") {
      rect(g, 12, 31, 3, 1, "beakm"); rect(g, 17, 31, 3, 1, "beakm");
      ellipse(g, 16, 25.5, 6.6, 5.6, "fur");
      PART = "legs"; ellipse(g, 9.8, 25, 1.8, 3, "fur2"); ellipse(g, 22.2, 25, 1.8, 3, "fur2");
      PART = "head"; ellipse(g, 16, 16, 5.4, 5, "fur");
      PART = "ears"; rect(g, 15, 9, 1, 2, "fur"); rect(g, 16, 10, 1, 1, "fur"); PART = "body";
      return { x: 16, y: 16, front: true, top: 11, rx: 5.4, ry: 5 };
    }
    const air = p.mode === "air", crouch = p.mode === "crouch";
    const wob = p.mode === "walk" ? [0, -1, 0, -1][p.phase] : 0;
    const lift = p.mode === "walk" ? [[1, 0], [0, 0], [0, 1], [0, 0]][p.phase] : [0, 0];
    const y = sleep ? 2 : air ? -3 : crouch ? 1.5 : wob;
    if (air) { rect(g, 13, 29, 3, 1, "beakm"); rect(g, 17, 28, 3, 1, "beakm"); rect(g, 14, 26, 1, 3, "beakm"); rect(g, 18, 25, 1, 3, "beakm"); } // feet dangling
    else if (!sleep) { rect(g, 13, 31 - lift[0], 3, 1, "beakm"); rect(g, 17, 31 - lift[1], 3, 1, "beakm"); rect(g, 14, 29 - lift[0], 1, 2, "beakm"); rect(g, 18, 29 - lift[1], 1, 2, "beakm"); }
    PART = "tail"; poly(g, [[8, 24 + y], [4.5, 20.5 + y], [9, 21 + y]], "fur"); PART = "body";
    ellipse(g, 15, 25 + y, 7.4, crouch ? 4.6 : 5.2, "fur");
    if (air) capsule(g, 15, 23 + y, 9, 16.5 + y, 1.9, "fur2"); // wing flapping up
    else ellipse(g, 13.5, 24.5 + y, 3.6, 2.4, "fur2");
    const hx = sleep ? 18.5 : 20, hy = sleep ? 21.5 + y : 17 + y;
    PART = "head"; ellipse(g, hx, hy, 4.8, 4.6, "fur");
    PART = "ears"; rect(g, Math.floor(hx - 1), Math.floor(hy - 6), 1, 2, "fur");
    PART = "head"; poly(g, [[hx + 3.6, hy - 0.2], [hx + 7, hy + 1.2], [hx + 3.6, hy + 2.4]], "beakm"); PART = "body";
    return { x: hx, y: hy, top: hy - 4.6, rx: 4.8, ry: 4.6 };
  }
  function duckFace(g, p, H, pal) {
    const sleeping = p.mode === "sleep";
    if (H.front) {
      eyes(g, 12, 14, p.eyes, pal); eyes(g, 18, 14, p.eyes, pal);
      px(g, 15, 17, pal.beak); px(g, 16, 17, pal.beak); px(g, 15, 18, "#e07a10"); px(g, 16, 18, "#e07a10");
      px(g, 11, 17, pal.blush); px(g, 20, 17, pal.blush);
      return;
    }
    eyes(g, H.x + 0.6, H.y - 1.5, sleeping ? "closed" : p.eyes, pal);
    if (!sleeping) px(g, H.x + 1.2, H.y + 1.4, pal.blush);
  }


  // owl: round, faces you, hops on tiny feet
  function owl(g, p) {
    const sleep = p.mode === "sleep";
    const air = p.mode === "air", crouch = p.mode === "crouch";
    const hop = p.mode === "walk" ? [0, -2, -3, -1][p.phase] : 0;
    const y = sleep ? 2 : air ? -3 : crouch ? 2 : hop;
    const side = p.mode !== "front";
    if (air) { rect(g, 13, 28, 2, 2, "beakm"); rect(g, 17, 28, 2, 2, "beakm"); }
    else { rect(g, 12, 31 + hop, 3, 1, "beakm"); rect(g, 17, 31 + hop, 3, 1, "beakm"); } // (hopping lifts the feet too)
    ellipse(g, 16, 22 + y, 8, 8.6, "fur");
    ellipse(g, 16, 25 + y, 5, 5.4, "belly");
    // wings
    const flap = p.mode === "walk" && p.phase % 2 ? 1 : 0;
    if (air) { capsule(g, 9, 21 + y, 2, 15 + y, 2, "fur2"); capsule(g, 23, 21 + y, 30, 15 + y, 2, "fur2"); } // wings spread
    else { PART = "legs"; ellipse(g, 8.4 - flap, 23 + y, 2, 5, "fur2"); ellipse(g, 23.6 + flap, 23 + y, 2, 5, "fur2"); }
    // ear tufts
    PART = "ears";
    poly(g, [[9, 15 + y], [8.5, 9.5 + y], [12.5, 13.5 + y]], "fur");
    poly(g, [[23, 15 + y], [23.5, 9.5 + y], [19.5, 13.5 + y]], "fur");
    PART = "body";
    return { x: side ? 16.6 : 16, y: 17 + y, owl: true, top: 13.4 + y, neckY: 23 + y };
  }
  function owlFace(g, p, H, pal) {
    const sleeping = p.mode === "sleep";
    const ox = Math.round(H.x - 16);
    for (const cx of [12, 19]) for (let yy = -2; yy <= 1; yy++) for (let xx = -1; xx <= 2; xx++)
      if (!((yy === -2 || yy === 1) && (xx === -1 || xx === 2))) px(g, cx + xx + ox, H.y + yy, pal.disc);
    eyes(g, 12 + ox, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    eyes(g, 19 + ox, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    px(g, 15.5 + ox, H.y + 1, pal.beak); px(g, 16.5 + ox, H.y + 1, pal.beak); px(g, 16 + ox, H.y + 2, "#d98a1c");
    for (const [x, yy] of [[14, 6], [17, 7], [15, 9], [18, 5]]) px(g, x, H.y + yy, "#c9a77c");
  }

  // slime: a bouncy blob
  function slime(g, p) {
    const sleep = p.mode === "sleep";
    const sq = p.mode === "walk" ? [[0, 0], [1.6, -1.4], [-1.2, 1.2], [0.6, -0.6]][p.phase] : p.tail && !sleep ? [0.5, -0.4] : [0, 0];
    const air = p.mode === "air", crouch = p.mode === "crouch";
    const ry = sleep ? 4.4 : air ? 8.8 : crouch ? 4.6 : 6.6 + sq[1] * -1 - sq[0] * 0.6;
    const rx = sleep ? 10 : air ? 6.4 : crouch ? 10.6 : 8.6 + sq[0];
    const cy = 31.5 - ry - (air ? 1.5 : 0);
    ellipse(g, 16, cy, rx, ry, "fur");
    rect(g, Math.round(16 - rx + 1), 29, Math.round(rx * 2 - 2), 3, "fur");
    ellipse(g, 11.5, cy - ry * 0.35, 1.2, 1.4, { raw: "#e6ffe9" });
    return { x: 16, y: cy - (sleep ? 0 : 1), slime: true, rx, top: cy - ry, rim: crouch ? 21 : undefined };
  }
  function slimeFace(g, p, H, pal) {
    const sleeping = p.mode === "sleep";
    const side = p.mode !== "front" ? 2 : 0;
    eyes(g, 12 + side, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    eyes(g, 18 + side, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    if (!sleeping) { px(g, 15 + side, H.y + 2, pal.eye); px(g, 16 + side, H.y + 2.5, pal.eye); px(g, 17 + side, H.y + 2, pal.eye); }
    px(g, 10 + side, H.y + 1.5, pal.blush); px(g, 21 + side, H.y + 1.5, pal.blush);
  }

  // robot: boxy little guy with a screen face
  function robot(g, p) {
    const sleep = p.mode === "sleep", air = p.mode === "air", crouch = p.mode === "crouch";
    const bob = p.mode === "walk" ? [0, -1, 0, -1][p.phase] : 0;
    const y = sleep ? 3 : air ? (p.hat ? 0 : -2) : crouch ? 2 : bob; // (room for the hat)
    const lift = p.mode === "walk" ? [[1, 0], [0, 0], [0, 1], [0, 0]][p.phase] : [0, 0];
    if (air) { rect(g, 11, 27 + y, 3, 6, "fur2"); rect(g, 18, 27 + y, 3, 5, "fur2"); } // legs dangling
    else if (!sleep) { rect(g, 11, 27 + y, 3, 5 - lift[0] - y, "fur2"); rect(g, 18, 27 + y, 3, 5 - lift[1] - y, "fur2"); }
    rect(g, 9, 19 + y, 14, 9 - (sleep ? 1 : 0), "fur");        // body
    rect(g, 8, 8 + y, 16, 10, "fur");                          // head
    rect(g, 7, 11 + y, 1, 4, "fur2"); rect(g, 24, 11 + y, 1, 4, "fur2"); // ear bolts
    if (!p.hat) rect(g, 15, 5 + y, 2, 3, "fur2");              // antenna
    const arm = p.mode === "walk" ? (p.phase % 2 ? 1 : -1) : 0;
    if (air) { rect(g, 4, 9 + y, 2, 9, "fur2"); rect(g, 26, 9 + y, 2, 9, "fur2"); rect(g, 5, 17 + y, 3, 2, "fur2"); rect(g, 24, 17 + y, 3, 2, "fur2"); } // arms up: wheee
    else { rect(g, 6, 20 + y + arm, 2, 5, "fur2"); rect(g, 24, 20 + y - arm, 2, 5, "fur2"); }
    return { x: 16, y: 13 + y, robot: true, side: p.mode !== "front" && !sleep, top: 8 + y };
  }
  function robotFace(g, p, H, pal) {
    const sleeping = p.mode === "sleep";
    for (let yy = -3; yy <= 3; yy++) for (let x = 10; x <= 21; x++) px(g, x, H.y + yy, pal.screen);
    if (!p.hat) px(g, 15.5, H.y - 9, sleeping ? "#3a4a5a" : pal.led); if (!p.hat) px(g, 16.5, H.y - 9, sleeping ? "#3a4a5a" : pal.led);
    const sx = H.side ? 1 : 0;
    const G = pal.glow;
    const e = sleeping ? "closed" : p.eyes;
    for (const cx of [13 + sx, 18 + sx]) {
      if (EYE_LOG) EYE_LOG.push([cx, Math.floor(H.y - 1)]);
      if (e === "closed" || e === "blink") { px(g, cx, H.y, G); px(g, cx + 1, H.y, G); }
      else if (e === "happy") { px(g, cx - 1 + 0.5, H.y, G); px(g, cx + 0.5, H.y - 1, G); px(g, cx + 1.5, H.y, G); }
      else if (e === "love") { px(g, cx, H.y - 1, "#ff6b9a"); px(g, cx + 1, H.y - 1, "#ff6b9a"); px(g, cx, H.y, "#ff6b9a"); px(g, cx + 1, H.y, "#ff6b9a"); }
      else if (e === "focus") { px(g, cx, H.y, G); px(g, cx + 1, H.y, G); px(g, cx, H.y - 1, "#2e4a5a"); px(g, cx + 1, H.y - 1, "#2e4a5a"); }
      else { px(g, cx, H.y - 1, G); px(g, cx + 1, H.y - 1, G); px(g, cx, H.y, G); px(g, cx + 1, H.y, G); }
    }
    if (!sleeping) for (let x = 14 + sx; x <= 17 + sx; x++) px(g, x, H.y + 2, x === 14 + sx || x === 17 + sx ? "#2e4a5a" : G);
    // chest light
    px(g, 15, H.y + 9, G); px(g, 16, H.y + 9, pal.led);
  }


  // ---------------------------------------------------------------- anime characters (smooth shapes)
  // The people are drawn the way the animals are: from smooth shapes (ellipses, curves), just at
  // twice the detail. Each frame is drawn at 8x on a scratch canvas in a few flat palette colours,
  // turned into 64x64 pixels by majority vote, shaded (the bang tips darken, the skin under the hair
  // takes a soft shadow), outlined, and then the eyes, blush and mouth are placed pixel by pixel so
  // blinking and expressions work. One rig gives every character its poses; each character (a
  // "look") brings its own hair, outfit and colours.
  //   look hooks: back(c, v) behind everything · front(c, v) bangs, locks, hats · outfit(c, v) the
  //   torso · arm(c, v, side) a sleeve · leg(c, v) colours for legs and shoes · face options
  //   v = { view: "front"|"side", mode, phase, wave, X (mirror for the far side), F (palette) }
  const VR = 64;
  // how each character runs. Everything is in the 64x64 frame: head offset (hx, hy), the body's lean,
  // both legs hip-knee-foot (far, near) and both hands (far, near)
  function runPose(style, ph) {
    const f = (a, b) => (ph < 2 ? [a, b] : [b, a]), pass = ph % 2;
    if (style === "broom") return { view: "side", dy: -3.4 + (pass ? 0.6 : 0), hy: 2.2, hx: 3, lean: 0.26, broom: true, legs: [[[31, 51.5], [36, 53.6], [32.4, 58]], [[32, 52], [38, 54], [35, 58.8]]], arms: [[43, 48.6], [41.4, 49.6]] };
    if (style === "board") return { view: "side", dy: -3, hy: pass ? 1 : 0.4, hx: 1.6, lean: 0.14, board: true, legs: [[[30.6, 53], [26.4, 55.4], [25.4, 58.6]], [[33.4, 53], [38, 55], [37.6, 58.6]]], arms: [[43, 46.6 + (pass ? 1 : 0)], [21.4, 47.6 - (pass ? 1 : 0)]] };
    if (style === "glide") return { view: "side", dy: -5 + (pass ? 1 : 0), hy: 0, hx: 4.6, lean: 0.46, legs: [[[29.6, 52.4], [24.6, 55.4], [18.6, 56]], [[30.6, 53.4], [26, 57], [20.6, 58.8]]], arms: [[44, 50], [20, 45]] };
    // drifting along on nothing at all, hands tucked in the sleeves
    if (style === "wisp") return { view: "side", dy: -3.4 + (pass ? 0.6 : 0), hy: 0, hx: 2.4, lean: 0.2, legs: [[[31, 52.4], [30, 56], [25.4, 58.6]], [[32.4, 52.8], [33, 56.8], [28.6, 60.2]]], arms: [[39, 50.6], [38.4, 52.2]] };
    const lean = { ninja: 0.52, hero: 0.3, noir: 0.22, captain: 0.2, skip: 0.1 }[style] || 0.25;
    const hip = [32, 54.4], up = style === "skip" ? 2 : 1;
    // stride: one leg thrown forward, one pushing off behind. pass: one under the body, the other folding through
    const legs = pass ? f([[30.6, 54.4], [31.6, 58], [30.8, 61.4]], [[33, 54.4], [37.4, 57], [32.6, 59.4]])
      : f([[31, 54], [26, 56.6], [20, 58.4]], [[33, 54], [39, 56.4], [42.6, 60.6]]);
    const dy = pass ? 0 : -up;
    const sh = [32 + lean * 9, 46.6];
    let arms;
    if (style === "ninja") arms = [[20, 54.6 - (pass ? 0.8 : 0)], [17, 51.6 + (pass ? 0.8 : 0)]]; // both arms straight back
    else if (style === "noir") arms = [ph < 2 ? [40, 51.6] : [30, 52.6], null]; // one hand on the hat
    else if (style === "skip") arms = f([43.6, 47.4], [23, 48.4]);
    else arms = pass ? [[37, 52.4], [31, 52.4]] : f([41.6, 48.6], [25.6, 50.4]);
    return { view: "side", dy, hy: style === "ninja" ? 2.4 : 0.6, hx: lean * 11, lean, legs, arms, sh, hatHand: style === "noir", hip };
  }
  function vecPose(mode, phase, L = {}) {
    // where the body and head sit, and how the legs and arms go (side view faces right)
    const ph = phase || 0;
    if (mode.startsWith("k:")) return window.Acts.pose(mode.slice(2), ph) || { view: "side", dy: 0, hy: 0 }; // (a frame of acting: acts.js)
    if (mode === "run" && L.run === "glide") return { ...runPose("glide", ph >> 1), sway: -3.4 + Math.sin((ph / 8) * 2 * Math.PI) * 0.9, wave: 1.7 + Math.sin((ph / 8) * 2 * Math.PI + 1) * 0.5 };
    if (mode === "run") return L.run === "broom" || L.run === "board" || L.run === "glide" || L.run === "wisp" || !window.Acts ? runPose(L.run, ph >> 1) : window.Acts.gait(L.run || "hero", ph);
    if (mode === "walk" && window.Acts) return window.Acts.gait("walk", ph);
    if (mode === "tuck") return { view: "side", dy: -4, hy: 4, crouch: true, spin: ph * Math.PI / 4 };
    if (mode === "slide") return { view: "side", dy: 4.4, hy: 0.8, hx: -5, lean: -0.42, legs: [[[31, 58], [38, 60.4], [44, 61.6]], [[32, 59], [40, 61], [49, 60.6]]], arms: [[37, 55], [20, 59]] };
    const near = (c) => { const o = { ...c }; for (const [k, sx] of [["l", 26.4], ["r", 37.6]]) if (c[k]) { const h = c[k][c[k].length - 1], e = c[k].length > 1 ? c[k][0] : [(sx + h[0]) / 2, (46 + h[1]) / 2], [x, y, ex, ey] = window.Acts.short([h[0] - sx, h[1] - 46, e[0] - sx, e[1] - 46]); o[k] = [[sx + ex, 46 + ey], [sx + x, 46 + y]]; } return o; }; // (arms stay short: acts.js)
    if (mode === "cheer") return { view: "front", dy: ph % 2 ? -1 : 0, hy: 0, cheer: near(L.cheer || { r: [[47.4, 34]] }) };
    if (mode === "front") return { view: "front", dy: 0, hy: 0 };
    if (mode === "sit" || mode === "sleep") return { view: "side", dy: 5, hy: mode === "sleep" ? 1.2 : 0, sit: true, tilt: mode === "sleep" ? 0.16 : 0 };
    if (mode === "crouch") return { view: "side", dy: 3, hy: 0.5, crouch: true };
    if (mode === "air") return { view: "side", dy: -2, hy: 0, air: true };
    const walk = mode === "walk", bob = walk && ph % 2 ? -1 : 0;
    const step = walk ? [2.6, 0, -2.6, 0][ph] : 0, lift = walk ? [[0, 0], [0, 1], [0, 0], [1, 0]][ph] : [0, 0];
    return { view: "side", dy: bob, hy: 0, step, lift, swing: walk ? [-1.6, 0, 1.6, 0][ph] : 0 };
  }
  function vecDraw(c, L, P, pose) {
    let G = vecPose(pose.mode, pose.phase, L); if (L.tall && (G.dy + Math.min(0, G.hy || 0) < 0 || G.sq > 1) && !G.broom && G.spin == null) G = { ...G, dy: Math.max(0, G.dy), hy: Math.max(0, G.hy || 0), sq: Math.min(1, G.sq || 1) }; // (room for a tall hat)
    const side = G.view === "side";
    const F = (k) => P[k];
    const fill = (k, path) => { c.fillStyle = F(k); c.beginPath(); path(); c.closePath(); c.fill(); };
    const ell = (k, x, y, rx, ry) => fill(k, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
    const line = (k, w, pts) => { c.strokeStyle = F(k); c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.stroke(); };
    const v = { view: G.view, mode: pose.mode, wave: G.wave != null ? G.wave : pose.tail ? 1 : 0, sway: G.sway || 0, left: !!pose.flip, G, F, fill, ell, line, c,
      sym: (fn) => { if (side) fn((x) => x, 1); else for (const m of [1, -1]) fn((x) => 32 + (x - 32) * m, m); } };
    const hx = (side ? -1 : 0) + (G.hx || 0); // the head sits a touch back over the shoulders, side on
    const head = (fn) => { c.save(); c.translate(hx, G.dy + G.hy); if (G.tilt) { c.translate(32, 40); c.rotate(G.tilt); c.translate(-32, -40); } fn(); c.restore(); };
    const body = (fn) => { c.save(); c.translate(0, G.dy); if (G.lean) { c.translate(32, 55); c.rotate(G.lean); c.translate(-32, -55); } fn(); c.restore(); };
    const flat = (fn) => { c.save(); c.translate(0, G.dy); fn(); c.restore(); };
    // facing you while mirrored (acting): hair, hats and clothes are drawn the other way round, so they stay put
    const own = (fn) => { if (side || !pose.flip) return fn(); c.save(); c.translate(64, 0); c.scale(-1, 1); fn(); c.restore(); };
    const legC = L.leg || { leg: "l", shoe: "b" };
    const broom = () => { line("b", 1.7, [[15, 57.4], [53, 48.6]]); fill("g", () => { c.moveTo(17, 55); c.quadraticCurveTo(9, 53.6, 3.4, 57); c.lineTo(4.6, 60.4); c.lineTo(3.8, 63); c.quadraticCurveTo(12, 63, 18.4, 58.6); }); line("v", 1.2, [[16.8, 54.8], [18, 58.8]]); };
    // legs
    const legs = () => {
      if (G.board) { line("n", 2, [[18.6, 60.2], [21, 61.2], [43, 61.2], [45.6, 60]]); line("y", 1.1, [[22, 63], [42, 63]]); }
      if (G.legsF) { for (const pts of G.legsF) { line(legC.leg, 2.6, pts); const e = pts[2]; ell(legC.shoe, e[0] + (e[0] < 32 ? -0.3 : 0.3), e[1] + 1, 2.2, 1.3); } return; }
      if (!side) { for (const x of [29.5, 34.5]) { line(legC.leg, 2.6, [[x, 55.5], [x, 61.2]]); ell(legC.shoe, x + (x < 32 ? -0.3 : 0.3), 62.2, 2.2, 1.3); } return; }
      if (G.legs) { G.legs.forEach((pts, i) => { const e = pts[2], k = pts[1], a = Math.atan2(e[1] - k[1], e[0] - k[0]) - Math.PI / 2, near = i === 1;
        line((!near && legC.leg2) || legC.leg, near ? 2.6 : 2.5, pts); c.save(); c.translate(e[0], e[1]); c.rotate(Math.max(-0.2, Math.min(1.2, a))); ell((!near && legC.shoe2) || legC.shoe, 0.6, 0.6, 2.2, 1.3); c.restore();
        if (!near && G.broom) broom(); }); return; }
      if (G.sit) { line(legC.leg2 || legC.leg, 2.5, [[31, 59.6 - 0.8], [39.5, 59.4 - 0.8]]); line(legC.leg, 2.6, [[31, 60.2], [40, 60.2]]); ell(legC.shoe, 41.4, 59.4, 1.4, 2.2); return; }
      if (G.crouch) { line(legC.leg2 || legC.leg, 2.5, [[30, 57], [27.6, 59.6], [28.4, 61.6]]); ell(legC.shoe, 29, 62.4, 2.1, 1.2); line(legC.leg, 2.6, [[33.4, 57], [37, 59.2], [35.4, 61.6]]); ell(legC.shoe, 36.4, 62.4, 2.1, 1.2); return; }
      if (G.air) { line(legC.leg2 || legC.leg, 2.5, [[30.2, 53.5], [27, 58]]); ell(legC.shoe, 26.4, 58.8, 1.9, 1.2); line(legC.leg, 2.6, [[33.4, 53.5], [36.8, 58.6]]); ell(legC.shoe, 37.6, 59.4, 2, 1.2); return; }
      const fx = 30.2 - G.step, nx = 33.6 + G.step;
      line(legC.leg2 || legC.leg, 2.5, [[30.4, 55.4 + G.dy], [fx, 61.2 - G.lift[0]]]); ell(legC.shoe2 || legC.shoe, fx + 0.6, 62.2 - G.lift[0], 2.1, 1.2);
      line(legC.leg, 2.6, [[33.4, 55.4 + G.dy], [nx, 61.2 - G.lift[1]]]); ell(legC.shoe, nx + 0.6, 62.2 - G.lift[1], 2.1, 1.2);
    };
    // things to hold, drawn from the hand
    const props = {
      glass: (x, y) => { line("b", 1.5, [[x, y], [x + 1.6, y - 2.6]]); c.strokeStyle = F("g") || F("b"); c.lineWidth = 1.3; c.fillStyle = "#cfeaf5"; c.beginPath(); c.ellipse(x + 3, y - 5.8, 3, 3, 0, 0, Math.PI * 2); c.fill(); c.stroke(); },
      wand: (x, y) => { if (L.prop) L.prop(c, v, [x, y]); },
      cup: (x, y) => { const s0 = "#ffffff", d0 = P.o || "#2a1730"; c.fillStyle = d0; c.fillRect(x - 5.4, y - 3.8, 6, 4.8); c.fillStyle = s0; c.fillRect(x - 4.8, y - 3.2, 4.8, 3.4); },
      bun: (x, y) => { ell(P.b ? "b" : "k", x + 0.6, y - 5, 4.7, 4); ell("w", x + 0.6, y - 5, 3.7, 3); line("Y", 0.8, [[x - 0.6, y - 6.6], [x + 0.6, y - 5.6], [x + 1.8, y - 6.6]]); },
      pad: (x, y) => { c.fillStyle = P.n || P.b || P.K; c.fillRect(27.4, y - 1.8, 9.2, 3.4); c.fillStyle = P.y || P.g || P.w || "#ffffff"; c.fillRect(28.8, y - 0.8, 1.6, 1.4); c.fillRect(33.4, y - 0.8, 1.6, 1.4); },
    };
    // a hand, or whatever is worn over it (a: which way the arm points)
    const fist = (x, y, a, size, near = 1) => (L.glove ? L.glove(c, v, [x, y], a, near) : ell("s", x, y, size, size));
    // arms: from the shoulder to the hand (front: both hang by the skirt; side: the far one swings behind)
    const arm = (which) => {
      const s = L.sleeve || "K";
      if (G.arms) { // (set by the pose, in the frame's own coordinates)
        const i = which < 0 ? 0 : 1, hd = G.arms[i], lean = G.lean || 0; if (!hd) return;
        const sh = [32 + Math.sin(lean) * 9.4 + (i ? -1.4 : 1.6), 55 - Math.cos(lean) * 9.4];
        const el = hd.length > 2 ? [hd[2], hd[3]] : sh; line(i ? s : L.sleeve2 || s, 2.4, hd.length > 2 ? [sh, el, hd] : [sh, hd]); const a = Math.atan2(hd[1] - el[1], hd[0] - el[0]);
        if (L.cuff) line(L.cuff, 2.4, [[hd[0] - Math.cos(a) * 0.3, hd[1] - Math.sin(a) * 0.3], hd]); fist(hd[0] + Math.cos(a) * 1.4, hd[1] + Math.sin(a) * 1.4, a, 1.2, i); v.aim = a; if (i && G.prop) props[G.prop](hd[0] + Math.cos(a) * 1.4, hd[1] + Math.sin(a) * 1.4); return; }
      if (G.cheer && G.cheer[which > 0 ? "l" : "r"]) return; // (drawn over the head, below)
      if (!side) { const X = which > 0 ? (x) => x : (x) => 64 - x; line(s, 2.3, [[X(26.4), 45.6], [X(24.6), 51]]); fist(X(24.5), 52.6, Math.PI / 2, 1.2); if (L.cuff) line(L.cuff, 2.3, [[X(24.7), 50.6], [X(24.6), 51.1]]); return; }
      const sw = G.swing || 0, far = which < 0;
      let sh = [far ? 33.6 : 30.6, 45.6], hd;
      if (G.air) hd = far ? [37.5, 41.5] : [25.5, 41.8];
      else if (G.sit) hd = far ? [35.6, 53.8] : [33.4, 54.2];
      else if (G.crouch) hd = far ? [35.4, 52] : [27.4, 52.4];
      else hd = [sh[0] + (far ? -sw : sw) * 1.2, 51.4];
      line(far ? (L.sleeve2 || s) : s, 2.3, [sh, hd]); fist(hd[0], hd[1] + 1.4, Math.atan2(hd[1] - sh[1], hd[0] - sh[0]), 1.15, far ? 0 : 1);
      if (L.cuff) line(L.cuff, 2.3, [[hd[0], hd[1] - 0.2], [hd[0], hd[1] + 0.1]]);
    };
    if (G.sq && G.sq !== 1) { c.translate(32, 62.6); c.scale(1 + (1 - G.sq) * 0.7, G.sq); c.translate(-32, -62.6); } // squash and stretch, from the feet
    if (G.rot) { c.translate(32, 42); c.rotate(G.rot); c.translate(-32, -42); }
    if (G.spin != null) { c.translate(32 - 3.5 * Math.sin(G.spin), 34 + 5 * Math.cos(G.spin)); c.rotate(G.spin); c.translate(-31.5, -36.5); } // a somersault: the whole curled-up body turns
    // order: what's behind, far arm, legs, torso, head, front hair, near arm
    head(() => L.back && own(() => L.back(c, v)));
    (G.arms ? flat : body)(() => { if (side) arm(-1); if (L.puff && !side) v.sym((X) => ell(L.sleeve || "K", X(25.8), 45.8, 2.3, 2.1)); });
    c.save(); if (G.spin != null) c.translate(0, -5.4); legs(); c.restore();
    body(() => { c.fillStyle = F("f"); c.fillRect(side ? 29.6 : 30.4, 41, 3.2, 3.2); own(() => L.outfit(c, v)); });
    if (!side) body(() => { arm(1); arm(-1); });
    head(() => {
      if (side) { ell(L.skull || "H", 31.4, 26.5, 12.8, 12.6); fill("s", () => { c.moveTo(25, 26.5); c.bezierCurveTo(24.6, 35, 29.4, 41.6, 35, 42); c.bezierCurveTo(40, 41.4, 43.4, 35.6, 43.2, 27); }); }
      else { ell(L.skull || "H", 32, 26.5, 13, 12.6); fill("s", () => { c.moveTo(21.8, 26.5); c.bezierCurveTo(21.4, 35, 26, 41.5, 32, 42); c.bezierCurveTo(38, 41.5, 42.6, 35, 42.2, 26.5); }); }
      own(() => L.front(c, v));
      if (pose.mode === "sleep" || G.spin != null || G.rot) { c.strokeStyle = P.eK; c.lineWidth = 0.9; for (const x0 of [30, 37.5]) { c.beginPath(); c.moveTo(x0, 34); c.quadraticCurveTo(x0 + 1.6, 35.2, x0 + 3.2, 34); c.stroke(); } }
    });
    if (side) { body(() => { if (!G.arms) arm(1); if (L.puff) ell(L.sleeve || "K", 30.8, 45.6, 2.2, 2); }); if (G.arms) flat(() => arm(1)); }
    if (G.cheer) for (const [k, sx] of [["l", 26.4], ["r", 37.6]]) { const pts = G.cheer[k]; if (!pts) continue; const all = [[sx, 46 + G.dy], ...pts.map(([x, y]) => [x, y + G.dy])], e = all[all.length - 1], below = e[1] > all[all.length - 2][1]; line(L.sleeve || "K", 2.5, all); if (L.cuff) line(L.cuff, 2.5, [e, [e[0], e[1] + 0.3]]); { const e0 = all[all.length - 2]; fist(e[0], e[1] + (below ? 1.4 : -1.6), Math.atan2(e[1] - e0[1], e[0] - e0[0]), 1.4); } if (G.cheer.prop === k) { const q0 = all[all.length - 2]; v.aim = Math.atan2(e[1] - q0[1], e[0] - q0[0]); if (G.prop && G.prop !== "wand") props[G.prop] && props[G.prop](e[0], e[1]); else if (L.prop) L.prop(c, v, e); } }
    return G;
  }
  // 8x shapes -> 64x64 palette pixels
  const vecRGB = new Map(), vecNear = new Map(); // (colours seen before: no searching again)
  function vecGrid(L, P, pose) {
    const S = 8, cv = document.createElement("canvas"); cv.width = cv.height = VR * S;
    const c = cv.getContext("2d"); c.scale(S, S);
    const G = vecDraw(c, L, P, pose);
    const d = c.getImageData(0, 0, VR * S, VR * S).data;
    const keys = Object.keys(P).filter((k) => k.length === 1 && k !== "o");
    const cols = keys.map((k) => { let rgb = vecRGB.get(P[k]); if (!rgb) { rgb = [1, 3, 5].map((i) => parseInt(P[k].slice(i, i + 2), 16)); vecRGB.set(P[k], rgb); } return [k, rgb]; });
    const grid = Array.from({ length: VR }, () => Array(VR).fill(null));
    for (let y = 0; y < VR; y++) for (let x = 0; x < VR; x++) {
      const votes = {}; let n = 0;
      for (let j = 1; j < S; j += 2) for (let i = 1; i < S; i += 2) {
        const p = ((y * S + j) * VR * S + (x * S + i)) * 4; if (d[p + 3] < 160) continue; n++;
        const id = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2]; let near = vecNear.get(P); if (!near) vecNear.set(P, (near = new Map()));
        const hit = near.get(id); if (hit) { votes[hit] = (votes[hit] || 0) + 1; continue; }
        let best = null, bd = 1e9; for (const [k, [r, g, b]] of cols) { const dd = (r - d[p]) ** 2 + (g - d[p + 1]) ** 2 + (b - d[p + 2]) ** 2; if (dd < bd) { bd = dd; best = k; } }
        near.set(id, best); votes[best] = (votes[best] || 0) + 1;
      }
      if (n >= 8) { let bk = null, bv = 0; for (const k in votes) if (votes[k] > bv) { bv = votes[k]; bk = k; } grid[y][x] = bk; }
    }
    // shading: the hair just above the skin darkens (bang tips), the skin under it takes a soft shadow
    const hairK = new Set(L.hairKeys || ["H", "S", "W"]), tips = [];
    for (let y = 1; y < VR; y++) for (let x = 0; x < VR; x++) if (grid[y][x] === "s" && hairK.has(grid[y - 1][x])) tips.push([x, y]);
    for (const [x, y] of tips) { grid[y - 1][x] = L.tipShade || "S"; grid[y][x] = "f"; }
    return { grid, G };
  }
  // the face, pixel by pixel: big framed eyes (girls 4 wide, boys 3), blush, a small mouth
  function vecFace(cx, L, P, G, pose) {
    const e0 = pose.mode === "sleep" ? "sleep" : pose.eyes, side = G.view === "side", e = L.lazy ? { open: "focus", focus: "open" }[e0] || e0 : e0; // (lazy: half asleep, and wide awake when it counts)
    if (G.spin != null || G.rot) return;
    const dy = Math.round(G.dy + G.hy + (G.sq && G.sq !== 1 ? (27 - G.dy) * (1 - G.sq) : 0)), dx = Math.round((side ? -1 : 0) + (G.hx || 0));
    const D = (x, y, col) => { if (col) { cx.fillStyle = col; cx.fillRect(x + dx, y + dy, 1, 1); } };
    if (e === "sleep") return;
    const w = L.eyeW || 4;
    const eyes = side ? [[w === 4 ? 30 : 31, -1, w], [38, 1, 2]] : w === 4 ? [[26, -1, 4], [34, 1, 4]] : [[26, -1, 3], [35, 1, 3]];
    const ey = L.eyeY || 31;
    for (const [x, out, ww] of eyes) {
      const o = out < 0 ? x - 1 : x + ww;
      if (e === "happy" || e === "love" && false) { D(x, ey + 3, P.eK); for (let i = 1; i < ww - 1; i++) D(x + i, ey + 2, P.eK); D(x + ww - 1, ey + 3, P.eK); if (ww === 2) D(x + 1, ey + 2, P.eK); continue; }
      if (e === "blink" || e === "closed") { for (let i = 0; i < ww; i++) D(x + i, ey + 3, P.eK); D(o, ey + 2, P.eK); continue; }
      if (e === "love") { const H = "#ff3d6e"; D(x, ey + 1, H); D(x + ww - 1, ey + 1, H); for (let i = 0; i < ww; i++) D(x + i, ey + 2, H); for (let i = 1; i < ww - 1; i++) D(x + i, ey + 3, H); if (ww === 2) { D(x, ey + 3, H); } continue; }
      if (e === "dizzy") { for (const [a, b] of [[0, 1], [1, 1], [2, 1], [0, 2], [2, 2], [0, 3], [1, 3], [2, 3]]) if (a < ww) D(x + a, ey + b, P.eK); continue; }
      // open (also focus and surprised): a lash winged at the outer corner, then the iris
      const top = e === "focus" ? ey + 1 : e === "surprised" ? ey - 1 : ey;
      for (let i = 0; i < ww; i++) D(x + i, top, P.eK);
      if (L.soft) { D(o, top + 1, P.eK); if (ww >= 3) D(o, top + 2, P.eK); } // (round, kind eyes)
      else if (!L.plainLash) { D(o, top, P.eK); D(o, top - 1, P.eK); if (ww >= 3) D(out < 0 ? x - 2 : x + ww + 1, top - 1, P.eK); }
      const I = [P.eD, P.eB, P.eL], W = P.eW;
      const rows = ww === 4 ? [[I[0], W, W, I[0]], [I[0], W, I[1], I[0]], [I[1], I[1], I[1], I[1]], [I[1], I[2], I[2], I[1]], [null, I[2], I[2], null]]
        : ww === 3 ? [[I[0], W, I[0]], [I[0], I[1], I[0]], [I[1], I[2], I[1]], [null, I[2], null]]
        : out > 0 ? [[I[0], W], [I[1], I[0]], [I[1], I[2]], [I[2], null]] : [[W, I[0]], [I[0], I[1]], [I[2], I[1]], [null, I[2]]];
      rows.forEach((r, j) => { const yy = top + 1 + j; if (e === "focus" && j === rows.length - 1) return; r.forEach((col, i) => D(x + i, yy, col)); });
    }
    if (L.blush !== false) for (const [x, y] of side ? [[29, 37], [30, 37]] : [[24, 37], [25, 37], [38, 37], [39, 37]]) D(x, y, P.p);
    if (L.masked) return;
    const mx = side ? 36 : 31;
    if (e === "happy" || e === "love") { D(mx, 39, P.m); D(mx + 1, 39, P.m); if (L.fang) D(mx + 1, 40, "#ffffff"); }
    else if (e === "surprised") { D(mx, 39, P.m); D(mx, 40, P.m); }
    else if (L.mouth) { D(mx, 39, P.m); D(mx + 1, 39, P.m); }
  }
  // Pets are drawn facing right and mirrored to face left. Facing you there is nothing to turn, so
  // that picture is mirrored back: a tail, a hat's tip or a mask stays on the side it was on.
  const back2 = new WeakMap();
  function unflip(cv) { let m = back2.get(cv); if (!m) { m = document.createElement("canvas"); m.width = cv.width; m.height = cv.height; const g = m.getContext("2d"); g.translate(m.width, 0); g.scale(-1, 1); g.drawImage(cv, 0, 0); back2.set(cv, m); } return m; }
  const vecCache = new Map(), toneOf = new WeakMap();
  // each colour's lit side, its shadow (leaning violet, never grey) and its own dark outline
  function tones(P) { let t = toneOf.get(P); if (t) return t; t = { low: {}, high: {}, edge: {} }; for (const k in P) if (k.length === 1) { const [cr, cg, cb] = hexOf(P[k]), gold = cr > 190 && cg > 120 && cb < 120; t.low[k] = gold ? mix(P[k], "#c2500f", 0.34) : mix(P[k], "#3a1f6b", 0.24); t.edge[k] = mix(mix(P[k], "#3a1f4b", 0.5), P.o, 0.62); } if (P.S && P.H) { t.low.H = mix(P.H, P.S, 0.8); t.high.H = mix(P.H, P.W || "#ffffff", 0.34); } toneOf.set(P, t); return t; }
  // (acting that touches something one-sided: the whole picture keeps its sides)
  const KEEPS = /^k:shiro\.mask$/;
  function vecRender(species, pose) {
    if (pose.flip && (pose.mode === "front" || KEEPS.test(pose.mode))) return unflip(vecRender(species, { ...pose, flip: false }));
    const def = PETS[species], L = VEC_LOOKS[species], color = (/color:(\w+)/.exec(pose.wear || "") || [])[1] || "", P = tint(species, def.vpal, color);
    const mode = { bow: "stand", flail: "air" }[pose.mode] || pose.mode;
    const p = { ...pose, mode };
    const own = mode.startsWith("k:") || mode === "run" || mode === "walk"; // (these bring their own sway)
    if (own) p.tail = 0;
    p.flip = !!pose.flip && (!!L.sided || mode.startsWith("k:") || mode === "cheer");
    const key = species + "|" + mode + "|" + (p.phase || 0) + "|" + (p.tail ? 1 : 0) + "|" + p.eyes + "|" + color + (p.flip ? "|f" : "");
    let cv = vecCache.get(key); if (cv) return cv;
    const { grid, G } = vecGrid(L, P, p);
    cv = document.createElement("canvas"); cv.width = cv.height = VR;
    const cx = cv.getContext("2d");
    const T = tones(P), at = (x, y) => (grid[y] && grid[y][x]) || null, hair = new Set(L.hairKeys || ["H", "S", "W"]), skin = (k) => k === "s" || k === "f", glow = L.glow || "";
    for (let y = 0; y < VR; y++) for (let x = 0; x < VR; x++) {
      const k = at(x, y); let col = k ? P[k] : null;
      if (k && !glow.includes(k)) { // lit from the top left, like the animals
        if (skin(k)) { if (k === "s" && !at(x + 1, y + 1) && at(x - 1, y - 1)) col = P.f; }
        else if (!hair.has(k) && [1, 2, 3].some((d) => { const a = at(x, y - d); return skin(a) || hair.has(a); })) col = T.low[k]; // (the head's shadow on the shoulders)
        else if (!at(x + 3, y + 2) || !at(x + 1, y + 3)) col = T.low[k];
        else if (k === "H" && T.high.H && (!at(x - 2, y - 2) || !at(x, y - 2))) col = T.high.H; // (only the hair catches the light: small clothes stay clean)
      }
      if (!col) { const q = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => at(x + dx, y + dy)).find(Boolean); if (q) col = glow.includes(q) ? P.o : T.edge[q]; }
      if (color === "galaxy" && k === "H" && starAtPx(x, y)) col = "#ffffff";
      if (col) { cx.fillStyle = col; cx.fillRect(x, y, 1, 1); }
    }
    vecFace(cx, L, P, G, p);
    if (vecCache.size > 1500) for (const k of [...vecCache.keys()].slice(0, 500)) vecCache.delete(k);
    vecCache.set(key, cv);
    return cv;
  }

  // ---- the looks
  const VEC_LOOKS = {};
  // shared pieces
  const bangsPath = (v, tips, valleys, x0 = 19, x1 = 45) => { const { c } = v; c.moveTo(x0, 18); c.lineTo(x0 + 0.2, 26.5);
    tips.forEach(([tx, ty], i) => { c.quadraticCurveTo(tx - 1.2, ty - 1.5, tx, ty); if (i < valleys.length) { const nx = tips[i + 1][0]; c.quadraticCurveTo((tx + nx) / 2 + 0.6, valleys[i] + 1.2, (tx + nx) / 2 + 0.4, valleys[i]); } });
    c.lineTo(x1, 18); };
  const shineRing = (v, cx = 32, r = 9.8) => { const { c, F } = v; c.strokeStyle = F("W"); c.lineWidth = 1.3; c.lineCap = "butt";
    for (const [a0, a1] of [[3.6, 4.0], [4.15, 4.6], [4.8, 5.2], [5.35, 5.7]]) { c.beginPath(); c.arc(cx, 25.5, r, a0, a1); c.stroke(); } };
  const sideLocks = (v, x = 19.6) => v.sym((X) => {
    if (v.view === "side" && X(40) > 32) { v.fill("H", () => { v.c.moveTo(25.6, 24); v.c.bezierCurveTo(24.6, 31, 25.2, 38, 28.4, 43.6); v.c.bezierCurveTo(28.2, 37, 28.4, 30, 29.4, 25); }); return; }
    v.fill("H", () => { v.c.moveTo(X(x), 23); v.c.bezierCurveTo(X(x - 0.4), 31, X(x + 0.4), 38, X(23.6), 43.5); v.c.bezierCurveTo(X(23.2), 37, X(23.6), 30, X(24.6), 24); });
    v.fill("S", () => { v.c.moveTo(X(22.6), 31); v.c.bezierCurveTo(X(22.4), 36, X(22.8), 40, X(23.6), 43.5); v.c.bezierCurveTo(X(23.6), 38, X(23.9), 34, X(24.3), 30); });
  });
  // the hair's back mass side on (behind the head, down to the nape)
  const sideBack = (v, len = 40) => v.fill("H", () => { v.c.moveTo(22, 20); v.c.bezierCurveTo(16.5, 25, 17, 35, 20.5, len); v.c.lineTo(27, len - 1); v.c.lineTo(28, 22); });
  // bangs side on: the clumps cover the forehead, the front-most one hangs over the brow
  const sideBangs = (v, k = "H") => v.fill(k, () => { const c = v.c; c.moveTo(20, 18); c.lineTo(20, 27); c.quadraticCurveTo(24, 26, 26, 30.5); c.quadraticCurveTo(27.6, 27.6, 29.6, 27.6);
    c.quadraticCurveTo(31.4, 28.6, 32.4, 31); c.quadraticCurveTo(33.6, 28, 35.6, 27.8); c.quadraticCurveTo(37.6, 28.8, 38.6, 31); c.quadraticCurveTo(40, 28, 42.4, 28.2); c.quadraticCurveTo(43.6, 29, 44.4, 30.4); c.lineTo(44.6, 22); c.lineTo(40, 15); });

  // Lune: pink twin tails, blue eyes, a black dress with a white collar and red bows
  VEC_LOOKS.lune = { run: "glide", cheer: { l: [[19.4, 49]], r: [[44.6, 49]] }, fang: true, puff: true, cuff: "w", sleeve: "K", leg: { leg: "l", shoe: "b" },
    back(c, v) {
      // (the tails hang from the bows: the further down, the more they swing, flare out and lift)
      const flare = v.wave > 1 ? (v.wave - 1) * 1.9 : v.wave < 0 ? v.wave * 1.2 : 0, tip = 11.5 - Math.max(0, Math.min(1, v.wave)) * 0.6;
      const tail = (X) => { const p = (x, y) => { const d = Math.max(0, (y - 23) / 31) ** 1.35; return [X(x - flare * d) + v.sway * d, y - (Math.abs(flare) * 0.9 + Math.abs(v.sway) * 0.55) * d]; }, B = (a, b, q, w, e, f) => c.bezierCurveTo(...p(a, b), ...p(q, w), ...p(e, f)), M = (x, y) => c.moveTo(...p(x, y));
        v.fill("H", () => { M(19.5, 21); B(13, 22, 10.5, 30, 11.5, 38); B(12.2, 45, tip, 50, 14.5, 54.5); B(15.6, 49, 16.8, 44, 16.6, 38); B(16.4, 31, 17.6, 27, 20.5, 24.5); });
        v.fill("S", () => { M(16.6, 28); B(15.4, 33, 15.4, 39, 15.8, 44); B(15.6, 49, 15.2, 52, 14.5, 54.5); B(16.6, 50, 17, 44, 16.8, 38); B(16.7, 33, 17.2, 30, 18.4, 27); }); };
      if (v.view === "side") { tail((x) => x + 2); tail((x) => 64 - x - 2 + 1); sideBack(v, 38); }
      else { tail((x) => x); tail((x) => 64 - x); }
    },
    front(c, v) {
      if (v.view === "side") { sideLocks(v); sideBangs(v); shineRing(v, 31.4, 9.6); }
      else { sideLocks(v); v.fill("H", () => bangsPath(v, [[20, 29.5], [25, 31.3], [30.6, 31], [35.2, 31.4], [40.2, 30.8], [44, 28.5]], [27.2, 27.6, 27.2, 27.8, 27.4]));
        v.line("S", 0.9, [[29, 15.5], [28.6, 21], [27.6, 27.2]]); shineRing(v); }
      // the bows where the tails are tied
      const bow = (X) => { v.fill("r", () => { c.moveTo(X(19.4), 22); c.lineTo(X(16), 19.4); c.lineTo(X(16.2), 24.6); }); v.fill("r", () => { c.moveTo(X(19.4), 22); c.lineTo(X(22.6), 19.2); c.lineTo(X(22.4), 24.6); }); v.ell("R", X(19.4), 22, 1.3, 1.3); };
      if (v.view === "side") bow((x) => x + 1.2); else { bow((x) => x); bow((x) => 64 - x); }
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0, fl = Math.max(0, v.wave - 1) * 1.5, sw = v.sway * 0.35; // (the skirt swings out too)
      v.fill("k", () => { c.moveTo(27 + s, 44); c.lineTo(37 + s, 44); c.lineTo(37.6 + s, 47); c.lineTo(36.6 + s, 49.5); c.lineTo(41 + s + fl + sw, 54.4 - fl * 0.5); c.lineTo(23 + s - fl + sw, 54.4 - fl * 0.5); c.lineTo(27.4 + s, 49.5); c.lineTo(26.4 + s, 47); });
      if (v.view === "side") { v.fill("w", () => { c.moveTo(29, 43.6); c.lineTo(36.4, 43.6); c.lineTo(35.6, 46.6); c.lineTo(32.4, 45.4); }); v.ell("r", 34.6, 46, 1.4, 1.1); }
      else { v.fill("w", () => { c.moveTo(27, 43.6); c.lineTo(37, 43.6); c.lineTo(35.6, 47); c.lineTo(32, 45.6); c.lineTo(28.4, 47); });
        v.fill("r", () => { c.moveTo(32, 46.4); c.lineTo(29.4, 45); c.lineTo(29.4, 47.9); }); v.fill("r", () => { c.moveTo(32, 46.4); c.lineTo(34.6, 45); c.lineTo(34.6, 47.9); }); v.ell("R", 32, 46.5, 0.9, 0.9); }
      c.fillStyle = v.F("R"); c.fillRect(27.2 + s, 49, 9.6, 1);
      c.fillStyle = v.F("w"); c.fillRect(22.8 + s - fl + sw, 53.8 - fl * 0.5, 18.4 + fl * 2, 1.3); for (let x = 23.6 - fl; x < 41 + fl; x += 2.3) v.ell("w", x + s + sw, 55.3 - fl * 0.5, 1.05, 0.8);
    },
  };

  // ---- the rest of the cast, to the same recipe as Lune: a big readable silhouette, hair that
  // frames the face, full-size eyes, and an outfit with one strong accent colour
  // rounded hair with a fringe. Front: tips and valleys run left to right; side: a set fringe
  const hairF = (v, tips, valleys, k = "H") => v.fill(k, () => { const { c } = v; c.moveTo(45.4, 28.5); c.bezierCurveTo(46.8, 17, 40, 12.2, 32, 12.2); c.bezierCurveTo(24, 12.2, 17.2, 17, 18.6, 28.5);
    tips.forEach(([tx, ty], i) => { c.quadraticCurveTo(tx - 1.2, ty - 1.6, tx, ty); if (i < valleys.length) { const nx = tips[i + 1][0], mx = (tx + nx) / 2; c.quadraticCurveTo(mx + 0.4, valleys[i] + 1.4, mx + 0.3, valleys[i]); } }); });
  const hairS = (v, k = "H") => v.fill(k, () => { const { c } = v; c.moveTo(44.6, 28.6); c.bezierCurveTo(46, 17, 39, 12.2, 31.4, 12.2); c.bezierCurveTo(22, 12.2, 17, 18.6, 18.6, 28);
    c.quadraticCurveTo(24, 26, 26, 31); c.quadraticCurveTo(27.6, 27.6, 29.8, 27.6); c.quadraticCurveTo(31.6, 28.8, 33.8, 32.4); c.quadraticCurveTo(34.2, 28.4, 36.4, 27.8); c.quadraticCurveTo(38.4, 28.8, 39.4, 31); c.quadraticCurveTo(40.4, 28.4, 42.4, 28.4); c.quadraticCurveTo(43.4, 29, 44.4, 30.6); });
  const strands = (v, list, k = "S") => { for (const [a, b, d, e, x, y] of list) { const { c } = v; c.strokeStyle = v.F(k); c.lineWidth = 0.9; c.lineCap = "round"; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(d, e, x, y); c.stroke(); } };
  // long locks beside the face, ending in a point at (tx, ty)
  const lock = (v, X, tx, ty, w = 4.6) => { const { c } = v; v.fill("H", () => { c.moveTo(X(18.8), 23); c.bezierCurveTo(X(17.8), 30, X(18.4), ty - 6, X(tx), ty); c.bezierCurveTo(X(18.8 + w), ty - 5, X(18.4 + w), 32, X(19.6 + w), 25); });
    v.fill("S", () => { c.moveTo(X(17.6 + w), 31); c.bezierCurveTo(X(17.6 + w), ty - 6, X(17.4 + w), ty - 3, X(tx), ty); c.bezierCurveTo(X(18.8 + w), ty - 5, X(18.6 + w), 34, X(18.8 + w), 30); }); };
  const spike = (v, cx, cy, deg, len, k = "H", half = 17, r = 10) => { const { c } = v, a = (deg - 90) * Math.PI / 180, h = half * Math.PI / 180;
    v.fill(k, () => { c.moveTo(cx + Math.cos(a - h) * r, cy + Math.sin(a - h) * r); c.quadraticCurveTo(cx + Math.cos(a - h * 0.7) * (r + len) * 0.72, cy + Math.sin(a - h * 0.7) * (r + len) * 0.72, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      c.quadraticCurveTo(cx + Math.cos(a + h * 0.4) * (r + len) * 0.6, cy + Math.sin(a + h * 0.4) * (r + len) * 0.6, cx + Math.cos(a + h) * r, cy + Math.sin(a + h) * r); }); };
  const starAt = (v, k, x, y, R) => v.fill(k, () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.45 : R; v.c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } });
  // a torso: shoulders to hem, [half width, y] pairs down one side
  const coat = (v, k, s, pts) => v.fill(k, () => { for (const [w, y] of pts) v.c.lineTo(32 + s - w, y); for (const [w, y] of [...pts].reverse()) v.c.lineTo(32 + s + w, y); });
  const shift = (v) => (v.view === "side" ? -1.6 : 0);

  // Ren: hero in training. A burst of teal spikes, amber eyes, an open white jacket, a long red scarf
  VEC_LOOKS.ren = { run: "hero", cheer: { r: [[45.4, 43], [48.4, 33]] }, plainLash: true, blush: false, mouth: true, sleeve: "w", cuff: "r", leg: { leg: "n", shoe: "r" },
    back(c, v) {
      const w = v.wave, side = v.view === "side";
      // the scarf streams out behind him
      if (side) { v.fill("r", () => { c.moveTo(29, 42.6); c.quadraticCurveTo(21, 42, 13, 46.6 - w); c.lineTo(14.4, 50.4 - w); c.quadraticCurveTo(22, 46.6, 30, 46.4); }); v.line("R", 1, [[27, 45.4], [20, 46], [15, 48.6 - w]]); }
      else { v.fill("r", () => { c.moveTo(36, 43); c.quadraticCurveTo(43, 43, 49.4, 47.4 - w); c.lineTo(47.4, 51 - w); c.quadraticCurveTo(42, 47, 36, 46.6); }); v.line("R", 1, [[39, 45.6], [43, 46.6], [47, 49 - w]]); }
      for (const [d, l] of side ? [[-134, 18], [-80, 19.4], [-44, 19.4]] : [[-108, 18.4], [108, 18.4], [-56, 18.6], [60, 18.6], [24, 18]]) spike(v, side ? 31 : 32, 25, d, l, "S", 22);
      for (const [d, l] of side ? [[-104, 21], [-62, 22.5], [-24, 21.4], [14, 18.4]] : [[-82, 20.6], [-36, 21.4], [4, 20.6], [44, 21.4], [84, 20.6]]) spike(v, side ? 31 : 32, 25, d, l, "H", 25);
    },
    front(c, v) {
      if (v.view === "side") { hairS(v); strands(v, [[27, 14, 24, 19, 23.4, 24], [34, 14.6, 35.6, 19, 35, 25]]); shineRing(v, 31.4, 9.2); v.fill("H", () => { c.moveTo(24, 26); c.lineTo(26.4, 36.4); c.lineTo(29.4, 27); }); }
      else { hairF(v, [[20.6, 32], [25.4, 30.4], [31.6, 33.8], [38.4, 30.4], [43.4, 32]], [27, 27.4, 27.4, 27]); v.sym((X) => v.fill("H", () => { c.moveTo(X(18.8), 26); c.lineTo(X(21), 37); c.lineTo(X(23.6), 28); }));
        strands(v, [[29, 13.6, 26, 19, 26.4, 26], [36, 14, 38.4, 19, 37.6, 26]]); shineRing(v, 32, 9.2); }
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "n", s, [[4.6, 44], [5, 55.4]]); // shirt
      if (side) v.fill("w", () => { c.moveTo(25, 44); c.lineTo(33, 44); c.lineTo(32.2, 54.8); c.lineTo(23.6, 55.4); });
      else v.sym((X) => { v.fill("w", () => { c.moveTo(X(26.4), 44); c.lineTo(X(30.4), 44); c.lineTo(X(29.8), 54.8); c.lineTo(X(24.6), 55.4); }); });
      c.fillStyle = v.F("x"); if (side) c.fillRect(24, 53.8, 8.2, 1.2); else { c.fillRect(24.8, 53.8, 5, 1.2); c.fillRect(34.2, 53.8, 5, 1.2); c.fillStyle = v.F("g"); c.fillRect(30, 53.4, 4, 1.4); }
      v.fill("r", () => { c.moveTo(25.4 + s, 42); c.quadraticCurveTo(32 + s, 44.6, 38.6 + s, 42); c.lineTo(38.4 + s, 46); c.quadraticCurveTo(32 + s, 48.8, 25.6 + s, 46); }); // the scarf, wrapped
      v.line("R", 0.9, [[27 + s, 45.2], [32 + s, 46.8], [37 + s, 45.2]]);
    },
  };

  // Nova: starship captain. Long lavender hair under a white captain's cap, a navy coat with gold
  VEC_LOOKS.nova = { run: "captain", cheer: { r: [[46.4, 42.6], [43.6, 31.4]] }, sleeve: "k", cuff: "g", leg: { leg: "w", shoe: "k" },
    back(c, v) {
      const w = v.wave * 0.6;
      if (v.view === "side") { v.fill("H", () => { c.moveTo(24, 17); c.bezierCurveTo(14.6, 23, 17, 36, 13.6 - w, 47); c.quadraticCurveTo(17.4, 47.6, 18.4, 52.6); c.quadraticCurveTo(20.6, 49, 24, 51); c.quadraticCurveTo(25, 44, 28, 40); c.lineTo(29, 20); });
        v.fill("S", () => { c.moveTo(20, 30); c.bezierCurveTo(20.6, 38, 17.6, 45, 18.4, 52.6); c.bezierCurveTo(21, 46, 22.6, 38, 22, 30); }); }
      else { v.fill("H", () => { c.moveTo(19.6, 20); c.bezierCurveTo(15.6, 30, 17.6, 40, 13.4 - w, 47.4); c.quadraticCurveTo(16.8, 48, 17.8, 53); c.quadraticCurveTo(21, 50, 24.6, 51.4); c.lineTo(39.4, 51.4); c.quadraticCurveTo(43, 50, 46.2, 53); c.quadraticCurveTo(47.2, 48, 50.6 + w, 47.4); c.bezierCurveTo(46.4, 40, 48.4, 30, 44.4, 20); });
        v.sym((X) => v.fill("S", () => { c.moveTo(X(20.4), 34); c.bezierCurveTo(X(20.4), 42, X(17.6), 47, X(17.8), 53); c.quadraticCurveTo(X(21), 50, X(25), 51.4); c.lineTo(X(25), 40); })); }
    },
    front(c, v) {
      const side = v.view === "side", o = side ? -0.6 : 0;
      if (side) { hairS(v); lock(v, (x) => x + 6.6, 25.6, 42, 4); }
      else { v.sym((X) => lock(v, X, 21, 43)); hairF(v, [[20.6, 31], [25.4, 31.4], [30.6, 30.6], [35.4, 31.6], [40, 30.6], [43.6, 31]], [27.6, 27.4, 27.8, 27.4, 27.6]); }
      // the cap: a wide white crown, a navy band with a gold star, a dark visor
      v.fill("w", () => { c.moveTo(18.8 + o, 15.6); c.quadraticCurveTo(20 + o, 8.4, 32 + o, 8); c.quadraticCurveTo(44 + o, 8.4, 45.2 + o, 15.6); c.quadraticCurveTo(43 + o, 18.8, 32 + o, 18.8); c.quadraticCurveTo(21 + o, 18.8, 18.8 + o, 15.6); });
      v.line("x", 0.9, [[21 + o, 16.6], [26 + o, 17.4], [38 + o, 17.4], [43 + o, 16.6]]);
      v.fill("k", () => { c.moveTo(20.6 + o, 17.4); c.quadraticCurveTo(32 + o, 19.6, 43.4 + o, 17.4); c.lineTo(43 + o, 21.4); c.quadraticCurveTo(32 + o, 23.2, 21 + o, 21.4); });
      if (side) v.fill("n", () => { c.moveTo(32, 21.4); c.quadraticCurveTo(43, 20.4, 48.6, 24.4); c.quadraticCurveTo(41, 25.4, 32, 23.6); });
      else v.fill("n", () => { c.moveTo(22.4, 21.4); c.quadraticCurveTo(32, 22.4, 41.6, 21.4); c.quadraticCurveTo(39, 25.4, 32, 25.6); c.quadraticCurveTo(25, 25.4, 22.4, 21.4); });
      starAt(v, "g", (side ? 38 : 32), 16.6, 3);
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "k", s, [[5.2, 44], [5.4, 47], [4.6, 49.6], [7.6, 56]]);
      c.fillStyle = v.F("g"); c.fillRect(24.6 + s, 55, 14.8, 1.2); c.fillRect(27.4 + s, 49.2, 9.2, 1.2);
      if (side) { v.fill("w", () => { c.moveTo(30, 43.6); c.lineTo(36, 43.6); c.lineTo(34.6, 47); }); v.ell("g", 34.4, 52, 0.8, 0.8); v.line("g", 1.4, [[27.8, 44.4], [30.6, 44.4]]); }
      else { v.fill("w", () => { c.moveTo(28.4, 43.6); c.lineTo(35.6, 43.6); c.lineTo(32, 48); }); v.fill("g", () => { c.moveTo(31, 45); c.lineTo(33, 45); c.lineTo(32, 48.4); });
        v.sym((X) => { v.line("g", 1.4, [[X(25.8), 44.4], [X(28), 44.4]]); v.ell("g", X(30), 52.4, 0.8, 0.8); }); }
    },
  };

  // Rook: noir detective. Shaggy ink-black hair over one eye, a fedora with a red band, a long trench coat
  VEC_LOOKS.rook = { run: "noir", cheer: { r: [[47, 40], [45.6, 26.6]] }, plainLash: true, blush: false, mouth: true, sleeve: "c", cuff: "C", leg: { leg: "n", shoe: "b" },
    back(c, v) {
      if (v.view === "side") v.fill("H", () => { c.moveTo(23, 19); c.bezierCurveTo(16.6, 24, 17.4, 33, 16.4, 38.6); c.lineTo(20, 37.6); c.lineTo(20.4, 41.6); c.lineTo(24, 39.4); c.lineTo(26, 41); c.lineTo(28, 22); });
      else v.fill("H", () => { c.moveTo(19.4, 21); c.bezierCurveTo(17, 28, 18, 34, 16.4, 38.8); c.lineTo(20, 38); c.lineTo(20.8, 41.8); c.lineTo(25, 40); c.lineTo(39, 40); c.lineTo(43.2, 41.8); c.lineTo(44, 38); c.lineTo(47.6, 38.8); c.bezierCurveTo(46, 34, 47, 28, 44.6, 21); });
    },
    front(c, v) {
      const side = v.view === "side", o = side ? 0 : 0;
      if (side) { hairS(v); v.fill("H", () => { c.moveTo(23.6, 26); c.lineTo(25.4, 38.4); c.lineTo(29.2, 28); }); strands(v, [[30, 24, 31, 28, 33, 31]]); }
      else { v.sym((X) => v.fill("H", () => { c.moveTo(X(18.8), 24); c.bezierCurveTo(X(18.2), 31, X(19.4), 35, X(21.6), 38.6); c.lineTo(X(24), 28); })); hairF(v, [[20.8, 31], [25.2, 31], [29.6, 30], [34.6, 34], [39.4, 33], [43.4, 31]], [27.4, 27, 27.6, 29, 28.4]); strands(v, [[36, 23, 37, 27, 35.4, 32], [28, 23, 27, 26, 25.8, 29.4]]); }
      // the fedora: a pinched crown, a red band, a brim that dips at the sides
      v.fill("t", () => { c.moveTo(22.4, 20); c.quadraticCurveTo(22.8, 11, 26, 9); c.quadraticCurveTo(29.6, 7.8, 32, 10.2); c.quadraticCurveTo(34.4, 7.8, 38, 9); c.quadraticCurveTo(41.2, 11, 41.6, 20); });
      strands(v, [[32, 10.6, 31.4, 13, 32, 15.4], [26.4, 10.6, 25, 13, 24.8, 15]], "T");
      v.fill("r", () => { c.moveTo(22.3, 16.2); c.quadraticCurveTo(32, 18.2, 41.7, 16.2); c.lineTo(41.7, 20); c.lineTo(22.3, 20); });
      const b = side ? [14.8, 23.4, 51, 22.6] : [14.6, 23.4, 49.4, 23.4];
      v.fill("t", () => { c.moveTo(b[0], b[1]); c.quadraticCurveTo(22, 18.6, 32 + o, 19); c.quadraticCurveTo(42, 18.6, b[2], b[3]); c.quadraticCurveTo(41, 25, 32 + o, 23.6); c.quadraticCurveTo(23, 25, b[0], b[1]); });
      v.fill("T", () => { c.moveTo(b[0], b[1]); c.quadraticCurveTo(23, 23, 32, 22.2); c.quadraticCurveTo(41, 23, b[2], b[3]); c.quadraticCurveTo(41, 25, 32, 23.8); c.quadraticCurveTo(23, 25, b[0], b[1]); });
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "c", s, [[5.8, 44], [5.8, 49.6], [8, 58]]);
      c.fillStyle = v.F("b"); c.fillRect(26 + s, 49.8, 12, 1.5); c.fillStyle = v.F("g"); c.fillRect((side ? 34.6 : 31), 49.6, 2, 1.9);
      v.line("C", 0.9, side ? [[34, 51.6], [35.2, 57.6]] : [[32, 51.6], [32, 57.6]]);
      if (side) { v.fill("w", () => { c.moveTo(32, 43.4); c.lineTo(36.4, 43.4); c.lineTo(35, 48); }); v.line("r", 1.3, [[35, 45], [34.9, 48.6]]); v.fill("C", () => { c.moveTo(26.4, 41); c.lineTo(32.6, 43); c.lineTo(33.6, 47.6); c.lineTo(28.4, 46); }); }
      else { v.fill("w", () => { c.moveTo(28.6, 43.4); c.lineTo(35.4, 43.4); c.lineTo(32, 49.4); }); v.fill("r", () => { c.moveTo(31, 44.4); c.lineTo(33, 44.4); c.lineTo(33.2, 48.6); c.lineTo(32, 50); c.lineTo(30.8, 48.6); });
        v.sym((X) => v.fill("C", () => { c.moveTo(X(25.4), 40.6); c.lineTo(X(29), 43); c.lineTo(X(30.6), 48.8); c.lineTo(X(25.6), 46.4); })); } // the collar, turned up
    },
  };

  // Kaze: ninja. Ink-blue hair in a high ponytail, a mask, and an ice-blue scarf on the wind
  VEC_LOOKS.kaze = { sided: true, run: "ninja", cheer: { l: [[24.6, 50], [30.6, 48.6]], r: [[39.4, 50], [33.4, 48.6]] }, plainLash: true, blush: false, masked: true, sleeve: "k", cuff: "r", leg: { leg: "k", shoe: "n" },
    back(c, v) {
      const w = v.wave, side = v.view === "side";
      if (side) {
        const short = v.mode === "slide" || v.mode === "tuck"; c.save(); if (short) { c.translate(26, 0); c.scale(0.78, 1); c.translate(-26, 0); } // (pulled in, so it stays in the picture)
        v.fill("H", () => { c.moveTo(26, 15); c.quadraticCurveTo(19, 5, 11, 10); c.bezierCurveTo(4.6, 15, 9.6, 25, 5.4 - w, 35.6); c.bezierCurveTo(12, 32, 15.6, 24, 14.8, 17.6); c.quadraticCurveTo(18, 15.4, 23, 20); });
        v.fill("S", () => { c.moveTo(12, 14); c.bezierCurveTo(9, 20, 11, 27, 5.4 - w, 35.6); c.bezierCurveTo(12, 32, 15.6, 24, 14.8, 17.6); });
        c.restore();
        sideBack(v, 37);
        v.fill("r", () => { c.moveTo(29, 41.6); c.quadraticCurveTo(20, 40, 12.6, 44 + w); c.lineTo(14, 47.4 + w); c.quadraticCurveTo(21, 44.4, 29, 46); });
        v.fill("R", () => { c.moveTo(28, 44); c.quadraticCurveTo(21, 45, 16, 50.6 - w); c.lineTo(18.8, 52.4 - w); c.quadraticCurveTo(23, 48, 29, 46.6); });
      } else {
        v.fill("H", () => { c.moveTo(34, 14); c.quadraticCurveTo(41, 3, 48.6, 8); c.bezierCurveTo(56, 14, 51, 25, 55.6 + w, 35.6); c.bezierCurveTo(48.4, 32, 45.4, 24, 46.4, 16.6); c.quadraticCurveTo(44, 13.4, 39, 18); });
        v.fill("S", () => { c.moveTo(48.4, 12); c.bezierCurveTo(51.6, 19, 49.4, 27, 55.6 + w, 35.6); c.bezierCurveTo(48.4, 32, 45.4, 24, 46.4, 16.6); });
        v.fill("r", () => { c.moveTo(28, 42); c.quadraticCurveTo(20, 41, 13.4, 45 + w); c.lineTo(15, 48.6 + w); c.quadraticCurveTo(21, 45.4, 28, 46.6); });
        v.fill("R", () => { c.moveTo(27, 45); c.quadraticCurveTo(21, 46, 17, 51.6 - w); c.lineTo(19.8, 53.4 - w); c.quadraticCurveTo(23, 49, 28, 47); });
      }
    },
    front(c, v) {
      const side = v.view === "side";
      // the scarf pulled up over his nose
      v.fill("r", () => { if (side) { c.moveTo(25, 36.4); c.quadraticCurveTo(36, 38, 43.4, 36); c.quadraticCurveTo(43, 41, 37.6, 44.4); c.lineTo(27, 45); c.quadraticCurveTo(23.6, 41, 25, 36.4); } else { c.moveTo(22, 36.6); c.quadraticCurveTo(32, 38.4, 42, 36.6); c.quadraticCurveTo(41.6, 43, 37, 45.4); c.lineTo(27, 45.4); c.quadraticCurveTo(22.4, 43, 22, 36.6); } });
      v.line("R", 0.9, side ? [[27, 42], [33, 43], [39, 41]] : [[25, 41.6], [32, 43.2], [39, 41.6]]);
      if (side) { hairS(v); v.fill("H", () => { c.moveTo(23.6, 26); c.lineTo(25, 40); c.lineTo(28.8, 28); }); strands(v, [[24, 16, 27, 19, 28, 25], [30, 14, 33, 19, 33.6, 27]]); shineRing(v, 31.4, 9.2); v.ell("r", 22.4, 16.6, 2, 2); }
      else { v.fill("H", () => { c.moveTo(18.6, 25); c.bezierCurveTo(18, 33, 19.4, 38, 21, 42); c.lineTo(23.8, 28); }); v.fill("H", () => { c.moveTo(45.4, 25); c.bezierCurveTo(46, 31, 44.8, 34, 43.4, 37); c.lineTo(40.4, 28); });
        hairF(v, [[20.6, 31], [24.6, 30.6], [30, 34], [35, 30.6], [39.4, 31.6], [43.6, 31]], [27, 27.8, 27.6, 27, 27.2]); strands(v, [[38, 15, 33, 20, 31, 28], [40, 16, 39, 21, 39.4, 28]]); shineRing(v, 32, 9.2); v.ell("r", 38.6, 14, 2, 1.8); }
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "k", s, [[5.4, 44], [4.8, 49.6], [6.6, 55.8]]);
      if (side) v.line("K", 1, [[31, 45], [35, 49.4]]); else { v.line("K", 1, [[28, 45.4], [32, 49.2]]); v.line("K", 1, [[36, 45.4], [32, 49.2]]); }
      c.fillStyle = v.F("r"); c.fillRect(27 + s, 49.6, 10, 1.7); if (!side || v.left) { c.fillStyle = v.F("R"); c.fillRect((side ? 33.6 : 35), 50.4, 1.5, 4); }
    },
  };

  // Sunny: a little pop idol. A big curly golden side tail with a pink ribbon, a frilly stage dress
  VEC_LOOKS.sunny = { sided: true, soft: true, run: "skip", cheer: { l: [[18.6, 40], [15.4, 33]] }, puff: true, sleeve: "w", cuff: "q", leg: { leg: "l", shoe: "q" },
    back(c, v) {
      const side = v.view === "side", far = side && !v.left, X = side ? (x) => (far ? 71.5 : 64) - x : (x) => x, w = v.wave * 0.7;
      v.fill("H", () => { c.moveTo(X(41), 14); c.bezierCurveTo(X(53), 11, X(59 + w), 22, X(54.4 + w), 31); c.bezierCurveTo(X(60 + w), 36, X(58 + w), 43, X(53.6 + w), 44.6); c.bezierCurveTo(X(56 + w), 49, X(52 + w), 53.4, X(47.6 + w), 52); c.bezierCurveTo(X(51), 49, X(46.6), 45, X(48), 40); c.bezierCurveTo(X(44.6), 35, X(47.4), 28, X(43), 22); });
      strands(v, [[X(50), 19, X(54.6), 25, X(50.4), 31.6], [X(50.4), 31.6, X(48.6), 36, X(53.6), 39.4], [X(53), 39, X(49), 42, X(51.6), 47.6]]);
      if (side) sideBack(v, 38); else v.fill("H", () => { c.moveTo(19.2, 22); c.bezierCurveTo(16.6, 30, 18, 38, 15.6, 43.6); c.quadraticCurveTo(21, 45.6, 25, 41); c.lineTo(25, 24); });
    },
    front(c, v) {
      const side = v.view === "side";
      if (side) { hairS(v); lock(v, (x) => x + 6.6, 25.4, 43.4, 4); strands(v, [[26, 15, 30, 18, 31, 25]]); shineRing(v, 31.4, 9.4); }
      else { v.sym((X) => lock(v, X, 21.6, 43.4)); hairF(v, [[20.6, 31], [25.6, 31.6], [31, 30.6], [36, 31.8], [40, 30.4], [43.6, 30.6]], [27.8, 27.4, 27.8, 27.4, 27.6]); strands(v, [[36, 13.6, 34, 19, 35, 26.6], [40, 16, 40.4, 20, 40, 26]]); shineRing(v); }
      // a big ribbon where the tail is tied, and a star clip in her fringe
      if (side && !v.left) { starAt(v, "Q", 36, 24, 2.5); return; } // (ribbon on the far side, clip on this one)
      const x = side ? 21.6 : 42.6, y = 15.6;
      v.fill("q", () => { c.moveTo(x, y); c.lineTo(x - 5.4, y - 4.6); c.lineTo(x - 5.6, y + 2.6); }); v.fill("q", () => { c.moveTo(x, y); c.lineTo(x + 5.2, y - 4.8); c.lineTo(x + 5.6, y + 2.4); });
      v.fill("Q", () => { c.moveTo(x - 0.6, y); c.lineTo(x - 2.6, y + 6); c.lineTo(x + 0.4, y + 4); c.lineTo(x + 3, y + 5.8); c.lineTo(x + 0.8, y); }); v.ell("Q", x, y, 1.6, 1.6);
      if (!side) starAt(v, "Q", 25, 24, 2.5);
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "w", s, [[5, 44], [4.8, 49.4]]);
      coat(v, "q", s, [[4.8, 49], [9.6, 56]]);
      for (const x of [-5.4, -1.8, 1.8, 5.4]) v.line("Q", 0.8, [[32 + s + x * 0.5, 50.4], [32 + s + x * 1.15, 54.4]]);
      c.fillStyle = v.F("w"); c.fillRect(22.4 + s, 55, 19.2, 1.2); for (let x = 23.2; x < 42; x += 2.3) v.ell("w", x + s, 56.4, 1.1, 0.9);
      c.fillStyle = v.F("g"); c.fillRect(27.2 + s, 48.6, 9.6, 1.2);
      if (side) v.fill("q", () => { c.moveTo(33, 45.6); c.lineTo(36.4, 43.8); c.lineTo(36.4, 47.6); });
      else { v.fill("q", () => { c.moveTo(32, 46); c.lineTo(28.4, 43.8); c.lineTo(28.4, 48); }); v.fill("q", () => { c.moveTo(32, 46); c.lineTo(35.6, 43.8); c.lineTo(35.6, 48); }); v.ell("Q", 32, 46, 1, 1); }
    },
  };

  // Hazel: a little witch. Two chestnut braids, a floppy purple hat, green eyes, a capelet with gold trim
  const braid = (v, x, y0, n = 4) => { for (let i = 0; i < n; i++) { v.ell("H", x + (i % 2 ? 0.5 : -0.5), y0 + i * 3.1, 2.7 - i * 0.18, 2.1); v.line("S", 0.9, [[x - 1.6, y0 + 1.4 + i * 3.1], [x + 1.6, y0 + 1.9 + i * 3.1]]); }
    const y = y0 + n * 3.1 - 0.6; v.ell("H", x, y + 2.4, 1.8, 2.3); v.ell("g", x, y, 2, 1.2); };
  VEC_LOOKS.hazel = { tall: true, soft: true, run: "broom", cheer: { r: [[48, 38]], prop: "r" }, prop(c, v, [x, y]) { v.line("b", 1.4, [[x - 0.6, y - 2], [x + 3, y - 9]]); starAt(v, "g", x + 3.4, y - 11, 3.6); }, sleeve: "k", cuff: "g", leg: { leg: "n", shoe: "b" },
    back(c, v) {
      if (v.view === "side") { sideBack(v, 40); braid(v, 19.4, 38.4, 4); }
      else v.fill("H", () => { c.moveTo(19.4, 22); c.bezierCurveTo(17.4, 30, 17.6, 37, 19.6, 41); c.lineTo(44.4, 41); c.bezierCurveTo(46.4, 37, 46.6, 30, 44.6, 22); });
    },
    front(c, v) {
      const side = v.view === "side";
      if (side) { hairS(v); lock(v, (x) => x + 6.6, 25.6, 41, 4); }
      else { v.sym((X) => { v.fill("H", () => { c.moveTo(X(18.8), 24); c.bezierCurveTo(X(17.8), 31, X(18), 36, X(19.4), 40); c.lineTo(X(23.4), 38); c.quadraticCurveTo(X(22.8), 32, X(24.2), 26); }); braid(v, X(20), 40, 4); });
        hairF(v, [[20.6, 31], [25, 31.6], [29.6, 30.4], [34.4, 31.6], [39.2, 30.6], [43.6, 31]], [27.6, 27.4, 27.8, 27.4, 27.6]); }
      // the hat: a soft cone that flops over at the tip, a gold band, a brim that dips
      v.fill("v", () => { c.moveTo(18.4, 21.4); c.quadraticCurveTo(24, 10, 31, 4.6); c.quadraticCurveTo(36, 1.6, 41, 4); c.quadraticCurveTo(45.6, 6.4, 46, 11.4); c.quadraticCurveTo(42, 8.6, 38.6, 9.8); c.quadraticCurveTo(41, 15, 45.6, 21.4); });
      strands(v, [[37, 5, 36.4, 8, 38.6, 10], [28, 9.4, 26.4, 12, 26, 15]], "V"); v.ell("g", 46, 12, 1.5, 1.5);
      v.fill("g", () => { c.moveTo(20.4, 17); c.quadraticCurveTo(32, 19.2, 42.6, 17); c.lineTo(45.2, 21); c.lineTo(18.8, 21); });
      const r = side ? 51.4 : 50.4;
      v.fill("v", () => { c.moveTo(13.6, 23.6); c.quadraticCurveTo(22, 18.8, 32, 19.4); c.quadraticCurveTo(42, 18.8, r, 23.6); c.quadraticCurveTo(41, 25.2, 32, 24); c.quadraticCurveTo(23, 25.2, 13.6, 23.6); });
      v.fill("k", () => { c.moveTo(13.6, 23.6); c.quadraticCurveTo(23, 23.4, 32, 22.6); c.quadraticCurveTo(41, 23.4, r, 23.6); c.quadraticCurveTo(41, 25.2, 32, 24.2); c.quadraticCurveTo(23, 25.2, 13.6, 23.6); });
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "k", s, [[5, 46], [5, 50], [8.4, 56.4]]);
      c.fillStyle = v.F("g"); c.fillRect(23.6 + s, 55.6, 16.8, 1.2);
      coat(v, "V", s, [[4.4, 43.4], [7, 47], [7.4, 49.4]]); c.fillStyle = v.F("g"); c.fillRect(24.6 + s, 49, 14.8, 1);
      if (side) { starAt(v, "g", 34, 45.6, 2); } else starAt(v, "g", 32, 45.8, 2.3);
    },
  };

  // Byte: gamer girl. A silver bob with mint tips, a cat-ear headset, an oversized mint hoodie
  VEC_LOOKS.byte = { run: "board", cheer: { l: [[17.4, 41], [15.6, 34]], r: [[46.6, 41], [48.4, 34]] }, sleeve: "j", cuff: "J", hairKeys: ["H", "S", "W", "j"], leg: { leg: "n", shoe: "w" },
    back(c, v) {
      if (v.view === "side") { v.fill("H", () => { c.moveTo(23, 18); c.bezierCurveTo(15.4, 24, 16.4, 34, 15.4, 38.4); c.quadraticCurveTo(21, 42.6, 27, 40); c.lineTo(28, 22); }); v.fill("j", () => { c.moveTo(16, 35.4); c.lineTo(15, 39); c.quadraticCurveTo(21, 43, 27, 40.4); c.lineTo(27, 37.4); c.quadraticCurveTo(21, 38.6, 16, 35.4); }); }
      else { v.fill("H", () => { c.moveTo(19.4, 21); c.bezierCurveTo(16.4, 28, 17, 35, 15.6, 38.6); c.quadraticCurveTo(20, 43, 25.6, 40.6); c.lineTo(38.4, 40.6); c.quadraticCurveTo(44, 43, 48.4, 38.6); c.bezierCurveTo(47, 35, 47.6, 28, 44.6, 21); });
        v.sym((X) => v.fill("j", () => { c.moveTo(X(16.4), 35.8); c.lineTo(X(15), 39); c.quadraticCurveTo(X(20), 43.4, X(25.6), 41); c.lineTo(X(24.6), 38); c.quadraticCurveTo(X(20), 39.4, X(16.4), 35.8); })); }
    },
    front(c, v) {
      const side = v.view === "side";
      if (side) { hairS(v); strands(v, [[34, 15, 36, 20, 35.6, 26]]); shineRing(v, 31.4, 9); v.fill("H", () => { c.moveTo(24.6, 26); c.lineTo(26.6, 39.6); c.lineTo(29.6, 28); }); v.fill("j", () => { c.moveTo(25.8, 35); c.lineTo(26.6, 40); c.lineTo(28.4, 34.6); }); }
      else { v.sym((X) => { v.fill("H", () => { c.moveTo(X(18.8), 24); c.bezierCurveTo(X(18.2), 31, X(19), 36, X(21.8), 41); c.quadraticCurveTo(X(23.4), 34, X(24), 27); }); v.fill("j", () => { c.moveTo(X(19.6), 36); c.lineTo(X(21.8), 41.4); c.lineTo(X(23.2), 35.6); }); });
        hairF(v, [[20.6, 30.6], [25, 31.2], [29.4, 31.6], [34.2, 31.8], [38.8, 31.2], [43.6, 30.6]], [28.4, 28.6, 28.8, 28.6, 28.4]); strands(v, [[32, 14, 30.6, 20, 31.6, 27]]); shineRing(v, 32, 9); }
      // the headset: a dark band, cat ears that light up, a big cup over each ear
      const cx = side ? 30.6 : 32; c.strokeStyle = v.F("n"); c.lineWidth = 2.4; c.lineCap = "butt"; c.beginPath(); if (side) { c.moveTo(25.6, 28); c.quadraticCurveTo(24.4, 17, 30.6, 11.6); } else c.arc(32, 26, 14.4, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      const ear = (x, m) => { v.fill("n", () => { c.moveTo(x - 4.2, 14.6); c.lineTo(x + m * 2.2, 4.6); c.lineTo(x + 4.2, 14); }); v.fill("y", () => { c.moveTo(x - 1.8, 13); c.lineTo(x + m * 1.6, 7.8); c.lineTo(x + 2, 12.6); }); };
      if (side) { ear(28.6, -0.4); v.ell("n", 25.4, 31, 3.6, 4.6); v.ell("y", 25.4, 31, 1.9, 2.8); } else { ear(23, -1); ear(41, 1); v.sym((X) => { v.ell("n", X(17.6), 30.6, 2.9, 4.8); v.ell("y", X(16.8), 30.6, 1.5, 2.9); }); }
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "n", s, [[5.6, 52], [5.8, 57]]); // shorts
      coat(v, "j", s, [[6, 44], [6.8, 48], [8.2, 54.4]]); c.fillStyle = v.F("J"); c.fillRect(24 + s, 53.4, 16, 1.3);
      v.fill("J", () => { c.moveTo(25.8 + s, 43); c.quadraticCurveTo(32 + s, 47, 38.2 + s, 43); c.lineTo(38 + s, 45); c.quadraticCurveTo(32 + s, 49, 26 + s, 45); }); // the hood's neckline
      if (side) c.fillRect(31, 49.6, 5, 2.8); else { c.fillRect(28.4, 49.8, 7.2, 2.8); v.sym((X) => v.line("w", 0.9, [[X(30.2), 46.6], [X(30.2), 49]])); }
    },
  };

  // Shiro: spirit keeper. Snow-white layered hair, a fox mask pushed to the side of the head, a navy
  // haori edged in white, and two little spirit flames that never leave
  const wisp = (v, x, y, r, flick) => { const { c } = v, h = r * (2.5 + flick * 0.35), b = flick ? 0.9 : -0.7;
    v.fill("u", () => { c.moveTo(x + b, y - h); c.bezierCurveTo(x + r * 0.5, y - r * 1.5, x + r * 1.25, y - r * 0.6, x + r, y + r * 0.3); c.bezierCurveTo(x + r * 0.8, y + r * 1.2, x - r * 0.8, y + r * 1.2, x - r, y + r * 0.3); c.bezierCurveTo(x - r * 1.2, y - r * 0.6, x - r * 0.6, y - r * 0.9, x + b, y - h); });
    v.fill("B", () => { c.moveTo(x + b * 0.6, y - h * 0.62); c.quadraticCurveTo(x + r * 0.9, y - r * 0.2, x + r * 0.55, y + r * 0.35); c.quadraticCurveTo(x, y + r * 0.95, x - r * 0.55, y + r * 0.35); c.quadraticCurveTo(x - r * 0.75, y - r * 0.4, x + b * 0.6, y - h * 0.62); });
    v.ell("w", x, y + r * 0.2, r * 0.34, r * 0.42); };
  const MASK = ["n.........n", "nn.......nn", "nrn.....nrn", "nrwnnnnnwrn", "nwwwwrwwwwn", "nwwwwrwwwwn", "nwwwwwwwwwn", "nnnwwwwwnnn", "nwwnnwnnwwn", "nrwwwwwwwrn", ".nrwwnwwrn.", "..nwwwwwn..", "...nnnnn..."];
  VEC_LOOKS.shiro = { sided: true, glow: "uB", run: "wisp", cheer: { r: [[46, 40]] }, plainLash: true, blush: false, mouth: true, sleeve: "k", cuff: "w", leg: { leg: "x", shoe: "n" },
    back(c, v) {
      const w = v.wave, side = v.view === "side", up = v.wave ? 1 : 0;
      if (v.G.spin == null && !v.G.rot) { if (side) { wisp(v, v.mode === "slide" ? 14.5 : 9.5, 21 - up, 3.4, up); if (v.mode !== "sleep") wisp(v, 53.6, 15 + up, 2.6, 1 - up); } else { wisp(v, 8.6, 25 - up, 3.4, up); wisp(v, 56, 35 + up, 2.7, 1 - up); } }
      if (side) v.fill("H", () => { c.moveTo(24, 17); c.bezierCurveTo(15.6, 22, 17, 32, 14 - w * 0.5, 39); c.lineTo(18.4, 38); c.lineTo(17.8 - w * 0.5, 44); c.lineTo(22.4, 41.4); c.lineTo(23.4, 46); c.lineTo(28, 40); c.lineTo(29, 22); });
      else v.fill("H", () => { c.moveTo(19.4, 21); c.bezierCurveTo(16.4, 29, 17.6, 35, 14.4, 40); c.lineTo(18.8, 39.2); c.lineTo(18.6, 44.4); c.lineTo(24, 41.6); c.lineTo(40, 41.6); c.lineTo(45.4, 44.4); c.lineTo(45.2, 39.2); c.lineTo(49.6, 40); c.bezierCurveTo(46.4, 35, 47.6, 29, 44.6, 21); });
      if (side) v.fill("S", () => { c.moveTo(19.6, 30); c.quadraticCurveTo(20, 38, 17.8 - w * 0.5, 44); c.lineTo(22.4, 41.4); c.lineTo(23, 32); });
    },
    front(c, v) {
      const side = v.view === "side";
      // a stray tuft that won't lie flat
      v.fill("H", () => { c.moveTo(29.6, 13.4); c.quadraticCurveTo(28.6, 8.6, 23.4, 9.2); c.quadraticCurveTo(28, 5.4, 32.6, 13); }); v.fill("H", () => { c.moveTo(31, 13.2); c.quadraticCurveTo(32, 9.6, 36, 9.4); c.quadraticCurveTo(33.8, 11, 34.6, 13.6); });
      if (side) { hairS(v); v.fill("H", () => { c.moveTo(23.6, 26); c.lineTo(25.2, 41); c.lineTo(29, 28); }); strands(v, [[33, 14.6, 35, 19, 34.4, 26], [27, 27, 26.6, 33, 25.6, 38]]); }
      else { v.sym((X) => { v.fill("H", () => { c.moveTo(X(18.8), 24); c.bezierCurveTo(X(18), 32, X(18.8), 37, X(21.4), 43); c.lineTo(X(24), 28); }); });
        hairF(v, [[20.6, 31.4], [25, 30.4], [30.8, 34.4], [35.4, 30.6], [39.6, 31.8], [43.6, 31]], [27.2, 27, 27.8, 27, 27.4]); strands(v, [[30, 14, 26.4, 19, 27, 26.4], [34, 14, 34, 20, 32.4, 27], [22, 28, 21.4, 34, 21.6, 39]]); }
      // the fox mask, tied on with a red cord. It sits in the hair, never past the edge of the head
      const rows = MASK, mx = side ? 24.5 : 31, my = side ? 13 : 12;
      if (side) v.line("r", 1.3, v.left ? [[19.4, 21.6], [27, 18], [36, 16], [44.6, 18.6]] : [[19.4, 21.6], [27, 17.6], [36, 16], [44.6, 18.6]]); else { v.line("r", 1.3, [[33, 18.4], [26, 17], [18.8, 22.4]]); v.line("r", 1.3, [[42, 19], [45.6, 23]]); }
      if (side && !v.left) return; // (it's on the other side of his head)
      // (however the head tilts, the mask is put down pixel for pixel: turned in quarter turns only, on the grid)
      const T = c.getTransform(), K = Math.round(Math.hypot(T.a, T.b)) || 1, M = T.a * T.d - T.b * T.c < 0 ? -1 : 1, q = Math.round(Math.atan2(T.b * M, T.a * M) / (Math.PI / 2)) * (Math.PI / 2), co = Math.round(Math.cos(q)) * K, si = Math.round(Math.sin(q)) * K, w = rows[0].length, hh = rows.length;
      const cx = mx + w / 2, cy = my + hh / 2, px = T.a * cx + T.c * cy + T.e, py = T.b * cx + T.d * cy + T.f, snap = (n) => Math.round(n / K) * K;
      c.save(); c.setTransform(co, si, -si, co, snap(px - (co * w - si * hh) / 2), snap(py - (si * w + co * hh) / 2));
      rows.forEach((r, y) => [...r].forEach((k, x) => { if (k !== ".") { c.fillStyle = v.F(k); c.fillRect(x, y, 1, 1); } })); c.restore();
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "x", s, [[4.4, 50], [6.2, 59]]); // the hakama underneath
      coat(v, "k", s, [[5.4, 44], [5.6, 49.6], [7.4, 55.4]]);
      c.fillStyle = v.F("b"); c.fillRect(24.9 + s, 53.6, 14.2, 1.5); // a band of blue along the hem
      if (side) { v.fill("w", () => { c.moveTo(31, 43.4); c.lineTo(36.4, 43.4); c.lineTo(35, 48.4); }); v.line("K", 1, [[31.4, 45], [35, 50]]); c.fillStyle = v.F("b"); c.fillRect(27 + s, 49.4, 10.6, 1.5); }
      else { v.fill("w", () => { c.moveTo(28.2, 43.4); c.lineTo(35.8, 43.4); c.lineTo(32, 49.4); }); v.line("K", 1, [[28, 43.8], [32, 49.6]]); v.line("K", 1, [[36, 43.8], [32, 49.6]]); c.fillStyle = v.F("b"); c.fillRect(26.4, 49.6, 11.2, 1.5); c.fillStyle = v.F("g"); c.fillRect(31, 49.4, 2, 2); }
    },
  };

  // Raiden: storm swordsman. Dark hair blown to one side with a bolt of yellow through it, a thin
  // braid that zigzags like lightning, a violet coat with a jagged hem, a sword on his left hip
  const zig = (v, k, pts, w0) => v.fill(k, () => { const n = pts.length - 1, L = [], R = []; pts.forEach(([x, y], i) => { const w = w0 * (1 - (i / n) * 0.62), [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d; L.push([x + nx * w, y + ny * w]); R.unshift([x - nx * w, y - ny * w]); }); for (const [x, y] of [...L, ...R]) v.c.lineTo(x, y); });
  VEC_LOOKS.raiden = { sided: true, glow: "y", lazy: true, tall: true, run: "storm", cheer: { r: [[45.8, 41]] }, plainLash: true, blush: false, mouth: true, sleeve: "k", cuff: "y", leg: { leg: "n", shoe: "b" },
    prop(c, v, [x, y]) { // the blade, along the arm
      c.save(); c.translate(x, y); c.rotate(v.aim || 0); v.line("n", 1.8, [[-2, 0], [2, 0]]); v.line("y", 1.4, [[2.4, -1.5], [2.4, 1.5]]);
      v.fill("l", () => { c.moveTo(3, -1.2); c.quadraticCurveTo(11, -1.6, 18.4, -3); c.quadraticCurveTo(12.6, 1.5, 3, 1.2); }); c.restore();
    },
    back(c, v) {
      const w = v.wave, side = v.view === "side", sx = v.sway || 0;
      if (side) zig(v, "y", [[23, 37], [16.6 - w * 0.6, 40.4 - w * 0.4], [19 - w, 43.6 - w * 0.8], [11.4 - w * 1.8 + sx * 0.4, 47.4 - w * 1.6], [14 - w * 2 + sx * 0.6, 50 - w * 2], [9 - w * 2 + sx, 53.6 - w * 2.6]], 1.9);
      else zig(v, "y", [[41, 38], [47.4 + w * 0.6, 41], [45 + w * 0.6, 44], [51.4 + w + sx * 0.4, 47.4 - w * 0.6], [48.8 + w + sx * 0.6, 50 - w * 0.6], [53 + w * 1.3 + sx, 54.2 - w]], 1.9);
      const cx = side ? 31 : 32;
      // (few, long and sharp: the wind only ever comes from one side)
      for (const [d, l, h] of side ? [[-122, 21, 15], [-93, 20, 12], [-60, 21, 12]] : [[108, 20.6, 15], [79, 20, 12], [48, 21, 12]]) spike(v, cx, 25, d, l, "S", h);
      for (const [d, l, h] of side ? [[-108, 24.4, 13], [-76, 25, 13], [-45, 25, 14], [-22, 19.6, 15]] : [[94, 26, 13], [63, 27, 13], [33, 24.6, 14], [11, 19.4, 15]]) spike(v, cx, 25, d, l, "H", h);
      if (!side) spike(v, cx, 25, 41, 25.6, "y", 7); else if (v.left) spike(v, cx, 25, -53, 26, "y", 7);
    },
    front(c, v) {
      const side = v.view === "side";
      if (side) { hairS(v); v.fill("H", () => { c.moveTo(23.6, 26); c.lineTo(25.4, 38.6); c.lineTo(29, 28); }); strands(v, [[27, 14, 23.6, 19, 23, 25]]); shineRing(v, 31.4, 9.2);
        if (v.left) zig(v, "y", [[27, 12.4], [32.4, 18], [30.6, 21.4], [35.4, 25.4], [34, 31.6]], 2); else zig(v, "y", [[36, 13], [40.6, 18.4], [39.6, 21.6], [42.8, 25.4], [42.4, 30]], 1.4); }
      else { hairF(v, [[20.6, 30.6], [25.2, 33.8], [31.6, 32], [38.4, 33.6], [43.4, 30.4]], [27, 27.4, 27.2, 27]); v.sym((X, m) => v.fill("H", () => { c.moveTo(X(18.8), 25); c.lineTo(X(20.8), m > 0 ? 36 : 40); c.lineTo(X(23.6), 28); }));
        strands(v, [[27, 14, 23.4, 19, 23, 26], [31, 13.6, 28, 19, 28.6, 26]]); shineRing(v, 32, 9.2); zig(v, "y", [[35, 12.4], [39.6, 17.6], [36.6, 21], [40.6, 25], [38.4, 33]], 2.2); }
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side", out = v.G.prop === "wand";
      const sword = () => { const P = side ? [[42.4, 47.4], [36.4, 49.6], [15.6, 57]] : [[36.6, 51.6], [40.4, 50.4], [52.6, 57.4]];
        v.line("b", 2.2, [P[1], P[2]]); v.line("y", 1.2, [[P[2][0] + (side ? 1.4 : -1.2), P[2][1] - 0.6], P[2]]); if (!out) { v.line("K", 1.9, [P[0], P[1]]); v.line("y", 1.5, side ? [[36, 47.8], [37, 51.2]] : [[40.6, 48.8], [40.2, 52]]); } };
      if (side ? !v.left : true) sword();
      coat(v, "n", s, [[4.4, 50], [5.4, 57]]); // trousers, loose at the top
      v.fill("k", () => { const L = [[-5.4, 44], [-5.2, 49.6], [-7.8, 55.2], [-5, 53.8], [-3.6, 56.4], [-0.8, 53.8], [1.6, 56.4], [4.2, 53.8], [7.8, 55.2], [5.2, 49.6], [5.4, 44]]; for (const [x, y] of L) c.lineTo(32 + s + x, y); });
      v.line("y", 0.9, [[-7.2, 54.4], [-5, 53.2], [-3.6, 55.6], [-0.8, 53.2], [1.6, 55.6], [4.2, 53.2], [7.2, 54.4]].map(([x, y]) => [32 + s + x, y - 0.4]));
      if (side) { v.fill("w", () => { c.moveTo(31.6, 43.4); c.lineTo(36.6, 43.4); c.lineTo(35, 48); }); v.line("K", 1.1, [[31, 44], [34.8, 49.4]]); }
      else { v.fill("w", () => { c.moveTo(28, 43.4); c.lineTo(36, 43.4); c.lineTo(32, 49); }); v.line("K", 1.1, [[27.6, 43.8], [32, 49.4]]); v.line("K", 1.1, [[36.4, 43.8], [32, 49.4]]); }
      c.fillStyle = v.F("y"); c.fillRect(26.8 + s, 49.2, 10.4, 1.8); c.fillStyle = v.F("Y"); c.fillRect(26.8 + s, 50.4, 10.4, 0.8);
      if (side && v.left) sword();
    },
  };

  // Momo: a tiny brawler. Fiery hair in two buns with loose spikes under them,
  // a green fighting dress with gold trim, and gold gauntlets nearly as big as her head
  VEC_LOOKS.momo = { glow: "l", soft: true, fang: true, run: "brawl", cheer: { l: [[19.6, 40]], r: [[44.4, 40]] }, sleeve: "s", leg: { leg: "n", shoe: "b" },
    glove(c, v, [x, y], a, near) {
      c.save(); c.translate(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5); c.rotate(a);
      v.fill(near ? "Y" : "b", () => { c.moveTo(-4.6, -2.7); c.lineTo(-1.6, -3.4); c.lineTo(-1.6, 3.4); c.lineTo(-4.6, 2.7); }); // the cuff
      v.ell(near ? "y" : "Y", 1, 0, 4, 3.9); v.line(near ? "Y" : "b", 0.9, [[2.6, -1.3], [4.6, -1.3]]); v.line(near ? "Y" : "b", 0.9, [[2.6, 1.3], [4.6, 1.3]]); if (near) v.ell("l", 0.2, -1.6, 1.3, 0.8); c.restore();
    },
    back(c, v) {
      const side = v.view === "side", w = v.wave * 0.5, cx = side ? 30.6 : 32;
      if (side) sideBack(v, 37);
      for (const [d, l, h] of side ? [[-104, 17.6, 15], [-124, 19.4, 13]] : [[113, 17.8, 13], [131, 19.8, 12], [-113, 17.8, 13], [-131, 19.8, 12]]) spike(v, cx, 25, d + w * 2, l, "H", h);
      const bun = (x, y, k) => { v.ell(k, x, y, 5.6, 5.2); v.line(k === "H" ? "S" : "H", 0.9, [[x - 2.4, y - 1.4], [x, y - 2.6], [x + 2.4, y - 0.8], [x + 1, y + 1.4]]); v.line("y", 1.7, [[x - 3.4, y + 4.4], [x + 3.4, y + 4.4]]); };
      if (side) { bun(37.2, 11.4, "S"); bun(23.4, 11.6, "H"); } else { bun(21.6, 11.8, "H"); bun(42.4, 11.8, "H"); }
    },
    front(c, v) {
      if (v.view === "side") { hairS(v); v.fill("H", () => { c.moveTo(23.4, 25); c.lineTo(24.6, 39.6); c.lineTo(29, 27); }); strands(v, [[27, 14, 23.6, 19, 23, 25], [34, 13.6, 35.4, 19, 35, 25]]); shineRing(v, 31.4, 9.4); }
      else { hairF(v, [[21.4, 31], [26.4, 30.6], [32, 33], [37.6, 30.6], [42.6, 31]], [26.8, 27.4, 27.4, 26.8]); v.sym((X) => v.fill("H", () => { c.moveTo(X(18.8), 25); c.lineTo(X(20.4), 39.6); c.lineTo(X(23.8), 28); })); strands(v, [[28, 13.6, 25.4, 19, 25.6, 26], [36, 13.6, 38.6, 19, 38.4, 26]]); shineRing(v); }
    },
    outfit(c, v) {
      const s = shift(v), side = v.view === "side";
      coat(v, "k", s, [[4.6, 44], [4.6, 49], [6.4, 55.6]]);
      v.line("y", 1, [[25.8 + s, 55.2], [38.2 + s, 55.2]]);
      c.fillStyle = v.F("b"); c.fillRect(27 + s, 48.8, 10, 1.8);
      if (side) { v.line("y", 1, [[34, 43.8], [35.8, 48.2]]); v.line("n", 1.2, [[33.6, 51.4], [34.4, 54.4]]); }
      else { v.line("y", 1, [[32, 43.8], [35, 46], [35.6, 48.4]]); v.line("n", 1.2, [[35.4, 51.4], [36.2, 54.4]]); }
    },
  };

  // every pet that draws itself, and its face
  const CUSTOM = { bunny, penguin, frog, ghost, duck, owl, slime, robot };
  const CUSTOM_FACE = { bunny: bunnyFace, penguin: penguinFace, frog: frogFace, ghost: ghostFace, duck: duckFace, owl: owlFace, slime: slimeFace, robot: robotFace,
  };

  // ---------------------------------------------------------------- hats & seasonal accessories
  // Little bitmaps drawn on top of the head. Letters are colors; every hat gets
  // an automatic dark outline. `side` is used when the pet is seen from the side
  // (facing right), `front` when it looks at you. `sink` = rows that overlap the head.
  const HAT_COLORS = {
    r: "#e2403f", R: "#b02a33", w: "#fbf6ee", W: "#d9d2c6", y: "#ffd23f", Y: "#d9a520", b: "#3f6fd8", B: "#2b4fa8",
    k: "#2a2433", K: "#4a4258", p: "#ff7fb0", P: "#e0558f", u: "#8a5cd6", U: "#6a40b0", g: "#4fb862", G: "#2f8a43",
    o: "#ff8a2a", O: "#d9661a", c: "#8fd3ff", C: "#5aa8e0", t: "#c98a4a", s: "#f2d27a",
  };
  const HATS = {
    beanie:   { sink: 2, front: ["....w....", "..rrrrr..", ".rrRrRrr.", "rrrrrrrrr", "wWwWwWwWw"] },
    wbeanie:  { sink: 2, front: ["....w....", "..ccccc..", ".ccCcCcc.", "ccccccccc", "wWwWwWwWw"] },
    cap:      { sink: 2, front: ["..bbbbb..", ".bbbwbbb.", "bbbbbbbbb", "BBBBBBBBB"], side: [".bbbbb....", "bbbwbbb...", "bbbbbbbBBB"] },
    crown:    { sink: 1, front: ["y..y..y", "yy.y.yy", "yyyyyyy", "YrYbYrY"] },
    party:    { sink: 1, front: ["...w...", "...p...", "..pyp..", "..ppp..", ".pypyp.", ".ppppp.", "pypypyp"] },
    wizard:   { sink: 1, front: ["....uu...", "...uuu...", "...uyu...", "..uuuuu..", "..uuyuu..", ".uuuuuuu.", "UUUUUUUUU"] },
    tophat:   { sink: 1, front: [".kkkkk.", ".kKkkk.", ".kKkkk.", ".rrrrr.", "kkkkkkk"] },
    bow:      { sink: 1, dx: 3, front: ["pp.pp", "ppPpp", "pp.pp"] },
    flower:   { sink: 1, dx: -2, front: [".w.w.", "wwyww", ".w.w.", "..g.."] },
    headphones: { sink: 5, front: ["...kkkkkkkkk...", "..k.........k..", ".k...........k.", "kk...........kk", "rr...........rr", "RR...........RR"], side: ["..kkkkk..", ".k.....k.", ".k.......", ".k.rr....", "..rRr....", "...r....."] },
    beret:    { sink: 2, front: ["....k....", ".kkkkkkk.", "kkkKkkkkk", ".KKKKKKK."] },
    artist:   { sink: 2, front: ["....R....", ".rrrrrrr.", "rrrRrrrrr", ".RRRRRRR."] },
    hardhat:  { sink: 2, front: ["..yyyyy..", ".yyywyyy.", "yyyyyyyyy", "YYYYYYYYYYY"], side: [".yyyyy...", "yyywyyy..", "yyyyyyyy.", "YYYYYYYYYY"] },
    santa:    { sink: 2, front: [".......ww", "......rr.", "....rrrr.", "...rrrrr.", "..rrrrrrr", "wWwWwWwWw"] },
    witch:    { sink: 1, front: ["....k....", "...kk....", "...kkk...", "..kkkk...", "..kKkk...", "..ooOoo..", "kkkkkkkkk"] },
    leaf:     { sink: 1, dx: 1, front: ["..oo", ".ooO", "oOo.", "t..."] },
    sunhat:   { sink: 1, front: ["...sssss...", "..sssssss..", "..rrrrrrr..", "sssssssssss"] },
    hearts:   { sink: 1, front: ["pp.pp...", "ppppp.pp", ".ppp.ppp", "..p...p."] },
    maple:    { sink: 1, front: ["..r..", "r.r.r", "rrrrr", ".rrr.", "..R.."] },
    clover:   { sink: 1, dx: 1, front: [".g.g.", "ggggg", ".gGg.", "..G.."] },
  };
  function drawHat(out, H, hatId, p) {
    const hat = HATS[hatId];
    if (!hat || H.top == null) return;
    const side = !H.front && p.mode !== "front";
    const rows = (side && hat.side) || hat.front;
    const w = Math.max(...rows.map((r) => r.length));
    const h = rows.length;
    const cx = H.x + (side ? 0.5 : 0) + (hat.dx || 0) * (side ? 0.6 : 1);
    const x0 = Math.round(cx - w / 2), y0 = Math.round(H.top) - h + (hat.sink || 1);
    const cells = new Set();
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (HAT_COLORS[ch]) cells.add((y0 + j) * 64 + (x0 + i + 16)); }));
    // outline first (only on see-through pixels), then the hat itself
    const outline = "#2b2135";
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (!HAT_COLORS[ch]) return;
      const X = x0 + i, Y = y0 + j;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = X + dx, ny = Y + dy;
        if (!cells.has(ny * 64 + nx + 16) && !out.get(nx, ny)) out.set(nx, ny, outline);
      }
    }));
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (HAT_COLORS[ch]) out.set(x0 + i, y0 + j, HAT_COLORS[ch]); }));
  }

  // Just the hat on its own (for the wardrobe), centred on a small square canvas
  // with the same dark outline it has when worn. "" draws an empty dashed square.
  function hatIcon(hatId, size) {
    const hat = HATS[hatId];
    if (!size) size = hat ? Math.max(11, Math.max(...hat.front.map((r) => r.length)) + 2, hat.front.length + 2) : 11;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    if (!hat) {
      ctx.fillStyle = "#8a8296";
      for (let i = 2; i < size - 2; i += 2) { ctx.fillRect(i, 2, 1, 1); ctx.fillRect(i, size - 3, 1, 1); ctx.fillRect(2, i, 1, 1); ctx.fillRect(size - 3, i, 1, 1); }
      return c;
    }
    const rows = hat.front, w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    const x0 = Math.floor((size - w) / 2), y0 = Math.floor((size - h) / 2);
    const on = (i, j) => { const r = rows[j]; return !!(r && HAT_COLORS[r[i]]); };
    ctx.fillStyle = "#2b2135";
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      if (on(i, j)) continue;
      if (on(i + 1, j) || on(i - 1, j) || on(i, j + 1) || on(i, j - 1)) ctx.fillRect(x0 + i, y0 + j, 1, 1);
    }
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (HAT_COLORS[ch]) { ctx.fillStyle = HAT_COLORS[ch]; ctx.fillRect(x0 + i, y0 + j, 1, 1); } }));
    return c;
  }

  // ---------------------------------------------------------------- achievement badges
  // 16x16 pixel art, one per achievement: outline, base colour, shade, highlight.
  const BADGE_PAL = {"k": "#2B2235", "w": "#FFFFFF", "c": "#FFF4D6", "y": "#FFD23F", "Y": "#E0A21F", "o": "#FF8A2A", "O": "#D9661A", "r": "#F0503C", "R": "#B02A33", "p": "#FF8FB8", "P": "#E0558F", "u": "#9B7BFF", "U": "#6A4CD6", "b": "#7CC6FF", "B": "#3A8BD6", "g": "#6BD07A", "G": "#2F9A4A", "s": "#D9D3E4", "S": "#8E8398", "t": "#D69A5A", "T": "#9A6430", "m": "#6A5C80"};
  const BADGES = {"flame": [".......kk.......", "......kok.......", "......kook......", ".....kooOk.k....", ".....kooOkkok...", "....kooyoOkook..", "...kkoyyooOook..", "..kooyyyyoooOk..", "..koyyccyyooOk..", "..koyccccyooOk..", "..koycccyyoOOk..", "..kOoyyyyooOk...", "...kOOooooOk....", "....kkOOOOk.....", "......kkkk......", "................"], "blueflame": [".......kk.......", "......kbk.......", "......kbbk......", ".....kbbBk.k....", ".....kbbBkkbk...", "....kbbwbBkbbk..", "...kkbwwbbBbbk..", "..kbbwwwwbbbBk..", "..kbwwccwwbbBk..", "..kbwccccwbbBk..", "..kbwcccwwbBBk..", "..kBbwwwwbbBk...", "...kBBbbbbBk....", "....kkBBBBk.....", "......kkkk......", "................"], "heart": ["................", "................", "...kkk....kkk...", "..krrrk..krrrk..", ".krwwrrkkrrrrrk.", ".krwrrrrrrrrrrk.", ".krrrrrrrrrrrRk.", ".krrrrrrrrrrrRk.", "..krrrrrrrrrRk..", "...krrrrrrrRk...", "....krrrrrRk....", ".....krrrRk.....", "......krRk......", ".......kk.......", "................", "................"], "bond": ["................", "................", "...kkk....kkk...", "..kuuuk..kuuuk..", ".kuwwuukkuuuuuk.", ".kuwuuuuuuuuuuk.", ".kuuuuuuuuuuuUk.", ".kuuuuuuuuuuuUk.", "..kuuuuuuuuuUk..", "...kuuuuuuuUk...", "....kuuuuuUk....", ".....kuuuUk.....", "......kuUk......", ".......kk.......", "................", "................"], "hearts": ["................", "................", ".kkk.kkk........", "kpppkpppk.......", "kpwpppppk.......", "kpppppppk.......", ".kpppppk..kk.kk.", "..kpppk..krrkrrk", "...kpk...krwrrrk", "....k....krrrrRk", "..........krrRk.", "...........kRk..", "............k...", "................", "................", "................"], "smile": ["................", ".....kkkkkk.....", "...kkyyyyyykk...", "..kyyyyyyyyyYk..", ".kyywyyyyyyyyYk.", ".kywyykyykyyyYk.", "kyyyyykyykyyyyYk", "kyyyyyyyyyyyyyYk", "kypyyyyyyyyypyYk", "kyykyyyyyyykyyYk", ".kyykkyyyykkyYk.", ".kyyyykkkkyyyYk.", "..kYyyyyyyyyYk..", "...kkYYYYYYkk...", ".....kkkkkk.....", "................"], "box": ["................", "................", "..kkkkkkkkkkkk..", "..kttttyyttttk..", "..kttttyyttttk..", ".kkkkkkkkkkkkkk.", ".kwtttyyttttTTk.", ".kttttyyttttTTk.", ".kttttyyttttTTk.", ".kttttyyttttTTk.", ".kttttyyttttTTk.", ".kTTTTYYTTTTTTk.", ".kkkkkkkkkkkkkk.", "................", "................", "................"], "surf": ["................", "...k..k.........", "..kokkok........", "..koooook.......", "..kowoowk.......", "kkkkkkkkkkkkkkkk", "krkykgkbbbbbbbBk", "kkkkkkkkkkkkkkkk", "kcccccccccccccTk", "kcSSSSScccccccTk", "kcccccccccccccTk", "kcSSSccccccccTTk", "kcccccccccccccTk", "kTTTTTTTTTTTTTTk", "kkkkkkkkkkkkkkkk", "................"], "hourglass": ["................", "...kkkkkkkkkk...", "...kTTTTTTTTk...", "....kwbbbbbk....", "....kbyyyybk....", ".....kbyybk.....", "......kbyk......", "......kyyk......", "......kbbk......", ".....kbbbbk.....", "....kbbyybbk....", "....kbyyyyyk....", "....kyyyyyyk....", "...kTTTTTTTTk...", "...kkkkkkkkkk...", "................"], "house": ["................", ".......kk.......", "......krrk......", ".....krrrRk.....", "....krrrrrRk....", "...krrrrrrrRk...", "..krrrrrrrrrRk..", ".kkkkkkkkkkkkkk.", "..kccccccccccTk.", "..kcbbkcccttcTk.", "..kcbbkcccttcTk.", "..kckkkcccttcTk.", "..kcccccccttcTk.", "..kTTTTTTTTTTTk.", "..kkkkkkkkkkkkk.", "................"], "moon": ["................", ".....kkkk.......", "...kkyyyyk......", "..kyyyyykk...B..", ".kyyyyykk...BBB.", ".kyyyyk......B..", "kyyyyyk.........", "kyyyyk..........", "kyyyyk.....B....", "kyyyyyk.........", ".kyyyyk.........", ".kYyyyykk.......", "..kYYyyyykk.....", "...kkYYYYYk.....", ".....kkkkk......", "................"], "sun": [".......oo.......", ".......oo.......", "..oo........oo..", ".....kkkkkk.....", "....kyyyyyyk....", "...kyywwyyyYk...", "...kywyyyyyYk...", "oo.kyyyyyyyYk.oo", "oo.kyyyyyyyYk.oo", "...kyyyyyyYYk...", "....kYYyyYYk....", ".....kkkkkk.....", "..oo........oo..", ".......oo.......", ".......oo.......", "................"], "rocket": [".......kk.......", "......kwwk......", ".....kwssSk.....", ".....kssssk.....", "....kssbbsSk....", "....ksbwbbSk....", "....ksbbbbSk....", "....kssbbsSk....", "....kssssssk....", "...kkssssSSkk...", "..krkssssSSkrk..", "..krkkSSSSkkrk..", "..kk.koyyok.kk..", "......koyk......", ".......kk.......", "................"], "yarn": ["................", ".....kkkkk......", "...kkpppppkk....", "..kppwpPpppPk...", ".kpwppPpppPppk..", ".kppPpppPPpppk..", "kpPppppPppPpppk.", "kpppPPPpppPpPpk.", "kppPpppppPppPpk.", ".kpPppPPPppPpk..", ".kppPpppPpppPk..", "..kPPpppPpPPk.Pk", "...kkPPPPPkk.kP.", ".....kkkkk......", "................", "................"], "peak": ["................", "..........k.....", "..........krr...", "..........krrr..", "..........kr....", "......k...k.....", ".....kwk..k.....", "....kwssk.k.....", "...kwsssskk.....", "...ksssSSSk.....", "..kssSSSSSSk....", "..ksSSSSSSSSk...", ".kssSSSSSSSSSk..", ".kSSSSSSSSSSSSk.", ".kkkkkkkkkkkkkk.", "................"], "note": ["................", "................", ".....kkkkkkkkk..", ".....kuuuuuuuk..", ".....kukkkkkuk..", ".....kuk...kuk..", ".....kuk...kuk..", ".....kuk...kuk..", ".....kuk...kuk..", "...kkkuk.kkkuk..", "..kuwuuuk.kuwuuk", "..kuuuuuk.kuuuuk", "..kUuuuUk.kUuuUk", "...kkkkk...kkkk.", "................", "................"], "pad": ["................", "................", "................", "...kkkkkkkkkk...", "..kmmmmmmmmmmk..", ".kmmcmmmmmmrmmk.", "kmmcccmmmmgmrmmk", "kmmmcmmmmmmymmmk", "kmmmmmmkkmmmmmmk", "kmmmmmk..kmmmmmk", ".kmmmk....kmmmk.", "..kkk......kkk..", "................", "................", "................", "................"], "clap": ["................", "................", "................", ".kkkkkkkkkkkkk..", ".kwwkkwwkkwwkk..", ".kkkkkkkkkkkkk..", ".kmmmmmmmmmmmk..", ".kmwwwwmmmmmmk..", ".kmmmmmmmmmmmk..", ".kmwwwmmmrrmmk..", ".kmmmmmmmrrmmk..", ".kkkkkkkkkkkkk..", "................", "................", "................", "................"], "lotus": ["................", "................", ".......kk.......", "......kppk......", ".....kpwppk.....", "..kk.kppppk.kk..", ".kppkkppppkkppk.", ".kpppkppppkpppk.", "..kpppkppkpppk..", "...kpppppppppk..", ".kkkkPPPPPPkkkk.", "kGGGGkkkkkkGGGGk", ".kkkk......kkkk.", "................", "................", "................"], "crown": ["................", "................", "................", "..k....kk....k..", ".kyk..kyyk..kyk.", ".kyk..kyyk..kyk.", ".kyyk.kyyk.kyyk.", ".kyyykyyyykyyyk.", ".kyyyyyyyyyyyyk.", ".kyryyybyyyryyk.", ".kyyyyyyyyyyyYk.", ".kYYYYYYYYYYYYk.", ".kkkkkkkkkkkkkk.", "................", "................", "................"], "trophy": ["................", "...kkkkkkkkkk...", ".kkkywyyyyyYkkk.", "ky.kywyyyyyYk.yk", "ky.kyyyyyyyYk.yk", ".kykyyyyyyyYkyk.", "..kkyyyyyyYYkk..", "....kyyyyYYk....", ".....kkyYkk.....", "......kyYk......", "......kyYk......", "....kkYYYYkk....", "...kTTTTTTTTk...", "...kTTTTTTTTk...", "...kkkkkkkkkk...", "................"], "star": ["................", ".......kk.......", "......kyyk......", "......kyyk......", ".kkkkkyyyykkkkk.", ".kyyyyyyyyyyyyk.", "..kyywyyyyyyYk..", "...kyyyyyyyYk...", "....kyyyyyYk....", "....kyyyyyYk....", "...kyyYkkYyYk...", "...kyYk..kYYk...", "..kYYk....kYYk..", "..kkk......kkk..", "................", "................"], "gem": ["................", "................", "................", "....kkkkkkkk....", "...kuwuuuuuUk...", "..kuwuuuuuuuUk..", ".kkkkkkkkkkkkkk.", "..kuuuuuuuuuUk..", "...kuuuuuuuUk...", "....kuuuuuUk....", ".....kuuuUk.....", "......kuUk......", ".......kk.......", "................", "................", "................"]};
  const badgeCache = new Map();
  function badge(name) {
    if (badgeCache.has(name)) return badgeCache.get(name);
    const rows = BADGES[name] || BADGES.star;
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const ctx = c.getContext("2d");
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (BADGE_PAL[ch]) { ctx.fillStyle = BADGE_PAL[ch]; ctx.fillRect(x, y, 1, 1); } }));
    const url = c.toDataURL();
    badgeCache.set(name, url);
    return url;
  }

  // ---------------------------------------------------------------- outfits
  // Cosmetics are small recipes, not pictures: each one is drawn to fit the pet
  // it's on, from anchors every pose reports (the top of the head and how wide it
  // really is, where the eyes are, the neck, the back), and gets the same outline
  // and shading as the pets. Slots: head · face · neck · back. A new item is a
  // few lines here, and fits all 25 pets in every pose.
  const WEAR_PAL = { o: "#2b2135",
    red: ["#ff7a6b", "#e2403f", "#a8283a"], white: ["#ffffff", "#f3eee6", "#cfc6d6"], blue: ["#86b6ff", "#3f6fd8", "#2b4fa8"],
    navy: ["#5a78c8", "#2f4a94", "#1f3270"], yellow: ["#ffe58a", "#ffc93f", "#d99a1f"], purple: ["#b79bff", "#8a5cd6", "#5f3aa8"],
    black: ["#625877", "#3d3450", "#241d30"], pink: ["#ffc0da", "#ff86b6", "#e0558f"], green: ["#8be08f", "#4fb862", "#2f8a43"],
    orange: ["#ffb874", "#ff8a2a", "#d9661a"], straw: ["#fff2b8", "#f2d27a", "#c9a24a"], teal: ["#86e8db", "#2fb3a3", "#1f7f74"],
    gold: ["#fff3b0", "#ffd23f", "#d9a520"], brown: ["#e0a86e", "#a8703a", "#7a4f2a"], gray: ["#e4e0ea", "#b8b0c4", "#8a8296"] };

  // where things go on this frame of this pet
  function anchorsOf(g, H, p) {
    const front = !!H.front || !!H.ghost || !!H.owl || !!H.slime || !!H.robot; // (the robot's "side" is drawn face-on too)
    // the top of the face: the eyes, or a marking above them like a panda's patches or an
    // owl's discs (measured from the face's tallest look, so nothing shifts with the expression)
    const eyeYs = (EYE_LOG || []).map((e) => e[1]);
    let faceTop = eyeYs.length ? Math.min(...eyeYs) : 99;
    if (FACE) for (const i of FACE) faceTop = Math.min(faceTop, (i / N) | 0);
    // the real top of the head, measured on this frame: across the middle of the head (ears,
    // horns and antennas don't count: the middle value of the columns ignores a thin spike)
    const skull = (x, y) => { const k = g.part(x, y); return g.get(x, y) && k !== "ears" && k !== "tail" && k !== "legs" && k !== "back"; };
    const hx = H.x, hr = Math.max(2, (H.rx || (front ? 6 : 4.5)) * 0.6), tops = [];
    for (let x = Math.round(hx - hr); x <= Math.round(hx + hr); x++) for (let y = 0; y < N; y++) if (skull(x, y)) { tops.push(y); break; }
    tops.sort((a, b) => a - b);
    const headTop = tops.length ? tops[tops.length >> 1] : Math.round(H.top);
    // the rim: the row a hat's lowest edge sits on. On the head, and always two rows above
    // the face (its outline takes one, one stays clear)
    // (but never floating more than a row above the head: a frog's eyes sit right on top of it)
    const rim = H.rim != null ? H.rim : H.robot ? headTop - 1 : H.wool ? headTop + 2 : faceTop < 99 ? Math.max(Math.min(headTop, faceTop - 2), headTop - 1) : headTop;
    let top = rim - 2; // (items are drawn from `top`, then lined up on the rim)
    // how wide the head is just above the face
    const row = Math.min(31, Math.max(headTop, Math.min(headTop + 2, faceTop - 1)));
    let cx = Math.floor(hx);
    if (!skull(cx, row)) for (let d = 1; d < 7; d++) { if (skull(cx + d, row)) { cx += d; break; } if (skull(cx - d, row)) { cx -= d; break; } }
    let l = cx, r = cx;
    while (l > 0 && skull(l - 1, row)) l--;
    while (r < 31 && skull(r + 1, row)) r++;
    // never wider than the head itself (a row can run into wings or a body)
    const maxW = Math.max(7, Math.round(2 * (H.rx || (front ? 6.4 : 5.3))));
    if (r - l + 1 > maxW) { const m = (l + r + 1) / 2; l = Math.round(m - maxW / 2); r = l + maxW - 1; }
    // facing you, the head is centred on the pet, whatever that row looks like (between a frog's
    // eyes it dips, and the hat used to land on one eye)
    if (front) { const c = Math.round(hx), half = Math.min(Math.ceil(Math.max(hx - l, r + 1 - hx)), maxW >> 1); l = c - half; r = c + half - 1; }
    if (H.hatW) { const c = H.hatX != null ? H.hatX : Math.round(hx); l = Math.round(c - H.hatW / 2); r = l + H.hatW - 1; }
    const w = r - l + 1, mid = H.hatX != null ? H.hatX : (l + r + 1) / 2;
    const ry = Math.max(3, H.y - H.top);
    // the neck: just under the head (front), or under the back of the head (side)
    const neck = front ? { x: mid, y: Math.min(29, Math.round(H.y + Math.max(ry, 4.5) * 1.12)) } : { x: mid - 2, y: Math.min(29, Math.round(H.y + Math.max(ry, 4.4) * 0.95)) };
    if (H.neckY != null) neck.y = Math.round(H.neckY); // (pets that know exactly where their neck is say so)
    const split = neck.y;
    // how wide the pet really is where the neck items go (a ghost or a frog is all body)
    let nl = Math.round(neck.x), nr = nl;
    if (g.get(nl, neck.y)) { while (nl > 0 && g.get(nl - 1, neck.y)) nl--; while (nr < 31 && g.get(nr + 1, neck.y)) nr++; }
    neck.l = nl; neck.r = nr; neck.w = nr - nl + 1;
    // which part each pixel is: what drew it, with the head worked out from its
    // shape (an ellipse we know), or everything above the neck for upright bodies
    const partAt = (x, y) => {
      if (!g.get(x, y)) return null;
      const raw = g.part(x, y) || "body";
      if (raw === "ears" || raw === "tail" || raw === "legs" || raw === "back") return raw;
      if (H.rx && H.ry) {
        const dx = (x + 0.5 - H.x) / (H.rx + 0.6), dy = (y + 0.5 - H.y) / (H.ry + 0.6);
        if (dx * dx + dy * dy <= 1) return "head";
        return raw === "head" ? "head" : "body";
      }
      if (raw === "head") return "head";
      return y < split ? "head" : "body";
    };
    // the face's own pixels, and how far they reach on a row (so things beside the face clear it)
    const face = FACE || new Set();
    const faceSpan = (y0, y1) => { let a = 99, b = -1; for (const i of face) { const x = i % N, y = (i / N) | 0; if (y >= y0 && y <= y1) { a = Math.min(a, x); b = Math.max(b, x); } } return b < 0 ? null : [a, b]; };
    // the silhouette's edges on a row, out from the middle of the head (head and body only)
    const edges = (y) => { let x0 = Math.round(mid - 0.5), x1 = x0; const ok = (x) => { const k = partAt(x, y); return k === "head" || k === "body"; }; if (!ok(x0)) return [l, r]; while (x0 > 0 && ok(x0 - 1)) x0--; while (x1 < 31 && ok(x1 + 1)) x1++; return [x0, x1]; };
    // the neck seam: every torso pixel touching the head. A collar follows it, so it
    // wraps the real neck of this pet in this pose (curved under a chin, slanted
    // behind a head seen side on), and stays clear of the mouth
    const seam = [];
    const isHead = (x, y) => { const k = partAt(x, y); return k === "head" || (k === "ears" && y > headTop + 2); }; // (a mane hanging down the neck counts)
    const nearFace = (x, y, d) => { for (const i of face) if (Math.abs((i % N) - x) <= d && Math.abs(((i / N) | 0) - y) <= d) return true; return false; };
    if (H.collar) for (let x = H.collar.x0; x <= H.collar.x1; x++) seam.push([x, H.collar.at(x)]); // (a pet that's all one shape draws its own neckline)
    else for (let y = 1; y < N; y++) for (let x = 0; x < N; x++)
      if (partAt(x, y) === "body" && (isHead(x, y - 1) || isHead(x - 1, y) || isHead(x + 1, y)) && !nearFace(x, y, 2)) seam.push([x, y]);
    let throat = null; // where a bow tie or a bell hangs: under the chin
    if (seam.length) {
      if (front) { const c = seam.filter(([x]) => Math.abs(x + 0.5 - hx) <= 1.2); throat = (c.length ? c : seam).reduce((a, b) => (b[1] > a[1] ? b : a)); throat = { x: hx, y: throat[1] }; }
      else {
        const t = seam.reduce((a, b) => (b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a)); throat = { x: t[0], y: t[1] };
        // a collar is as long as a neck: not all the way along a mane
        if (!H.collar) for (let i = seam.length - 1; i >= 0; i--) if (Math.hypot(seam[i][0] - t[0], seam[i][1] - t[1]) > 6.5) seam.splice(i, 1);
      }
    } else {
      // all one round body (a ghost, a slime, a frog): just under the mouth
      let fb = -1, fx = 0, n = 0; for (const i of face) { fb = Math.max(fb, (i / N) | 0); fx += i % N; n++; }
      throat = n ? { x: fx / n + 0.5, y: fb + 3 } : { x: hx, y: neck.y };
    }
    // a bow sits a row above and below its knot: step down until it's clear of the mouth
    // (the bow and its outline, plus a pixel of air, must all be clear of the face)
    const faceIn = (x0, y0, x1, y1) => { for (const i of face) { const x = i % N, y = (i / N) | 0; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return true; } return false; };
    const tx = Math.round(throat.x);
    for (let k = 0; k < 5 && (front || !seam.length ? faceIn(tx - 5, throat.y - 3, tx + 4, throat.y + 2) : faceIn(tx - 3, throat.y - 3, tx + 3, throat.y + 2)); k++) throat.y++;
    // the back, side on: the top of the torso from the back of the neck to the rump
    let back = null;
    const backline = [];
    if (!front) {
      const start = seam.length ? Math.min(...seam.map((q) => q[0])) - 1 : Math.round(neck.x);
      let prev = null;
      for (let x = start; x >= 0; x--) {
        let ty = null;
        for (let y = 0; y < N; y++) { const k = partAt(x, y); if (k === "body") { ty = y; break; } }
        if (ty == null || (prev != null && Math.abs(ty - prev) > 4)) break; // fell off the rump (tails aren't torso, so a steep back is fine)
        backline.push([x, ty]); prev = ty;
      }
      if (backline.length) { const [bx, by] = backline[backline.length - 1]; back = { x: bx, y: by }; }
    }
    // the torso's outline on a row (front on: where wings and a cape show past the body)
    const torso = (y) => { let a = 99, b = -1; for (let x = 0; x < N; x++) { const k = partAt(x, y); if (k === "body" || k === "head") { a = Math.min(a, x); b = Math.max(b, x); } } return b < 0 ? null : [a, b]; };
    const span = (y) => { let a = 99, b = -1; for (let x = 0; x < N; x++) { const k = partAt(x, y); if (k === "body" || k === "head" || k === "legs") { a = Math.min(a, x); b = Math.max(b, x); } } return b < 0 ? null : [a, b]; };
    const silTop = (x) => { for (let y = 0; y < N; y++) { const k = partAt(x, y); if (k === "head" || k === "body") return y; } return null; };
    return { hx, flip: !!p.flip, torso, span, seam, throat, silTop, rim, headTop, faceTop, front, top, l, r, w, mid, ry, cy: H.y, neck, back, eyes: (EYE_LOG || []).slice(), sleep: p.mode === "sleep", round: !!(H.ghost || H.slime || H.robot), backline, partAt, face, faceSpan, edges };
  }
  // the top half of an ellipse, cut off at maxY (domes for hats)
  function dome(g, cx, cy, rx, ry, mat, maxY) {
    for (let y = Math.floor(cy - ry - 1); y <= maxY; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) g.set(x, y, mat);
      }
  }
  // Not every item fits every body, the way it works in games: a ghost has no neck
  // for a scarf and a slime has no back for a cape. Each pet has a body type and
  // each item lists the bodies it fits; anything else simply isn't worn on that pet
  // (the wardrobe says "doesn't fit"), instead of being drawn badly.
  const BODY = {
    cat: "quad", blackcat: "quad", shiba: "quad", fox: "quad", dragon: "quad", corgi: "quad", redpanda: "quad", hamster: "quad",
    capybara: "quad", bear: "quad", panda: "quad", sheep: "quad", pig: "quad", koala: "quad", raccoon: "quad", axolotl: "quad", unicorn: "quad",
    bunny: "upright", penguin: "upright", duck: "upright", owl: "owl", // (an owl is round with no neck to speak of)
    ghost: "blob", slime: "blob", frog: "blob", robot: "robot",
    ren: "chibi", rook: "chibi", kaze: "chibi", nova: "chibi", lune: "chibi", sunny: "chibi", hazel: "chibi", byte: "chibi", shiro: "chibi", raiden: "chibi", momo: "chibi", // (the people: their big heads fill the frame)
  };
  const NECKED = ["quad", "upright"];
  const DRESSED = ["quad", "upright", "owl"]; // body outfits: anything with a torso
  // Body outfits recolour the pet's own torso (the pixels its body drew), so they
  // fit every shape and get the pet's outline and shading for free.
  const BODY_PAL = {
    tuxJ: ["#4a4258", "#2e283a", "#1c1726"], tuxS: ["#ffffff", "#f1ece6", "#d9d2cc"], tuxL: ["#5c5470", "#3a3349", "#252030"],
    hood: ["#b49cff", "#8a6cf0", "#5f45c2"], hoodD: ["#8f75e6", "#6a4fd6", "#4a35a0"],
    swR: ["#ff8a7a", "#e2503f", "#b0303a"], swW: ["#ffffff", "#f6efe6", "#d8cfc6"],
    rain: ["#ffe58a", "#ffc93f", "#d9a01f"], rainD: ["#f2b62a", "#d99a12", "#a8740a"],
  };
  // the frontmost torso pixel on a row (side views face right)
  function frontOf(A, y) { for (let x = 31; x >= 0; x--) if (A.partAt(x, y) === "body") return x; return -1; }
  // a little shirt shape for wardrobe icons
  function shirt(g, mat, mat2) {
    rect(g, 11, 10, 10, 12, mat);
    poly(g, [[11, 10], [6.5, 14], [8.5, 16.5], [11, 14]], mat2 || mat);
    poly(g, [[21, 10], [25.5, 14], [23.5, 16.5], [21, 14]], mat2 || mat);
  }
  const BODY_WEAR = {
    tuxedo: { name: "Tuxedo", fits: DRESSED,
      icon: (g, raws) => { shirt(g, "tuxJ"); rect(g, 15, 10, 2, 12, "tuxS"); raws.push([14, 10, "#1c1726"], [15, 11, "#1c1726"], [16, 11, "#1c1726"], [17, 10, "#1c1726"], [16, 14, "#3a3349"], [16, 17, "#3a3349"]); },
      recolor(g, A, raws) {
      const n = A.front ? { x: A.throat.x, y: A.throat.y } : A.neck;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (A.partAt(x, y) !== "body") continue;
        let m = "tuxJ";
        if (A.front) { const d = Math.abs(x + 0.5 - n.x); if (y >= n.y && d < 1.6) m = "tuxS"; else if (y >= n.y && y <= n.y + 3 && d < 2.6) m = "tuxL"; }
        else { const f = frontOf(A, y); if (y >= n.y - 1 && y <= n.y + 4 && f >= 0 && x >= f - 1) m = "tuxS"; }
        g.set(x, y, m);
      }
      // bow tie and buttons go on after shading (no bow of its own under a worn neck item)
      if (A.front && A.hasNeck) { const x = Math.floor(n.x); raws.push([x, n.y + 3, "#3a3349"], [x, n.y + 5, "#3a3349"]); }
      else if (A.front) { const x = Math.floor(n.x); raws.push([x - 2, n.y, "#1c1726"], [x - 2, n.y + 1, "#1c1726"], [x - 1, n.y, "#1c1726"], [x, n.y, "#1c1726"], [x + 1, n.y, "#1c1726"], [x + 1, n.y + 1, "#1c1726"], [x - 1, n.y + 1, "#3a3349"], [x, n.y + 1, "#3a3349"], [x, n.y + 3, "#3a3349"], [x, n.y + 5, "#3a3349"]); }
      else if (!A.hasNeck) { const f = frontOf(A, n.y); if (f >= 0) raws.push([f, n.y, "#1c1726"], [f - 1, n.y, "#1c1726"], [f, n.y + 1, "#1c1726"]); }
    } },
    hoodie: { name: "Hoodie", fits: DRESSED,
      icon: (g, raws) => { shirt(g, "hood"); rect(g, 12, 9, 8, 2, "hoodD"); rect(g, 13, 16, 6, 3, "hoodD"); raws.push([14, 11, "#ffffff"], [14, 12, "#ffffff"], [17, 11, "#ffffff"], [17, 12, "#ffffff"]); },
      recolor(g, A, raws) {
      const n = A.front ? { x: A.throat.x, y: A.throat.y } : A.neck;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (A.partAt(x, y) !== "body") continue;
        let m = "hood";
        if (A.front && y >= n.y + 4 && y <= n.y + 6 && Math.abs(x + 0.5 - n.x) < 2.6) m = "hoodD"; // the pocket
        if (y <= n.y) m = "hoodD"; // the hood bunched at the neck
        g.set(x, y, m);
      }
      if (A.front) { const x = Math.floor(n.x); raws.push([x - 1, n.y + 1, "#ffffff"], [x - 1, n.y + 2, "#ffffff"], [x + 1, n.y + 1, "#ffffff"], [x + 1, n.y + 2, "#ffffff"]); }
      else { for (let y = n.y - 3; y <= n.y; y++) for (let x = Math.round(n.x - 4); x <= Math.round(n.x - 1); x++) if (!g.get(x, y)) g.set(x, y, "hoodD"); } // the hood hanging behind the head
    } },
    sweater: { name: "Striped sweater", fits: DRESSED,
      icon: (g) => { shirt(g, "swR"); for (const y of [12, 16, 20]) rect(g, 11, y, 10, 1, "swW"); },
      recolor(g, A) {
      const n = A.front ? { x: A.throat.x, y: A.throat.y } : A.neck;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (A.partAt(x, y) === "body") g.set(x, y, (y - n.y + 40) % 4 === 1 ? "swW" : "swR");
    } },
    raincoat: { name: "Raincoat", fits: DRESSED,
      icon: (g, raws) => { shirt(g, "rain"); rect(g, 16, 11, 1, 11, "rainD"); for (const y of [13, 16, 19]) raws.push([17, y, "#7a5a10"]); },
      recolor(g, A, raws) {
      const n = A.front ? { x: A.throat.x, y: A.throat.y } : A.neck;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (A.partAt(x, y) === "body") g.set(x, y, A.front && Math.abs(x + 0.5 - n.x) < 0.8 && y > n.y ? "rainD" : "rain");
      if (A.front) { const x = Math.floor(n.x); for (const dy of [2, 4, 6]) raws.push([x + 1, n.y + dy, "#7a5a10"]); }
    } },
  };
  // people only wear what suits a person: hats and glasses (not a hat over a fedora or a
  // hood), never collars, pet outfits or wings. A chibi's big head fills the frame, with
  // no room above it for a hat and eyes too big for glasses, so it wears its own outfit only
  const PERSON_SLOTS = { person: ["head", "face"], hatted: ["face"], chibi: [] };
  function fits(species, slot, id) {
    if (slot === "color") return true;
    const it = WEAR[slot] && WEAR[slot][id];
    const body = BODY[resolve(species)] || "quad";
    if (PERSON_SLOTS[body] && !PERSON_SLOTS[body].includes(slot)) return false;
    if (!it || !it.fits) return true;
    return it.fits.includes(body);
  }
  // a tiny pixel sprite drawn into the item grid (outlined + shaded like everything else);
  // map: character → material (or {raw} for single accent pixels)
  function spr(g, rows, cx, cy, map, raws) {
    const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      const m = map[ch]; if (!m) return;
      if (typeof m === "string") g.set(x0 + i, y0 + j, m); else { g.set(x0 + i, y0 + j, "white"); raws.push([x0 + i, y0 + j, m.raw]); }
    }));
  }
  // where little decorations sit: the top corner of the head (front), or on top (side)
  // side on, a pet facing right shows its right side, so a flower over its left ear is on the
  // far side: tucked behind the head, peeking over. Facing the other way it's right there.
  const corner = (A) => A.front ? { x: A.l + A.w * 0.74, y: A.top } : A.sleep ? { x: A.mid, y: A.top } : A.flip ? { x: A.hx + 1.5, y: A.top } : { x: A.hx - 1, y: A.top };
  const SIDED = /head:(bow|flower|leaf|maple|clover|hearts)\b/;
  const farSide = (A) => !A.front && !A.flip && !A.sleep;
  const brim = (g, A, extra, mat, dy = 1) => (extra = Math.max(0, Math.min(extra, A.l - (A.front ? 1 : 2), 30 - A.r - (A.front ? 0 : 1))), A.front) ? rect(g, A.l - extra, A.top + dy, A.w + extra * 2, 1, mat) : rect(g, A.l - 1, A.top + dy, A.w + extra + 2, 1, mat);
  // glasses and sunglasses: a frame round each eye (lenses filled in for shades), a bridge
  // between them or an arm going back. The frame turns light on dark fur so it always shows.
  const lum = (c) => { c = c && typeof c === "object" ? c.raw : c; if (!c || c[0] !== "#") return 1; const n = parseInt(c.slice(1, 7), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  // glasses and sunglasses: a frame round each eye with a pixel of fur between frame and eye
  // (so the eye stays visible), joined by a bridge; side on, an arm runs back to the ear. Light
  // frames on dark fur. Sunglasses fill the lenses with a little glint.
  function specs(out, A, shades) {
    const E = A.eyes.slice(0, 2).sort((a, b) => a[0] - b[0]);
    if (!E.length) return;
    const frame = [], lens = [];
    for (const [x, y] of E) {
      for (let i = -2; i <= 3; i++) { frame.push([x + i, y - 1]); frame.push([x + i, y + 2]); }
      frame.push([x - 2, y], [x - 2, y + 1], [x + 3, y], [x + 3, y + 1]);
      for (let i = -1; i <= 2; i++) lens.push([x + i, y], [x + i, y + 1]);
    }
    if (E.length > 1) for (let x = E[0][0] + 4; x < E[1][0] - 2; x++) frame.push([x, E[0][1]]);
    else if (!A.front) for (let x = E[0][0] - 5; x < E[0][0] - 2; x++) frame.push([x, E[0][1]]); // the arm, going back
    let d = 0, n = 0; for (const [x, y] of frame) { const c = out.get(x, y); if (c) { if (lum(c) < 0.36) d++; n++; } }
    const k = n && d / n >= 0.45 ? "#f4e7c8" : "#2b2135";
    if (shades) {
      // sunglasses: just dark lenses over the eyes, a glint, and a bridge (no heavy frame)
      for (const [x, y] of lens) if (out.get(x, y)) out.set(x, y, "#1d1726");
      for (const [x, y] of E) out.set(x + 1, y, "#8e84a8");
      if (E.length > 1) for (let x = E[0][0] + 3; x < E[1][0] - 1; x++) out.set(x, E[0][1], "#1d1726");
      else if (!A.front) for (let x = E[0][0] - 4; x < E[0][0] - 1; x++) if (out.get(x, E[0][1])) out.set(x, E[0][1], "#1d1726");
      return;
    }
    for (const [x, y] of frame) if (out.get(x, y)) out.set(x, y, k);
  }

  // a hand-drawn hat: its picture centred over the head (side on, nudged forward a pixel when
  // the brim points forward); seat() then lines its bottom up with the top of the head
  const hatSprite = (front, side, map, fwd = 0) => (g, A, raws) => {
    const rows = !A.front && side ? side : front;
    spr(g, rows, A.mid + (!A.front && side ? 0.5 + fwd : 0), A.top, map, raws);
  };
  const WEAR = {
    head: {
      // Hand-drawn pixel hats: one picture seen from the front, one side on (facing right), each
      // shaded and outlined like the pets. They're drawn for the usual head (8-10 pixels wide) and
      // seated on the same spot on every pet, so they look the same on all of them.
      beanie:   { name: "Beanie", draw: hatSprite([".....ww.....", "....wwww....", "...rrrrrr...", "..rrrrrrrr..", ".rrrrrrrrrr.", ".rrrrrrrrrr.", "wwwwwwwwwwww", "wwwwwwwwwwww"],
                  ["....ww.....", "...wwww....", "..rrrrrr...", ".rrrrrrrr..", "rrrrrrrrrr.", "rrrrrrrrrr.", "wwwwwwwwwww", "wwwwwwwwwww"], { r: "red", w: "white" }) },
      wbeanie:  { name: "Winter beanie", draw: hatSprite([".....ww.....", "....wwww....", "...bbbbbb...", "..bbwbbwbb..", ".bbbbbbbbbb.", ".bwbbwbbwbb.", "wwwwwwwwwwww", "wwwwwwwwwwww"],
                  ["....ww.....", "...wwww....", "..bbbbbb...", ".bbwbbwbb..", "bbbbbbbbbb.", "bwbbwbbwbb.", "wwwwwwwwwww", "wwwwwwwwwww"], { b: "blue", w: "white" }) },
      cap:      { name: "Cap", draw: hatSprite(["...bbbbbb...", "..bbbbbbbb..", ".bbbbwwbbbb.", ".bbbbbbbbbb.", "nnnnnnnnnnnn"],
                  ["..bbbbbb.....", ".bbbbbbbb....", "bbbbwwbbbb...", "bbbbbbbbbbnnn"], { b: "blue", w: "white", n: "navy" }, 1) },
      crown:    { name: "Crown", draw: hatSprite(["y....y....y", "yy..yyy..yy", "yyyyyyyyyyy", "yyRyyByyRyy", "yyyyyyyyyyy"],
                  ["y...y...y", "yy.yyy.yy", "yyyyyyyyy", "yRyyByyRy", "yyyyyyyyy"], { y: "gold", R: { raw: "#e2403f" }, B: { raw: "#3f6fd8" } }) },
      tophat:   { name: "Top hat", draw: hatSprite(["..kkkkkkk..", "..kkkkkkk..", "..kkkkkkk..", "..kkkkkkk..", "..rrrrrrr..", "kkkkkkkkkkk"],
                  [".kkkkkkk..", ".kkkkkkk..", ".kkkkkkk..", ".kkkkkkk..", ".rrrrrrr..", "kkkkkkkkkk"], { k: "black", r: "red" }) },
      wizard:   { name: "Wizard hat", draw: hatSprite([".......uu...", "......uuu...", ".....uuyu...", ".....uuuu...", "....uuuuuu..", "....uyuuuu..", "...uuuuuuuu.", "uuuuuuuuuuuu"],
                  ["......uu...", ".....uuu...", "....uuyu...", "....uuuu...", "...uuuuuu..", "...uyuuuu..", "..uuuuuuuu.", "uuuuuuuuuuu"], { u: "purple", y: { raw: "#ffd23f" } }) },
      witch:    { name: "Witch hat", draw: hatSprite([".......k....", "......kk....", ".....kkk....", "....kkkk....", "...kkkkkk...", "...oooooo...", "kkkkkkkkkkkk"],
                  ["......k....", ".....kk....", "....kkk....", "...kkkk....", "..kkkkkk...", "..oooooo...", "kkkkkkkkkkk"], { k: "black", o: "orange" }) },
      party:    { name: "Party hat", draw: hatSprite(["....y....", "...yyy...", "....p....", "...ppp...", "...pyp...", "..ppppp..", "..pyppy..", ".ppppppp."], null, { p: "pink", y: "yellow" }) },
      santa:    { name: "Santa hat", draw: hatSprite(["..........ww", "........rrww", ".....rrrrr..", "...rrrrrrr..", "..rrrrrrrrr.", ".rrrrrrrrrr.", "wwwwwwwwwwww", "wwwwwwwwwwww"],
                  ["ww.........", "wwrr.......", "..rrrrr....", "..rrrrrrr..", ".rrrrrrrrr.", ".rrrrrrrrrr", "wwwwwwwwwww", "wwwwwwwwwww"], { r: "red", w: "white" }) },
      beret:    { name: "Director's beret", draw: hatSprite([".....k......", "..kkkkkkkk..", ".kkkkkkkkkkk", "..kkkkkkkk.."], ["....k......", ".kkkkkkkk..", "kkkkkkkkkkk", ".kkkkkkkk.."], { k: "black" }) },
      artist:   { name: "Artist's beret", draw: hatSprite([".....r......", "..rrrrrrrr..", ".rrrrrrrrrrr", "..rrrrrrrr.."], ["....r......", ".rrrrrrrr..", "rrrrrrrrrrr", ".rrrrrrrr.."], { r: "red" }) },
      hardhat:  { name: "Hard hat", draw: hatSprite(["....yyyyy....", "...yyywyyy...", "..yyyywyyyy..", "..yyyywyyyy..", "yyyyyyyyyyyyy"],
                  ["..yyyyy......", ".yyywyyy.....", "yyyywyyyy....", "yyyyyyyyyyyyy"], { y: "yellow", w: { raw: "#fff3b0" } }, 1) },
      sunhat:   { name: "Sun hat", draw: hatSprite([".....sssss.....", "....sssssss....", "....rrrrrrr....", "sssssssssssssss"], ["....sssss....", "...sssssss...", "...rrrrrrr...", "sssssssssssss"], { s: "straw", r: "red" }) },
    },
    face: {
      glasses: { name: "Glasses", raw: true, draw: (out, A) => specs(out, A, false) },
      shades: { name: "Sunglasses", raw: true, draw: (out, A) => specs(out, A, true) },
    },
    neck: {
      // collars follow the neck seam (A.seam): the torso pixels touching the head
      scarf: { name: "Scarf", fits: NECKED,
        icon: (g, raws) => { rect(g, 8, 13, 16, 3, "red"); rect(g, 17, 16, 3, 3, "red"); rect(g, 18, 19, 3, 3, "red"); for (const x of [9, 12, 15, 18, 21]) raws.push([x, 13, "#ffffff"]); raws.push([18, 18, "#2f8a43"], [19, 21, "#ffffff"]); },
        draw: (g, A, out) => {
        const S = A.seam; if (!S.length) return;
        for (const [x, y] of S) {
          g.set(x, y, "red"); g.set(x, y + 1, "red");
          if (A.partAt(x + 1, y) === "head") g.set(x - 1, y, "red"); // (thick where it rises behind the head)
        }
        const xs = S.map((p) => p[0]);
        if (A.front) { // the knot off to one side, the end hanging from it
          const kx = Math.round(Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * 0.7), ky = Math.max(...S.filter((p) => Math.abs(p[0] - kx) <= 1).map((p) => p[1])) + 1;
          rect(g, kx, ky, 2, 2, "red"); rect(g, kx + 1, ky + 2, 2, 2, "red"); out.push([kx + 1, ky + 3, "#ffffff"]);
        } else { // the end streams out behind the neck
          const [bx, by] = S.reduce((a, b) => (b[0] < a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a));
          rect(g, bx - 2, by + 1, 2, 2, "red"); rect(g, bx - 3, by + 2, 2, 2, "red"); out.push([bx - 3, by + 3, "#ffffff"]);
        }
      } },
      bowtie: { name: "Bow tie",
        icon: (g, raws) => { poly(g, [[9, 12], [15, 15], [9, 19]], "red"); poly(g, [[23, 12], [17, 15], [23, 19]], "red"); rect(g, 14, 14, 4, 3, "red"); raws.push([15, 15, "#a8283a"], [16, 15, "#a8283a"], [10, 14, "#ff7a6b"], [21, 14, "#ff7a6b"]); },
        draw: (g, A, out) => {
        const T = A.throat, x = Math.round(T.x), y = T.y;
        if (A.front || !A.seam.length) { rect(g, x - 3, y - 1, 2, 3, "red"); rect(g, x + 1, y - 1, 2, 3, "red"); rect(g, x - 1, y, 2, 1, "red"); out.push([x - 1, y, "#a8283a"], [x, y, "#a8283a"]); }
        else { rect(g, x - 1, y - 1, 2, 3, "red"); rect(g, x + 1, y, 1, 1, "red"); out.push([x, y, "#a8283a"]); }
      } },
      bandana: { name: "Bandana", fits: NECKED,
        icon: (g, raws) => { rect(g, 8, 11, 16, 2, "blue"); poly(g, [[9, 12.5], [23, 12.5], [16, 22]], "blue"); raws.push([13, 14, "#ffffff"], [17, 16, "#ffffff"], [15, 18, "#ffffff"], [19, 13, "#ffffff"]); },
        draw: (g, A, out) => {
        const S = A.seam; if (!S.length) return;
        for (const [x, y] of S) g.set(x, y, "blue");
        const T = A.throat;
        const d = Math.max(1.6, Math.min(4.2, 31.4 - T.y)); // (shorter when the pet is lying down)
        if (A.front) poly(g, [[T.x - 3.5, T.y + 0.2], [T.x + 3.5, T.y + 0.2], [T.x, T.y + d]], "blue");
        else poly(g, [[T.x - 3.5, T.y + 0.2], [T.x + 0.8, T.y + 0.2], [T.x - 1.2, T.y + d]], "blue");
        out.push([Math.round(T.x) - 1, T.y + 1, "#ffffff"], [Math.round(T.x) + (A.front ? 1 : -2), T.y + 2, "#ffffff"]);
      } },
      bell: { name: "Bell collar", fits: NECKED,
        icon: (g, raws) => { rect(g, 7, 12, 18, 2, "teal"); ellipse(g, 16, 17, 3, 3, "gold"); raws.push([16, 19, "#7a5a10"], [15, 16, "#fff3b0"]); },
        draw: (g, A, out) => {
        const S = A.seam; if (!S.length) return;
        for (const [x, y] of S) g.set(x, y, "teal");
        const T = A.throat, bx = A.front ? T.x : T.x - 0.5;
        const by = Math.min(T.y + 2, 30);
        ellipse(g, bx, by, 1.5, 1.5, "gold"); out.push([Math.floor(bx), by + 1, "#7a5a10"]);
      } },
    },
    back: {
      cape: { name: "Hero cape", fits: NECKED, behind: (A) => A.front,
        icon: (g, raws) => { poly(g, [[11, 9], [21, 9], [25, 23], [7, 23]], "red"); rect(g, 10, 8, 12, 2, "red"); raws.push([15, 8, "#ffd23f"], [16, 8, "#ffd23f"], [12, 14, "#ff7a6b"], [12, 15, "#ff7a6b"], [11, 18, "#ff7a6b"]); },
        draw: (g, A) => {
        const sy = A.throat.y;
        if (A.front) {
          // behind the pet, from the shoulders down to the ground, flaring out past the body
          const t0 = A.span(sy + 1) || [A.l, A.r], hx = A.throat.x;
          let wide = 0; for (let y = sy; y < 31; y++) { const t = A.span(y); if (t) wide = Math.max(wide, Math.max(hx - t[0], t[1] + 1 - hx)); }
          // (just past the shoulders at the top, flaring out to the ground: you see its edges)
          const top = Math.max(hx - t0[0], t0[1] + 1 - hx) + 1.5, bot = Math.min(hx + 0.5, 31.5 - hx, Math.max(top + 2, wide + 3.5));
          for (let y = sy; y <= 31; y++) { const k = (y - sy) / Math.max(1, 31 - sy), hw = top + (bot - top) * Math.sqrt(k); rect(g, Math.round(hx - hw), y, Math.round(hw * 2), 1, "red"); }
        } else if (A.backline.length >= 3) {
          // lying along the back from the neck to the rump, then hanging off the back end
          const L = A.backline, n = L.length;
          L.forEach(([x, y], i) => rect(g, x, y - 1, 1, 2 + Math.round((i / (n - 1)) * 2), "red"));
          const [rx, ry] = L[n - 1], x0 = Math.max(1, rx - 2);
          poly(g, [[rx + 1.5, ry - 1], [x0, ry], [Math.max(1, rx - 3), ry + 7], [rx + 1.5, ry + 6]], "red");
        } else {
          // an upright pet side on: it hangs straight down its back
          for (let y = sy; y <= 30; y++) { const t = A.torso(y); if (!t) continue; const w = 2 + Math.round((y - sy) / 6); rect(g, t[0] - 1, y, w, 1, "red"); }
        }
      } },
      wings: { name: "Angel wings", fits: ["quad", "upright", "blob"], behind: (A) => A.front,
        icon: (g, raws) => { for (const sx of [-1, 1]) { poly(g, [[16 + sx * 1, 13], [16 + sx * 6, 6], [16 + sx * 10, 7], [16 + sx * 9, 13], [16 + sx * 5, 18]], "white"); raws.push([16 + sx * 5, 10, "#cfc6d6"], [16 + sx * 6, 13, "#cfc6d6"], [16 + sx * 4, 15, "#cfc6d6"]); } },
        draw: (g, A, raws) => {
          const feather = (pts) => { for (const [x, y] of pts) raws.push([Math.round(x), Math.round(y), "#cfc6d6"]); };
          if (A.front) {
            // two wings rising from behind the shoulders, up and out beside the head
            const sy = !A.blob ? A.throat.y + 2 : Math.round(A.cy + 2);
            const t = A.torso(sy) || [A.l, A.r];
            for (const sx of [-1, 1]) {
              // (a round body has no shoulders: the wings grow from the top of it, near the sides)
              const bx = !A.blob ? (sx < 0 ? t[0] + 2 : t[1] - 1) : Math.round(A.hx + sx * Math.max(3, (t[1] - t[0]) * 0.32));
              const by = !A.blob ? sy : (A.silTop(bx) ?? sy) + 3;
              const reach = Math.min(8, sx < 0 ? bx - 0.5 : 31.5 - bx); // (never off the canvas)
              const W = (dx, dy) => [bx + sx * dx * reach / 8, by + dy];
              poly(g, [W(0, 2), W(0, -2), W(3, -7), W(7, -9.5), W(8.5, -8), W(8, -5), W(6.5, -2.5), W(4, 0), W(2, 2)], "white");
              feather([W(4.5, -5), W(5.5, -3), W(3.5, -2)]);
            }
          } else {
            // folded on the back, pointing up and back
            let bx, by;
            if (!A.blob && A.backline.length >= 3) [bx, by] = A.backline[Math.floor(A.backline.length * 0.3)];
            else if (!A.blob) { const y = A.throat.y + 2, t = A.torso(y) || [A.l, A.r]; bx = t[0] + 2; by = y; }
            else { bx = Math.round(A.hx - 4); by = (A.silTop(bx) ?? Math.round(A.cy)) + 2; } // a round body: on the top of its back
            poly(g, [[bx + 2, by + 1], [bx + 1.5, by - 3], [bx - 1.5, by - 6.5], [bx - 5, by - 7.5], [bx - 6.5, by - 5.5], [bx - 5, by - 3], [bx - 3, by - 1], [bx - 1, by + 1.5]], "white");
            feather([[bx - 2, by - 4], [bx - 3, by - 2], [bx - 4, by - 5]]);
          }
        } },
    },
  };
  WEAR.body = BODY_WEAR;
  // the little leftover sprite hats (flowers, bows, leaves) sit near an ear
  const DECOR = [];
  // "head:beanie,face:glasses" → { head: "beanie", face: "glasses" }; a bare id = a hat
  function parseWear(w) {
    const o = {};
    for (const part of String(w || "").split(",")) { if (!part) continue; const [k, v] = part.includes(":") ? part.split(":") : ["head", part]; if (v) o[k] = v; }
    return o;
  }
  // a hat sits on the rim: draw it once, see where its lowest row landed, and move it there
  // (so every hat, whatever its shape, sits on the head the same way on every pet)
  function seat(it, A) {
    if (it.sit === null) return A;
    let B = A;
    for (let k = 0; k < 2; k++) {
      const t = new Grid(); it.draw(t, B, []);
      let low = -1; for (let i = 0; i < N * N; i++) if (t.m[i]) low = Math.max(low, (i / N) | 0);
      if (low < 0) return B;
      const dy = (it.sided && farSide(A) ? A.headTop - 1 : A.rim + (it.sit || 0)) - low; // (tucked behind the head: the face doesn't matter)
      if (!dy) return B;
      B = { ...B, top: B.top + dy };
    }
    return B;
  }
  // Hats are drawn ONCE per pet and view, at the size that fits its tightest pose (the frame
  // whose head sits highest), then only moved from frame to frame: they never grow, shrink,
  // squash or slide as the pet walks, runs, bobs or floats.
  let REFCAP = null;
  const SLEEP_COLLARS = false; // (curled up, the collar is tucked under its chin: drawn, it reads as a stray stripe)
  const refCache = new Map();
  const SIDE_POSES = [["stand", 1], ["walk", 0], ["walk", 1], ["walk", 2], ["walk", 3], ["run", 0], ["run", 1], ["run", 2], ["run", 3], ["sit", 1], ["crouch", 1], ["air", 1], ["flail", 0], ["flail", 1], ["bow", 1]];
  function headRef(species, front) {
    const key = species + (front ? "|f" : "|s");
    if (refCache.has(key)) return refCache.get(key);
    let best = null, w = null, stand = null;
    const saved = [FACE, EYE_LOG, AUDIT, PART]; AUDIT = null; // (a nested drawing pass: leave the frame being drawn untouched)
    try {
    for (const [mode, phase] of [["front", 1], ...SIDE_POSES]) {
      REFCAP = {};
      try { compose(species, { mode, phase, tail: 0, eyes: "open" }, "head:__ref"); } finally { var A = REFCAP.A; REFCAP = null; }
      if (!A || !!A.front !== !!front) continue; // (a ghost or a robot faces you in every pose)
      if (mode === "stand" || mode === "front") { w = A.w; stand = A.rim; }
      if (!best || A.rim < best.rim) best = A;
    }
    } finally { [FACE, EYE_LOG, AUDIT, PART] = saved; }
    const r = best ? { A: best, w: w || best.w, stand: stand == null ? best.rim : stand } : null;
    refCache.set(key, r);
    return r;
  }
  // a tall hat on a pet whose head is near the top of the picture: take rows out of its middle
  // (the ones most like their neighbour), so the tip is never cut off
  function shorten(t, raws, roof) {
    const row = (y) => { let k = ""; for (let x = 0; x < N; x++) k += (t.m[y * N + x] || ".") + "|"; return k.split("|"); };
    for (let n = 0; n < 3; n++) {
      let y0 = N, y1 = -1; for (let i = 0; i < N * N; i++) if (t.m[i]) { const y = (i / N) | 0; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (y0 >= roof || y1 - y0 < 5) break;
      let cut = -1, least = 1e9;
      for (let y = y0 + 2; y <= y1 - 2; y++) { const a = row(y), b = row(y - 1), d = a.filter((v, x) => v !== b[x]).length; if (d < least) { least = d; cut = y; } }
      for (let y = cut; y >= y0; y--) for (let x = 0; x < N; x++) t.m[y * N + x] = y > y0 ? t.m[(y - 1) * N + x] : null;
      raws = raws.filter((q) => q[1] !== cut).map((q) => (q[1] < cut ? [q[0], q[1] + 1, ...q.slice(2)] : q));
    }
    return raws;
  }
  function withWidth(A, w) { const l = Math.round(A.mid - w / 2); return { ...A, w, l, r: l + w - 1, mid: l + w / 2 }; }
  // Side on, a hat goes over the ears like a real one. Whatever would
  // still poke out around it in bits is tucked in underneath; a bunny's flop behind its head instead.
  function tuckEars(out, A, hat, line, keep) {
    const part = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? null : A.partAt(x, y));
    const ear = new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; if (!out.m[i] || hat.has(i) || A.face.has(i)) continue;
      let k = part(x, y);
      if (!k) { const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => part(x + dx, y + dy)).filter(Boolean); if (near.length && near.every((q) => q === "ears")) k = "ears"; }
      if (k === "ears") ear.add(i);
    }
    const bits = [];
    while (ear.size) {
      const comp = [ear.values().next().value]; ear.delete(comp[0]);
      for (let n = 0; n < comp.length; n++) { const x = comp[n] % N, y = (comp[n] / N) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * N + x + dx; if (x + dx >= 0 && x + dx < N && ear.delete(j)) comp.push(j); } }
      const touchesHat = comp.some((i) => [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1].some((d) => hat.has(i + d)));
      if (touchesHat) bits.push([comp, comp.filter((i) => part(i % N, (i / N) | 0) === "ears").length]);
    }
    // (facing you, ears come in pairs: tuck in both or neither)
    const small = A.front ? (keep === null ? 99 : 6) : keep ? 9 : 24, lone = A.front && bits.some(([, n]) => n <= small);
    for (const [comp, n] of bits) {
      if (n > (lone && !keep ? 99 : small)) continue;
      for (const i of comp) { const x = i % N, y = (i / N) | 0; out.m[i] = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => { const q = part(x + dx, y + dy); return q && q !== "ears"; }) ? line : null; }
    }
  }
  // which ears stay out from under a hat: true = these always hang or stick out; false = round
  // ones at the sides of the head show from the front; null = pointy ones on top go under it
  const earRule = (k) => (["bunny", "unicorn", "axolotl", "dragon"].includes(k) ? true : ["panda", "koala", "bear", "sheep", "owl"].includes(k) ? false : null);
  const earRuleAt = (k, front, hat) => { const e = k === "unicorn" && front ? false : k === "dragon" && front ? null : earRule(k); return e === null && front && hat === "party" ? false : e; }; // (ears look cute beside a tiny party hat)
  function drawWear(out, g, H, p, wear, species) {
    for (const slot of Object.keys(wear)) if (!fits(species, slot, wear[slot])) delete wear[slot];
    const A = anchorsOf(g, H, p);
    if (REFCAP) { REFCAP.A = A; return; }
    A.blob = BODY[resolve(species)] === "blob"; // (all one round body: no shoulders, no neck)
    if (A.sleep && !SLEEP_COLLARS) delete wear.neck; // curled up asleep, the collar is tucked under its chin
    if (AUDIT) { AUDIT.A = A; AUDIT.pet = out.m.map((v) => !!v); AUDIT.items = {}; }
    // what a back item may never cover: the head, the ears, the face (and their outline)
    const headish = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = A.partAt(x, y);
      if (k === "head" || k === "ears" || A.face.has(y * N + x)) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && (out.get(xx, yy) || (dx === 0 && dy === 0))) headish[yy * N + xx] = 1; }
    }
    // each item is drawn and outlined on its own, then laid on: behind the pet (only
    // where the pet isn't), or over it (a back item always stays behind the head)
    const layer = (behind) => {
      for (const slot of ["back", "neck", "head"]) {
        const it = wear[slot] && WEAR[slot] && WEAR[slot][wear[slot]];
        // (little decorations like a flower or a leaf always sit in front: tucked behind an ear they
        // flicker in and out as the head moves)
        if (!it || (!it.sided && !!(it.behind && it.behind(A))) !== behind) continue;
        const ref = slot === "head" && !A.sleep ? headRef(resolve(species), A.front) : null;
        let wg = new Grid(), raws = [];
        if (ref) {
          const down = 24 - ref.A.rim, RA = { ...withWidth(ref.A, ref.w), flip: A.flip, sleep: false, rim: 24, top: ref.A.top + down, headTop: ref.A.headTop + down };
          const IA = seat(it, RA);
          const tmp = new Grid(); it.draw(tmp, IA, raws);
          raws = shorten(tmp, raws, 24 - ref.stand + 1);
          let dx = Math.round(A.mid - RA.mid), dy = A.rim - RA.rim;
          // keep the whole item (and its outline) on the canvas: nudge it in rather than cut it off
          let x0 = N, x1 = -1, y0 = N; for (let i = 0; i < N * N; i++) if (tmp.m[i]) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
          if (x1 >= 0) { if (x0 + dx < 1) dx = 1 - x0; else if (x1 + dx > N - 2) dx = N - 2 - x1; if (y0 + dy < 1) dy = 1 - y0; }
          for (let i = 0; i < N * N; i++) if (tmp.m[i]) { const x = (i % N) + dx, y = ((i / N) | 0) + dy; if (x >= 0 && y >= 0 && x < N && y < N) wg.set(x, y, tmp.m[i]); }
          raws = raws.map(([x, y, c, line]) => [x + dx, y + dy, c, line]);
        } else {
          // asleep: on the head itself (not the middle of a curled-up body), the same size as when awake
          let SA = A;
          if (slot === "head" && A.sleep) { const r = headRef(resolve(species), false); if (r && A.w > r.w + 2) SA = withWidth({ ...A, mid: A.hx + 0.5 }, r.w); }
          const IA = slot === "head" ? seat(it, SA) : A;
          it.draw(wg, IA, raws);
        }
        if (slot === "head" && H.tilt) { // on a sloping back (a frog, side on) it leans with the slope
          const t = new Grid(), c = Math.round(A.mid), dyOf = (x) => (x < c - 2 ? 2 : x < c + 2 ? 1 : 0);
          for (let i = 0; i < N * N; i++) if (wg.m[i]) { const x = i % N, y = ((i / N) | 0) + dyOf(x); if (y < N) t.set(x, y, wg.m[i]); }
          wg = t; raws = raws.map(([x, y, k, line]) => [x, y + dyOf(x), k, line]);
        }
        const wout = finish(wg, WEAR_PAL);
        for (const [x, y, c, line] of raws) if (x >= 0 && y >= 0 && x < N && y < N && (wg.get(x, y) || line)) wout.m[y * N + x] = c;
        let back = behind;
        if (behind && it.sided) { let all = 0, shown = 0; for (let i = 0; i < N * N; i++) if (wout.m[i]) { all++; if (!out.m[i]) shown++; } if (shown < all * 0.4) back = false; }
        const fp = []; let cut = 0;
        for (let i = 0; i < N * N; i++) {
          const c = wout.m[i]; if (!c) continue;
          if (back && out.m[i]) continue;
          if (!behind && slot === "back" && headish[i]) continue;
          if (!behind && A.face.has(i) && !(slot === "head" && H.lids != null && i < H.lids * N)) { cut++; continue; } // the face always shows: eyes, nose and mouth are never covered
          out.m[i] = c; fp.push(i);
        }
        if (slot === "head") tuckEars(out, A, new Set(fp), PETS[resolve(species)].pal.o, earRuleAt(speciesKey(resolve(species)), A.front, wear.head)); // (flopped ears, a mane, gills and horns stay)
        if (AUDIT) AUDIT.lids = H.lids, AUDIT.items[slot] = { id: wear[slot], behind: back, fp, cut, oob: (wg.oob || 0) - (wg.oobGround || 0) };
      }
    };
    layer(true);
    layer(false);
    // a cape seen from the front: you'd only see its edges, so add the clasp at the collar
    if (wear.back === "cape" && A.front && A.seam.length && !wear.neck) {
      const xs = A.seam.map((q) => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), yOf = (x) => Math.min(...A.seam.filter((q) => q[0] === x).map((q) => q[1]));
      for (const [x, y, c] of [[x0, yOf(x0), "#e2403f"], [x1, yOf(x1), "#e2403f"], [Math.round(A.throat.x) - 1, A.throat.y, "#ffd23f"], [Math.round(A.throat.x), A.throat.y, "#ffd23f"]]) out.set(x, y, c);
    }
    const f = wear.face && WEAR.face[wear.face];
    if (f && !A.sleep && A.eyes.length) {
      const before = AUDIT && out.m.slice();
      f.draw(out, A);
      if (AUDIT) { const fp = []; for (let i = 0; i < N * N; i++) if (out.m[i] !== before[i]) fp.push(i); AUDIT.items.face = { id: wear.face, behind: false, fp, oob: 0 }; }
    }
  }

  // (debug) draw a frame with an outfit on and check every item against the rules
  // a good item never breaks: it stays on the canvas, never covers the eyes or
  // mouth, sits on the part it belongs to, and nothing floats in mid-air.
  function audit(species, pose, wearKey) {
    AUDIT = {};
    let info;
    try { info = compose(resolve(species), { phase: 0, eyes: "open", ...pose }, wearKey); } finally { var rec = AUDIT; AUDIT = null; }
    const issues = [], { out } = info, A = rec.A;
    if (!A) return { issues, out };
    // everything hangs together: no loose pixels, no feet or tail left behind
    const left = new Set(); for (let i = 0; i < N * N; i++) if (out.m[i]) left.add(i);
    let pieces = 0;
    while (left.size) { const q = [left.values().next().value]; left.delete(q[0]); pieces++; for (let n = 0; n < q.length; n++) for (const d of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) if (left.delete(q[n] + d)) q.push(q[n] + d); }
    if (pieces > 1) issues.push(["pet", "in " + pieces + " loose pieces"]);
    const face = rec.face || new Set();
    const at = (i) => [i % N, Math.floor(i / N)];
    const partOf = (i) => {
      const [x, y] = at(i); if (!rec.pet[i]) return null;
      if (face.has(i)) return "face";
      const k = A.partAt(x, y); if (k) return k;
      // an outline pixel belongs to what it outlines (the head wins)
      let best = null; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const kk = A.partAt(x + dx, y + dy); if (kk === "head" || kk === "ears") return kk; best = best || kk; }
      return best || "body";
    };
    const near = (i, test) => { const [x, y] = at(i); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; if (test(yy * N + xx)) return true; } return false; };
    const faceB = face.size ? Math.max(...[...face].map((i) => at(i)[1])) : -1;
    const faceT = face.size ? Math.min(...[...face].map((i) => at(i)[1])) : 99;
    for (const [slot, it] of Object.entries(rec.items || {})) {
      const name = slot + ":" + it.id;
      const vis = it.behind ? it.fp.filter((i) => !rec.pet[i]) : it.fp;
      if (it.oob) issues.push([name, "runs off the edge (" + it.oob + "px)"]);
      if (vis.length < 6) { issues.push([name, "barely visible (" + vis.length + "px)"]); continue; }
      if (slot === "face") continue;
      if (!it.behind) { const c = it.fp.filter((i) => face.has(i)).length; if (c > (rec.lids != null ? face.size * 0.45 : 0)) issues.push([name, "covers the face (" + c + " of " + face.size + "px)"]); } // (on a frog a hat rests on the eye bumps: some brow may go, the eyes may not)
      // every separate piece must be attached to the pet
      const left = new Set(vis);
      while (left.size) {
        const seed = left.values().next().value, comp = [seed]; left.delete(seed);
        for (let k = 0; k < comp.length; k++) { const [x, y] = at(comp[k]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * N + x + dx; if (x + dx >= 0 && x + dx < N && left.has(j)) { left.delete(j); comp.push(j); } } }
        const touches = comp.some((i) => it.behind ? near(i, (j) => rec.pet[j]) : near(i, (j) => rec.pet[j] && !it.fp.includes(j)) || rec.pet[i]);
        if (!touches) issues.push([name, "a piece floats (" + comp.length + "px)"]);
      }
      const on = (i) => partOf(i);
      if (slot === "head") {
        if (!it.fp.some((i) => near(i, (j) => rec.pet[j] && (["head", "ears", "face"].includes(on(j)) || at(j)[1] <= A.headTop + 1)))) issues.push([name, "not on the head"]); // (a capybara's orange counts)
        const low = Math.max(...it.fp.map((i) => at(i)[1]));
        if (it.cut > 3) issues.push([name, "face drawn over it (" + it.cut + "px)"]);
        // facing you: the brim is centred on the head
        if (A.front) { const xs = it.fp.filter((i) => at(i)[1] >= low - 1).map((i) => at(i)[0]), off = (Math.min(...xs) + Math.max(...xs) + 1) / 2 - A.hx; if (Math.abs(off) > 1.5) issues.push([name, "off centre (" + off.toFixed(1) + "px)"]); }
        if (faceT < 99 && low > faceB && !["headphones"].includes(it.id)) issues.push([name, "hangs below the face"]);
      }
      if (slot === "neck") {
        const top = Math.min(...it.fp.map((i) => at(i)[1]));
        if (top <= faceB - 0 && it.fp.some((i) => { const [x, y] = at(i); return y <= faceB && [...face].some((f) => Math.abs(at(f)[0] - x) <= 1 && Math.abs(at(f)[1] - y) <= 1); })) issues.push([name, "touches the mouth"]);
        if (!it.fp.some((i) => near(i, (j) => rec.pet[j]))) issues.push([name, "not on the body"]);
      }
      if (it.id === "wings") {
        // wings rise: most of what shows must be above the body's middle (not out low like arms, or flat like a tail)
        let ys = [], n = 0; for (let i = 0; i < N * N; i++) if (rec.pet[i] && partOf(i) === "body") { ys.push((i / N) | 0); n++; }
        ys.sort((a, b) => a - b); const midY = ys[ys.length >> 1] ?? 16;
        const up = vis.filter((i) => at(i)[1] < midY).length;
        if (up < vis.length * 0.6) issues.push([name, "wings sit low, like arms or a tail"]);
      }
      if (slot === "back" && !it.behind) {
        const h = it.fp.filter((i) => rec.pet[i] && ["head", "face", "ears"].includes(on(i))).length;
        if (h) issues.push([name, "over the head (" + h + "px)"]);
      }
    }
    return { issues, out, A, face, items: rec.items, pet: rec.pet };
  }
  // (debug) a frame coloured by body part, to check the tagging
  function partsView(species, pose) {
    const def = PETS[species] || PETS.cat;
    PART = "body";
    const g = new Grid();
    const p = { ...pose, gait: gaitOf(speciesKey(species)) };
    if (def.custom) p.mode = { run: "walk", bow: "stand", flail: "air" }[p.mode] || p.mode;
    const H = def.custom ? CUSTOM[speciesKey(species)](g, p) : p.mode === "front" ? quadFront(g, p, def.rig) : quad(g, p, def.rig);
    const A = anchorsOf(g, H, p);
    const C = { head: "#ffd23f", ears: "#ff8a2a", body: "#3f6fd8", legs: "#4fb862", tail: "#e2403f", back: "#b07cff" };
    const c = document.createElement("canvas"); c.width = c.height = N;
    const ctx = c.getContext("2d");
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = A.partAt(x, y); if (k) { ctx.fillStyle = C[k]; ctx.fillRect(x, y, 1, 1); } }
    ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.floor(A.neck.x), A.neck.y, 1, 1);
    return c;
  }

  // an item on its own (for the wardrobe), drawn on a stand-in head
  function wearIcon(slot, id, fit = 48, fitH, species = "cat") {
    if (slot === "color") { const src = render(species, { mode: "front", phase: 1, tail: 0, eyes: "happy", wear: "color:" + id }), k = Math.max(1, Math.floor((Math.min(fit, fitH || fit) * 2) / src.width)), cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = src.width * k; g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, cv.width, cv.height); cv.style.width = cv.style.height = Math.min(fit, fitH || fit) + "px"; return cv; }
    const out = new Grid(), g = new Grid();
    const A = { front: true, top: 16, l: 10, r: 21, w: 12, mid: 16, ry: 5, cy: 21, neck: { x: 16, y: 16 }, back: null, backline: [], eyes: [[12, 15], [18, 15]], sleep: false };
    const it = WEAR[slot] && WEAR[slot][id];
    if (it && it.raw) it.draw({ get: () => "#ffffff", set: (x, y, v) => out.set(x, y, { "#2b2135": "#8a7a9c", "#1d1726": "#5a4d70", "#8e84a8": "#e6dff2" }[v] || v) }, A); // (glasses only colour what they sit on, so pretend there is a face)
    else if (it) { const raws = []; if (it.icon) it.icon(g, raws); else it.draw(g, A, raws); const wout = finish(g, { ...WEAR_PAL, ...BODY_PAL }); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = wout.get(x, y); if (v) out.set(x, y, v); } for (const [x, y, col] of raws) if (g.get(x, y)) out.set(x, y, col); }
    else if (slot === "head" && DECOR.includes(id)) drawHat(out, { x: 16, top: 17, front: true }, id, {});
    // crop to the item and scale it up in whole pixels so it fills the tile
    let x0 = N, y0 = N, x1 = -1, y1 = -1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (out.get(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const c = document.createElement("canvas");
    if (x1 < 0) { c.width = c.height = 1; return c; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.max(2, Math.floor(Math.min(fit / bw, (fitH || fit) / bh)));
    c.width = bw * k; c.height = bh * k;
    const ctx = c.getContext("2d");
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = out.get(x, y); if (v) { ctx.fillStyle = v; ctx.fillRect((x - x0) * k, (y - y0) * k, k, k); } }
    return c;
  }


  // ---------------------------------------------------------------- render + cache
  // draw one frame into a grid (render() turns it into a cached canvas; audit() inspects it)
  function compose(species, pose, wearKey) {
    const def = PETS[species] || PETS.cat;
    const pal = { ...def.pal, beakm: def.pal.beak, wing: def.pal.wing || def.pal.fur2, horn: def.pal.horn || "#fff", sock: def.pal.sock || def.pal.fur2, ring: def.pal.ring || def.pal.fur2, dark: def.pal.dark || def.pal.fur2 };
    if (def.pal.scarf) pal.scarf = def.pal.scarf;
    PART = "body";
    const g = new Grid();
    const wearing = wearKey ? parseWear(wearKey) : {};
    const dyed = wearing.color && COATS[wearing.color], galaxy = wearing.color === "galaxy";
    if (wearing.color) { Object.assign(pal, tint(speciesKey(species), pal, wearing.color)); delete wearing.color; }
    const p = { ...pose, gait: gaitOf(speciesKey(species)), bob: pose.mode === "walk" && (pose.phase === 1 || pose.phase === 3) ? -1 : 0, noCollar: !!(wearing.neck || wearing.body), hat: !!wearing.head };
    if (def.custom) p.mode = { run: "walk", bow: "stand", flail: "air" }[p.mode] || p.mode; // (they draw their own air + crouch)
    let H;
    if (def.custom) H = CUSTOM[speciesKey(species)](g, p);
    else H = p.mode === "front" ? quadFront(g, p, def.rig) : quad(g, p, def.rig);
    if (dyed && PLAIN.has(speciesKey(species))) for (let i = 0; i < N * N; i++) if ((g.p[i] === "ears" || g.p[i] === "tail") && (g.m[i] === "fur" || g.m[i] === "fur2")) g.m[i] = "pt";
    // the face first, on a scratch copy, so every item knows exactly where the eyes and mouth are
    const faceOf = (out, pp = p) => {
      if (def.custom) CUSTOM_FACE[speciesKey(species)](out, pp, H, pal);
      else if (H.front) frontFace(out, pp, H, def.rig, pal);
      else quadFace(out, pp, H, def.rig, pal);
    };
    let face = null, eyes = [];
    if (wearKey) {
      const probe = finish(g, pal), before = probe.m.slice();
      EYE_LOG = [];
      faceOf(probe, { ...p, eyes: "surprised" }); // (its tallest look, so outfits don't shift when the expression changes)
      eyes = EYE_LOG; EYE_LOG = null;
      // the features: what the face drew near the eyes (eyes, nose, mouth, cheeks, beak),
      // not the markings further out (stripes, tufts, inner ears)
      face = new Set();
      if (eyes.length) {
        const xs = eyes.map((e) => e[0]), ys = eyes.map((e) => e[1]), two = eyes.length > 1;
        const x0 = Math.min(...xs) - (two ? 2 : 3), x1 = Math.max(...xs) + (two ? 3 : 6), y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + (H.mouthDy || 5);
        for (let i = 0; i < N * N; i++) {
          if (probe.m[i] === before[i]) continue;
          const x = i % N, y = (i / N) | 0;
          if (x >= x0 && x <= x1 && y >= y0 && y <= y1) face.add(i);
        }
      }
    }
    FACE = face; EYE_LOG = eyes;
    if (AUDIT) AUDIT.face = face;
    // a body outfit recolours the torso before shading
    let bodyRaws = null, BA = null;
    if (wearing.body && BODY_WEAR[wearing.body] && fits(species, "body", wearing.body)) {
      bodyRaws = [];
      BA = anchorsOf(g, H, p);
      BA.hasNeck = !!wearing.neck && !(p.mode === "sleep");
      BODY_WEAR[wearing.body].recolor(g, BA, bodyRaws);
      Object.assign(pal, BODY_PAL);
    }
    const out = finish(g, pal);
    if (bodyRaws) for (const [x, y, c] of bodyRaws) out.set(x, y, c);
    EYE_LOG = wearKey ? [] : null;
    const dressed = BA && out.m.slice();
    faceOf(out);
    // fur markings (a tabby's stripes, spots) don't show through clothes: anything the face
    // pass drew on the torso, other than the face itself, goes back to the outfit
    if (BA) for (let i = 0; i < N * N; i++) if (out.m[i] !== dressed[i] && !(face && face.has(i)) && BA.partAt(i % N, (i / N) | 0) === "body") out.m[i] = dressed[i];
    if (dyed) for (let i = 0; i < N * N; i++) if (out.m[i] && MARKS.has(out.m[i].raw || out.m[i]) && !(dressed && out.m[i] === dressed[i])) out.m[i] = dyed[1]; // (stripes, spots and brows)
    if (galaxy) for (let i = 0; i < N * N; i++) if (out.m[i] === pal.fur[1] && starAtPx(i % N, (i / N) | 0)) out.m[i] = i % 2 ? "#ffffff" : "#c9b6ff";
    if (wearKey) { EYE_LOG = eyes; drawWear(out, g, H, p, wearing, species); }
    EYE_LOG = null; FACE = null;
    return { out, g, H, p };
  }
  // ---- colours. Every one is a little design, not a tint: a coat, a second colour for the markings
  // (stripes, patches, ears, wings), a belly, and an outline that belongs to them.
  const COATS = {
    // ranks (these shine)
    bronze: ["#c87d48", "#7a4322", "#f9dcb8", "#3c1d0e"], silver: ["#b7c3d1", "#74839a", "#f6fafd", "#2f3848"], gold: ["#f5bb38", "#c67a14", "#fff4bd", "#5a3206"], platinum: ["#d3e4e8", "#6fb0bd", "#ffffff", "#2f4a55"], diamond: ["#93dcf8", "#4f8fee", "#f4ffff", "#1c3f78"], galaxy: ["#4d2fa3", "#f272c6", "#9be8ff", "#150a38"], aurora: ["#2fc4a2", "#8f5ef2", "#dcffd9", "#0f2b4d"],
    // presents
    midnight: ["#3f4d94", "#f6c860", "#cfd8fa", "#13183a"], strawberry: ["#f78ca2", "#d8344f", "#fff3e6", "#581a2d"], mint: ["#93e3c8", "#6d4433", "#f6fff9", "#23453f"], lavender: ["#bda7f0", "#7a59c6", "#fcf6ff", "#372861"], caramel: ["#e3a557", "#7e4620", "#fff1d1", "#43220d"], ocean: ["#4eabe0", "#1d579a", "#e8fcff", "#103056"],
    sakura: ["#ffc6d6", "#ea6f9c", "#ffffff", "#6a2f4c"], bee: ["#ffcb3c", "#33262c", "#fff6cf", "#2b1d1c"], storm: ["#73879d", "#ffd84f", "#e6eff6", "#1f2935"], peach: ["#ffb391", "#ee6a5a", "#fff5e3", "#65292a"], watermelon: ["#5cbf6a", "#1f7a48", "#ff8b93", "#12402c"], matcha: ["#a7c873", "#5b7e3a", "#fcf7de", "#2c4120"], koi: ["#fbf6f0", "#f2662f", "#ffffff", "#4a2c2a"], candy: ["#ffadd8", "#74cdf7", "#ffffff", "#74397c"], cocoa: ["#8a5a40", "#4c2b20", "#fbe9d6", "#28140e"], cherry: ["#dc3c54", "#6e1231", "#ffe4df", "#390919"], snow: ["#e7f0fc", "#86ace0", "#ffffff", "#4a5f86"], sunset: ["#ff8a5c", "#8a3f9c", "#ffe08a", "#451b4a"],
    grape: ["#9c5fc6", "#4d2471", "#f2dffc", "#2a0e3e"], lemon: ["#fae05a", "#f0982b", "#fffde4", "#66480c"], toxic: ["#a4e83c", "#5b2f91", "#f3ffc4", "#22143f"], rose: ["#dc98a5", "#8f4459", "#fff2ee", "#4b2030"], ink: ["#3b3b46", "#f1eee6", "#d9d5cc", "#101014"], berry: ["#5b6fd6", "#2c2f78", "#e3e9ff", "#161a44"], lava: ["#3a2a30", "#ff6a26", "#ffb545", "#14090b"],
    // badges
    vinyl: ["#35353f", "#dc3a4b", "#f3e8d8", "#0d0d12"], film: ["#a89f93", "#4c4641", "#f6f0e5", "#231f1c"], terminal: ["#1f6b40", "#54ff94", "#c2ffd8", "#04150b"], blueprint: ["#2f67cc", "#e2eeff", "#cfe0ff", "#0b2259"], jade: ["#45b58c", "#c8a24a", "#ecfcf2", "#0e3c33"], ember: ["#ea6a30", "#4c1a1a", "#ffd680", "#2a0c0e"], rosegold: ["#eea696", "#b6604f", "#fff4ec", "#592a2d"],
  };
  const SHINY = new Set(["bronze", "silver", "gold", "platinum", "diamond", "galaxy", "aurora", "rosegold"]);
  const hexOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = hexOf(a), q = hexOf(b); return "#" + p.map((v, k) => Math.round(v + (q[k] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const shades = (c, o) => [mix(c, "#fffbe8", 0.36), c, mix(c, o, 0.3)]; // (warm light, and shade that leans to the outline)
  function coatOf(id) { const C = COATS[id]; return C ? { main: shades(C[0], C[3]), alt: shades(C[1], C[3]), belly: C[2], o: C[3] } : null; }
  const palCache = new Map();
  // pets without markings of their own get them on the ears and tail
  const PLAIN = new Set(["blackcat", "shiba", "corgi", "bunny", "hamster", "bear", "koala", "pig", "capybara", "cat"]);
  function tint(species, pal, color) {
    const C = COATS[color]; if (!C) return pal;
    const key = species + "|" + color; let P = palCache.get(key); if (P) return P;
    const [main, alt, belly, o] = C, own = PETS[species].pal; P = { ...pal };
    if (PETS[species].vec) { P.S = mix(main, o, 0.34); P.H = main; P.W = mix(main, "#ffffff", 0.6); palCache.set(key, P); return P; }
    const M = shades(main, o), A = shades(alt, o), as = (k, c) => { P[k] = Array.isArray(pal[k]) ? shades(c, o) : c; }, L = (k) => lum(own[k][1]);
    P.o = o; P.fur = M; P.pt = A;
    P.fur2 = Math.abs(L("fur") - L("fur2")) > 0.3 ? A : shades(mix(main, o, 0.13), o);
    if (own.belly) P.belly = Math.abs(L("fur") - L("belly")) < 0.09 ? shades(mix(main, belly, 0.5), o) : [mix(belly, "#ffffff", 0.5), belly, mix(belly, main, 0.4)];
    for (const k of ["wing", "sock", "ring", "dark"]) if (pal[k]) { if (own[k]) as(k, alt); else P[k] = P.fur2; }
    for (const [k, c] of [["gill", alt], ["face", alt], ["paw", alt], ["mane1", alt], ["mane2", mix(alt, main, 0.5)], ["mane3", mix(alt, belly, 0.55)], ["disc", belly], ["snout", mix(main, alt, 0.35)], ["lid", main]]) if (own[k]) as(k, c);
    palCache.set(key, P); return P;
  }
  // a band of light passing over the shiny ones (step 1 to 9), and stars in the galaxy
  const GLINT = 9;
  function glint(ctx, size, n) {
    const w = size / 32; ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = "rgba(255,255,255,.62)";
    for (let y = 0; y < size; y++) { const x = Math.round((n / GLINT) * size * 1.6 - y * 0.6); ctx.fillRect(x, y, 3 * w, 1); ctx.fillRect(x - 3 * w, y, w, 1); }
    ctx.globalCompositeOperation = "source-over";
  }
  const starAtPx = (x, y) => ((x * 73 + y * 151 + ((x * y) % 11) * 37) % 23) === 0;
  const MARKS = new Set(["#c4641b", "#4b9a33", "#a8445e", "#c9a77c", "#e8c49a", "#c79ab0"]); // (markings painted on by hand)
  const cache = new Map();
  function render(species, pose) {
    if (PETS[species] && PETS[species].vec) return vecRender(species, pose);
    if (pose.flip && pose.mode === "front") return unflip(render(species, { ...pose, flip: false }));
    const wearKey = pose.wear || (pose.hat ? "head:" + pose.hat : "");
    const sided = !!wearKey && pose.flip && SIDED.test(wearKey);
    const key = species + "|" + pose.mode + "|" + pose.phase + "|" + (pose.tail ? 1 : 0) + "|" + pose.eyes + "|" + wearKey + (sided ? "|f" : "");
    let c = cache.get(key);
    if (c) return c;
    const { out } = compose(species, sided ? pose : { ...pose, flip: false }, wearKey);
    c = toCanvas(out);
    if (cache.size > 1500) for (const k of [...cache.keys()].slice(0, 500)) cache.delete(k); // (weeks of running, many outfits: let the oldest go)
    cache.set(key, c);
    return c;
  }
  function toCanvas(out) {
    const c = document.createElement("canvas");
    c.width = N; c.height = N;
    const ctx = c.getContext("2d");
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let col = out.get(x, y);
        if (col && typeof col === "object") col = col.raw;
        if (col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
      }
    return c;
  }
  const speciesKey = (s) => (PETS[s] ? s : "cat");

  // ---------------------------------------------------------------- live controller
  // mode: stand | walk | sit | sleep   eyes: open | happy | love | focus | surprised | closed
  function create(container, species) {
    const canvas = document.createElement("canvas");
    canvas.width = N; canvas.height = N;
    canvas.className = "pixel-pet";
    container.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const st = { species: resolve(species), mode: "stand", eyes: "open", hat: "", wear: "", flip: false };
    let sheen = 0, nextSheen = Date.now() + 1200 + Math.random() * 2500, frame = 0, lastKey = "", nextBlink = Date.now() + 2500, blinkUntil = 0;
    const draw = () => {
      const now = Date.now();
      frame++;
      if (now > nextBlink) { blinkUntil = now + 140; nextBlink = now + 2500 + Math.random() * 4000; }
      const moving = st.mode === "walk" || st.mode === "run" || st.mode === "flail"; // (flail: legs kicking in the air)
      const phase = st.phase != null ? st.phase : moving ? (st.mode === "flail" ? Math.floor(frame / 2) % 4 : frame % (canvas.width > N ? 8 : 4)) : 1; // (legs paddle in the air, not buzz)
      const tail = moving ? Math.floor(now / 260) % 2 : Math.floor(now / 700) % 2; // (hair, scarves and tails sway; any faster and they flicker)
      let eyes = st.eyes;
      if (eyes === "open" && now < blinkUntil) eyes = "blink";
      const pose = { mode: st.mode, phase, tail, eyes, hat: st.hat, wear: st.wear, flip: st.flip };
      const shiny = SHINY.has((/color:(\w+)/.exec(st.wear || "") || [])[1]) && !window.__petSaver;
      if (!shiny) sheen = 0; else if (sheen) sheen = sheen >= GLINT ? 0 : sheen + 1; else if (now > nextSheen) { sheen = 1; nextSheen = now + 6000 + Math.random() * 5000; }
      const key = JSON.stringify(pose) + st.species + sheen;
      if (key !== lastKey) {
        lastKey = key;
        const f = render(st.species, pose);
        if (canvas.width !== f.width) { canvas.width = canvas.height = f.width; } // (64 for the people, 32 for the animals)
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(f, 0, 0);
        if (sheen) glint(ctx, canvas.width, sheen);
      }
    };
    draw();
    // a gallop needs quicker frames than a walk; standing around only redraws when something changes
    let timer = null;
    // standing around: a slow redraw (blinks, tail sway), slower still on battery
    const loop = () => { draw(); timer = setTimeout(loop, sheen ? 60 : st.mode === "run" ? (canvas.width > N ? 48 : 70) : st.mode === "walk" ? (canvas.width > N ? 85 : 125) : window.__petSaver ? 600 : 250); };
    timer = setTimeout(loop, 125);
    return {
      canvas,
      set(next) { Object.assign(st, next); if (next.species) st.species = resolve(next.species); draw(); },
      get state() { return { ...st }; },
      destroy() { clearTimeout(timer); canvas.remove(); },
    };
  }

  // ---------------------------------------------------------------- tiny pixel icons for particles
  const ICONS = {
    heart: [".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."],
    z: ["wwwww", "...w.", "..w..", ".w...", "wwwww"],
    note: ["..ww", "..w.w", "..w..", "www..", "www.."],
    bang: ["w", "w", "w", ".", "w"],
    spark: ["..y..", "..y..", "yyyyy", "..y..", "..y.."],
    dust: [".ss.", "sYYs", ".ss."],
    leaf: ["..oo", ".ooO", "oOo.", "t..."],
    leaf2: ["..rr", ".rrR", "rRr.", "t..."],
    snow: [".c.c.", "c.w.c", ".www.", "c.w.c", ".c.c."],
    petal: [".p.", "pPp", ".p."],
    pumpkin: [".g.", "oOo", "ooo"],
    maple: ["..r..", "r.r.r", "rrrrr", ".rrr.", "..R.."],
    gift: ["y.y.y", ".yyy.", "rrYrr", "rrYrr", "rrYrr"],
    smoke: [".ss..", "sssss", ".ssss", "..ss."],
    star: ["..y..", ".yyy.", "yyyyy", ".yyy.", ".y.y."],
    // menu icons: "k" pixels take the ink colour you pass in
    gear: ["..k..", ".kkk.", "kk.kk", ".kkk.", "..k.."],
    clock: [".kkk.", "k.k.k", "k.kkk", "k...k", ".kkk."],
    paw: ["k.k.k", ".....", ".kkk.", "kkkkk", ".kkk."],
    x: ["k...k", ".k.k.", "..k..", ".k.k.", "k...k"],
    stop: ["kkkkk", "kkkkk", "kkkkk", "kkkkk", "kkkkk"],
    chart: ["....k", "..k.k", "..k.k", "k.k.k", "kkkkk"],
    folder: ["kk...", "kkkkk", "k...k", "k...k", "kkkkk"],
    friend: ["kk.kk", "kk.kk", ".....", "kk.kk", "kk.kk"],
  };
  // 12px UI icons (menus, buttons, file chips): one colour, drawn in the ink colour
  Object.assign(ICONS, {
    "g-hockey": ["............", "...kkkkkk...", "..kkkkkkkk..", ".kkk....kkk.", ".kk..kk..kk.", ".kk.kkkk.kk.", ".kk.kkkk.kk.", ".kk..kk..kk.", ".kkk....kkk.", "..kkkkkkkk..", "...kkkkkk...", "............"],
    "g-golf": ["....k.......", "....kkkk....", "....kkkkkk..", "....kkkkkkk.", "....kkkkk...", "....kk......", "....k.......", "....k....kk.", "....k....kk.", "..kkkkkk....", ".kkkkkkkk...", "..kkkkkk...."],
    "g-dots": ["kk........kk", "kkkkkkkkkkkk", ".k........k.", ".k........k.", ".k........k.", ".k........k.", ".k........k.", ".k........k.", ".k........k.", ".k..........", "kk........kk", "kk........kk"],
  });
  Object.assign(ICONS, {"m-game": ["............", "............", ".kkkkkkkkkk.", "kkkkkkkkkkkk", "kk.kkkkkk.kk", "k...kkkk.k.k", "kk.kkkkkk.kk", "kkkkkkkkkkkk", "kkkk....kkkk", "kkk......kkk", ".k........k.", "............"], "g-o": ["............", "...kkkkkk...", "..kkkkkkkk..", ".kkk....kkk.", ".kk......kk.", ".kk......kk.", ".kk......kk.", ".kk......kk.", ".kkk....kkk.", "..kkkkkkkk..", "...kkkkkk...", "............"], "g-ttt": ["...k....k...", "...k....k...", "...k....k...", "kkkkkkkkkkkk", "...k....k...", "...k....k...", "...k....k...", "...k....k...", "kkkkkkkkkkkk", "...k....k...", "...k....k...", "...k....k..."], "g-four": [".kkk....kkk.", "kkkkk..kkkkk", "kkkkk..kkkkk", "kkkkk..kkkkk", ".kkk....kkk.", "............", "............", ".kkk....kkk.", "kkkkk..k...k", "kkkkk..k...k", "kkkkk..k...k", ".kkk....kkk."], "g-pairs": ["............", "kkkkk.......", "k...k.......", "k...k..kkkkk", "k.k.k..k...k", "k...k..k...k", "k...k..k.k.k", "kkkkk..k...k", ".......k...k", ".......kkkkk", "............", "............"], }); // games
  Object.assign(ICONS, {"m-clock": ["...kkkkkk...", ".kkkkkkkkkk.", "kkkkk..kkkkk", "kkkkk..kkkkk", "kkkkk..kkkkk", "kkkkk....kkk", "kkkkk....kkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", ".kkkkkkkkkk.", ".kkkkkkkkkk.", "...kkkkkk..."], "m-paw": ["............", "...kk..kk...", "...kk..kk...", "kk........kk", "kk..kkkk..kk", "...kkkkkk...", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "...kkkkkk...", "............", "............"], "m-house": [".....kk.....", "....kkkk....", "...kkkkkk...", "..kkkkkkkk..", ".kkkkkkkkkk.", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "..kkkkkkkk..", "..kkk..kkk..", "..kkk..kkk..", "..kkk..kkk..", "..kkk..kkk.."], "m-hat": ["............", "....kkkk....", "...kkkkkk...", "...kkkkkk...", "...kkkkkk...", "...kkkkkk...", "...kkkkkk...", ".kkkkkkkkkk.", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "............", "............"], "m-eye": ["............", "............", "............", "...kkkkkk...", ".kkkkkkkkkk.", "kkkkk..kkkkk", "kkkkk..kkkkk", ".kkkkkkkkkk.", "...kkkkkk...", "............", "............", "............"], "m-gear": ["....kkkk....", "....kkkk....", "..kkkkkkkk..", "..kkkkkkkk..", "kkkkk..kkkkk", "kkkkk..kkkkk", "kkkkk..kkkkk", "kkkkk..kkkkk", "..kkkkkkkk..", "..kkkkkkkk..", "....kkkk....", "....kkkk...."], "m-chart": ["............", "........kk..", "........kk..", ".....kk.kk..", ".....kk.kk..", "..kk.kk.kk..", "..kk.kk.kk..", "..kk.kk.kk..", "..kk.kk.kk..", "..kk.kk.kk..", "kkkkkkkkkkkk", "............"], "m-star": [".....kk.....", ".....kk.....", "....kkkk....", "kkkkkkkkkkkk", ".kkkkkkkkkk.", "..kkkkkkkk..", "...kkkkkk...", "..kkkkkkkk..", "..kkk..kkk..", ".kk......kk.", "............", "............"], "m-stop": ["............", "............", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "..kkkkkkkk..", "............", "............"], "m-folder": ["............", "kkkkk.......", "kkkkkk......", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "............", "............"], "m-x": ["............", ".kk......kk.", "..kk....kk..", "...kk..kk...", "....kkkk....", ".....kk.....", "....kkkk....", "...kk..kk...", "..kk....kk..", ".kk......kk.", "............", "............"], "m-check": ["............", "..........kk", ".........kk.", "........kk..", "kk.....kk...", ".kk...kk....", "..kk.kk.....", "...kkk......", "....k.......", "............", "............", "............"], "m-flame": [".....k......", ".....kk.....", "....kkk..k..", "....kkkk.kk.", "...kkkkkkkk.", "..kkkkkkkkk.", "..kkkk..kkk.", "..kkk....kk.", "..kkk....kk.", "...kk....k..", "....kkkkk...", "............"], "f-audio": ["............", "............", "......k.....", "..k...k.....", "..k.k.k.k...", "k.k.k.k.k.k.", "k.k.k.k.k.k.", "..k.k.k.k...", "..k...k.....", "......k.....", "............", "............"], "f-video": ["............", "kkkkkkkkkkkk", "k.k.k.k.k.kk", "kkkkkkkkkkkk", "k..........k", "k..........k", "k..........k", "k..........k", "kkkkkkkkkkkk", "k.k.k.k.k.kk", "kkkkkkkkkkkk", "............"], "f-image": ["............", "kkkkkkkkkkkk", "k..........k", "k.......kk.k", "k.......kk.k", "k...k......k", "k..kkk.....k", "k.kkkkk..k.k", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "............", "............"]});
  const ICON_COL = { s: "#c9c4d6", Y: "#fff6d8", r: "#ff4d79", w: "#ffffff", y: "#ffd23f", o: "#ff8a2a", O: "#d9661a", t: "#8a5a2a", c: "#bfe6ff", p: "#ffb3d1", P: "#ff7fb0", g: "#4fb862", R: "#b02a33" };
  function icon(name, scale = 3, ink = "#241c2e") {
    const rows = ICONS[name] || ICONS.spark;
    const col = (ch) => (ch === "k" ? ink : ICON_COL[ch]);
    const c = document.createElement("canvas");
    const w = Math.max(...rows.map((r) => r.length));
    c.width = w; c.height = rows.length;
    const ctx = c.getContext("2d");
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col(ch)) { ctx.fillStyle = col(ch); ctx.fillRect(x, y, 1, 1); } }));
    c.className = "pixel-icon";
    c.style.width = w * scale + "px";
    c.style.height = rows.length * scale + "px";
    return c;
  }

  // a puff of pixel smoke (7 frames), used when pets appear / disappear
  let poofCache = null;
  function poofFrames() {
    if (poofCache) return poofCache;
    poofCache = (() => {
  const frames = [];
  const puffs = [[0, 0], [1, 0.6], [2, 1.4], [3, 2.2], [4, 3], [5, 3.7], [6, 4.5]];
  const blobs = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * Math.PI * 2 + 0.4, s: 0.8 + ((i * 37) % 5) / 10 }));
  for (const [f, k] of puffs) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    const fill = new Set();
    const put = (cx, cy, r) => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r && x >= 0 && y >= 0 && x < 32 && y < 32) fill.add(y * 32 + x);
    };
    const spread = 4 + k * 2.6;                          // the cloud grows outward…
    const size = f < 3 ? 4 + f * 1.8 : Math.max(0, 8 - (f - 3) * 2.1); // …puffs up, then thins out
    if (f < 3) put(16, 17, 7 + f * 3.4);
    for (const b of blobs) put(16 + Math.cos(b.a) * spread, 17 + Math.sin(b.a) * spread * 0.85, size * b.s);
    for (let i = 0; i < 1024; i++) {
      if (!fill.has(i)) continue;
      const x = i % 32, y = (i / 32) | 0;
      const edge = !fill.has(i - 32) || !fill.has(i + 32) || !fill.has(i - 1) || !fill.has(i + 1);
      g.fillStyle = edge ? "#3b3248" : !fill.has(i - 64) ? "#ffffff" : fill.has(i + 64) ? "#ece6f2" : "#c9bfd6";
      g.fillRect(x, y, 1, 1);
    }
    frames.push(c);
  }
  return frames;
})();
    return poofCache;
  }

  const ALIASES = { kitty: "cat", sprout: "cat", pup: "shiba" };
  function resolve(id) { return PETS[id] ? id : ALIASES[id] || "cat"; }

  window.PETS = PETS;
  window.resolvePet = resolve;
  window.PixelPet = { coat: coatOf, SHINY, create, render, audit, toCanvas, icon, hatIcon, badge, BADGES, wearIcon, WEAR, DECOR, fits, BODY, partsView, resolve, poofFrames, HATS, gait: (s) => gaitOf(speciesKey(resolve(s))), flight: flightOf };
})();
