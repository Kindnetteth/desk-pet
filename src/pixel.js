// Pixel-art pets. Each pet is a little "rig" of shapes drawn into a 32×32
// grid; the engine adds the outline + shading automatically, then the face.
// Poses: stand, walk (4-frame cycle), sit, sleep (curled up). Eyes: open,
// blink, happy, love, focus, surprised, closed. Frames are cached, so a pet
// costs almost nothing to animate.

(function () {
  const N = 32;

  // ---------------------------------------------------------------- grid + shapes
  class Grid {
    constructor() { this.m = new Array(N * N).fill(null); }
    get(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? null : this.m[y * N + x]; }
    set(x, y, v) { if (x >= 0 && y >= 0 && x < N && y < N) this.m[y * N + x] = v; }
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

  // outline + top-light/bottom-shadow shading
  function finish(g, pal) {
    const out = new Grid();
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const m = g.get(x, y);
        if (m) {
          if (typeof m === "object") { out.set(x, y, m.raw); continue; }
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
  }

  // ---------------------------------------------------------------- four-legged rig (cats, dogs, fox, dragon)
  // Stand pose: body centred (14, 22.5), head centred (23, 16.5), facing right.
  // a leg as an angled stick (for running, jumping, dangling): from hip/shoulder to paw
  function stick(g, x1, y1, x2, y2, w, mat, paw) {
    capsule(g, x1, y1, x2, y2, w / 2, mat);
    if (paw) rect(g, Math.round(x2 - w / 2), Math.round(y2 - 0.5), w, 1, paw);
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
    return H;
  }

  // ---------------------------------------------------------------- front-facing ("looking at you") pose
  // Sitting, facing the viewer. Head centred at (16, 13).
  function quadFront(g, p, o) {
    const f = o.front || {};
    const sway = p.tail ? 1 : 0;
    (f.tail || ((g) => { capsule(g, 21, 29.5, 25.5, 27.5, 1.1, "fur"); capsule(g, 25.5, 27.5, 26.5 + sway, 22, 1.1, "fur"); }))(g, sway);
    f.back && f.back(g, sway);
    ellipse(g, 10.5, 28.8, 3.2, 2.6, "fur2");
    ellipse(g, 21.5, 28.8, 3.2, 2.6, "fur2");
    ellipse(g, 16, 24.5, 6.4, 6.2, "fur");
    if (o.belly) ellipse(g, 16, 25.5, 3, 4.2, "belly");
    rect(g, 12, 27, 3, 5, o.frontLeg || "fur"); rect(g, 17, 27, 3, 5, o.frontLeg || "fur");
    if (o.paw) { rect(g, 12, 31, 3, 1, o.paw); rect(g, 17, 31, 3, 1, o.paw); }
    if (o.legNear === "sock") { rect(g, 12, 28, 3, 4, "sock"); rect(g, 17, 28, 3, 4, "sock"); }
    (f.ears || ((g) => {
      poly(g, [[9.5, 11], [10.5, 3.5], [15, 7.5]], "fur");
      poly(g, [[22.5, 11], [21.5, 3.5], [17, 7.5]], "fur");
    }))(g);
    ellipse(g, 16, 13, o.frontHeadRx || 6.6, 5.4, o.headMat || "fur");
    (f.muzzle || ((g) => ellipse(g, 16, 16.3, 2.7, 1.8, "belly")))(g);
    f.top && f.top(g);
    return { x: 16, y: 13, front: true, top: 7.6 };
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
  const GAITS = {
    cat: "bound", blackcat: "bound", fox: "bound", redpanda: "bound", dragon: "bound",
    shiba: "dog", corgi: "scurry", hamster: "scurry", raccoon: "scurry", axolotl: "scurry",
    bear: "lumber", panda: "lumber", koala: "lumber", capybara: "lumber", pig: "lumber", sheep: "lumber",
    unicorn: "prance", bunny: "hop", frog: "hop", penguin: "waddle", duck: "waddle",
    ghost: "float", owl: "float", slime: "bounce", robot: "march",
  };
  const gaitOf = (species) => GAITS[species] || "bound";
  // how each one flies when you throw it:
  //   pose: which pose it holds in the air ("air" = its leap / wings-out shape, "front" = startled, facing you)
  //   tilt: follows the arc nose-first, up to this many degrees (leapers)
  //   wobble: flails side to side by this many degrees instead (round, stubby, floaty things)
  const FLIGHT = {
    bound: { pose: "air", tilt: 25 }, dog: { pose: "air", tilt: 25 }, prance: { pose: "air", tilt: 20 },
    scurry: { pose: "flail", wobble: 8 }, lumber: { pose: "flail", wobble: 7 },
    waddle: { pose: "air", wobble: 7 }, float: { pose: "air", wobble: 4 }, bounce: { pose: "air" }, march: { pose: "air", wobble: 5 },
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
          marks(g) { for (let x = 12; x <= 19; x++) px(g, x, 19, "#e2403f"); px(g, 15, 20, "#ffd23f"); px(g, 16, 20, "#ffd23f"); },
        },
        marks(g, H, p) {
          // red collar
          if (p.mode !== "sleep") { const y = Math.floor(H.y + 4.2); for (let x = Math.floor(H.x - 4); x <= H.x - 1; x++) px(g, x, y, "#e2403f"); px(g, H.x - 2, y + 1, "#ffd23f"); }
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
        marks(g, H) {
          // the iconic orange on its head
          const x = Math.floor(H.x - 1), y = Math.floor(H.y - 6);
          for (const [dx, dy, c] of [[0, 0, "#ffa22a"], [1, 0, "#ffb84a"], [2, 0, "#ffa22a"], [0, 1, "#f08a1a"], [1, 1, "#ffa22a"], [2, 1, "#f08a1a"], [1, -1, "#5aa83a"], [-1, 0, "#2e1e10"], [3, 0, "#2e1e10"], [-1, 1, "#2e1e10"], [3, 1, "#2e1e10"], [0, -1, "#2e1e10"], [2, -1, "#2e1e10"]]) px(g, x + dx, y + dy, c);
        },
        nose: false,
        front: {
          tail: () => {},
          ears: (g) => { ellipse(g, 10.5, 9, 1.5, 1.5, "fur2"); ellipse(g, 21.5, 9, 1.5, 1.5, "fur2"); },
          muzzle: (g) => ellipse(g, 16, 16.6, 3.6, 2.6, "fur2"),
          marks(g) {
            for (const [x, y, c] of [[15, 6, "#ffa22a"], [16, 6, "#ffb84a"], [17, 6, "#ffa22a"], [15, 7, "#f08a1a"], [16, 7, "#ffa22a"], [17, 7, "#f08a1a"], [16, 5, "#5aa83a"], [14, 6, "#2e1e10"], [18, 6, "#2e1e10"], [15, 5, "#2e1e10"], [17, 5, "#2e1e10"]]) px(g, x, y, c);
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
          if (mode === "sleep") { for (const x of [8, 12, 16, 20]) ellipse(g, x, 23, 2.4, 2.2, "fur"); return; }
          for (const [x, dy] of [[8, -3.5], [12, -4.6], [16, -4.6], [19.5, -3], [6.5, 0], [21, 0.5]]) ellipse(g, x, y + dy, 2.6, 2.4, "fur");
        },
        top(g, H, p) { if (p.mode !== "sleep") { ellipse(g, H.x - 1, H.y - 4.2, 2.6, 2, "fur"); ellipse(g, H.x + 1.4, H.y - 4.6, 2, 1.8, "fur"); } },
        muzzle: (g, hx, hy) => ellipse(g, hx + 2.6, hy + 1.6, 2.2, 1.8, "face"),
        nose: false,
        front: {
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
          const s = p.tail ? 1 : 0;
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
          for (const [dx, dy, ex, ey] of [[-3, -2, -6, -5], [-3, 0, -7, -1], [-3, 2, -6.5, 3.4]]) capsule(g, hx + dx, hy + dy, hx + ex, hy + ey, 0.9, "gill");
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
        ears(g, hx, hy) {
          poly(g, [[hx - 3.4, hy - 2], [hx - 2.6, hy - 6.5], [hx - 0.6, hy - 3.6]], "fur2");
          capsule(g, hx + 1, hy - 4, hx + 3, hy - 10, 0.8, "horn");
          for (const [i, m] of [[0, "mane1"], [1, "mane2"], [2, "mane3"]]) capsule(g, hx - 3.6 - i * 0.6, hy - 3 + i * 2.6, hx - 6 - i * 0.6, hy - 1 + i * 2.6, 1.2, m);
        },
        tail(g, p, mode, bob) {
          const s = p.tail ? 1 : 0;
          if (mode === "sleep") { capsule(g, 6, 28, 2, 30, 1.2, "mane1"); capsule(g, 6, 29.5, 2, 31, 1, "mane3"); return; }
          if (mode === "sit") { capsule(g, 9, 29, 3, 28 - s, 1.2, "mane1"); capsule(g, 9, 30.5, 3, 30.5, 1.1, "mane2"); return; }
          capsule(g, 6.5, 20 + bob, 3, 22 + bob + s, 1.2, "mane1"); capsule(g, 6, 21.5 + bob, 3, 25 + bob + s, 1.2, "mane2"); capsule(g, 6, 23 + bob, 4, 27 + bob, 1.1, "mane3");
        },
        muzzle: (g, hx, hy) => ellipse(g, hx + 3.6, hy + 1.6, 2.4, 2, "fur"),
        marks(g, H) { px(g, H.x + 2.2, H.y - 8.8, "#fff4c2"); px(g, H.x + 1.6, H.y - 6.6, "#fff4c2"); },
        front: {
          tail: (g, s) => { capsule(g, 21, 29, 26, 26 - s, 1.2, "mane1"); capsule(g, 21, 30.5, 27, 29, 1.1, "mane3"); },
          ears: (g) => { poly(g, [[9.5, 10.5], [10, 5], [14, 8]], "fur"); poly(g, [[22.5, 10.5], [22, 5], [18, 8]], "fur"); capsule(g, 16, 8, 16, 1.5, 0.9, "horn"); },
          top: (g) => { ellipse(g, 13.5, 8, 2.4, 1.6, "mane1"); ellipse(g, 17, 7.6, 2, 1.5, "mane2"); ellipse(g, 9.4, 12.5, 1.4, 2.6, "mane3"); },
          muzzle: (g) => ellipse(g, 16, 16.4, 2.8, 1.9, "belly"),
          marks(g) { px(g, 16, 3, "#fff4c2"); px(g, 16, 5, "#fff4c2"); },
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
  };

  // ---------------------------------------------------------------- custom rigs
  function bunny(g, p) {
    if (p.mode === "front") {
      ellipse(g, 21, 29, 2.4, 2.2, "belly");
      ellipse(g, 11.5, 30.2, 3, 1.8, "fur2"); ellipse(g, 20.5, 30.2, 3, 1.8, "fur2");
      ellipse(g, 16, 25, 6.4, 6, "fur");
      ellipse(g, 16, 26, 3.4, 4, "belly");
      const f = p.tail ? 0.6 : 0;
      capsule(g, 13.5, 10, 12.5 - f, 1.5, 1.5, "fur2"); capsule(g, 18.5, 10, 19.5 + f, 1.5, 1.5, "fur");
      ellipse(g, 16, 14.5, 6, 5.2, "fur");
      return { x: 16, y: 14.5, front: true, top: 9.3 };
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
      capsule(g, H.x - 1.5, H.y - 2.5, H.x - 8, H.y - 5, 1.4, "fur2"); capsule(g, H.x, H.y - 3, H.x - 6.5, H.y - 6.8, 1.5, "fur");
      ellipse(g, H.x, H.y, 4.8, 4.3, "fur");
      H.top = H.y - 4.3; return H;
    }
    const hop = p.mode === "walk" ? [0, -3, -4, -1][p.phase] : 0;
    let H;
    if (p.mode === "sleep") {
      H = { x: 22, y: 26.5 };
      ellipse(g, 7.5, 27, 2.4, 2.2, "belly");
      ellipse(g, 15, 27.5, 8.5, 4.2, "fur");
      capsule(g, H.x - 2, H.y - 2, H.x - 8, H.y - 3.5, 1.4, "fur2");
      ellipse(g, H.x, H.y, 4.6, 4, "fur");
    } else {
      const sit = p.mode === "sit" || p.mode === "stand";
      const y = hop;
      ellipse(g, 7, 22 + y + (sit ? 1 : 0), 2.5, 2.4, "belly");
      // back foot
      const stretch = p.mode === "walk" && (p.phase === 1 || p.phase === 2);
      if (stretch) capsule(g, 11, 26 + y, 6, 29 + y, 1.3, "fur2");
      else rect(g, 8, 30 + Math.min(0, y), 7, 2, "fur2");
      ellipse(g, 13, 24 + y, 7, 5.4, "fur");
      ellipse(g, 10.5, 27 + y, 4, 3, "fur");
      rect(g, 17, 27 + y, 2, 5 - Math.max(0, -y) + (y < 0 ? 0 : 0), "fur");
      H = { x: 20, y: 18 + y };
      // ears
      const flop = p.tail ? 0.6 : 0;
      capsule(g, H.x - 1.5, H.y - 3, H.x - 3.5 - flop, H.y - 11, 1.4, "fur2");
      capsule(g, H.x + 0.5, H.y - 3, H.x + 0.4 + flop, H.y - 11.5, 1.5, "fur");
      ellipse(g, H.x, H.y, 4.8, 4.3, "fur");
    }
    H.top = H.y - (p.mode === "sleep" ? 4 : 4.3);
    return H;
  }
  function bunnyFace(g, p, H, pal) {
    if (H.front) {
      for (const y of [3, 4, 5, 6]) { px(g, 12.6, y, pal.pink); px(g, 19.4, y, pal.pink); }
      eyes(g, 12, 13, p.eyes, pal); eyes(g, 18, 13, p.eyes, pal);
      px(g, 15, 16, pal.nose); px(g, 16, 16, pal.nose);
      px(g, 11, 16, pal.blush); px(g, 20, 16, pal.blush);
      return;
    }
    const sleeping = p.mode === "sleep";
    if (!sleeping) { px(g, H.x + 0.4, H.y - 10, pal.pink); px(g, H.x + 0.4, H.y - 9, pal.pink); px(g, H.x + 0.4, H.y - 8, pal.pink); }
    eyes(g, H.x + 1, H.y - 1.5 + (sleeping ? 0.5 : 0), sleeping ? "closed" : p.eyes, pal);
    px(g, H.x + 4.4, H.y + 0.6, pal.nose);
    if (!sleeping) px(g, H.x + 1.6, H.y + 1.6, pal.blush);
  }

  function penguin(g, p) {
    if (p.mode === "front") {
      rect(g, 11, 31, 4, 1, "beakm"); rect(g, 17, 31, 4, 1, "beakm");
      ellipse(g, 8.6, 22.5, 1.9, 5.2, "fur2"); ellipse(g, 23.4, 22.5, 1.9, 5.2, "fur2");
      ellipse(g, 16, 21, 7.2, 9.8, "fur");
      ellipse(g, 16, 24, 4.8, 7, "belly");
      ellipse(g, 13.2, 14.5, 2.6, 2.6, "belly"); ellipse(g, 18.8, 14.5, 2.6, 2.6, "belly");
      rect(g, 9, 19, 14, 2, "scarf");
      capsule(g, 20, 21, 21, 26 + (p.tail ? 1 : 0), 1.1, "scarf");
      return { x: 16, y: 14, front: true, top: 11.2 };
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
    // scarf tail (behind)
    capsule(g, 10.5, 20 + y, 9, 25 + y + (p.tail ? 1 : 0), 1.1, "scarf");
    ellipse(g, 16, 21 + y + (crouch ? 1 : 0), crouch ? 7.2 : 6.6, crouch ? 8.4 : 9.6, "fur");
    ellipse(g, 18.6, 23.5 + y, 4, crouch ? 5.8 : 6.8, "belly");
    ellipse(g, 19.4, 14.5 + y + (sleep ? 1 : 0), 2.6, 2.4, "belly");
    // flipper
    const fl = p.mode === "walk" ? (p.phase % 2 ? 1 : -1) : 0;
    if (air) capsule(g, 14, 20 + y, 8, 14 + y, 1.7, "fur2"); // near flipper up and out
    else ellipse(g, 13.5 + fl * 0.4, 22.5 + y, 1.8, 5, "fur2");
    // beak
    poly(g, [[22, 14.2 + y + (sleep ? 2 : 0)], [26.2, 15.6 + y + (sleep ? 2.2 : 0)], [22, 17.2 + y + (sleep ? 2 : 0)]], "beakm");
    // scarf band
    rect(g, 10, 19 + y, 12, 2, "scarf");
    H.top = 11.4 + y;
    return H;
  }
  function penguinFace(g, p, H, pal) {
    if (H.front) {
      eyes(g, 12, 13, p.eyes, pal); eyes(g, 18, 13, p.eyes, pal);
      px(g, 15, 16, pal.beak); px(g, 16, 16, pal.beak); px(g, 15, 17, "#e08a1e"); px(g, 16, 17, "#e08a1e");
      px(g, 11, 16, "#ffb3c1"); px(g, 20, 16, "#ffb3c1");
      for (const x of [11, 15, 19]) px(g, x, 19, "#ffffff");
      return;
    }
    const sleeping = p.mode === "sleep";
    eyes(g, H.x + 1, H.y - 1, sleeping ? "closed" : p.eyes, pal);
    const y = Math.floor(H.y + (sleeping ? 4 : 5));
    px(g, 12, y, "#ffffff"); px(g, 16, y, "#ffffff"); px(g, 20, y, "#ffffff");
    px(g, H.x + 1.6, H.y + 1.4, "#ffb3c1");
  }

  function frog(g, p) {
    if (p.mode === "front") {
      ellipse(g, 7.5, 30.5, 3.2, 1.6, "fur2"); ellipse(g, 24.5, 30.5, 3.2, 1.6, "fur2");
      ellipse(g, 11, 20.5, 3.6, 3.3, "fur"); ellipse(g, 21, 20.5, 3.6, 3.3, "fur");
      ellipse(g, 16, 26, 9.2, 5.6, "fur");
      ellipse(g, 16, 28.4, 5.6, 2.6, "belly");
      rect(g, 11, 29, 2, 3, "fur"); rect(g, 19, 29, 2, 3, "fur");
      return { x: 16, y: 20, front: true, top: 18.6 };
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
      return { x: 22.5, y: 15.4, top: 12, spotDy: -2 };
    }
    if (p.mode === "crouch") { // squashed down, legs bunched under: about to leap
      ellipse(g, 11, 28, 4.8, 3, "fur2"); rect(g, 6, 30, 11, 2, "fur2");
      ellipse(g, 16, 27.4, 9, 4.4, "fur"); ellipse(g, 19, 29.8, 5.6, 1.8, "belly");
      ellipse(g, 20.5, 23, 3.4, 3, "fur"); rect(g, 21, 29, 3, 3, "fur");
      return { x: 19.5, y: 23.5, top: 20 };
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
    return { x: 19.5, y: 20.5 + y, top: 17 + y };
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
      ellipse(g, 9.8, 25, 1.8, 3, "fur2"); ellipse(g, 22.2, 25, 1.8, 3, "fur2");
      ellipse(g, 16, 16, 5.4, 5, "fur");
      rect(g, 15, 9, 1, 2, "fur"); rect(g, 16, 10, 1, 1, "fur");
      return { x: 16, y: 16, front: true, top: 11 };
    }
    const air = p.mode === "air", crouch = p.mode === "crouch";
    const wob = p.mode === "walk" ? [0, -1, 0, -1][p.phase] : 0;
    const lift = p.mode === "walk" ? [[1, 0], [0, 0], [0, 1], [0, 0]][p.phase] : [0, 0];
    const y = sleep ? 2 : air ? -3 : crouch ? 1.5 : wob;
    if (air) { rect(g, 13, 29, 3, 1, "beakm"); rect(g, 17, 28, 3, 1, "beakm"); rect(g, 14, 26, 1, 3, "beakm"); rect(g, 18, 25, 1, 3, "beakm"); } // feet dangling
    else if (!sleep) { rect(g, 13, 31 - lift[0], 3, 1, "beakm"); rect(g, 17, 31 - lift[1], 3, 1, "beakm"); rect(g, 14, 29 - lift[0], 1, 2, "beakm"); rect(g, 18, 29 - lift[1], 1, 2, "beakm"); }
    poly(g, [[8, 24 + y], [4.5, 20.5 + y], [9, 21 + y]], "fur");
    ellipse(g, 15, 25 + y, 7.4, crouch ? 4.6 : 5.2, "fur");
    if (air) capsule(g, 15, 23 + y, 9, 16.5 + y, 1.9, "fur2"); // wing flapping up
    else ellipse(g, 13.5, 24.5 + y, 3.6, 2.4, "fur2");
    const hx = sleep ? 18.5 : 20, hy = sleep ? 21.5 + y : 17 + y;
    ellipse(g, hx, hy, 4.8, 4.6, "fur");
    rect(g, Math.floor(hx - 1), Math.floor(hy - 6), 1, 2, "fur");
    poly(g, [[hx + 3.6, hy - 0.2], [hx + 7, hy + 1.2], [hx + 3.6, hy + 2.4]], "beakm");
    return { x: hx, y: hy, top: hy - 4.6 };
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
    else { rect(g, 12, 31, 3, 1, "beakm"); rect(g, 17, 31, 3, 1, "beakm"); }
    ellipse(g, 16, 22 + y, 8, 8.6, "fur");
    ellipse(g, 16, 25 + y, 5, 5.4, "belly");
    // wings
    const flap = p.mode === "walk" && p.phase % 2 ? 1 : 0;
    if (air) { capsule(g, 9, 21 + y, 2, 15 + y, 2, "fur2"); capsule(g, 23, 21 + y, 30, 15 + y, 2, "fur2"); } // wings spread
    else { ellipse(g, 8.4 - flap, 23 + y, 2, 5, "fur2"); ellipse(g, 23.6 + flap, 23 + y, 2, 5, "fur2"); }
    // ear tufts
    poly(g, [[9, 15 + y], [8.5, 9.5 + y], [12.5, 13.5 + y]], "fur");
    poly(g, [[23, 15 + y], [23.5, 9.5 + y], [19.5, 13.5 + y]], "fur");
    return { x: side ? 16.6 : 16, y: 17 + y, owl: true, top: 13.4 + y };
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
    return { x: 16, y: cy - (sleep ? 0 : 1), slime: true, rx, top: cy - ry };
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
    const y = sleep ? 3 : air ? -2 : crouch ? 2 : bob;
    const lift = p.mode === "walk" ? [[1, 0], [0, 0], [0, 1], [0, 0]][p.phase] : [0, 0];
    if (air) { rect(g, 11, 27 + y, 3, 6, "fur2"); rect(g, 18, 27 + y, 3, 5, "fur2"); } // legs dangling
    else if (!sleep) { rect(g, 11, 27 + y, 3, 5 - lift[0] - y, "fur2"); rect(g, 18, 27 + y, 3, 5 - lift[1] - y, "fur2"); }
    rect(g, 9, 19 + y, 14, 9 - (sleep ? 1 : 0), "fur");        // body
    rect(g, 8, 8 + y, 16, 10, "fur");                          // head
    rect(g, 7, 11 + y, 1, 4, "fur2"); rect(g, 24, 11 + y, 1, 4, "fur2"); // ear bolts
    rect(g, 15, 5 + y, 2, 3, "fur2");                          // antenna
    const arm = p.mode === "walk" ? (p.phase % 2 ? 1 : -1) : 0;
    if (air) { rect(g, 4, 9 + y, 2, 9, "fur2"); rect(g, 26, 9 + y, 2, 9, "fur2"); rect(g, 5, 17 + y, 3, 2, "fur2"); rect(g, 24, 17 + y, 3, 2, "fur2"); } // arms up: wheee
    else { rect(g, 6, 20 + y + arm, 2, 5, "fur2"); rect(g, 24, 20 + y - arm, 2, 5, "fur2"); }
    return { x: 16, y: 13 + y, robot: true, side: p.mode !== "front" && !sleep, top: 8 + y };
  }
  function robotFace(g, p, H, pal) {
    const sleeping = p.mode === "sleep";
    for (let yy = -3; yy <= 3; yy++) for (let x = 10; x <= 21; x++) px(g, x, H.y + yy, pal.screen);
    px(g, 15.5, H.y - 9, sleeping ? "#3a4a5a" : pal.led); px(g, 16.5, H.y - 9, sleeping ? "#3a4a5a" : pal.led);
    const sx = H.side ? 1 : 0;
    const G = pal.glow;
    const e = sleeping ? "closed" : p.eyes;
    for (const cx of [13 + sx, 18 + sx]) {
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

  // ---------------------------------------------------------------- render + cache
  const cache = new Map();
  function render(species, pose) {
    const key = species + "|" + pose.mode + "|" + pose.phase + "|" + (pose.tail ? 1 : 0) + "|" + pose.eyes + "|" + (pose.hat || "");
    let c = cache.get(key);
    if (c) return c;
    const def = PETS[species] || PETS.cat;
    const pal = { ...def.pal, beakm: def.pal.beak, wing: def.pal.wing || def.pal.fur2, horn: def.pal.horn || "#fff", sock: def.pal.sock || def.pal.fur2, ring: def.pal.ring || def.pal.fur2, dark: def.pal.dark || def.pal.fur2 };
    if (def.pal.scarf) pal.scarf = def.pal.scarf;
    const g = new Grid();
    const p = { ...pose, gait: gaitOf(speciesKey(species)), bob: pose.mode === "walk" && (pose.phase === 1 || pose.phase === 3) ? -1 : 0 };
    if (def.custom) p.mode = { run: "walk", bow: "stand", flail: "air" }[p.mode] || p.mode; // (they draw their own air + crouch)
    let H;
    if (def.custom) H = { bunny, penguin, frog, ghost, duck, owl, slime, robot }[speciesKey(species)](g, p);
    else H = p.mode === "front" ? quadFront(g, p, def.rig) : quad(g, p, def.rig);
    const out = finish(g, pal);
    if (def.custom) ({ bunny: bunnyFace, penguin: penguinFace, frog: frogFace, ghost: ghostFace, duck: duckFace, owl: owlFace, slime: slimeFace, robot: robotFace })[speciesKey(species)](out, p, H, pal);
    else if (H.front) frontFace(out, p, H, def.rig, pal);
    else quadFace(out, p, H, def.rig, pal);
    if (pose.hat) drawHat(out, H, pose.hat, p);
    c = document.createElement("canvas");
    c.width = N; c.height = N;
    const ctx = c.getContext("2d");
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let col = out.get(x, y);
        if (col && typeof col === "object") col = col.raw;
        if (col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
      }
    cache.set(key, c);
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
    const st = { species: resolve(species), mode: "stand", eyes: "open", hat: "" };
    let frame = 0, lastKey = "", nextBlink = Date.now() + 2500, blinkUntil = 0;
    const draw = () => {
      const now = Date.now();
      frame++;
      if (now > nextBlink) { blinkUntil = now + 140; nextBlink = now + 2500 + Math.random() * 4000; }
      const moving = st.mode === "walk" || st.mode === "run" || st.mode === "flail"; // (flail: legs kicking in the air)
      const phase = moving ? frame % 4 : 1;
      const tail = moving ? frame % 2 : Math.floor(now / 700) % 2;
      let eyes = st.eyes;
      if (eyes === "open" && now < blinkUntil) eyes = "blink";
      const pose = { mode: st.mode, phase, tail, eyes, hat: st.hat };
      const key = JSON.stringify(pose) + st.species;
      if (key !== lastKey) {
        lastKey = key;
        ctx.clearRect(0, 0, N, N);
        ctx.drawImage(render(st.species, pose), 0, 0);
      }
    };
    draw();
    // a gallop needs quicker frames than a walk; standing around only redraws when something changes
    let timer = null;
    // standing around: a slow redraw (blinks, tail sway), slower still on battery
    const loop = () => { draw(); timer = setTimeout(loop, st.mode === "run" ? 70 : st.mode === "walk" ? 125 : window.__petSaver ? 600 : 250); };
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
  window.PixelPet = { create, render, icon, hatIcon, resolve, poofFrames, HATS, gait: (s) => gaitOf(speciesKey(resolve(s))), flight: flightOf };
})();
