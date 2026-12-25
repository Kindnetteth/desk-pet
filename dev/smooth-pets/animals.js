// Desk Pet: the animals.
//
// Body plans work out a skeleton for every pose and draw the parts in order:
//   quad     four legs (cats, dogs, fox, bear, unicorn...)
//   upright  stands on two feet (bunny, penguin, duck, owl, frog, robot)
//   blob     one round body that is also the head (ghost, slime)
// A species is mostly numbers and colours: ear, muzzle and tail types, sizes,
// palette, plus an optional marks() hook for stripes, patches and extras.
//
// Skeleton (all in the 100x100 box, ground at 96, facing right):
//   head  { x, y, rx, ry, tilt, turn }   turn: 0 = looking at you, 1 = three-quarter view
//   neck  { x, y, a, b, rot }            the collar ring (an ellipse; its lower half shows)
//   chest { x, y }                       where a bow tie or bell hangs
//   back  { x, y }                       the shoulders (capes and wings start here)
//   view  "side" | "front"

(() => {
  const A = window.PetArt, G = A.GROUND;
  const { mix, shadeOf, lightOf } = A;
  const TAU = Math.PI * 2;
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const bez = (P, n = 12) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0], u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1]]); } return out; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const prof = (rs, t) => { const k = t * (rs.length - 1), i = Math.min(rs.length - 2, Math.floor(k)); return lerp(rs[i], rs[i + 1], k - i); };

  // ================================================================== shared parts
  // ---- ears (drawn in head space, behind the head). side: -1 far/left, +1 near/right
  function earAngle(H, side, base = 0.62) { return side * base + H.turn * 0.3; }
  function ears(pen, d, H, pal, S) {
    const E = d.ears || {}, type = E.type || "pointy";
    if (type === "none") return;
    const back = S.earsBack || 0;
    for (const side of [-1, 1]) {
      const near = side > 0 || H.turn < 0.2, k = near ? 1 : 0.92;
      const th = earAngle(H, side, E.angle ?? (type === "round" ? 0.72 : type === "long" ? 0.3 : 0.6)) - side * back * 0.35;
      const bx = Math.sin(th) * H.rx * 0.8, by = -Math.cos(th) * H.ry * 0.8;
      const col = E.color || pal.fur, inner = E.inner || pal.inner || mix(col, "#ff9fb4", 0.5);
      if (type === "pointy" || type === "fold") {
        const h = H.rx * (E.h ?? 0.72) * k * (1 - back * 0.25), w = H.rx * (E.w ?? 0.38) * k;
        const a = th + side * (E.tilt ?? 0.12) - side * back * 0.5;
        const P = (pts) => pts.map(([x, y]) => { const [rx, ry] = rot(x, y, a); return [bx + rx, by + ry]; });
        const tip = type === "fold" ? [[w * 0.25, -h * 0.82], [w * 0.95, -h * 0.35]] : [[0, -h], [0, -h]];
        const outer = pen.smooth(P([[-w, h * 0.25], [-w * 0.95, -h * 0.25], ...tip, [w * 0.95, -h * 0.2], [w, h * 0.25], [0, h * 0.55]]));
        pen.part(outer, col, { shade: 0.6 });
        if (E.innerOff !== true) pen.flat(pen.smooth(P([[-w * 0.5, h * 0.05], [-w * 0.4, -h * 0.35], [0, -h * 0.72], [0, -h * 0.72], [w * 0.4, -h * 0.3], [w * 0.5, h * 0.05]])), inner, 0.95);
        if (E.tip) pen.within(outer, (c) => { c.fillStyle = E.tip; c.fill(pen.circle(...P([[0, -h * 1.02]])[0], w * 0.75)); });
      } else if (type === "round" || type === "fluffy" || type === "tiny") {
        const r = H.rx * (E.r ?? (type === "fluffy" ? 0.4 : type === "tiny" ? 0.15 : 0.3)) * k;
        const ex = bx + Math.sin(th) * r * 0.35, ey = by - Math.cos(th) * r * 0.35;
        pen.part(pen.circle(ex, ey, r), col, { shade: 0.6 });
        pen.flat(pen.circle(ex + Math.sin(th) * r * 0.12, ey - Math.cos(th) * r * 0.1, r * (type === "fluffy" ? 0.62 : 0.55)), inner, 0.95);
        if (type === "fluffy") for (let i = 0; i < 5; i++) { const a = th - 1 + i * 0.5; pen.flat(pen.circle(ex + Math.sin(a) * r * 0.85, ey - Math.cos(a) * r * 0.85, r * 0.28), lightOf(col, 1.2)); }
      } else if (type === "long") {
        const h = H.rx * (E.h ?? 1.25) * k, w = H.rx * (E.w ?? 0.27) * k;
        const sway = (S.pose.tail % 2 ? 0.04 : -0.02) * side;
        const a = th + side * 0.12 - side * back * 0.9 + sway, droop = E.droop && side > 0 ? 0.5 : 0;
        const P = (pts) => pts.map(([x, y]) => { const [rx, ry] = rot(x, y, a + droop); return [bx + rx, by + ry]; });
        const outer = pen.smooth(P([[-w, 0], [-w * 1.1, -h * 0.5], [-w * 0.6, -h], [w * 0.6, -h], [w * 1.1, -h * 0.5], [w, 0], [0, h * 0.25]]));
        pen.part(outer, col, { shade: 0.6 });
        pen.flat(pen.smooth(P([[-w * 0.45, -h * 0.1], [-w * 0.55, -h * 0.55], [-w * 0.25, -h * 0.88], [w * 0.25, -h * 0.88], [w * 0.55, -h * 0.55], [w * 0.45, -h * 0.1]])), inner, 0.95);
      } else if (type === "droop") { // floppy ears hanging at the sides (sheep)
        const a = th * 1.9 + side * 0.9, h = H.rx * (E.h ?? 0.5), w = H.rx * 0.2;
        const P = (pts) => pts.map(([x, y]) => { const [rx, ry] = rot(x, y, a); return [bx + rx, by + ry]; });
        pen.part(pen.smooth(P([[-w, 0], [-w * 0.9, -h * 0.7], [0, -h], [w * 0.9, -h * 0.7], [w, 0]])), col, { shade: 0.6 });
        pen.flat(pen.smooth(P([[-w * 0.4, -h * 0.15], [-w * 0.35, -h * 0.65], [0, -h * 0.8], [w * 0.35, -h * 0.65], [w * 0.4, -h * 0.15]])), inner, 0.9);
      }
    }
  }

  // ---- tails: a centreline (cubic) + a radius profile, shaped by the pose
  //   kind: up · stream · low · floor (sitting, side) · side (front view) · wrap (asleep)
  function tailLine(kind, len, sway, dir = -1) {
    const L = len, s = sway;
    switch (kind) {
      case "stream": return bez([[0, 0], [-L * 0.4, -L * 0.08], [-L * 0.75, -L * 0.22 + s * 2], [-L, -L * 0.3 - s * 3]]);
      case "low": return bez([[0, 0], [-L * 0.32, L * 0.12], [-L * 0.62, L * 0.28], [-L * 0.88, L * 0.2 + s * 1.5]]);
      case "floor": return bez([[0, 0], [-L * 0.45, L * 0.06], [-L * 0.82, 0], [-L * 0.9 + s * 1.5, -L * 0.42]]);
      case "side": return bez([[0, 0], [L * 0.45, 0.5], [L * 0.8, -L * 0.15], [L * 0.72 + s * 1.5, -L * 0.6]]);
      case "wrap": return bez([[0, 0], [-L * 0.25, L * 0.3], [L * 0.25, L * 0.42], [L * 0.85, L * 0.36]]);
      default: return bez([[0, 0], [-L * 0.42, -L * 0.12], [-L * 0.5, -L * 0.72], [-L * 0.22 + s * L * 0.22, -L]]);
    }
  }
  function tail(pen, d, S, kind, bx, by) {
    const T = d.tail || {}, type = T.type || "cat", pal = S.pal, sway = S.sway;
    if (type === "none") return;
    const col = T.color || pal.fur;
    if (type === "stub") { const r = T.r || 4; pen.part(pen.circle(bx + (kind === "side" ? 2 : -1), by + (kind === "side" ? 0 : -1), r), col, { shade: 0.6 }); return; }
    if (type === "puff") { const r = T.r || 4.6; const p = []; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; p.push(pen.circle(bx - 1 + Math.cos(a) * r * 0.45, by - 1 + Math.sin(a) * r * 0.45, r * 0.62)); } pen.part(p, col, { shade: 0.5 }); return; }
    if (type === "pig") { const p = new Path2D(); for (let i = 0; i <= 30; i++) { const a = i * 0.42, r = 1 + i * 0.09; const x = bx - 2 - i * 0.12 + Math.cos(a) * r, y = by - 1 + Math.sin(a) * r; i ? p.lineTo(x, y) : p.moveTo(x, y); } pen.stroke(p, S.ink, 3.2); pen.stroke(p, col, 1.6); return; }
    if (type === "curl" && kind !== "wrap" && kind !== "side") {
      // a curl resting on the back
      const cx = bx + 2.5, cy = by - 6.5, r = 5.2, pts = [];
      for (let i = 0; i <= 14; i++) { const a = Math.PI * 0.85 - (i / 14) * Math.PI * 1.55 + sway * 0.05; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, lerp(3.6, 2.4, i / 14)]); }
      pen.part(pen.tube(pts), col, { shade: 0.6 });
      pen.within(pen.tube(pts), (c) => { c.fillStyle = T.under || pal.belly; c.fill(pen.circle(cx, cy + 1.5, r * 0.75)); });
      pen.part(pen.tube(pts.slice(6)), col, { shade: 0.4, line: false });
      return;
    }
    const len = (T.len || 22) * (kind === "wrap" ? 1.1 : 1), rs = T.r || [2.6, 2.4, 2.1];
    const line = tailLine(kind, len, sway);
    const pts = line.map(([x, y], i) => [bx + x, by + y, prof(rs, i / (line.length - 1))]);
    const path = pen.tube(pts);
    pen.part(path, col, { shade: 0.7 });
    if (T.rings) pen.within(path, (c) => { c.fillStyle = T.rings; for (let i = 3; i < pts.length; i += 3) { const [x, y, r] = pts[i]; c.fill(pen.circle(x, y, r * 0.95 + 0.3)); } });
    if (T.tip) pen.within(path, (c) => { c.fillStyle = T.tip; const e = pts[pts.length - 1], q = pts[pts.length - 4]; c.fill(pen.circle(e[0] + (e[0] - q[0]) * 0.2, e[1] + (e[1] - q[1]) * 0.2, len * 0.28)); });
    if (T.strands) pen.within(path, (c) => { T.strands.forEach((col2, k) => { c.strokeStyle = col2; c.lineWidth = 2.2; const sp = pen.smooth(pts.map(([x, y, r]) => [x, y + (k - 1) * r * 0.55]), false); c.stroke(sp); }); });
    if (T.spade) { const e = pts[pts.length - 1], q = pts[pts.length - 3], a = Math.atan2(e[1] - q[1], e[0] - q[0]); const P = [[0, -3.6], [5.5, 0], [0, 3.6], [1.4, 0]].map(([x, y]) => { const [rx, ry] = rot(x, y, a); return [e[0] + rx, e[1] + ry]; }); pen.part(pen.smooth(P), T.spade, { shade: 0.4 }); }
  }

  // ---- muzzles, drawn as part of the head (head space). Returns face overrides.
  function headShape(pen, d, H, pal, S) {
    const t = H.turn, rx = H.rx, ry = H.ry, M = d.muzzle || "cat";
    const shapes = [pen.ell(0, 0, rx, ry)];
    const hs = d.headShape || {};
    if (hs.cheeks) for (const s of [-1, 1]) shapes.push(pen.ell(s * rx * 0.62 + t * rx * 0.12, ry * 0.42, rx * 0.42 * hs.cheeks, ry * 0.36 * hs.cheeks));
    if (hs.tufts) for (const s of [-1, 1]) { const x = s * rx * 0.92 + t * rx * 0.06; shapes.push(pen.poly([[x, ry * 0.05], [x + s * rx * 0.24, ry * 0.32], [x - s * rx * 0.02, ry * 0.5]])); }
    const snout = { dog: [0.78, 0.36, 0.34, 0.26], fox: [0.86, 0.4, 0.4, 0.22], bear: [0.7, 0.38, 0.32, 0.26], pig: [0.82, 0.34, 0.3, 0.26], capy: [0.62, 0.3, 0.5, 0.36] }[M];
    if (snout && t > 0.3) shapes.push(pen.ell(rx * snout[0], ry * snout[1], rx * snout[2] * t, ry * snout[3]));
    pen.part(shapes, d.headColor || pal.fur, { shade: 1, hi: [-rx * 0.35 + t * rx * 0.1, -ry * 0.52, rx * 0.34, ry * 0.2], hiA: 0.35 });
  }
  function muzzle(pen, d, H, pal) {
    const t = H.turn, rx = H.rx, ry = H.ry, M = d.muzzle || "cat", cx = t * rx * 0.3;
    const B = d.muzzleColor || pal.belly || lightOf(pal.fur, 1.4);
    switch (M) {
      case "cat": for (const s of [-1, 1]) pen.flat(pen.ell(cx + s * rx * 0.13 * (1 - 0.15 * t) + t * rx * 0.05, ry * 0.47, rx * 0.15, ry * 0.12), B); return { noseY: 0.36, mouthY: 0.43, mouth: "cat" };
      case "dog": pen.flat(pen.ell(cx + t * rx * 0.2, ry * 0.43, rx * (0.34 + 0.08 * t), ry * 0.27), B); return { noseY: 0.3, mouthY: 0.45, noseW: 0.11 };
      case "fox": { const p = new Path2D(); p.moveTo(-rx * 0.95 + cx, ry * 0.05); p.quadraticCurveTo(cx, ry * 0.12, rx * 0.95 + t * rx * 0.3, ry * 0.05); p.quadraticCurveTo(rx * 0.7 + t * rx * 0.25, ry * 0.95, cx + t * rx * 0.1, ry * 0.95); p.quadraticCurveTo(-rx * 0.7 + cx, ry * 0.95, -rx * 0.95 + cx, ry * 0.05); pen.within(pen.ell(0, 0, rx, ry), (c) => { c.fillStyle = B; c.fill(p); }); if (t > 0.3) pen.flat(pen.ell(rx * 0.86, ry * 0.42, rx * 0.4 * t, ry * 0.22), B); return { noseY: 0.33, mouthY: 0.46, noseW: 0.1 }; }
      case "bear": pen.flat(pen.ell(cx + t * rx * 0.22, ry * 0.42, rx * (0.32 + 0.06 * t), ry * 0.26), B); return { noseY: 0.33, mouthY: 0.47, noseW: 0.12 };
      case "pig": { const sx = cx + t * rx * 0.3, sy = ry * 0.38; pen.part(pen.ell(sx, sy, rx * (0.28 - 0.06 * t), ry * 0.2), d.snoutColor || mix(pal.fur, "#ff7f9f", 0.35), { lw: 0.8, shade: 0.4 }); for (const s of [-1, 1]) pen.flat(pen.ell(sx + s * rx * 0.08 * (1 - 0.3 * t), sy, rx * 0.04, ry * 0.065), mix(pal.fur, "#5a1f30", 0.6)); return { nose: false, noseY: 0.5, mouthY: 0.62, mouth: "smile" }; }
      case "capy": pen.flat(pen.ell(cx + t * rx * 0.25, ry * 0.4, rx * (0.4 + 0.08 * t), ry * 0.32), mix(pal.fur, "#4a3020", 0.18)); return { noseY: 0.32, mouthY: 0.5, noseW: 0.13, r: 0.13 };
      case "koala": pen.part(pen.ell(cx + t * rx * 0.08, ry * 0.32, rx * 0.17, ry * 0.22), pal.nose || "#2b282e", { lw: 0.8, shade: 0.5, hi: [cx - rx * 0.05, ry * 0.22, rx * 0.06, ry * 0.05] }); return { nose: false, mouthY: 0.58 };
    }
    return {};
  }

  // ---- the head group: ears, head, markings, face, then the hat and glasses
  function headGroup(pen, d, S, W, after) {
    const H = S.head, pal = S.pal, c = pen.c;
    c.save(); c.translate(H.x, H.y); c.rotate(H.tilt || 0);
    const L = { ...H, x: 0, y: 0 };
    if (d.behindHead) d.behindHead(pen, L, S);
    ears(pen, d, L, pal, S);
    headShape(pen, d, L, pal, S);
    const clip = pen.ell(0, 0, L.rx, L.ry);
    if (d.headMarks) pen.within(clip, () => d.headMarks(pen, L, S));
    const F = { ...(d.face || {}), ...muzzle(pen, d, L, pal) };
    if (d.overMuzzle) d.overMuzzle(pen, L, S);
    const fi = A.face(pen, L, pal, S.pose, F);
    if (d.afterFace) d.afterFace(pen, L, S, fi);
    if (W.hat) W.hat(L, fi);
    if (d.afterHat) d.afterHat(pen, L, S, !!W.hasHat);
    if (W.face) W.face(L, fi);
    c.restore();
    if (after) after();
  }

  // collars go on after the head, everywhere but over the face: they wrap under the chin
  function neckOver(pen, S, W) {
    if (!W.neck || !S.neck) return;
    const H = S.head, c = pen.c, k = new Path2D();
    k.rect(-50, -50, 200, 200);
    k.ellipse(H.x, H.y, H.rx * 0.84, H.ry * 0.84, H.tilt || 0, 0, Math.PI * 2);
    c.save(); c.clip(k, "evenodd"); W.neck(); c.restore();
  }

  // ================================================================== QUAD
  const QDEF = { bodyRx: 20, bodyRy: 13.5, headRx: 21, headRy: 18.5, legLen: 14, legW: 7.2 };
  function quadSkel(d, p) {
    const Q = { ...QDEF, ...d.body }, gait = d.gait || "bound";
    const ph = (p.phase / 8) * TAU, sway = [-1, 0, 1, 0][p.tail % 4];
    const S = { view: "side", sway, legs: [], mode: p.mode };
    const by0 = G - Q.legLen - Q.bodyRy * 0.3;
    const legX = [[-0.6, true], [-0.4, false], [0.42, true], [0.62, false]];
    const head = { rx: Q.headRx, ry: Q.headRy, tilt: 0, turn: 1 };
    let body = { x: 44, y: by0, rx: Q.bodyRx, ry: Q.bodyRy, rot: 0 };
    const hip = (f) => { const [x, y] = rot(f * body.rx, body.ry * 0.3, body.rot); return [body.x + x, body.y + y]; };
    const L0 = G - (by0 + Q.bodyRy * 0.3);
    const legAt = (i, foot) => { const [hx, hy] = hip(legX[i][0]); S.legs.push({ hx, hy, fx: foot[0], fy: Math.min(G, foot[1]), far: legX[i][1] }); };
    let mode = p.mode;
    if (mode === "run" && (gait === "scurry" || gait === "lumber" || gait === "hop")) mode = "walk";
    S.tailKind = "up";
    switch (mode) {
      case "walk": {
        const bob = -Math.abs(Math.cos(ph)) * 1.2 + 0.6;
        body.y += bob;
        for (let i = 0; i < 4; i++) { const pair = i === 1 || i === 2 ? 0 : Math.PI, s = Math.sin(ph + pair), lift = Math.max(0, Math.cos(ph + pair)) * 2.8; const [hx] = hip(legX[i][0]); legAt(i, [hx + s * 4.2, G - lift]); }
        Object.assign(head, { x: body.x + body.rx * 0.9, y: body.y - body.ry * 0.5 - Q.headRy * 0.5 + bob * 0.4 });
        break;
      }
      case "run": {
        const s = Math.sin(ph);
        body.rx *= 1.06; body.y = by0 - 2 - Math.abs(s) * 2.4; body.rot = s * 0.07;
        for (let i = 0; i < 4; i++) {
          const front = i >= 2, a = front ? s * 0.95 + (legX[i][1] ? 0.15 : 0) : -Math.sin(ph + 0.9) * 0.95 - (legX[i][1] ? 0.15 : 0);
          const [hx, hy] = hip(legX[i][0]);
          legAt(i, [hx + Math.sin(a) * L0 * 1.05, hy + Math.cos(a) * L0 * 1.05]);
        }
        Object.assign(head, { x: body.x + body.rx * 0.92, y: body.y - body.ry * 0.55 - Q.headRy * 0.45 - (gait === "dog" ? 1.5 : 0) });
        S.tailKind = "stream"; S.earsBack = 0.5;
        break;
      }
      case "crouch": {
        body.y = by0 + 4.5; body.rx *= 1.04;
        for (let i = 0; i < 4; i++) { const [hx] = hip(legX[i][0]); legAt(i, [hx + (i >= 2 ? 2.5 : -2.5), G]); }
        Object.assign(head, { x: body.x + body.rx * 0.92, y: body.y - body.ry * 0.3 - Q.headRy * 0.45 });
        S.tailKind = "low"; S.earsBack = 0.35;
        break;
      }
      case "air": {
        body.y = by0 - 7; body.rot = -0.05;
        for (let i = 0; i < 4; i++) { const [hx, hy] = hip(legX[i][0]); legAt(i, i >= 2 ? [hx + L0 * 0.8, hy + L0 * 0.55] : [hx - L0 * 0.85, hy + L0 * 0.5]); }
        Object.assign(head, { x: body.x + body.rx * 0.92, y: body.y - body.ry * 0.55 - Q.headRy * 0.5 });
        S.tailKind = "stream"; S.earsBack = 0.4;
        break;
      }
      case "flail": {
        body.y = by0 - 6;
        const kick = p.phase % 2 ? 0.28 : -0.28, ang = [-1.05, -0.65, 0.65, 1.05];
        for (let i = 0; i < 4; i++) { const a = ang[i] + (i % 2 ? kick : -kick); const [hx, hy] = hip(legX[i][0]); legAt(i, [hx + Math.sin(a) * L0 * 0.95, hy + Math.cos(a) * L0 * 0.8]); }
        Object.assign(head, { x: body.x + body.rx * 0.9, y: body.y - body.ry * 0.6 - Q.headRy * 0.55 });
        S.tailKind = "up";
        break;
      }
      case "bow": {
        body.rot = 0.3; body.y = by0 + 1;
        for (let i = 0; i < 4; i++) { const [hx, hy] = hip(legX[i][0]); legAt(i, i >= 2 ? [hx + L0 * 0.95, G - 0.5] : [hx - 1, G]); }
        Object.assign(head, { x: body.x + body.rx * 1.0, y: G - Q.headRy - 1.5, tilt: -0.08 });
        S.tailKind = "up";
        break;
      }
      case "sit": {
        body = { x: 45, y: G - Q.bodyRy * 1.32, rx: Q.bodyRx * 0.66, ry: Q.bodyRy * 1.3, rot: -0.42 };
        S.haunch = { x: 38, y: G - 8.2, rx: Q.bodyRx * 0.56, ry: 8.4 };
        S.hindFoot = { x: 46, y: G - 2, rx: 5.4, ry: 2.3 };
        const fy = body.y + 2;
        S.legs.push({ hx: 50.5, hy: fy, fx: 51, fy: G, far: true }, { hx: 55, hy: fy + 1, fx: 56, fy: G, far: false });
        Object.assign(head, { x: 57, y: body.y - body.ry * 0.85 - Q.headRy * 0.32 });
        S.tailKind = "floor"; S.tailBase = [34, G - 3];
        break;
      }
      case "front": {
        S.view = "front";
        head.turn = 0; head.rx = Q.headRx * 1.03;
        body = { x: 50, y: G - Q.bodyRy * 1.15, rx: Q.bodyRx * 0.7, ry: Q.bodyRy * 1.18, rot: 0 };
        S.haunches = [-1, 1].map((s) => ({ x: 50 + s * Q.bodyRx * 0.62, y: G - 6.4, rx: 7.6, ry: 6.6, s }));
        S.legs.push({ hx: 44.6, hy: body.y, fx: 44.6, fy: G, far: false }, { hx: 55.4, hy: body.y, fx: 55.4, fy: G, far: false });
        Object.assign(head, { x: 50, y: G - Q.bodyRy * 1.95 - Q.headRy * 0.62 });
        S.tailKind = "side"; S.tailBase = [50 + Q.bodyRx * 0.55, G - 3];
        break;
      }
      case "sleep": {
        body = { x: 46, y: G - Q.bodyRy * 0.8, rx: Q.bodyRx * 1.12, ry: Q.bodyRy * 0.8, rot: 0 };
        Object.assign(head, { x: body.x + Q.bodyRx * 1.0, y: G - Q.headRy * 0.8, rx: Q.headRx * 0.95, ry: Q.headRy * 0.9, tilt: 0.12, turn: 0.55 });
        S.paws = { x: head.x + 5, y: G - 2.3 };
        S.tailKind = "wrap"; S.tailBase = [body.x - body.rx * 0.85, body.y + 1];
        break;
      }
      default: { // stand
        for (let i = 0; i < 4; i++) { const [hx] = hip(legX[i][0]); legAt(i, [hx, G]); }
        Object.assign(head, { x: body.x + body.rx * 0.9, y: body.y - body.ry * 0.5 - Q.headRy * 0.5 });
      }
    }
    head.x = Math.min(head.x, 100 - head.rx - 4);
    S.body = body; S.head = head; S.Q = Q;
    if (!S.tailBase) { const [x, y] = rot(-body.rx * 0.88, -body.ry * 0.25, body.rot); S.tailBase = [body.x + x, body.y + y]; }
    // anchors
    if (S.view === "front") {
      S.neck = { x: 50, y: head.y + head.ry * 0.86, a: head.rx * 0.6, b: 3, rot: 0 };
      S.chest = { x: 50, y: S.neck.y + 3.2 };
      S.back = { x: 50, y: body.y - body.ry * 0.55 };
    } else if (mode === "sleep") {
      S.neck = { x: head.x - head.rx * 0.45, y: head.y + head.ry * 0.5, a: head.ry * 0.55, b: 2.6, rot: 1.25 };
      S.chest = { x: head.x - 2, y: G - 3 };
      S.back = { x: body.x + body.rx * 0.35, y: body.y - body.ry * 0.85 };
    } else {
      const tilt = mode === "sit" ? 1.1 : 1.32;
      S.neck = { x: head.x - head.rx * 0.3, y: head.y + head.ry * 0.74, a: head.ry * 0.5, b: 3.4, rot: tilt };
      S.chest = { x: head.x - head.rx * 0.05, y: head.y + head.ry * 0.98 };
      const [x, y] = rot(body.rx * 0.38, -body.ry * 0.92, body.rot);
      S.back = { x: body.x + x, y: body.y + y };
    }
    return S;
  }
  // legs start just inside the belly line (so they don't draw lines across the body)
  function legPath(pen, l, w, b) {
    let hy = l.hy;
    if (b && !b.rot) { const u = (l.hx - b.x) / b.rx; if (Math.abs(u) < 1) hy = Math.max(hy, Math.min(l.fy - w, b.y + b.ry * Math.sqrt(1 - u * u) - w * 0.7)); }
    return pen.cap(l.hx, hy, l.fx, l.fy - w * 0.32, w * 0.56, w * 0.5);
  }
  function quadDraw(pen, d, S, W) {
    const pal = S.pal, Q = S.Q, w = Q.legW, b = S.body;
    const legCol = d.legColor || pal.fur, farCol = shadeOf(legCol, 1.15), pawCol = d.paw || null;
    const foot = (l, col) => { if (!pawCol && !d.sock) return; };
    const drawLeg = (l) => {
      const col = l.far ? farCol : legCol;
      const p = legPath(pen, l, w, b);
      pen.part(p, col, { shade: 0.6 });
      if (d.sock || pawCol) pen.within(p, (c) => { c.fillStyle = l.far ? shadeOf(d.sock || pawCol, 1) : d.sock || pawCol; c.fill(pen.circle(l.fx, l.fy, d.sock ? w * 0.95 : w * 0.62)); });
    };
    if (W.back) W.back();
    if (S.tailKind !== "wrap") tail(pen, d, S, S.tailKind, S.tailBase[0], S.tailBase[1]);
    if (d.behindBody) d.behindBody(pen, S);
    for (const l of S.legs) if (l.far) drawLeg(l);
    // body
    const parts = [pen.ell(b.x, b.y, b.rx, b.ry, b.rot)];
    if (S.haunch) parts.push(pen.ell(S.haunch.x, S.haunch.y, S.haunch.rx, S.haunch.ry));
    if (S.haunches) for (const h of S.haunches) pen.part(pen.ell(h.x, h.y, h.rx, h.ry), shadeOf(pal.fur, 0.5), { shade: 0.6 });
    const bodyClip = pen.union(parts);
    pen.part(parts, d.bodyColor || pal.fur, { shade: 1.2, hi: [b.x - b.rx * 0.2, b.y - b.ry * 0.55, b.rx * 0.5, b.ry * 0.22], hiA: 0.3 });
    pen.within(bodyClip, () => {
      if (pal.belly && d.belly !== false) {
        if (S.view === "front") pen.flat(pen.ell(b.x, b.y + b.ry * 0.12, b.rx * 0.5, b.ry * 0.68), pal.belly);
        else if (S.mode === "sit") pen.flat(pen.ell(b.x + b.rx * 0.55, b.y - b.ry * 0.05, b.rx * 0.45, b.ry * 0.62, -0.42), pal.belly);
        else pen.flat(pen.ell(b.x + b.rx * 0.18, b.y + b.ry * 0.78, b.rx * 0.62, b.ry * 0.38, b.rot), pal.belly);
      }
      if (d.bodyMarks) d.bodyMarks(pen, S);
    });
    if (S.hindFoot) pen.part(pen.ell(S.hindFoot.x, S.hindFoot.y, S.hindFoot.rx, S.hindFoot.ry), d.sock || pawCol || pal.fur, { shade: 0.5 });
    if (W.outfit) W.outfit(bodyClip);
    if (W.backOver) W.backOver();
    if (S.view === "front" && S.haunches) for (const h of S.haunches) pen.part(pen.ell(h.x + h.s * 1.5, G - 2.1, 4.6, 2.4), d.sock || pawCol || pal.fur, { shade: 0.5 });
    for (const l of S.legs) if (!l.far) drawLeg(l);
    if (S.tailKind === "wrap") tail(pen, d, S, "wrap", S.tailBase[0], S.tailBase[1]);
    headGroup(pen, d, S, W, () => {
      neckOver(pen, S, W);
      if (S.paws) for (const dx of [-3.5, 2.5]) pen.part(pen.ell(S.paws.x + dx, S.paws.y, 4.4, 2.6), d.sock || pawCol || pal.fur, { shade: 0.5 });
    });
  }
  A.plans.quad = { skeleton: quadSkel, draw: quadDraw };

  // ================================================================== UPRIGHT (two feet)
  const UDEF = { bodyRx: 15, bodyRy: 15, headRx: 20, headRy: 18, legLen: 2.5, footRx: 5.4, footRy: 3 };
  function upSkel(d, p) {
    const U = { ...UDEF, ...d.body }, gait = d.gait || "waddle";
    const ph = (p.phase / 8) * TAU, sway = [-1, 0, 1, 0][p.tail % 4];
    const S = { view: "side", sway, mode: p.mode };
    let t = 1, bx = 50, by = G - U.bodyRy * 0.95 - U.legLen, brot = 0, sq = 1, lift = [0, 0], hop = 0, armA = 0;
    let mode = p.mode === "run" ? "walk" : p.mode === "bow" ? "stand" : p.mode;
    switch (mode) {
      case "walk":
        // (hoppers and floaters: the app moves the whole pet up and down; the art only squashes and tucks)
        if (gait === "hop") { const up = Math.sin(ph) > 0; sq = up ? 1.04 : 0.95; lift = [up ? 1.5 : 0, up ? 1.5 : 0]; }
        else if (gait === "float") { hop = 2; }
        else if (gait === "march") { lift = [Math.max(0, Math.sin(ph)) * 3, Math.max(0, -Math.sin(ph)) * 3]; brot = 0; hop = Math.abs(Math.sin(ph)) * 0.8; }
        else { brot = Math.sin(ph) * 0.08; lift = [Math.max(0, Math.sin(ph)) * 2.6, Math.max(0, -Math.sin(ph)) * 2.6]; hop = Math.abs(Math.sin(ph)) * 0.8; }
        armA = Math.sin(ph) * 0.5;
        break;
      case "front": t = 0; break;
      case "sit": by += 2.5; sq = 0.92; break;
      case "crouch": by += 3; sq = 0.88; break;
      case "air": by -= 6; armA = -1.2; lift = [2, 2]; break;
      case "flail": by -= 6; armA = p.phase % 2 ? -1.6 : -0.6; lift = [p.phase % 2 ? 3 : 0, p.phase % 2 ? 0 : 3]; break;
      case "sleep": break;
    }
    if (gait === "float" && mode !== "walk") hop = 2 + [0, 0.8, 1.4, 0.8][p.tail % 4];
    by -= hop;
    const body = { x: bx, y: by + U.bodyRy * (1 - sq) * 0.9, rx: U.bodyRx * (2 - sq), ry: U.bodyRy * sq, rot: brot };
    const head = { x: bx + t * 2.2, y: body.y - body.ry * 0.62 - U.headRy * 0.6, rx: U.headRx, ry: U.headRy, tilt: brot * 0.6, turn: t };
    if (mode === "sleep") {
      body.y = G - U.bodyRy * 0.78; body.ry = U.bodyRy * 0.78; body.rx = U.bodyRx * 1.2;
      Object.assign(head, { x: bx + 4, y: body.y - body.ry * 0.5 - U.headRy * 0.5, tilt: 0.14, turn: 0.4 });
    }
    if (d.merged) { head.y = body.y - body.ry * (d.merged.headY ?? 0.55); head.x = bx + t * 1.5; }
    const [rx0, ry0] = rot(0, body.ry * 0.5, brot);
    const feetY = G - U.footRy;
    S.feet = mode === "sleep" ? [] : t ? [{ x: bx - 2 + rx0 * 0.3, y: feetY - lift[1], far: true }, { x: bx + 4.5 + rx0 * 0.3, y: feetY - lift[0], far: false }]
      : [{ x: bx - 6, y: feetY - lift[1], far: false }, { x: bx + 6, y: feetY - lift[0], far: false }];
    if (mode === "sit") S.feet = t ? [{ x: bx + 3, y: feetY, far: true }, { x: bx + 8, y: feetY, far: false }] : S.feet;
    S.legsFrom = body.y + body.ry * 0.6;
    S.armA = armA; S.body = body; S.head = head; S.U = U; S.t = t;
    S.tailBase = [body.x - body.rx * 0.9, body.y + body.ry * 0.45];
    S.tailKind = t ? "up" : "side";
    const nk = d.neckY ?? 0.62;
    S.neck = { x: body.x + t * 1.5, y: body.y - body.ry * nk, a: body.rx * 0.64, b: 2.6, rot: -0.08 * t };
    if (d.merged) S.neck.y = head.y + head.ry * 0.86;
    S.chest = { x: S.neck.x + t * 3.5, y: S.neck.y + 2.8 };
    S.back = { x: body.x - t * 3, y: body.y - body.ry * 0.45 };
    if (mode === "sleep") { S.neck = null; }
    return S;
  }
  function upDraw(pen, d, S, W) {
    const pal = S.pal, b = S.body, U = S.U, t = S.t;
    if (W.back) W.back();
    if (d.tail && t) tail(pen, d, S, "up", S.tailBase[0], S.tailBase[1]);
    const footCol = d.footColor || pal.fur;
    const foot = (f) => pen.part(pen.ell(f.x, f.y, U.footRx, U.footRy), f.far ? shadeOf(footCol, 1) : footCol, { shade: 0.5 });
    if (U.legLen > 4) for (const f of S.feet) pen.part(pen.cap(f.x - 1, S.legsFrom, f.x - 1, f.y - 1, 2.6), f.far ? shadeOf(d.legColor || footCol, 1) : d.legColor || footCol, { shade: 0.5 });
    for (const f of S.feet) if (f.far) foot(f);
    // far arm
    if (d.arm && t) d.arm(pen, S, -1);
    const parts = [pen.ell(b.x, b.y, b.rx, b.ry, b.rot)];
    if (d.merged) parts.push(pen.ell(S.head.x, S.head.y, S.head.rx, S.head.ry));
    const bodyClip = pen.union(parts);
    pen.part(parts, d.bodyColor || pal.fur, { shade: 1.2, hi: [b.x - b.rx * 0.3, b.y - b.ry * 0.5, b.rx * 0.4, b.ry * 0.25], hiA: 0.3 });
    pen.within(bodyClip, () => {
      if (pal.belly && d.belly !== false) pen.flat(pen.ell(b.x + t * b.rx * 0.28, b.y + b.ry * 0.18, b.rx * (0.62 - 0.08 * t), b.ry * 0.72), pal.belly);
      if (d.bodyMarks) d.bodyMarks(pen, S);
    });
    for (const f of S.feet) if (!f.far) foot(f);
    if (W.outfit) W.outfit(d.merged ? pen.union([pen.ell(b.x, b.y, b.rx, b.ry, b.rot)]) : bodyClip);
    if (W.backOver) W.backOver();
    if (d.arm) { if (t) d.arm(pen, S, 1); else { d.arm(pen, S, -1); d.arm(pen, S, 1); } }
    if (d.merged && S.neck && W.neck) W.neck();
    if (d.merged) {
      // the face sits on the body itself
      const H = S.head, c = pen.c;
      c.save(); c.translate(H.x, H.y); c.rotate(H.tilt || 0);
      const L = { ...H, x: 0, y: 0 };
      ears(pen, d, L, pal, S);
      if (d.headMarks) d.headMarks(pen, L, S);
      const fi = A.face(pen, L, pal, S.pose, d.face || {});
      if (d.afterFace) d.afterFace(pen, L, S, fi);
      if (W.hat) W.hat(L, fi);
      if (d.afterHat) d.afterHat(pen, L, S, !!W.hasHat);
      if (W.face) W.face(L, fi);
      c.restore();
      return;
    }
    headGroup(pen, d, S, W, () => neckOver(pen, S, W));
  }
  A.plans.upright = { skeleton: upSkel, draw: upDraw };

  // ================================================================== BLOB (body = head)
  function blobSkel(d, p) {
    const ph = (p.phase / 8) * TAU, sway = [-1, 0, 1, 0][p.tail % 4];
    const S = { view: p.mode === "front" ? "front" : "side", sway, mode: p.mode };
    const R = d.body || {};
    const rx = R.rx || 22, ry = R.ry || 21;
    let t = p.mode === "front" ? 0 : 0.7, lift = 0, sx = 1, sy = 1;
    const float = d.gait === "float";
    if (float) lift = 4 + (p.mode === "walk" || p.mode === "run" ? 0 : [0, 0.8, 1.4, 0.8][p.tail % 4]);
    else if (p.mode === "walk" || p.mode === "run") { const s = Math.sin(ph); sy = 1 + s * 0.07; sx = 1 - s * 0.05; }
    if (p.mode === "crouch") { sy = 0.86; sx = 1.1; }
    if (p.mode === "air" || p.mode === "flail") { lift = 6; sy = 1.06; sx = 0.95; }
    if (p.mode === "sleep" || p.mode === "sit") { sy = 0.93; sx = 1.05; }
    const by = G - ry * sy - lift - (float ? 0 : 0);
    S.blob = { x: 50, y: by, rx: rx * sx, ry: ry * sy, lift };
    S.head = { x: 50 + t * 1.5, y: by - ry * sy * 0.12, rx: rx * sx * 0.92, ry: ry * sy * 0.88, tilt: p.mode === "sleep" ? 0.06 : 0, turn: t };
    S.neck = { x: 50 + t, y: S.head.y + S.head.ry * 0.7, a: rx * sx * 0.82, b: 3.2, rot: 0 };
    S.chest = { x: 50 + t * 3, y: S.neck.y + 3 };
    S.back = { x: 50 - t * 2, y: by - ry * sy * 0.2 };
    S.t = t;
    return S;
  }
  function blobDraw(pen, d, S, W) {
    if (W.back) W.back();
    const shape = d.shape(pen, S);
    const B = S.blob;
    pen.part(shape, S.pal.fur, { shade: 1.3, hi: [B.x - B.rx * 0.38, B.y - B.ry * 0.5, B.rx * 0.28, B.ry * 0.18], hiA: d.gloss || 0.4 });
    if (d.bodyMarks) pen.within(pen.union(shape), () => d.bodyMarks(pen, S));
    const H = S.head, c = pen.c;
    if (W.neck) { const k = new Path2D(); k.rect(-50, -50, 200, 200); k.ellipse(H.x, H.y - H.ry * 0.1, H.rx * 0.62, H.ry * 0.72, 0, 0, Math.PI * 2); c.save(); c.clip(k, "evenodd"); W.neck(); c.restore(); }
    c.save(); c.translate(H.x, H.y);
    const L = { ...H, x: 0, y: 0 };
    const fi = A.face(pen, L, S.pal, S.pose, d.face || {});
    if (d.afterFace) d.afterFace(pen, L, S, fi);
    if (W.hat) W.hat(L, fi);
    if (W.face) W.face(L, fi);
    c.restore();
  }
  A.plans.blob = { skeleton: blobSkel, draw: blobDraw, wears: ["head", "face", "neck", "back"] };

  // ================================================================== the animals
  const SP = A.species;
  const dot = (pen, x, y, r, col) => pen.flat(pen.circle(x, y, r), col);

  // ---- cats
  const catTail = { type: "cat", len: 23, r: [2.8, 2.6, 2.4] };
  SP.cat = {
    name: "Biscuit", blurb: "Orange tabby. Judges you lovingly.", color: "#f4993f", plan: "quad", gait: "bound",
    pal: { fur: "#f6a24a", belly: "#fff1dc", inner: "#ffb0b8", nose: "#ff8a9a", blush: "#ffaea0", eye: "#2a1a10", iris: "#5cb83e", ink: "#4a2614" },
    ears: { type: "pointy" }, muzzle: "cat", tail: { ...catTail, rings: "#d9792a" }, headShape: { tufts: 1 },
    headMarks(pen, H) { const c = "#d9792a", t = H.turn; for (const [dx, h] of [[-0.18, 0.2], [0, 0.26], [0.18, 0.2]]) pen.flat(pen.ell(H.rx * (dx + t * 0.18), -H.ry * 0.82, H.rx * 0.055, H.ry * h), c); },
    bodyMarks(pen, S) { if (S.view === "front") return; const b = S.body; for (const k of [-0.4, -0.05, 0.3]) { const [x, y] = rot(b.rx * k, -b.ry * 0.85, b.rot); pen.flat(pen.ell(b.x + x, b.y + y, b.rx * 0.07, b.ry * 0.42, b.rot), "#d9792a"); } },
  };
  SP.blackcat = {
    name: "Midnight", blurb: "Sleek black cat. Glowing eyes.", color: "#3a3550", plan: "quad", gait: "bound",
    pal: { fur: "#34304a", belly: "#3f3a58", inner: "#7a5a7a", nose: "#ff8fb0", eye: "#0c0a12", iris: "#ffd23f", slit: true, eyeHL: "#fffbe0", ink: "#0d0b14", blush: "#7a4a6a" },
    ears: { type: "pointy", h: 0.8 }, muzzle: "cat", muzzleColor: "#47425f", tail: { ...catTail, len: 26 }, belly: false,
  };
  // ---- dogs & co
  SP.shiba = {
    name: "Kuma", blurb: "Shiba. Curly tail, zero thoughts.", color: "#e39b4f", plan: "quad", gait: "dog",
    pal: { fur: "#e9a35a", belly: "#fff8ec", inner: "#fff1dc", nose: "#2a1a12", blush: "#ffae96", eye: "#2a1a12", ink: "#4a2a12" },
    ears: { type: "pointy", h: 0.6, w: 0.42 }, muzzle: "dog", tail: { type: "curl" },
    headMarks(pen, H) { const t = H.turn, B = "#fff8ec"; for (const s of [-1, 1]) { pen.flat(pen.ell(H.rx * (s * 0.48 + t * 0.2), H.ry * 0.42, H.rx * 0.36, H.ry * 0.3), B); dot(pen, H.rx * (s * 0.33 * (1 - 0.2 * t) + t * 0.27), -H.ry * 0.18, H.rx * 0.075, B); } },
  };
  SP.corgi = {
    name: "Toast", blurb: "Corgi. Tiny legs, huge heart.", color: "#f0a04f", plan: "quad", gait: "scurry", unlock: true,
    body: { legLen: 8, bodyRx: 22, legW: 7.6 },
    pal: { fur: "#f2a650", belly: "#fffaf2", inner: "#ffe2c8", nose: "#2a1a12", blush: "#ffae96", eye: "#2a1a12", ink: "#4a2a12" },
    ears: { type: "pointy", h: 0.88, w: 0.44, angle: 0.55 }, muzzle: "dog", tail: { type: "stub", r: 3.6 }, sock: "#fffaf2",
    headMarks(pen, H) { const t = H.turn, B = "#fffaf2"; pen.flat(pen.ell(H.rx * t * 0.3, -H.ry * 0.2, H.rx * 0.09, H.ry * 0.6), B); for (const s of [-1, 1]) pen.flat(pen.ell(H.rx * (s * 0.45 + t * 0.2), H.ry * 0.5, H.rx * 0.38, H.ry * 0.3), B); },
  };
  SP.fox = {
    name: "Rusty", blurb: "Clever fox. Big fluffy tail.", color: "#ee7a2f", plan: "quad", gait: "bound",
    pal: { fur: "#f0812f", belly: "#ffffff", inner: "#3b2116", nose: "#1c120e", eye: "#1c120e", ink: "#4a1e08", blush: "#ffa07a" },
    ears: { type: "pointy", h: 0.86, tip: "#3b2116", inner: "#fff4ea" }, muzzle: "fox", sock: "#3b2116",
    tail: { type: "fluffy", len: 24, r: [3, 6.2, 6.4, 3.4], tip: "#ffffff" },
  };
  SP.redpanda = {
    name: "Maple", blurb: "Red panda. Fluffy striped tail.", color: "#de6a2c", plan: "quad", gait: "bound", unlock: true,
    pal: { fur: "#e07032", belly: "#3d2219", inner: "#fff4ea", nose: "#1c0f0a", eye: "#1c0f0a", ink: "#3a1a0c", blush: "#ffa07a" },
    ears: { type: "pointy", h: 0.6, w: 0.44, color: "#e07032", inner: "#fff4ea" }, muzzle: "dog", muzzleColor: "#fff8f0", legColor: "#3d2219",
    tail: { type: "fluffy", len: 23, r: [3.2, 5.4, 5.2, 3.6], rings: "#9a3f15" }, belly: false,
    headMarks(pen, H) { const t = H.turn, W = "#fff8f0"; for (const s of [-1, 1]) { dot(pen, H.rx * (s * 0.36 * (1 - 0.25 * t) + t * 0.27), -H.ry * 0.25, H.rx * 0.1, W); pen.flat(pen.ell(H.rx * (s * 0.62 + t * 0.15), H.ry * 0.42, H.rx * 0.22, H.ry * 0.2), W); pen.flat(pen.ell(H.rx * (s * 0.4 * (1 - 0.2 * t) + t * 0.27), H.ry * 0.42, H.rx * 0.08, H.ry * 0.22, 0.2 * s), "#8a3a14"); } },
  };
  // ---- round & fluffy
  SP.hamster = {
    name: "Peanut", blurb: "Hamster. Cheeks full of snacks.", color: "#f3b968", plan: "quad", gait: "scurry", unlock: true,
    body: { legLen: 5, bodyRx: 19, bodyRy: 15, headRx: 20, headRy: 17.5, legW: 6 },
    pal: { fur: "#f5bf72", belly: "#fffaf0", inner: "#ffb6b0", nose: "#ff8fa3", blush: "#ffa898", eye: "#22140a", ink: "#4a2a10" },
    ears: { type: "round", r: 0.26, angle: 0.78 }, muzzle: "cat", headShape: { cheeks: 1 }, tail: { type: "none" },
    headMarks(pen, H) { const t = H.turn; for (const s of [-1, 1]) pen.flat(pen.ell(H.rx * (s * 0.6 + t * 0.14), H.ry * 0.48, H.rx * 0.36, H.ry * 0.32), "#fffaf0"); },
  };
  SP.capybara = {
    name: "Yuzu", blurb: "Capybara. Unbothered. Has an orange.", color: "#a97c50", plan: "quad", gait: "lumber", unlock: true,
    body: { headRx: 19, headRy: 16.5, bodyRx: 22, bodyRy: 14.5, legLen: 11 },
    pal: { fur: "#b08558", belly: "#c49a6c", inner: "#7a5636", nose: "#3a2616", eye: "#1e140a", ink: "#3a2412" },
    ears: { type: "tiny", angle: 0.85 }, muzzle: "capy", tail: { type: "none" }, belly: false, face: { r: 0.13, sep: 0.42 },
    afterHat(pen, H, S, hat) { if (hat) return; const t = H.turn, x = H.rx * t * 0.1, y = -H.ry - 4.2; pen.part(pen.circle(x, y, 4.4), "#ff9a2a", { shade: 0.6, hi: [x - 1.4, y - 1.6, 1.4, 1] }); pen.part(pen.ell(x + 1.2, y - 4.6, 2.2, 1.1, -0.5), "#4fb862", { lw: 0.8, shade: 0.3 }); },
  };
  SP.bear = {
    name: "Honey", blurb: "Bear cub. Sleepy, snuggly.", color: "#946038", plan: "quad", gait: "lumber", unlock: true,
    body: { bodyRy: 14.5, legW: 8 },
    pal: { fur: "#9a663c", belly: "#f0cf9e", inner: "#e8b98a", nose: "#2a160a", blush: "#f2a08a", eye: "#1a0e06", ink: "#2e180a" },
    ears: { type: "round" }, muzzle: "bear", muzzleColor: "#f0cf9e", tail: { type: "stub", r: 3.4 },
  };
  SP.panda = {
    name: "Bao", blurb: "Panda. Eats, sits, rolls.", color: "#2c2c34", plan: "quad", gait: "lumber", unlock: true,
    body: { bodyRy: 14.5, legW: 8 },
    pal: { fur: "#fbfbfd", belly: "#fbfbfd", inner: "#2c2c34", nose: "#121218", blush: "#ffb6c4", eye: "#07070a", ink: "#1a1a22" },
    ears: { type: "round", color: "#2c2c34", inner: "#44444f" }, muzzle: "bear", muzzleColor: "#ffffff", legColor: "#2c2c34", tail: { type: "stub", r: 3.2 }, belly: false,
    headMarks(pen, H) { const t = H.turn; for (const s of [-1, 1]) pen.flat(pen.ell(H.rx * (s * 0.4 * (1 - (s < 0 ? 0.32 : 0.04) * t) + t * 0.27), H.ry * 0.12, H.rx * 0.22, H.ry * 0.27, s * 0.5), "#2c2c34"); },
    bodyMarks(pen, S) { const b = S.body; if (S.view === "front") pen.flat(pen.ell(b.x, b.y - b.ry * 0.75, b.rx * 1.1, b.ry * 0.35), "#2c2c34"); else pen.flat(pen.ell(b.x + b.rx * 0.45, b.y - b.ry * 0.1, b.rx * 0.22, b.ry * 1.2, b.rot + 0.15), "#2c2c34"); },
  };
  SP.koala = {
    name: "Eucy", blurb: "Koala. Big ears, bigger naps.", color: "#9aa3ad", plan: "quad", gait: "lumber", unlock: true,
    pal: { fur: "#a3abb5", belly: "#f4f5f7", inner: "#f4f5f7", nose: "#2b282e", blush: "#ffb3c1", eye: "#121014", ink: "#262a30" },
    ears: { type: "fluffy", angle: 0.95 }, muzzle: "koala", tail: { type: "none" },
  };
  SP.sheep = {
    name: "Cloud", blurb: "Sheep. Mostly fluff.", color: "#f3efe6", plan: "quad", gait: "lumber", unlock: true,
    body: { legW: 5.6, bodyRy: 15 }, headColor: "#f6e6d8", legColor: "#5d4c46",
    pal: { fur: "#fbf8f1", belly: "#fbf8f1", inner: "#ffadb5", nose: "#2a1e1a", blush: "#ff9aa6", eye: "#140e0c", ink: "#3a3030", wool: "#fbf8f1" },
    ears: { type: "droop", color: "#5d4c46", inner: "#8a6e64" }, muzzle: "none", tail: { type: "puff" }, belly: false, face: { nose: false, mouthY: 0.5 },
    behindBody(pen, S) { const b = S.body, p = []; const n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const [x, y] = rot(Math.cos(a) * b.rx * 0.95, Math.sin(a) * b.ry * 0.92, b.rot); p.push(pen.circle(b.x + x, b.y + y, b.ry * 0.42)); } pen.part(p, "#fbf8f1", { shade: 0.8 }); },
    afterHat(pen, H, S, hat) { if (hat) return; const t = H.turn, p = []; for (let i = 0; i < 4; i++) p.push(pen.circle(H.rx * (-0.32 + i * 0.22 + t * 0.08), -H.ry * 0.86 - (i % 2) * 1.8, H.rx * 0.22)); pen.part(p, "#fbf8f1", { shade: 0.6 }); },
  };
  SP.pig = {
    name: "Truffle", blurb: "Piglet. Snout first.", color: "#ffaec0", plan: "quad", gait: "lumber", unlock: true,
    body: { legLen: 10, legW: 6.8 },
    pal: { fur: "#ffb3c4", belly: "#ffc8d5", inner: "#f28aa4", blush: "#ff7a9a", eye: "#2a1018", ink: "#6a2a3c" },
    ears: { type: "fold", h: 0.55, w: 0.4 }, muzzle: "pig", snoutColor: "#ff97b1", tail: { type: "pig" }, belly: false,
  };
  SP.raccoon = {
    name: "Bandit", blurb: "Raccoon. Steals your snacks (and focus).", color: "#8d8a90", plan: "quad", gait: "scurry", unlock: true,
    pal: { fur: "#96939a", belly: "#e2e0e5", inner: "#3a383c", nose: "#121014", eye: "#121014", ink: "#1e1c22", blush: "#b8a0b0" },
    ears: { type: "pointy", h: 0.55, w: 0.42, inner: "#e2e0e5" }, muzzle: "dog", muzzleColor: "#f2f0f4", legColor: "#4a474e",
    tail: { type: "fluffy", len: 22, r: [3, 5, 5, 3.4], rings: "#3a383c" },
    headMarks(pen, H) { const t = H.turn; pen.flat(pen.ell(H.rx * t * 0.27, -H.ry * 0.36, H.rx * 0.65, H.ry * 0.14), "#f2f0f4"); const p = new Path2D(); p.ellipse(H.rx * t * 0.28, H.ry * 0.1, H.rx * 0.82, H.ry * 0.25, 0, 0, TAU); pen.flat(p, "#3a383c"); },
  };
  SP.axolotl = {
    name: "Lotl", blurb: "Axolotl. Always smiling. Frilly.", color: "#ffb3d1", plan: "quad", gait: "scurry", unlock: true,
    body: { legLen: 7, legW: 5.6, headRx: 22, headRy: 17 },
    pal: { fur: "#ffbdd6", belly: "#fff0f6", nose: "#d9608f", blush: "#ff6f9a", eye: "#2a0f1e", ink: "#6a2a4a", gill: "#ff6f9e" },
    ears: { type: "none" }, muzzle: "none", face: { nose: false, mouth: "wide", mouthY: 0.38, eyeY: 0.02, sep: 0.46 },
    tail: { type: "cat", len: 22, r: [4.2, 3.4, 1.2], color: "#ffbdd6" },
    behindHead(pen, H, S) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = s * (0.9 + i * 0.42) + H.turn * 0.25, x = Math.sin(a) * H.rx * 0.88, y = -Math.cos(a) * H.ry * 0.8; const [ex, ey] = [x + Math.sin(a) * 8, y - Math.cos(a) * 8]; pen.part(pen.cap(x, y, ex, ey, 2.4, 1.8), S.pal.gill, { shade: 0.5, lw: 0.9 }); } },
  };
  SP.dragon = {
    name: "Ember", blurb: "Baby dragon. Tiny wings, big plans.", color: "#3cc4a0", plan: "quad", gait: "bound",
    pal: { fur: "#47c9a4", belly: "#ffdf8a", inner: "#2a9a7c", nose: "#0f3a32", eye: "#0f3a32", iris: "#ffb52e", ink: "#0f3a32", blush: "#ff9f8a", wing: "#ff8a5a" },
    ears: { type: "pointy", h: 0.45, w: 0.3, angle: 0.95 }, muzzle: "cat", muzzleColor: "#7ae0c2",
    tail: { type: "cat", len: 22, r: [4.2, 3, 1.6], spade: "#ff8a5a" },
    behindHead(pen, H) { for (const s of [-1, 1]) { const a = s * 0.42 + H.turn * 0.3, x = Math.sin(a) * H.rx * 0.75, y = -Math.cos(a) * H.ry * 0.8; const [tx, ty] = [x + Math.sin(a - s * 0.35) * 9, y - Math.cos(a - s * 0.35) * 9]; pen.part(pen.smooth([[x - 2.6, y + 1], [tx, ty], [tx, ty], [x + 2.6, y + 1]]), "#fff1c9", { shade: 0.5 }); } },
    behindBody(pen, S) {
      if (S.wearsBack || S.view === "front" || S.mode === "sleep") return;
      const { x, y } = S.back, f = S.pose.phase % 2 ? -0.15 : 0;
      const P = [[x, y], [x - 6, y - 12 + f * 10], [x - 10, y - 15 + f * 10], [x - 13, y - 9], [x - 10, y - 7], [x - 11, y - 3], [x - 5, y + 1]];
      pen.part(pen.smooth(P), "#ff8a5a", { shade: 0.6 });
    },
    bodyMarks(pen, S) { if (S.view !== "side" || S.mode === "sleep") return; const b = S.body; for (let i = 0; i < 4; i++) { const [x, y] = rot(b.rx * (-0.5 + i * 0.3), -b.ry * 0.98, b.rot); pen.flat(pen.poly([[b.x + x - 2, b.y + y + 1.5], [b.x + x, b.y + y - 2.6], [b.x + x + 2, b.y + y + 1.5]]), "#2a9a7c"); } },
  };
  SP.unicorn = {
    name: "Sparkle", blurb: "Unicorn. Legendary. Extremely rare.", color: "#f6e9ff", plan: "quad", gait: "prance", unlock: true,
    body: { legLen: 17, legW: 6.4, bodyRy: 13 },
    pal: { fur: "#fbf7ff", belly: "#f3ebff", inner: "#ffc2e0", nose: "#c79ab0", blush: "#ffb3d6", eye: "#2b1840", iris: "#8a5ad2", ink: "#4a2f6a" },
    ears: { type: "pointy", h: 0.62, w: 0.32 }, muzzle: "dog", muzzleColor: "#f3e6ff", paw: "#b58cff", belly: false,
    tail: { type: "fluffy", len: 24, r: [3, 4.6, 4.2, 2.6], color: "#ff8fc7", strands: ["#b58cff", "#ff8fc7", "#7fd4ff"] },
    behindHead(pen, H) { const t = H.turn; const pts = []; for (let i = 0; i < 6; i++) { const a = -0.3 - i * 0.32 + t * 0.2; pts.push(pen.circle(Math.sin(a) * H.rx * 1.0, -Math.cos(a) * H.ry * 0.95 + 1, H.rx * 0.26)); } pen.part(pts, "#ff8fc7", { shade: 0.6 }); for (let i = 1; i < 6; i += 2) { const a = -0.3 - i * 0.32 + t * 0.2; pen.flat(pen.circle(Math.sin(a) * H.rx * 1.02, -Math.cos(a) * H.ry * 0.97 + 1, H.rx * 0.16), i === 3 ? "#7fd4ff" : "#b58cff"); } },
    afterHat(pen, H) { const t = H.turn, x = H.rx * (0.12 + t * 0.28), y = -H.ry * 0.82; const p = pen.poly([[x - 2.6, y + 1.5], [x + 1.5 + t * 2, y - 13], [x + 2.6, y + 1.5]]); pen.part(p, "#ffd35a", { shade: 0.5, inside: (c) => { c.strokeStyle = "#e0a52a"; c.lineWidth = 0.8; for (let k = 0; k < 3; k++) { const yy = y - 2 - k * 3.6; c.beginPath(); c.moveTo(x - 2 + k * 0.6, yy + 1); c.lineTo(x + 2 - k * 0.3, yy - 0.6); c.stroke(); } } }); },
  };

  // ---- upright friends
  SP.bunny = {
    name: "Mochi", blurb: "Fluffy bunny. Hops everywhere.", color: "#f2e9ee", plan: "upright", gait: "hop",
    body: { bodyRx: 16, bodyRy: 16.5, headRx: 21, headRy: 18.5 },
    pal: { fur: "#fdf9fb", belly: "#ffffff", inner: "#ffb6c8", nose: "#ff7fa3", blush: "#ffbfce", eye: "#2b1b24", ink: "#5a3a4a" },
    ears: { type: "long", droop: true }, muzzle: "cat", tail: { type: "puff" }, flight: { pose: "air", wobble: 6 },
    arm(pen, S, side) { const b = S.body, t = S.t, a = S.armA * side; const x = b.x + (t ? 5 + side * 2 : side * b.rx * 0.78), y = b.y - b.ry * 0.15; pen.part(pen.ell(x + Math.sin(a) * 2, y + 4, 3.4, 4.6, a), side < 0 && t ? shadeOf(S.pal.fur) : S.pal.fur, { shade: 0.5 }); },
  };
  SP.penguin = {
    name: "Pip", blurb: "Penguin in a scarf. Waddles.", color: "#33456f", plan: "upright", gait: "waddle",
    body: { bodyRx: 20, bodyRy: 24, headRx: 18.5, headRy: 16, footRx: 6 }, merged: { headY: 0.48 }, footColor: "#ffaa33",
    pal: { fur: "#3a4e7e", belly: "#ffffff", nose: "#ffaa33", blush: "#ff9fb0", eye: "#0e1426", ink: "#121a30" },
    ears: { type: "none" }, face: { nose: false, mouth: "none", eyeY: -0.05, r: 0.2 },
    headMarks(pen, H) { const t = H.turn; pen.flat(pen.ell(H.rx * t * 0.28, H.ry * 0.15, H.rx * 0.95, H.ry * 0.82), "#ffffff"); },
    afterFace(pen, H, S, fi) { const t = H.turn, x = fi.cx + t * 2, y = H.ry * 0.42; const p = t > 0.3 ? pen.poly([[x - 2.6, y - 1.6], [x + 5.5, y + 0.2], [x - 2.6, y + 2]]) : pen.poly([[x - 3, y - 1], [x + 3, y - 1], [x, y + 3.2]]); pen.part(p, "#ffaa33", { lw: 0.8, shade: 0.4 }); },
    arm(pen, S, side) { const b = S.body, t = S.t, a = S.armA * side * 0.6 + (S.mode === "flail" || S.mode === "air" ? -0.9 * side : 0); const x = b.x + (t ? 2 + side * 3 : side * b.rx * 0.92), y = b.y - 3; pen.part(pen.ell(x + Math.sin(a) * 3, y + 5, 3, 8, a + side * 0.18), side < 0 && t ? shadeOf(S.pal.fur) : S.pal.fur, { shade: 0.6 }); },
    afterHat(pen, H, S, hat) {},
    neckDefault: "scarf",
  };
  SP.duck = {
    name: "Pudding", blurb: "Duckling. Waddles, peeps.", color: "#ffd84a", plan: "upright", gait: "waddle", unlock: true,
    body: { bodyRx: 17.5, bodyRy: 16, headRx: 20, headRy: 18 }, footColor: "#ff9a2a",
    pal: { fur: "#ffd94e", belly: "#fff3a6", nose: "#ff9a2a", blush: "#ffae7a", eye: "#2a1a08", ink: "#5a3e0a" },
    ears: { type: "none" }, face: { nose: false, mouth: "none", eyeY: 0, sep: 0.42 },
    afterFace(pen, H, S, fi) { const t = H.turn, x = fi.cx + t * 3, y = H.ry * 0.36; const p = pen.ell(x + t * 2, y, 5 + t * 1.5, 2.6); pen.part(p, "#ff9a2a", { lw: 0.8, shade: 0.4 }); pen.line([[x - 4, y + 0.2], [x + 5 + t * 3, y + 0.2]], "#c46a10", 0.7, false); },
    afterHat(pen, H, S, hat) { if (hat) return; const t = H.turn; pen.part([pen.ell(H.rx * t * 0.1, -H.ry - 1.5, 1.6, 3.5, -0.2), pen.ell(H.rx * t * 0.1 + 2.4, -H.ry - 0.6, 1.4, 2.8, 0.4)], "#ffd94e", { shade: 0.4 }); },
    arm(pen, S, side) { const b = S.body, t = S.t, a = S.armA * side * 0.5 + (S.mode === "flail" ? -1 * side : 0); const x = b.x + (t ? -1 + side * 3 : side * b.rx * 0.85), y = b.y - 1; pen.part(pen.ell(x, y + 2, 5, 3.6, (t ? -0.4 : side * 0.6) + a), side < 0 && t ? shadeOf(S.pal.fur) : S.pal.fur, { shade: 0.6 }); },
  };
  SP.owl = {
    name: "Hoot", blurb: "Owl. Up all night. Very wise.", color: "#9c7350", plan: "upright", gait: "float", unlock: true,
    body: { bodyRx: 22, bodyRy: 23.5, headRx: 20.5, headRy: 17, footRx: 4.2, footRy: 2.6 }, merged: { headY: 0.45 }, footColor: "#ffb340",
    pal: { fur: "#a77b55", belly: "#f6e4c6", nose: "#ffb340", eye: "#1a0f05", iris: "#ff9d1c", ink: "#2e1a0c" },
    ears: { type: "pointy", h: 0.42, w: 0.26, angle: 0.95, tilt: 0.35, inner: "#7a5636" }, face: { nose: false, mouth: "none", r: 0.22, sep: 0.42, eyeY: 0.02 },
    headMarks(pen, H) { const t = H.turn; for (const s of [-1, 1]) pen.flat(pen.ell(H.rx * (s * 0.42 * (1 - (s < 0 ? 0.32 : 0.04) * t) + t * 0.27), H.ry * 0.03, H.rx * 0.36 * (s < 0 ? 1 - 0.18 * t : 1), H.ry * 0.44), "#fff6e2"); },
    afterFace(pen, H, S, fi) { const x = fi.cx + H.turn * 1.5, y = H.ry * 0.36; pen.part(pen.poly([[x - 2, y - 1.6], [x + 2, y - 1.6], [x + H.turn * 1.2, y + 2.6]]), "#ffb340", { lw: 0.7, shade: 0.4 }); },
    bodyMarks(pen, S) { const b = S.body, t = S.t; for (let r = 0; r < 3; r++) for (let i = -1; i <= 1; i++) { const x = b.x + t * b.rx * 0.25 + i * 4 + (r % 2) * 2, y = b.y + b.ry * 0.15 + r * 4; pen.line([[x - 1.4, y], [x, y + 1.2], [x + 1.4, y]], "#c9a272", 0.8); } },
    arm(pen, S, side) { const b = S.body, t = S.t, f = S.mode === "flail" || S.mode === "air" || S.mode === "walk" ? (S.pose.phase % 2 ? -0.8 : -0.3) : 0; const x = b.x + (t ? -b.rx * 0.6 + side * 1.5 : side * b.rx * 0.9), y = b.y + b.ry * (t ? 0.42 : 0.25); pen.part(pen.ell(x, y, t ? 4.6 : 5.5, t ? 8.5 : 10, (t ? 0.35 : side * 0.25) - side * f), side < 0 && t ? shadeOf(S.pal.fur) : mix(S.pal.fur, "#7a5636", 0.3), { shade: 0.6 }); },
  };
  SP.frog = {
    name: "Ribbit", blurb: "Frog. Hops. Ribbits. Vibes.", color: "#6cc24c", plan: "upright", gait: "hop",
    body: { bodyRx: 19.5, bodyRy: 14.5, headRx: 25, headRy: 16.5, footRx: 7, footRy: 3 }, footColor: "#5aae3e",
    pal: { fur: "#77c955", belly: "#effcd2", nose: "#3c7e28", blush: "#ff9f8a", eye: "#173d14", ink: "#1c4a14" },
    ears: { type: "none" }, face: { nose: false, mouth: "wide", eyeY: -0.62, sep: 0.5, r: 0.17, mouthY: 0.3 }, hatScale: 0.82, crownDy: 5,
    behindHead(pen, H) { const t = H.turn; for (const s of [-1, 1]) pen.part(pen.circle(H.rx * (s * 0.5 * (1 - (s < 0 ? 0.32 : 0.04) * t) + t * 0.27), -H.ry * 0.62, H.rx * 0.3), "#77c955", { shade: 0.6 }); },
    arm(pen, S, side) { const b = S.body, t = S.t; const x = b.x + (t ? 7 + side * 2 : side * b.rx * 0.55), y = b.y + b.ry * 0.62; pen.part(pen.ell(x, y, 3.2, 3.6), side < 0 && t ? shadeOf(S.pal.fur) : S.pal.fur, { shade: 0.5 }); },
    bodyMarks(pen, S) { const b = S.body; for (const [dx, dy, r] of [[-0.55, -0.2, 0.12], [-0.25, -0.55, 0.09], [0.1, -0.5, 0.07]]) dot(pen, b.x + b.rx * dx, b.y + b.ry * dy, b.rx * r, "#5aae3e"); },
  };
  SP.robot = {
    name: "Bolt", blurb: "Tiny robot. Beeps. Compiles.", color: "#8fa2b8", plan: "upright", gait: "march", unlock: true,
    body: { bodyRx: 14, bodyRy: 13, headRx: 20, headRy: 16.5, legLen: 7, footRx: 5.4, footRy: 2.8 }, footColor: "#62758c", legColor: "#7488a0",
    pal: { fur: "#a9b9cc", belly: false, eye: "#5cf2c2", ink: "#1a2230", blush: "#ff8aa0" },
    ears: { type: "none" }, face: { nose: false, mouth: "none" }, belly: false,
    robotHead: true,
    arm(pen, S, side) { const b = S.body, t = S.t, a = S.armA * side; const x = b.x + (t ? 2 + side * 3 : side * (b.rx + 1.5)), y = b.y - 3; pen.part(pen.cap(x, y, x + Math.sin(a) * 4, y + 8, 2, 2.2), side < 0 && t ? "#7488a0" : "#8fa2b8", { shade: 0.5 }); pen.part(pen.circle(x + Math.sin(a) * 4, y + 9.5, 2.6), "#62758c", { shade: 0.4 }); },
    bodyMarks(pen, S) { const b = S.body, t = S.t, x = b.x + t * 3; pen.part(pen.rrect(x - 5, b.y - 3, 10, 7, 2), "#2a3446", { lw: 0.7, shade: false }); dot(pen, x - 2, b.y + 0.5, 1.2, "#ff5a6a"); dot(pen, x + 2, b.y + 0.5, 1.2, "#5cf2c2"); },
  };
  // the robot draws its own head: a screen with glowing eyes
  const roboHead = (pen, H, S) => {
    const t = H.turn, rx = H.rx, ry = H.ry;
    pen.part(pen.rrect(-rx, -ry, rx * 2, ry * 2, 6), "#b7c5d6", { shade: 1, hi: [-rx * 0.4, -ry * 0.6, rx * 0.4, ry * 0.2] });
    const sx = -rx * 0.78 + t * rx * 0.12, sw = rx * 1.56 - t * rx * 0.05;
    pen.part(pen.rrect(sx, -ry * 0.62, sw, ry * 1.28, 4.5), "#16202e", { lw: 0.8, shade: false });
    pen.c.fillStyle = "rgba(92,242,194,.08)"; pen.c.fill(pen.rrect(sx + 1, -ry * 0.6 + 1, sw - 2, ry * 0.5, 3));
  };
  const roboFace = (pen, H, S) => {
    const t = H.turn, kind = S.pose.mode === "sleep" ? "closed" : S.pose.eyes, g = "#5cf2c2", c = pen.c;
    const ex = [-H.rx * 0.34 + t * H.rx * 0.18, H.rx * 0.34 + t * H.rx * 0.18], y = -H.ry * 0.05;
    c.fillStyle = g; c.strokeStyle = g; c.lineCap = "round"; c.lineWidth = 2;
    const eyes = ex.map((x) => ({ x, y, r: 3.2, sx: 1 }));
    for (const x of ex) {
      if (kind === "closed" || kind === "blink") { c.beginPath(); c.moveTo(x - 3, y + 1); c.lineTo(x + 3, y + 1); c.stroke(); }
      else if (kind === "happy") { c.beginPath(); c.moveTo(x - 3, y + 1.5); c.lineTo(x, y - 1.5); c.lineTo(x + 3, y + 1.5); c.stroke(); }
      else if (kind === "love") { c.fillStyle = "#ff6a8a"; c.fill(A.heartPath(pen, x, y, 2.8)); c.fillStyle = g; }
      else if (kind === "focus") c.fill(pen.rrect(x - 3, y - 0.5, 6, 2.5, 1));
      else if (kind === "surprised") { c.beginPath(); c.arc(x, y, 3.2, 0, TAU); c.stroke(); }
      else if (kind === "dizzy") { c.beginPath(); for (let i = 0; i <= 20; i++) { const a = i * 0.6, r = i / 20 * 3.2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); }
      else c.fill(pen.rrect(x - 2.4, y - 3.2, 4.8, 6.4, 2.2));
    }
    const mx = t * H.rx * 0.18, my = H.ry * 0.36;
    c.beginPath(); if (kind === "happy" || kind === "love") { c.moveTo(mx - 3, my - 0.5); c.quadraticCurveTo(mx, my + 2.5, mx + 3, my - 0.5); } else { c.moveTo(mx - 2, my); c.lineTo(mx + 2, my); } c.lineWidth = 1.3; c.stroke();
    if (S.pal.blush && kind !== "closed") { c.globalAlpha = 0.5; c.fillStyle = "#ff7a9a"; for (const x of ex) c.fill(pen.ell(x, y + 5.6, 2.4, 1.1)); c.globalAlpha = 1; }
    return { eyes, cx: mx, ny: my, my };
  };
  SP.robot.custom = { head: roboHead, face: roboFace };
  SP.robot.afterHat = (pen, H, S, hat) => { if (hat) return; const t = H.turn, x = t * H.rx * 0.1; pen.line([[x, -H.ry], [x, -H.ry - 6]], "#62758c", 1.4, false); pen.part(pen.circle(x, -H.ry - 7.5, 2.4), "#ff5a6a", { lw: 0.8, shade: 0.4, hi: [x - 0.8, -H.ry - 8.4, 0.8, 0.6] }); };

  // ---- blobs
  SP.ghost = {
    name: "Boo", blurb: "A friendly little ghost. Floats.", color: "#d8d0ff", plan: "blob", gait: "float", unlock: true,
    body: { rx: 23, ry: 25 },
    pal: { fur: "#f6f3ff", blush: "#ffb3d0", eye: "#2b2350", ink: "#3f3470" }, face: { nose: false, eyeY: -0.02, r: 0.19 }, gloss: 0.6,
    shape(pen, S) {
      const B = S.blob, w = S.pose.phase % 2, sway = S.sway * 0.8;
      const top = B.y - B.ry, bot = B.y + B.ry * 0.95, p = new Path2D();
      p.moveTo(B.x - B.rx, B.y);
      p.bezierCurveTo(B.x - B.rx, top - 2, B.x + B.rx, top - 2, B.x + B.rx, B.y);
      p.lineTo(B.x + B.rx + sway, bot - 2);
      const n = 4;
      for (let i = 0; i < n; i++) { const x0 = B.x + B.rx - (i * 2 * B.rx) / n + sway, x1 = x0 - (2 * B.rx) / n; p.quadraticCurveTo((x0 + x1) / 2, bot + ((i + w) % 2 ? 4 : 1.5), x1, bot - 2); }
      p.closePath();
      const arms = [-1, 1].map((s) => pen.ell(B.x + s * (B.rx + 1), B.y + 3 + (S.pose.mode === "flail" ? -4 : 0), 3.6, 5, s * 0.6));
      return [p, ...arms];
    },
  };
  SP.slime = {
    name: "Gloop", blurb: "Slime. Bouncy. Mysterious origins.", color: "#7be08a", plan: "blob", gait: "bounce", unlock: true,
    body: { rx: 27, ry: 21 },
    pal: { fur: "#7fe08e", blush: "#ff9fb0", eye: "#103a1a", ink: "#1c5a2a" }, face: { nose: false, eyeY: 0.1, r: 0.18 }, gloss: 0.7,
    shape(pen, S) {
      const B = S.blob, p = new Path2D(), base = G - B.lift;
      p.moveTo(B.x - B.rx * 1.05, base);
      p.bezierCurveTo(B.x - B.rx * 1.15, base - B.ry * 1.25, B.x - B.rx * 0.5, base - B.ry * 2.1, B.x, base - B.ry * 2.05);
      p.bezierCurveTo(B.x + B.rx * 0.5, base - B.ry * 2.1, B.x + B.rx * 1.15, base - B.ry * 1.25, B.x + B.rx * 1.05, base);
      p.quadraticCurveTo(B.x, base + 1.5, B.x - B.rx * 1.05, base);
      p.closePath();
      return [p];
    },
    bodyMarks(pen, S) { const B = S.blob; pen.flat(pen.ell(B.x + B.rx * 0.45, B.y + B.ry * 0.5, B.rx * 0.12, B.ry * 0.1), "#b8f7c2", 0.7); },
  };

  // the robot's head replaces the usual head + face
  const baseHeadGroup = headGroup;
  A.headGroupFor = (d) => d.custom;
  const oldUpDraw = upDraw;
  A.plans.upright.draw = function (pen, d, S, W) {
    if (!d.custom) return oldUpDraw(pen, d, S, W);
    // same as upDraw, with the custom head
    const save = d.custom;
    const fakeHeadGroup = () => {
      const H = S.head, c = pen.c;
      c.save(); c.translate(H.x, H.y); c.rotate(H.tilt || 0);
      const L = { ...H, x: 0, y: 0 };
      save.head(pen, L, S);
      const fi = save.face(pen, L, S);
      if (W.hat) W.hat(L, fi);
      if (d.afterHat) d.afterHat(pen, L, S, !!W.hasHat);
      if (W.face) W.face(L, fi);
      c.restore();
    };
    const pal = S.pal, b = S.body, U = S.U, t = S.t;
    if (W.back) W.back();
    for (const f of S.feet) pen.part(pen.cap(f.x - 1, S.legsFrom, f.x - 1, f.y - 1, 2.4), f.far ? "#62758c" : "#7488a0", { shade: 0.5 });
    for (const f of S.feet) pen.part(pen.rrect(f.x - U.footRx, f.y - U.footRy, U.footRx * 2, U.footRy * 2, 2), f.far ? "#52647a" : "#62758c", { shade: 0.4 });
    if (t) d.arm(pen, S, -1);
    const bodyP = pen.rrect(b.x - b.rx, b.y - b.ry, b.rx * 2, b.ry * 2, 5);
    pen.part(bodyP, "#a9b9cc", { shade: 1, hi: [b.x - b.rx * 0.4, b.y - b.ry * 0.55, b.rx * 0.4, b.ry * 0.2] });
    pen.within(bodyP, () => d.bodyMarks(pen, S));
    if (W.outfit) W.outfit(bodyP);
    if (W.backOver) W.backOver();
    if (t) d.arm(pen, S, 1); else { d.arm(pen, S, -1); d.arm(pen, S, 1); }
    fakeHeadGroup();
    neckOver(pen, S, W);
  };
})();
