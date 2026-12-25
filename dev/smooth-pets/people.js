// Desk Pet: the people (original chibi characters).
//
// Each character is a "look": hair behind the head, hair and hats in front, an outfit,
// sleeves and shoes, drawn from smooth shapes in a 64x64 box on one shared rig (the same
// poses for everyone), then scaled into the 100x100 pet box. The face is drawn on top
// so blinking and every expression work. Hats, glasses, collars and capes from the
// wardrobe find the head, neck and shoulders from the same rig.
//   look hooks: back(c, v) behind everything · front(c, v) bangs, locks, hats · outfit(c, v)
//   v = { view: "front"|"side", mode, phase, wave, X (mirror for the far side), F (palette) }

(() => {
  const A = window.PetArt;
  const OX = 2, OY = 0.75, K = 1.5; // 64-box -> 100-box
  function vecPose(mode, phase) {
    // where the body and head sit, and how the legs and arms go (side view faces right)
    const ph = phase || 0;
    if (mode === "front") return { view: "front", dy: 0, hy: 0 };
    if (mode === "sit" || mode === "sleep") return { view: "side", dy: 5, hy: mode === "sleep" ? 1.2 : 0, sit: true, tilt: mode === "sleep" ? 0.16 : 0 };
    if (mode === "crouch") return { view: "side", dy: 3, hy: 0.5, crouch: true };
    if (mode === "air") return { view: "side", dy: -2, hy: 0, air: true };
    const walk = mode === "walk", bob = walk && ph % 2 ? -1 : 0;
    const step = walk ? [2.6, 0, -2.6, 0][ph] : 0, lift = walk ? [[0, 0], [0, 1], [0, 0], [1, 0]][ph] : [0, 0];
    return { view: "side", dy: bob, hy: 0, step, lift, swing: walk ? [-1.6, 0, 1.6, 0][ph] : 0 };
  }
  function vecDraw(c, L, P, pose, between) {
    const G = vecPose(pose.mode, pose.phase), side = G.view === "side";
    const F = (k) => P[k];
    const fill = (k, path) => { c.fillStyle = F(k); c.beginPath(); path(); c.closePath(); c.fill(); };
    const ell = (k, x, y, rx, ry) => fill(k, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
    const line = (k, w, pts) => { c.strokeStyle = F(k); c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.stroke(); };
    const v = { view: G.view, mode: pose.mode, wave: pose.tail ? 1 : 0, G, F, fill, ell, line, c,
      sym: (fn) => { if (side) fn((x) => x, 1); else for (const m of [1, -1]) fn((x) => 32 + (x - 32) * m, m); } };
    const hx = side ? -1 : 0; // the head sits a touch back over the shoulders, side on
    const head = (fn) => { c.save(); c.translate(hx, G.dy + G.hy); if (G.tilt) { c.translate(32, 40); c.rotate(G.tilt); c.translate(-32, -40); } fn(); c.restore(); };
    const body = (fn) => { c.save(); c.translate(0, G.dy); fn(); c.restore(); };
    const legC = L.leg || { leg: "l", shoe: "b" };
    // legs
    const legs = () => {
      if (!side) { for (const x of [29.5, 34.5]) { line(legC.leg, 2.6, [[x, 55.5], [x, 61.2]]); ell(legC.shoe, x + (x < 32 ? -0.3 : 0.3), 62.2, 2.2, 1.3); } return; }
      if (G.sit) { line(legC.leg2 || legC.leg, 2.5, [[31, 59.6 - 0.8], [39.5, 59.4 - 0.8]]); line(legC.leg, 2.6, [[31, 60.2], [40, 60.2]]); ell(legC.shoe, 41.4, 59.4, 1.4, 2.2); return; }
      if (G.crouch) { line(legC.leg2 || legC.leg, 2.5, [[30, 57], [27.6, 59.6], [28.4, 61.6]]); ell(legC.shoe, 29, 62.4, 2.1, 1.2); line(legC.leg, 2.6, [[33.4, 57], [37, 59.2], [35.4, 61.6]]); ell(legC.shoe, 36.4, 62.4, 2.1, 1.2); return; }
      if (G.air) { line(legC.leg2 || legC.leg, 2.5, [[30.2, 53.5], [27, 58]]); ell(legC.shoe, 26.4, 58.8, 1.9, 1.2); line(legC.leg, 2.6, [[33.4, 53.5], [36.8, 58.6]]); ell(legC.shoe, 37.6, 59.4, 2, 1.2); return; }
      const fx = 30.2 - G.step, nx = 33.6 + G.step;
      line(legC.leg2 || legC.leg, 2.5, [[30.4, 55.4 + G.dy], [fx, 61.2 - G.lift[0]]]); ell(legC.shoe2 || legC.shoe, fx + 0.6, 62.2 - G.lift[0], 2.1, 1.2);
      line(legC.leg, 2.6, [[33.4, 55.4 + G.dy], [nx, 61.2 - G.lift[1]]]); ell(legC.shoe, nx + 0.6, 62.2 - G.lift[1], 2.1, 1.2);
    };
    // arms: from the shoulder to the hand (front: both hang by the skirt; side: the far one swings behind)
    const arm = (which) => {
      const s = L.sleeve || "K", hand = "s";
      if (!side) { const X = which > 0 ? (x) => x : (x) => 64 - x; line(s, 2.3, [[X(26.4), 45.6], [X(24.6), 51]]); ell(hand, X(24.5), 52.6, 1.2, 1.2); if (L.cuff) line(L.cuff, 2.3, [[X(24.7), 50.6], [X(24.6), 51.1]]); return; }
      const sw = G.swing || 0, far = which < 0;
      let sh = [far ? 33.6 : 30.6, 45.6], hd;
      if (G.air) hd = far ? [37.5, 41.5] : [25.5, 41.8];
      else if (G.sit) hd = far ? [35.6, 53.8] : [33.4, 54.2];
      else if (G.crouch) hd = far ? [35.4, 52] : [27.4, 52.4];
      else hd = [sh[0] + (far ? -sw : sw) * 1.2, 51.4];
      line(far ? (L.sleeve2 || s) : s, 2.3, [sh, hd]); ell(hand, hd[0], hd[1] + 1.4, 1.15, 1.15);
      if (L.cuff) line(L.cuff, 2.3, [[hd[0], hd[1] - 0.2], [hd[0], hd[1] + 0.1]]);
    };
    // order: what's behind, far arm, legs, torso, head, front hair, near arm
    head(() => L.back && L.back(c, v));
    body(() => { if (side) arm(-1); if (L.puff && !side) v.sym((X) => ell(L.sleeve || "K", X(25.8), 45.8, 2.3, 2.1)); });
    c.save(); legs(); c.restore();
    body(() => { c.fillStyle = F("f"); c.fillRect(side ? 29.6 : 30.4, 41, 3.2, 3.2); L.outfit(c, v); });
    if (!side) body(() => { arm(1); arm(-1); });
    if (between) between();
    head(() => {
      if (side) { ell(L.skull || "H", 31.4, 26.5, 12.8, 12.6); fill("s", () => { c.moveTo(25, 26.5); c.bezierCurveTo(24.6, 35, 29.4, 41.6, 35, 42); c.bezierCurveTo(40, 41.4, 43.4, 35.6, 43.2, 27); }); }
      else { ell(L.skull || "H", 32, 26.5, 13, 12.6); fill("s", () => { c.moveTo(21.8, 26.5); c.bezierCurveTo(21.4, 35, 26, 41.5, 32, 42); c.bezierCurveTo(38, 41.5, 42.6, 35, 42.2, 26.5); }); }
      L.front(c, v);
    });
    if (side) body(() => { arm(1); if (L.puff) ell(L.sleeve || "K", 30.8, 45.6, 2.2, 2); });
    return G;
  }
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
  VEC_LOOKS.lune = { fang: true, puff: true, cuff: "w", sleeve: "K", leg: { leg: "l", shoe: "b" },
    back(c, v) {
      const tail = (X) => { v.fill("H", () => { c.moveTo(X(19.5), 21); c.bezierCurveTo(X(13), 22, X(10.5), 30, X(11.5), 38); c.bezierCurveTo(X(12.2), 45, X(11.5 - v.wave * 0.6), 50, X(14.5), 54.5); c.bezierCurveTo(X(15.6), 49, X(16.8), 44, X(16.6), 38); c.bezierCurveTo(X(16.4), 31, X(17.6), 27, X(20.5), 24.5); });
        v.fill("S", () => { c.moveTo(X(16.6), 28); c.bezierCurveTo(X(15.4), 33, X(15.4), 39, X(15.8), 44); c.bezierCurveTo(X(15.6), 49, X(15.2), 52, X(14.5), 54.5); c.bezierCurveTo(X(16.6), 50, X(17), 44, X(16.8), 38); c.bezierCurveTo(X(16.7), 33, X(17.2), 30, X(18.4), 27); }); };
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
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("k", () => { c.moveTo(27 + s, 44); c.lineTo(37 + s, 44); c.lineTo(37.6 + s, 47); c.lineTo(36.6 + s, 49.5); c.lineTo(41 + s, 54.4); c.lineTo(23 + s, 54.4); c.lineTo(27.4 + s, 49.5); c.lineTo(26.4 + s, 47); });
      if (v.view === "side") { v.fill("w", () => { c.moveTo(29, 43.6); c.lineTo(36.4, 43.6); c.lineTo(35.6, 46.6); c.lineTo(32.4, 45.4); }); v.ell("r", 34.6, 46, 1.4, 1.1); }
      else { v.fill("w", () => { c.moveTo(27, 43.6); c.lineTo(37, 43.6); c.lineTo(35.6, 47); c.lineTo(32, 45.6); c.lineTo(28.4, 47); });
        v.fill("r", () => { c.moveTo(32, 46.4); c.lineTo(29.4, 45); c.lineTo(29.4, 47.9); }); v.fill("r", () => { c.moveTo(32, 46.4); c.lineTo(34.6, 45); c.lineTo(34.6, 47.9); }); v.ell("R", 32, 46.5, 0.9, 0.9); }
      c.fillStyle = v.F("R"); c.fillRect(27.2 + s, 49, 9.6, 1);
      c.fillStyle = v.F("w"); c.fillRect(22.8 + s, 53.8, 18.4, 1.3); for (let x = 23.6; x < 41; x += 2.3) v.ell("w", x + s, 55.3, 1.05, 0.8);
    },
  };

  // Nova: starship captain. A lavender bob with an ahoge and a gold star pin, amber eyes, a navy coat with gold, white boots
  VEC_LOOKS.nova = { sleeve: "k", cuff: "g", leg: { leg: "n", shoe: "w" },
    back(c, v) {
      if (v.view === "side") v.fill("H", () => { c.moveTo(22, 19); c.bezierCurveTo(16, 24, 16.4, 36, 20, 41.5); c.quadraticCurveTo(24, 43, 27.4, 41); c.lineTo(28, 22); });
      else v.fill("H", () => { c.moveTo(19.4, 22); c.bezierCurveTo(17.4, 30, 17.6, 38, 20.6, 42.6); c.quadraticCurveTo(23, 43.6, 24.6, 41); c.lineTo(39.4, 41); c.quadraticCurveTo(41, 43.6, 43.4, 42.6); c.bezierCurveTo(46.4, 38, 46.6, 30, 44.6, 22); });
    },
    front(c, v) {
      if (v.view === "side") { sideBangs(v); shineRing(v, 31.4, 9.6); v.line("H", 1.1, [[31, 14.2], [32.6, 11], [35, 11.6]]); }
      else { v.fill("H", () => bangsPath(v, [[20, 30], [24.6, 31], [29.6, 30.4], [34.4, 31.4], [39.4, 30.6], [44, 30]], [27.4, 27.2, 27.8, 27.2, 27.6]));
        v.sym((X) => v.fill("S", () => { c.moveTo(X(20.4), 30); c.bezierCurveTo(X(20.2), 36, X(21), 40, X(22.6), 42.6); c.lineTo(X(23.4), 42); c.bezierCurveTo(X(22.2), 38, X(22), 34, X(22.2), 29); }));
        shineRing(v); v.line("H", 1.1, [[32, 14.2], [33.4, 11], [35.8, 11.4]]); }
      const sx = v.view === "side" ? 23.6 : 41.4; // the star pin
      v.fill("g", () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.9 : 2.1; c.lineTo(sx + Math.cos(a) * r, 21.6 + Math.sin(a) * r); } });
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("k", () => { c.moveTo(26.6 + s, 44); c.lineTo(37.4 + s, 44); c.lineTo(38.6 + s, 50); c.lineTo(40.4 + s, 55); c.lineTo(23.6 + s, 55); c.lineTo(25.4 + s, 50); });
      c.fillStyle = v.F("g"); c.fillRect(23.8 + s, 54, 16.4, 1.2);
      if (v.view === "side") { v.fill("w", () => { c.moveTo(29, 43.6); c.lineTo(36, 43.6); c.lineTo(34.6, 46.4); }); for (const y of [47.5, 50]) v.ell("g", 34.2, y, 0.8, 0.8); }
      else { v.fill("w", () => { c.moveTo(27, 43.6); c.lineTo(37, 43.6); c.lineTo(32, 47.4); }); for (const y of [48, 50.6]) { v.ell("g", 29.6, y, 0.8, 0.8); v.ell("g", 34.4, y, 0.8, 0.8); }
        v.sym((X) => { c.fillStyle = v.F("g"); c.fillRect(Math.min(X(25.2), X(27.8)), 43.8, 2.6, 1); }); }
    },
  };

  // Ren: hero in training. Spiky teal hair, amber eyes, a white jacket, a red scarf
  VEC_LOOKS.ren = { eyeW: 3, plainLash: true, blush: false, mouth: true, sleeve: "w", leg: { leg: "n", shoe: "r" },
    back(c, v) {
      const spikes = v.view === "side" ? [[19, 24, 14, 22], [20, 30, 14.6, 33], [24, 16, 18, 13]] : [[20, 20, 15, 17], [44, 20, 49, 17], [21, 29, 16.6, 31], [43, 29, 47.4, 31]];
      for (const [x, y, tx, ty] of spikes) v.fill("H", () => { c.moveTo(x, y - 3); c.lineTo(tx, ty); c.lineTo(x + 1, y + 3); });
      if (v.view === "side") sideBack(v, 37);
      // the scarf's tail
      if (v.view === "side") v.fill("r", () => { const w = v.wave; c.moveTo(29, 44); c.quadraticCurveTo(23, 45, 18.6 - w, 48 + w); c.lineTo(19.4 - w, 50.4 + w); c.quadraticCurveTo(24, 47.4, 29.6, 46.4); });
    },
    front(c, v) {
      if (v.view === "side") { sideBangs(v); v.fill("H", () => { c.moveTo(40, 20); c.lineTo(46.4, 24.6); c.lineTo(42.6, 27); }); shineRing(v, 31.4, 9.6); v.line("H", 1.2, [[32, 14], [34.6, 9.6]]); }
      else { v.fill("H", () => bangsPath(v, [[20, 30], [24.4, 31.6], [29.2, 30], [33.6, 32], [38.6, 30.4], [44, 30.2]], [26.6, 27, 26.8, 27.2, 26.8]));
        v.sym((X) => v.fill("H", () => { c.moveTo(X(19.4), 23); c.bezierCurveTo(X(19.4), 30, X(20.4), 34, X(22.6), 37.6); c.lineTo(X(23.6), 30); }));
        shineRing(v); v.line("H", 1.2, [[32.6, 14], [35, 9.4]]); }
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("w", () => { c.moveTo(26.4 + s, 44); c.lineTo(37.6 + s, 44); c.lineTo(38.4 + s, 55); c.lineTo(25.6 + s, 55); });
      if (v.view === "side") c.fillRect(0, 0, 0, 0); else { c.fillStyle = v.F("n"); c.fillRect(31, 45, 2, 9.6); }
      c.fillStyle = v.F("r"); c.fillRect(25.6 + s, 54, 12.8, 1.2);
      v.fill("r", () => { c.moveTo(26.6 + s, 42.6); c.lineTo(37.4 + s, 42.6); c.lineTo(37.6 + s, 45.4); c.lineTo(26.4 + s, 45.4); }); // the scarf, wrapped
      if (v.view !== "side") v.fill("r", () => { c.moveTo(35, 45); c.lineTo(37.4, 45); c.lineTo(37 + v.wave * 0.4, 51); c.lineTo(35.2, 50.6); });
    },
  };

  // Rook: noir detective. A fedora, dark hair, green eyes, a tan trench coat with a belt, a red tie
  VEC_LOOKS.rook = { eyeW: 3, plainLash: true, blush: false, mouth: true, sleeve: "c", cuff: "C", leg: { leg: "n", shoe: "b" }, hairKeys: ["H", "S", "W", "t", "T"], skull: "H",
    back(c, v) { if (v.view === "side") v.fill("H", () => { c.moveTo(22, 21); c.bezierCurveTo(18.6, 25, 18.8, 32, 21.4, 36); c.lineTo(27, 35); c.lineTo(28, 22); }); },
    front(c, v) {
      const side = v.view === "side", ox = side ? -0.6 : 0;
      // short hair: a light fringe under the brim, sideburns down past the ears
      if (side) v.fill("H", () => { c.moveTo(22, 22); c.lineTo(42.6, 22); c.lineTo(42, 26); c.quadraticCurveTo(38, 25, 36, 28.6); c.quadraticCurveTo(33.6, 25.4, 30, 27.6); c.lineTo(28.6, 33); c.lineTo(26, 33); c.lineTo(24, 26); });
      else { v.fill("H", () => bangsPath(v, [[21, 28], [25.6, 29.4], [30.4, 28.4], [35, 29.6], [39.6, 28.6], [43, 28]], [26, 26.4, 26, 26.4, 26.2])); v.sym((X) => v.fill("H", () => { c.moveTo(X(19.6), 23); c.lineTo(X(20.2), 33.6); c.lineTo(X(22.6), 33); c.lineTo(X(23.4), 25); })); }
      // the fedora: a tall crown pinched at the top, a dark band, a wide brim
      v.fill("t", () => { c.moveTo(21.6 + ox, 21); c.lineTo(22.4 + ox, 12.6); c.quadraticCurveTo(26 + ox, 9.4, 30.4 + ox, 10.4); c.lineTo(32 + ox, 11.6); c.lineTo(33.6 + ox, 10.4); c.quadraticCurveTo(38 + ox, 9.4, 41.6 + ox, 12.6); c.lineTo(42.4 + ox, 21); });
      c.fillStyle = v.F("T"); c.fillRect(21.8 + ox, 17.4, 20.4, 2.6);
      v.ell("t", 32 + ox + (side ? 1.6 : 0), 21.4, side ? 18.6 : 17.4, 2.3);
      v.fill("T", () => { const cx0 = 32 + ox + (side ? 1.6 : 0), rx = side ? 18.6 : 17.4; c.ellipse(cx0, 21.9, rx, 1.6, 0, 0.15, Math.PI - 0.15); c.ellipse(cx0, 21.4, rx * 0.9, 1.4, 0, Math.PI - 0.2, 0.2, true); });
      v.line("T", 0.8, [[32 + ox, 11.8], [32 + ox, 16.6]]);
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("c", () => { c.moveTo(26.4 + s, 44); c.lineTo(37.6 + s, 44); c.lineTo(39.4 + s, 56.4); c.lineTo(24.6 + s, 56.4); });
      c.fillStyle = v.F("C"); c.fillRect(25.4 + s, 50, 13.2, 1.3);
      if (v.view === "side") { v.fill("w", () => { c.moveTo(32, 43.6); c.lineTo(36.2, 43.6); c.lineTo(35, 46.4); }); c.fillStyle = v.F("r"); c.fillRect(34.6, 45, 1.2, 3.6); }
      else { v.fill("w", () => { c.moveTo(29.2, 43.6); c.lineTo(34.8, 43.6); c.lineTo(32, 48); }); v.fill("r", () => { c.moveTo(31.2, 44.6); c.lineTo(32.8, 44.6); c.lineTo(33, 49); c.lineTo(32, 50); c.lineTo(31, 49); });
        v.sym((X) => v.fill("C", () => { c.moveTo(X(28.6), 43.6); c.lineTo(X(26.6), 43.8); c.lineTo(X(29.4), 48.4); })); }
    },
  };

  // Kaze: ninja. An indigo hood and mask (only the eyes show), a red headband with tails, steel-blue eyes
  VEC_LOOKS.kaze = { eyeW: 3, plainLash: true, blush: false, masked: true, sleeve: "k", leg: { leg: "k", shoe: "n" }, hairKeys: ["h"], tipShade: "h",
    back(c, v) {
      const w = v.wave, rest = v.mode === "stand" || v.mode === "sit" || v.mode === "sleep";
      // the headband's tails, streaming behind (hanging at rest)
      if (v.view === "side") { if (rest) { v.line("r", 1.3, [[19, 24], [16.6, 29], [17.4, 33]]); v.line("r", 1.2, [[19, 24.6], [18.4, 31]]); } else { v.line("r", 1.3, [[19, 24], [13, 25.6], [9, 23 + w * 2]]); v.line("r", 1.2, [[19, 24.6], [13.6, 28.6], [10.4, 28 - w]]); } }
    },
    front(c, v) {
      // the hood covers everything but a band for the eyes; the mask covers the rest of the face
      const side = v.view === "side", cx = side ? 31.4 : 32;
      v.ell("h", cx, 27, 13.6, 13.4);
      v.fill("h", () => { c.moveTo(cx - 10, 36); c.quadraticCurveTo(cx, 46, cx + 10, 36); });
      c.fillStyle = v.F("s"); if (side) c.fillRect(27, 30.4, 16.4, 6.2); else c.fillRect(23.4, 30.4, 17.2, 6.2);
      c.fillStyle = v.F("r"); c.fillRect(cx - 13.6, 24, 27.2, 2.2); // headband
      c.fillStyle = v.F("x"); c.fillRect(cx - 2 + (side ? 4 : 0), 24.2, 4, 1.8); // its plate
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("k", () => { c.moveTo(26.4 + s, 44); c.lineTo(37.6 + s, 44); c.lineTo(38.2 + s, 55.6); c.lineTo(25.8 + s, 55.6); });
      c.fillStyle = v.F("r"); c.fillRect(25.8 + s, 50, 12.4, 1.8);
      if (v.view !== "side") { v.line("K", 0.8, [[28, 44.4], [32, 48.6]]); v.line("K", 0.8, [[36, 44.4], [32, 48.6]]); }
    },
  };


  // Sunny: a little pop idol. A blonde side ponytail with a flower clip, green eyes, a white and pink dress
  VEC_LOOKS.sunny = { puff: true, sleeve: "w", cuff: "q", leg: { leg: "l", shoe: "q" },
    back(c, v) {
      // one big ponytail, tied high on her left (screen right), swinging a little
      const X = v.view === "side" ? (x) => 65 - x : (x) => x, w = v.wave * 0.6; // (side on, it hangs from the back of her head)
      v.fill("H", () => { c.moveTo(X(44), 19); c.bezierCurveTo(X(52), 21, X(54 + w), 31, X(51.5 + w), 41); c.bezierCurveTo(X(50 + w), 46, X(51 + w), 50, X(48 + w), 53); c.bezierCurveTo(X(47.4), 47, X(47.4), 41, X(48), 35); c.bezierCurveTo(X(48.4), 28, X(46.4), 24, X(43), 22); });
      v.fill("S", () => { c.moveTo(X(48.4), 28); c.bezierCurveTo(X(49.6), 34, X(49.2), 41, X(48.4), 46); c.bezierCurveTo(X(48.2), 50, X(48.4), 52, X(48 + w), 53); c.bezierCurveTo(X(47.2), 48, X(47.2), 42, X(47.8), 36); c.bezierCurveTo(X(48.2), 32, X(47.6), 29, X(46.6), 27); });
      if (v.view === "side") sideBack(v, 36);
    },
    front(c, v) {
      if (v.view === "side") { sideLocks(v); sideBangs(v); shineRing(v, 31.4, 9.6); }
      else { sideLocks(v); v.fill("H", () => bangsPath(v, [[20, 30], [25.2, 31.2], [30.4, 30.6], [35.4, 31.4], [40.4, 30.4], [44, 28.6]], [27.4, 27.6, 27.2, 27.8, 27.2]));
        v.line("S", 0.9, [[35, 15.5], [35.4, 21], [36.4, 27.2]]); shineRing(v); }
      // the flower clip where the ponytail is tied
      const fx = v.view === "side" ? 21.4 : 43.2, fy = 20.4;
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; v.ell("q", fx + Math.cos(a) * 1.6, fy + Math.sin(a) * 1.6, 1.3, 1.3); }
      v.ell("g", fx, fy, 0.9, 0.9);
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("w", () => { c.moveTo(27 + s, 44); c.lineTo(37 + s, 44); c.lineTo(37.4 + s, 49.4); c.lineTo(26.6 + s, 49.4); });
      v.fill("q", () => { c.moveTo(27 + s, 49); c.lineTo(37 + s, 49); c.lineTo(41.4 + s, 54.6); c.lineTo(22.6 + s, 54.6); });
      c.fillStyle = v.F("Q"); for (let x = 24.2; x < 40; x += 3.2) c.fillRect(x + s, 50.6, 0.9, 3.8); // skirt pleats
      c.fillStyle = v.F("w"); c.fillRect(22.6 + s, 54, 18.8, 1.2); for (let x = 23.4; x < 41; x += 2.3) v.ell("w", x + s, 55.4, 1.05, 0.8);
      if (v.view === "side") { v.fill("q", () => { c.moveTo(33.6, 45.4); c.lineTo(36, 44.4); c.lineTo(36, 47); }); }
      else { v.fill("q", () => { c.moveTo(32, 46); c.lineTo(29.2, 44.4); c.lineTo(29.2, 47.6); }); v.fill("q", () => { c.moveTo(32, 46); c.lineTo(34.8, 44.4); c.lineTo(34.8, 47.6); }); v.ell("Q", 32, 46, 0.9, 0.9); }
    },
  };

  // Hazel: a little witch. Long dark-purple hair, a big pointed hat, green eyes, a purple robe with orange trim
  VEC_LOOKS.hazel = { sleeve: "k", cuff: "g", leg: { leg: "n", shoe: "b" }, hairKeys: ["H", "S", "W"],
    back(c, v) {
      if (v.view === "side") v.fill("H", () => { c.moveTo(22, 20); c.bezierCurveTo(15, 26, 15, 40, 17.6, 50); c.quadraticCurveTo(22, 52, 26, 50); c.lineTo(28, 22); });
      else v.fill("H", () => { c.moveTo(19.2, 22); c.bezierCurveTo(16, 32, 16, 42, 18, 51); c.quadraticCurveTo(21, 53, 23.6, 50.6); c.lineTo(40.4, 50.6); c.quadraticCurveTo(43, 53, 46, 51); c.bezierCurveTo(48, 42, 48, 32, 44.8, 22); });
      // the hair's ends, in points
      if (v.view !== "side") for (const x of [19, 21.6, 42.4, 45]) v.fill("S", () => { c.moveTo(x - 1.2, 49); c.lineTo(x, 52.6); c.lineTo(x + 1.2, 49); });
    },
    front(c, v) {
      const side = v.view === "side", ox = side ? -0.6 : 0;
      if (side) { sideLocks(v); sideBangs(v); }
      else { sideLocks(v); v.fill("H", () => bangsPath(v, [[20, 29.6], [24.8, 31.4], [29.8, 30.6], [34.6, 31.2], [39.6, 30.8], [44, 29]], [27.6, 27.4, 27.8, 27.4, 27.6])); }
      // the witch hat: a tall cone that bends back at the tip, an orange band, a wide brim
      v.fill("v", () => { c.moveTo(22.4 + ox, 20.6); c.quadraticCurveTo(27 + ox, 13, 31 + ox, 6); c.quadraticCurveTo(35 + ox, 2, 39.6 + ox, 3.4); c.quadraticCurveTo(35.6 + ox, 5.6, 35.4 + ox, 9); c.quadraticCurveTo(38 + ox, 15, 41.6 + ox, 20.6); });
      v.fill("V", () => { c.moveTo(31 + ox, 6); c.quadraticCurveTo(35 + ox, 2, 39.6 + ox, 3.4); c.quadraticCurveTo(35.6 + ox, 4.8, 34 + ox, 7); });
      c.fillStyle = v.F("g"); c.fillRect(23 + ox, 17.6, 18 + (side ? 0.4 : 0), 2.4);
      v.ell("v", 32 + ox + (side ? 1.6 : 0), 21.2, side ? 19.4 : 18.2, 2.6);
      v.ell("g", 26.4 + ox, 18.8, 1.4, 1.4); // a buckle
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      v.fill("k", () => { c.moveTo(26.6 + s, 44); c.lineTo(37.4 + s, 44); c.lineTo(40.6 + s, 55.6); c.lineTo(23.4 + s, 55.6); });
      c.fillStyle = v.F("g"); c.fillRect(23.4 + s, 54.6, 17.2, 1.2);
      if (v.view === "side") v.ell("g", 34.4, 46.4, 1.2, 1.2);
      else { v.fill("K", () => { c.moveTo(27, 43.6); c.lineTo(37, 43.6); c.lineTo(32, 48.6); }); v.ell("g", 32, 47.2, 1.2, 1.2); }
    },
  };

  // Byte: a gamer girl. Short silver hair, a mint cat-ear hoodie with the hood down, headphones round her neck, violet eyes
  VEC_LOOKS.byte = { sleeve: "j", cuff: "J", leg: { leg: "n", shoe: "w" },
    back(c, v) {
      // the hood, down behind her head, with its little cat ears
      const side = v.view === "side", cx = side ? 29.6 : 32;
      v.ell("j", cx, 31.6, 14.6, 12.4);
      for (const m of side ? [-1] : [1, -1]) { const ex = cx + m * 9.6; v.fill("j", () => { c.moveTo(ex - 3, 24); c.lineTo(ex + m * 2.2, 15.6); c.lineTo(ex + 3, 23); }); v.fill("J", () => { c.moveTo(ex - 1.4, 22.6); c.lineTo(ex + m * 1.4, 18.4); c.lineTo(ex + 1.6, 22.4); }); }
      if (side) v.fill("H", () => { c.moveTo(22, 20); c.bezierCurveTo(18, 25, 18.6, 32, 21.6, 37); c.lineTo(27, 36); c.lineTo(28, 22); });
    },
    front(c, v) {
      if (v.view === "side") { sideBangs(v); shineRing(v, 31.4, 9.6); }
      else { v.fill("H", () => bangsPath(v, [[20, 31], [24, 30], [28.6, 31.6], [33.4, 30.4], [38, 31.4], [42.4, 30], [44.6, 32]], [27.2, 27.6, 27, 27.6, 27, 27.6]));
        v.sym((X) => v.fill("H", () => { c.moveTo(X(19.4), 23); c.bezierCurveTo(X(19.2), 30, X(19.8), 35, X(21.8), 39.4); c.lineTo(X(23.2), 31); }));
        shineRing(v); }
    },
    outfit(c, v) {
      const s = v.view === "side" ? -1.6 : 0;
      // an oversized hoodie with a front pocket
      v.fill("j", () => { c.moveTo(26 + s, 44); c.lineTo(38 + s, 44); c.lineTo(39.4 + s, 54); c.lineTo(24.6 + s, 54); });
      c.fillStyle = v.F("J"); c.fillRect(24.6 + s, 53, 14.8, 1.2);
      if (v.view === "side") c.fillRect(31, 49, 6, 3); else c.fillRect(28.6, 49, 6.8, 3.2);
      // headphones round her neck
      v.line("n", 1.2, v.view === "side" ? [[29.6, 43], [33.6, 44.6], [36.6, 43]] : [[27, 43.2], [32, 45.4], [37, 43.2]]);
      if (v.view === "side") v.ell("y", 36.4, 43.6, 1.5, 1.6); else { v.ell("y", 26.8, 43.6, 1.5, 1.6); v.ell("y", 37.2, 43.6, 1.5, 1.6); }
      c.fillStyle = v.F("n"); c.fillRect(24.8 + s, 54, 14.4, 1.4); // shorts
    },
  };

  // ---------------------------------------------------------------- the smooth face
  function personFace(c, L, P, G, pose) {
    const e = pose.mode === "sleep" ? "sleep" : pose.eyes, side = G.view === "side";
    const dy = G.dy + G.hy, dx = side ? -1 : 0;
    const pen = new A.Pen(c, P.eK, 0.5);
    c.save(); c.translate(dx, dy);
    if (G.tilt) { c.translate(32 - dx, 40 - dy); c.rotate(G.tilt); c.translate(-(32 - dx), -(40 - dy)); }
    const w = L.eyeW || 4, ey = (L.eyeY || 31) + 2.6;
    const eyes = side ? [[w === 4 ? 32 : 32.5, -1, w], [39, 1, 2.2]] : w === 4 ? [[28, -1, 4], [36, 1, 4]] : [[27.5, -1, 3.2], [36.5, 1, 3.2]];
    const out = [];
    const PX = A.pix();
    if (PX) {
      // pixel faces: eyes 4 (or 3) wide in the eye's own colours, a lash on top, blush and a tiny mouth
      const g = (x, y) => A.toGrid(c, x, y);
      const pal = { eye: P.eK, grad: [P.eD, P.eB, P.eL], eyeHL: P.eW || "#ffffff" };
      for (const [x, o, ww] of eyes) {
        const q = g(x, ey);
        out.push({ x, y: ey, r: 2.6, sx: ww / 5 });
        const kind = e === "sleep" ? "closed" : e;
        const w = Math.round(ww), h = w >= 4 ? 5 : 4;
        PX.fx.push({ t: "eye", x: q.x, y: q.y, r: h / 2.1, sx: (w / 1.55) / (h / 2.1), kind, pal });
      }
      if (L.blush !== false && e !== "sleep") for (const [x, y] of side ? [[29.5, 37.6]] : [[24.5, 37.6], [39.5, 37.6]]) { const q = g(x, y); PX.fx.push({ t: "blush", x: q.x, y: q.y, w: 2, col: P.p || "#ffb3c6" }); }
      if (!L.masked && e !== "sleep") { const q = g(side ? 37 : 32, 39.4); if (e === "happy" || e === "love") PX.fx.push({ t: "line", x1: q.x - 1, y1: q.y, x2: q.x, y2: q.y, col: P.m }); else if (e === "surprised") PX.fx.push({ t: "line", x1: q.x - 0.5, y1: q.y, x2: q.x - 0.5, y2: q.y + 1, col: P.m }); else if (L.mouth) PX.fx.push({ t: "line", x1: q.x - 0.5, y1: q.y, x2: q.x - 0.5, y2: q.y, col: P.m2 || P.m }); }
      c.restore();
      return { eyes: e === "sleep" ? [] : out };
    }
    if (e === "sleep") { for (const x of side ? [31, 38.5] : [28, 36]) pen.line([[x - 1.8, ey + 0.4], [x, ey + 1.4], [x + 1.8, ey + 0.4]], P.eK, 0.75); c.restore(); return { eyes: [] }; }
    for (const [x, o, ww] of eyes) {
      const rx = ww / 2, ry = w === 4 ? 2.7 : 2.3;
      out.push({ x, y: ey, r: ry * 0.95, sx: rx / ry });
      if (e === "happy") { pen.line([[x - rx, ey + 0.8], [x, ey - 0.8], [x + rx, ey + 0.8]], P.eK, 0.8); continue; }
      if (e === "blink" || e === "closed") { pen.line([[x - rx - (o < 0 ? 0.6 : 0), ey + 0.9], [x + rx + (o > 0 ? 0.6 : 0), ey + 0.9]], P.eK, 0.75, false); continue; }
      if (e === "love") { pen.part(A.heartPath(pen, x, ey + 0.3, Math.min(rx, 1.9) * 1.05), "#ff4f7d", { lw: 0.3, ink: "#9a1f45", shade: false }); continue; }
      if (e === "dizzy") { const p = new Path2D(); for (let i = 0; i <= 30; i++) { const a = i * 0.5, r = (i / 30) * Math.min(rx, ry); p.lineTo(x + Math.cos(a) * r, ey + Math.sin(a) * r); } pen.stroke(p, P.eK, 0.5); continue; }
      const top = e === "focus" ? ey - ry * 0.25 : ey - ry;
      c.save();
      const clip = new Path2D(); clip.rect(x - rx - 1, top, rx * 2 + 2, ry * 3); c.clip(clip);
      const g = c.createLinearGradient(0, ey - ry, 0, ey + ry);
      g.addColorStop(0, P.eD); g.addColorStop(0.55, P.eB); g.addColorStop(1, P.eL);
      const sr = e === "surprised" ? 0.72 : 1;
      c.fillStyle = "#ffffff"; if (e === "surprised") c.fill(pen.ell(x, ey, rx * 1.05, ry * 1.08));
      c.fillStyle = g; c.fill(pen.ell(x, ey, rx * sr, ry * sr));
      c.fillStyle = P.eK; c.fill(pen.ell(x, ey - ry * 0.12, rx * 0.42 * sr, ry * 0.42 * sr));
      c.fillStyle = P.eW || "#ffffff"; c.fill(pen.circle(x + rx * 0.3 * o * -1, ey - ry * 0.42, Math.min(rx, ry) * 0.36)); c.fill(pen.circle(x - rx * 0.3 * o * -1, ey + ry * 0.45, Math.min(rx, ry) * 0.16));
      c.restore();
      // the lash line, winged at the outer corner
      const lt = top + 0.1;
      pen.line([[x - rx - 0.2, lt + 0.5], [x, lt - 0.15], [x + rx + 0.2, lt + 0.5]], P.eK, 0.95);
      if (!L.plainLash && ww > 2.5) pen.line([[x + o * rx, lt + 0.4], [x + o * (rx + 1.1), lt - 0.6]], P.eK, 0.8, false);
    }
    if (L.blush !== false && e !== "sleep") for (const [x, y] of side ? [[30, 37.6]] : [[25, 37.6], [39, 37.6]]) { c.globalAlpha = 0.55; c.fillStyle = P.p || "#ffb3c6"; c.fill(pen.ell(x, y, 1.9, 0.9)); c.globalAlpha = 1; }
    if (!L.masked) {
      const mx = side ? 37 : 32, my = 39.6;
      if (e === "happy" || e === "love") { const p = new Path2D(); p.moveTo(mx - 1.4, my - 0.3); p.quadraticCurveTo(mx, my + 2, mx + 1.4, my - 0.3); p.closePath(); c.fillStyle = P.m; c.fill(p); if (L.fang) { c.fillStyle = "#fff"; c.fill(pen.poly([[mx + 0.3, my - 0.2], [mx + 1, my - 0.2], [mx + 0.65, my + 0.8]])); } }
      else if (e === "surprised") { c.fillStyle = P.m; c.fill(pen.ell(mx, my + 0.4, 0.7, 0.9)); }
      else pen.line([[mx - 0.8, my], [mx, my + 0.45], [mx + 0.8, my]], P.m2 || P.m, 0.55);
    }
    c.restore();
    return { eyes: out };
  }

  // ---------------------------------------------------------------- the rig as a body plan
  function personSkel(d, p) {
    const mode = { run: "walk", bow: "stand", flail: "air" }[p.mode] || p.mode;
    const G = vecPose(mode, p.phase % 4);
    const side = G.view === "side", dy = G.dy + G.hy;
    const T = (x, y) => [OX + x * K, OY + y * K];
    let [hx, hy] = T(side ? 30.4 : 32, 26.5 + dy);
    if (G.tilt) { const [px, py] = T(32, 40 + dy); const a = G.tilt, x = hx - px, y = hy - py; hx = px + x * Math.cos(a) - y * Math.sin(a); hy = py + x * Math.sin(a) + y * Math.cos(a); }
    const [nx, ny] = T(side ? 31 : 32, 43.4 + G.dy);
    const [bx, by] = T(side ? 30 : 32, 46 + G.dy);
    return { view: side ? "side" : "front", G, mode, sway: [-1, 0, 1, 0][p.tail % 4],
      head: { x: hx, y: hy, rx: 13 * K, ry: 12.6 * K, tilt: G.tilt || 0, turn: side ? 1 : 0 },
      neck: { x: nx, y: ny, a: 5.4 * K, b: 2.2, rot: side ? -0.15 : 0 }, chest: { x: nx + (side ? 2.5 : 0), y: ny + 2.6 },
      back: { x: bx, y: by }, body: { rx: 7 * K } };
  }
  function personDraw(pen, d, S, W) {
    const c = pen.c, L = d.look, P = d.vpal, pose = { ...S.pose, mode: S.mode };
    if (W.back) W.back();
    c.save(); c.translate(OX, OY); c.scale(K, K);
    vecDraw(c, L, P, { ...pose, phase: pose.phase % 4, tail: pose.tail % 2 }, () => { if (!W.neck) return; c.save(); c.scale(1 / K, 1 / K); c.translate(-OX, -OY); W.neck(); c.restore(); });
    const fi = personFace(c, L, P, S.G, pose);
    c.restore();
    // hats and glasses in head space (face positions converted from the 64 box)
    const H = S.head;
    const eyes = fi.eyes.map((e) => ({ x: OX + (e.x + (S.view === "side" ? -1 : 0)) * K - H.x, y: OY + (e.y + S.G.dy + S.G.hy) * K - H.y, r: e.r * K, sx: e.sx }));
    c.save(); c.translate(H.x, H.y); c.rotate(H.tilt || 0);
    const LH = { ...H, x: 0, y: 0 };
    if (W.hat) W.hat(LH, { eyes });
    if (W.face && eyes.length) W.face(LH, { eyes });
    c.restore();
  }
  A.plans.person = { skeleton: personSkel, draw: personDraw, wears: ["head", "face", "neck", "back"] };

  const PEOPLE = {
    ren:   { name: "Ren", blurb: "Hero in training. Never, ever gives up.", color: "#e2403f", unlock: true, vpal: { o: "#1a1420", H: "#66c6c8", S: "#3a9196", W: "#d8fbfa", s: "#fff1e6", f: "#f5bfa0", w: "#ffffff", x: "#d6dbe6", n: "#323a56", r: "#e83f45", R: "#a82a33", eK: "#1a1420", eD: "#b25a10", eB: "#e8901e", eL: "#ffd27a", eW: "#ffffff", m: "#b5505e", p: "#ffb3b3" } },
    nova:  { name: "Nova", blurb: "Starship captain. Course plotted, snacks packed.", color: "#8b74ee", unlock: true, vpal: { o: "#1c1636", H: "#c9b8ff", S: "#8e74e6", W: "#f6f1ff", s: "#fff3ea", f: "#f6bfa2", w: "#ffffff", x: "#d8dcef", k: "#2a3878", K: "#3d4f9e", g: "#ffcf40", n: "#25305f", eK: "#1c1636", eD: "#9a5208", eB: "#e89a1a", eL: "#ffd977", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" } },
    rook:  { name: "Rook", blurb: "Noir detective. Always on the case.", color: "#c9a46a", unlock: true, hatted: true, vpal: { o: "#20160f", H: "#5a4436", S: "#3a2b22", W: "#8a6c56", s: "#fff1e6", f: "#f2b998", w: "#ffffff", c: "#d8b47a", C: "#9c7a48", t: "#6e5240", T: "#2a1c16", n: "#3e3c4a", r: "#d32f3c", b: "#4a2e1a", eK: "#20160f", eD: "#2f6a40", eB: "#4c9a5e", eL: "#a8dcae", eW: "#ffffff", m: "#a8505a" } },
    kaze:  { name: "Kaze", blurb: "Ninja. You won't hear a thing.", color: "#363a5e", unlock: true, hatted: true, vpal: { o: "#12121c", H: "#2c3050", h: "#3a3f68", s: "#fff1e6", f: "#f2b998", k: "#353a62", K: "#252846", n: "#1e2036", r: "#e2304a", x: "#cfd3e0", eK: "#12121c", eD: "#2a5a96", eB: "#4f90d6", eL: "#a6dcff", eW: "#ffffff" } },
    lune:  { name: "Lune", blurb: "A tiny vampire. Up all night, sweet as can be.", color: "#ff7fb6", unlock: true, vpal: { o: "#1c0b17", H: "#ffcfe5", S: "#ea8bbb", W: "#fff7fb", s: "#fff3ea", f: "#f6bfa2", w: "#ffffff", k: "#352a46", K: "#544468", r: "#ff4d6d", R: "#b81d40", l: "#ffffff", b: "#cc3354", eK: "#1c0b17", eD: "#1d3c8c", eB: "#3c84e6", eL: "#9ae8ff", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" } },
    sunny: { name: "Sunny", blurb: "Pop idol in training. Sings to your code.", color: "#ffd25a", vpal: { o: "#24160c", H: "#ffe08a", S: "#e8a83a", W: "#fff8dc", s: "#fff3ea", f: "#f6bfa2", w: "#ffffff", q: "#ff7fae", Q: "#e2508a", g: "#ffd23f", l: "#ffffff", eK: "#24160c", eD: "#1f6a3a", eB: "#3fae5e", eL: "#a8f0b4", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" } },
    hazel: { name: "Hazel", blurb: "A little witch. Brews tea, not trouble. Mostly.", color: "#7a4fb0", unlock: true, hatted: true, vpal: { o: "#160d1e", H: "#6e4a9e", S: "#4a2f72", W: "#b39ae0", s: "#fff3ea", f: "#f2b998", k: "#3e2a5e", K: "#5b4185", v: "#4b3170", V: "#6d4d9c", g: "#ff9a3c", n: "#2a2238", b: "#6a4428", eK: "#160d1e", eD: "#1f6a3a", eB: "#3fae5e", eL: "#b2f2a0", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" } },
    byte:  { name: "Byte", blurb: "Gamer girl. Speedruns your to-do list.", color: "#6fe0c0", unlock: true, vpal: { o: "#151824", H: "#eef0f8", S: "#a9b0cc", W: "#ffffff", s: "#fff3ea", f: "#f2b998", j: "#8ae8cc", J: "#4fbfa0", n: "#2c2f44", y: "#5ad8ff", w: "#ffffff", eK: "#151824", eD: "#4a2a9a", eB: "#8a5ae0", eL: "#d6b8ff", eW: "#ffffff", p: "#ffb3c6", m: "#c84a6a" } },
  };
  for (const [id, p] of Object.entries(PEOPLE)) {
    A.species[id] = { ...p, person: true, plan: "person", gait: "stride", look: VEC_LOOKS[id], pal: { ink: p.vpal.o, fur: p.vpal.s, eye: p.vpal.eK }, wears: p.hatted ? ["face", "neck", "back"] : ["head", "face", "neck", "back"] };
  }
})();
