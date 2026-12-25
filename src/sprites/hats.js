// Hats, drawn by hand. Each sits with its bottom row centred on the frame's hat point;
// `side` is an optional version for pets seen side on (a cap's brim points forward).
// Every hat gets the pet's own dark outline wherever it isn't over the pet.
(() => {
  const C = {
    w: "#fbf6ee", W: "#d9d2c6", r: "#e2403f", R: "#b02a33", y: "#ffd23f", Y: "#d9a520", b: "#3f6fd8", B: "#2b4fa8",
    k: "#2f2840", K: "#4a4258", p: "#ff7fb0", P: "#e0558f", u: "#8a5cd6", U: "#6a40b0", g: "#4fb862", o: "#ff8a2a", s: "#f2d27a", S: "#c9a24a", c: "#8fd3ff",
  };
  const hat = (rows, extra = {}) => ({ rows, pal: C, ...extra });
  Object.assign(Sprites.items, {
    beanie: hat([
      ".....www.....",
      "....wwwww....",
      "...rrrrrrr...",
      "..rrRrrrRrr..",
      ".rrrrrrrrrrr.",
      "rrRrrrRrrrRrr",
      "wWwWwWwWwWwWw",
      "WwWwWwWwWwWwW",
    ]),
    crown: hat([
      "y....y....y",
      "yy..yyy..yy",
      "yyyyyyyyyyy",
      "yYryYbYyrYy",
      "YYYYYYYYYYY",
    ]),
    tophat: hat([
      "..kkkkkkk..",
      "..kKkkkkk..",
      "..kKkkkkk..",
      "..kKkkkkk..",
      "..kKkkkkk..",
      "..rrrrrrr..",
      "kkkkkkkkkkk",
    ]),
    party: hat([
      "....y....",
      "...yyy...",
      "....p....",
      "...pyp...",
      "...ppp...",
      "..ppypp..",
      "..yppyp..",
      ".pppppyp.",
      "pypppppyp",
    ]),
    cap: hat([
      "...bbbbb...",
      "..bbbwbbb..",
      ".bbbbbbbbb.",
      "BBBBBBBBBBB",
    ], { side: [
      "...bbbbb.....",
      "..bbbwbbb....",
      ".bbbbbbbbbB..",
      "BBBBBBBBBBBBB",
    ], sideDx: 1 }),
  });
})();
