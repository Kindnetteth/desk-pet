// Desk Pet: hand-drawn pixel sprites.
//
// Every pet frame is a 32x32 picture drawn by hand, one character per pixel ("." is
// see-through, every other letter is a colour from the pet's palette). Each frame also
// says exactly where things go on it:
//   eyes: [[x, y], ...]   top-left pixel of each eye (eyes are 2 wide, 3 tall; expressions are drawn there)
//   hat:  [x, y]          the pixel a hat's bottom-centre sits on (the top of the skull, between the ears)
//   neck: [x, y, w]       where a collar goes (left pixel, row, width)
// Hats and other items are hand-drawn the same way and placed on those points, so an item
// lands on the same spot on every pet in every pose.

(() => {
  const N = 32;
  const S = (window.Sprites = { pets: {}, items: {}, N });

  // a picture from rows of letters → list of [x, y, colour]
  function pixels(rows, pal) {
    const out = [];
    rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = pal[ch]; if (c) out.push([x, y, c]); }));
    return out;
  }

  // ---- eyes: drawn into each 2x3 eye box, so every pet gets every expression
  const EYES = {
    open:      (P, x, y, e) => { P(x, y, e.d); P(x + 1, y, e.hl); P(x, y + 1, e.d); P(x + 1, y + 1, e.iris || e.d); P(x, y + 2, e.d); P(x + 1, y + 2, e.d); },
    blink:     (P, x, y, e) => { P(x, y + 2, e.d); P(x + 1, y + 2, e.d); },
    closed:    (P, x, y, e) => { P(x, y + 2, e.d); P(x + 1, y + 2, e.d); },
    happy:     (P, x, y, e) => { P(x, y + 1, e.d); P(x + 1, y + 1, e.d); P(x - 1, y + 2, e.d); P(x + 2, y + 2, e.d); },
    focus:     (P, x, y, e) => { P(x, y + 1, e.d); P(x + 1, y + 1, e.d); P(x, y + 2, e.iris || e.d); P(x + 1, y + 2, e.d); },
    surprised: (P, x, y, e) => { P(x, y - 1, e.d); P(x + 1, y - 1, e.d); P(x, y, e.d); P(x + 1, y, e.hl); P(x, y + 1, e.d); P(x + 1, y + 1, e.d); P(x, y + 2, e.d); P(x + 1, y + 2, e.d); },
    love:      (P, x, y) => { const r = "#ff3d6e"; P(x - 1, y, r); P(x + 2, y, r); P(x - 1, y + 1, r); P(x, y + 1, r); P(x + 1, y + 1, r); P(x + 2, y + 1, r); P(x, y + 2, r); P(x + 1, y + 2, r); },
    dizzy:     (P, x, y, e) => { P(x, y, e.d); P(x + 1, y, e.d); P(x - 1, y + 1, e.d); P(x + 2, y + 1, e.d); P(x, y + 2, e.d); P(x + 1, y + 2, e.d); },
  };

  // ---- a frame, with eyes and anything it wears
  const cache = new Map();
  function frame(id, name, o = {}) {
    const pet = S.pets[id];
    if (!pet) return null;
    const f = pet.frames[name] || pet.frames[pet.alias && pet.alias[name]] || pet.frames.stand;
    const eyes = o.eyes || "open", wear = o.wear || "";
    const key = id + "|" + name + "|" + eyes + "|" + wear;
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement("canvas"); c.width = c.height = N;
    const g = c.getContext("2d");
    const P = (x, y, col) => { if (col && x >= 0 && y >= 0 && x < N && y < N) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } };
    const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && g.getImageData(x, y, 1, 1).data[3] > 0;
    for (const [x, y, col] of pixels(f.rows, pet.pal)) P(x, y, col);
    // eyes
    const e = { d: pet.pal.e, hl: pet.pal.w || "#ffffff", iris: pet.pal.g };
    const kind = name === "sleep" ? "closed" : eyes;
    for (const [x, y] of f.eyes || []) (EYES[kind] || EYES.open)(P, x, y, e);
    // what it wears (head only for now): the hat's bottom-centre on the frame's hat point
    const items = Object.fromEntries(String(wear).split(",").filter(Boolean).map((s) => s.split(":")));
    if (items.head && f.hat && S.items[items.head]) {
      const it = S.items[items.head], rows = (f.side && it.side) || it.rows;
      const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
      const x0 = f.hat[0] - Math.floor(w / 2) + ((f.side && it.sideDx) || 0), y0 = f.hat[1] - h + 1 + (it.sink || 0);
      const pts = pixels(rows, it.pal), set = new Set(pts.map(([x, y]) => (y0 + y) * 64 + x0 + x));
      // a dark outline round the hat wherever it isn't on the pet, then the hat
      for (const [x, y] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x0 + x + dx, Y = y0 + y + dy;
        if (!set.has(Y * 64 + X) && !on(X, Y)) P(X, Y, pet.pal.o);
      }
      for (const [x, y, col] of pts) P(x0 + x, y0 + y, col);
    }
    cache.set(key, c);
    return c;
  }
  S.frame = frame;
  S.EYES = EYES;
})();
