// What you're into: the question your pet asks once, and the same choices in Settings.
// The app hands its goals out to whatever you pick (src-tauri/src/hobbies.rs), so every friend,
// outfit and color can be earned by anyone. Picking nothing is fine too: then everything counts.
(() => {
  const P = { k: "#2B2235", w: "#FFFFFF", c: "#F6EAD2", y: "#FFD23F", o: "#FF8A2A", r: "#E2494F", p: "#FF8FB8", b: "#5AA9F0", B: "#2F6FC4", g: "#5CC46A", u: "#8A6CF6", t: "#C98A4B", T: "#8F5A2C", d: "#6E679A", s: "#B9B4C7" };
  // 14 x 14 pixels each
  const ART = {
    videos: ["..............", ".kkkkkkkkkkkk.", ".kwwkkwwkkwwk.", ".kwkkwwkkwwkk.", ".kkkkkkkkkkkk.", ".kddddddddddk.", ".kdddkkdddddk.", ".kdddkyykdddk.", ".kdddkyyykddk.", ".kdddkyykdddk.", ".kdddkkdddddk.", ".kddddddddddk.", ".kkkkkkkkkkkk.", ".............."],
    music: ["......kkkkkk..", ".....kkoooook.", ".....kooooook.", ".....kookkkkk.", ".....kok...kk.", ".....kok..kok.", ".....kok..kok.", ".....kok..kok.", "..kkkkok.kkok.", ".koooook.koook", "kowooookkowook", "kooooook.koook", ".kooook...kkk.", "..kkkk........"],
    art: ["....kkkkkk....", "..kkttttttkk..", ".kttrrttbbttk.", ".kttrrttbbttk.", "kttttttttttttk", "ktyyttttttggtk", "ktyyttttttggtk", "kttttttkkttttk", "kttuuttkktttk.", ".ktuutttkkkk..", ".ktttttttk....", "..kkttttkk....", "....kkkk......", ".............."],
    code: ["..............", "kkkkkkkkkkkkkk", "kssssssssssssk", "kkkkkkkkkkkkkk", "kddddddddddddk", "kdgddddddddddk", "kddgddddddddkk", "kdddgdddddddkk", "kddgddddddddkk", "kdgddwwwwdddkk", "kddddddddddddk", "kkkkkkkkkkkkkk", "..............", ".............."],
    games: ["..............", "..............", "..kkk....kkk..", ".kuuukkkkuuuk.", "kuuwuuuuuuyuuk", "kuuwuuuuuuuuuk", "kuwwwuuuurugbk", "kuuwuuuuuuuuuk", "kuuwuuuuuupuuk", "kuuuukkkkuuuuk", "kuuuk....kuuuk", ".kkk......kkk.", "..............", ".............."],
    writing: ["..........kk..", ".........kppk.", "........kpppk.", ".......kykpk..", "......kyyyk...", ".....kyyyk....", "....kyyyk.....", "...kyyyk......", "..kyyyk.......", "..kcyk........", ".kcck.........", ".kkk..........", "...kkkkkkkkkk.", ".............."],
    school: ["..............", "......kk......", "....kkddkk....", "..kkddddddkk..", "kkddddddddddkk", "..kkddddddkkyk", "...kkkddkkk.yk", "...kddkkddk.yk", "...kddddddk.yk", "...kddddddk.yk", "....kddddk.kok", ".....kkkk..kok", "............k.", ".............."],
    work: ["..............", ".....kkkk.....", "....kk..kk....", ".kkkkkkkkkkkk.", "kttttttttttttk", "kttttttttttttk", "kttttttttttttk", "kTTTTTyyTTTTTk", "kkkkkkyykkkkkk", "kttttttttttttk", "kttttttttttttk", "kTTTTTTTTTTTTk", ".kkkkkkkkkkkk.", ".............."],
    reading: ["..............", "..............", ".kkkkk..kkkkk.", "kcccccccccccck", "kcssscckcssscc".slice(0, 13) + "k", "kccccckkccccck", "kcssscckcssscc".slice(0, 13) + "k", "kccccckkccccck", "kcssscckcssscc".slice(0, 13) + "k", "kccccckkccccck", "kbbbbbkkbbbbbk", ".kkkkkkkkkkkk.", "..............", ".............."],
    shows: ["..kk.kkk.kk...", ".kcckcccccck..", "kcycccyccycck.", "kccccccccccck.", ".kkkkkkkkkkk..", ".krrwwrrwwrk..", ".krrwwrrwwrk..", ".krrwwrrwwrk..", "..krwwrrwwk...", "..krwwrrwwk...", "..krwwrrwwk...", "..krwwrrwwk...", "...kkkkkkk....", ".............."],
  };
  const LIST = [["videos", "Videos"], ["music", "Music"], ["art", "Art & design"], ["code", "Coding"], ["games", "Gaming"], ["writing", "Writing"], ["school", "School"], ["work", "Office work"], ["reading", "Reading"], ["shows", "TV & films"]];
  const pics = {};
  function pic(id) {
    if (pics[id]) return pics[id];
    const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = 14;
    ART[id].forEach((r, y) => [...r].forEach((c, x) => { if (P[c]) { g.fillStyle = P[c]; g.fillRect(x, y, 1, 1); } }));
    return (pics[id] = cv.toDataURL());
  }
  const clean = (l) => LIST.map((x) => x[0]).filter((id) => (l || []).includes(id));
  const label = (id) => (LIST.find((x) => x[0] === id) || [, id])[1];
  // the grid of choices. `picked` is changed in place, in the order you pick
  function grid(picked, onChange) {
    const box = document.createElement("div"); box.className = "hobs"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "What you're into");
    for (const [id, name] of LIST) {
      const b = document.createElement("button"), on = () => picked.includes(id);
      const show = () => { b.className = "hob" + (on() ? " on" : ""); b.setAttribute("aria-pressed", String(on())); };
      b.type = "button"; b.innerHTML = `<img alt="" src="${pic(id)}"><span>${name.replace("&", "&amp;")}</span>`; show();
      b.addEventListener("click", (e) => { e.stopPropagation(); const i = picked.indexOf(id); if (i < 0) picked.push(id); else picked.splice(i, 1); show(); onChange && onChange(picked); });
      box.append(b);
    }
    return box;
  }
  window.Hobbies = { LIST, ART, pic, clean, label, grid };
})();
