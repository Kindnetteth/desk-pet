// Desk Pet: things two pets do together. Both windows work out the same scene from the same
// seed and play their own half on the same clock (see moves.js).
//
//   Together.make({ scene: "together", kind, seed, S, a: {id, x}, b: {id, x}, lo, hi, floor, acts })
//   KINDS: dance · ball · copy · trade · leap · stare. `winner` is set for the ones you can lose.
window.Together = (() => {
  const sgn = (v) => (v < 0 ? -1 : 1), R = Math.round;
  // one beat of a dance: s mirrors it for the partner
  const STEPS = {
    *sway(P, A, n, s) { for (let i = 0; i < n; i++) { P.rec(A, "front", 0, Math.sin((i / n) * 6.283) * 9 * s, "happy"); yield; } },
    *turn(P, A, n) { for (let i = 0; i < n; i++) { if (i === n >> 1 || i === 0) A.d = -A.d; P.rec(A, "stand", 0, 0, "happy"); yield; } },
    *hop(P, A, n) { for (let i = 0; i < n; i++) { const q = i / n; A.lift = q < 0.75 ? 4 * (q / 0.75) * (1 - q / 0.75) * P.S * 0.2 : 0; A.sq = q < 0.75 ? 1 : 0.88; P.rec(A, q < 0.75 ? "air" : "crouch", 0, 0, "happy"); yield; } A.lift = null; A.up = 0; A.sq = 1; },
    *dip(P, A, n) { for (let i = 0; i < n; i++) { P.rec(A, i < n * 0.55 ? "bow" : "stand", 0, 0, "happy"); yield; } },
    *slide(P, A, n, s) { const x0 = A.x; for (let i = 0; i < n; i++) { A.x = x0 + Math.sin((i / n) * 3.1416) * P.S * 0.16 * s; P.rec(A, "walk", (i >> 2) % 4, 0, "happy"); yield; } A.x = x0; },
    *spin(P, A, n) { const d = A.d; for (let i = 0; i < n; i++) { const k = Math.floor((i / n) * 4); A.d = k === 0 ? d : k === 2 ? -d : A.d; P.rec(A, k % 2 ? "front" : "stand", 0, 0, "happy"); yield; } A.d = d; },
    *crouch(P, A, n) { for (let i = 0; i < n; i++) { P.rec(A, i < n * 0.6 ? "crouch" : "front", 0, 0, "happy"); yield; } },
  };
  const proud = function* (P, A) { if (A.person) return yield* P.clip(A, window.Moves.WIN[A.id]); yield* STEPS.hop(P, A, 26); yield* P.wait(A, 0.6, "front", "happy"); };
  const oops = function* (P, A) { if (A.person) return yield* P.clip(A, "trip"); yield* P.wait(A, 0.7, "sleep", "dizzy"); yield* P.wait(A, 0.5, "sit", "dizzy"); };

  function make(o) {
    const P = window.Moves.stage({ ...o, dock: null }), { S } = P, A = P.mk("a", o.a.id, o.a.x, sgn(o.b.x - o.a.x)), B = P.mk("b", o.b.id, o.b.x, sgn(o.a.x - o.b.x)), side = A.d, at = { a: 0, b: 0 }, kind = o.kind;
    const meet = function* (M, m = "stand", e) { at[M.who]++; const n = at[M.who]; for (let i = 0; i < 60 * 16 && !(at.a >= n && at.b >= n); i++) { P.rec(M, m, 0, 0, e); yield; } };
    const names = Object.keys(STEPS), pickStep = (not) => { let k; do k = names[Math.floor(P.rand() * names.length)]; while (k === not); return k; };
    let winner = null, parts;
    if (kind === "dance") { // a routine of their own: the first half together, then mirrored, then a finish
      const phrase = []; for (let k = 0; k < 4; k++) phrase.push(pickStep(phrase[k - 1])); const list = [...phrase, ...phrase.map((s) => (P.rand() < 0.3 ? pickStep(s) : s))], beat = 26 + R(P.rand() * 8);
      const part = (M, s) => (function* () { const f = M.d; if (M.who === "b") yield* P.wait(M, 0.08, "front"); for (let k = 0; k < list.length; k++) { if (k % 3 === (M.who === "a" ? 0 : 1)) P.puff(M, "note"); M.d = f; yield* STEPS[list[k]](P, M, beat, s); } M.d = f; yield* meet(M, "front", "happy"); yield* proud(P, M); })();
      parts = [part(A, 1), part(B, -1)];
    } else if (kind === "ball") { // keepy-uppy: head it back and forth until someone misses
      const hits = 4 + Math.floor(P.rand() * 5), missBy = hits % 2 ? B : A, gap = B.x - A.x; winner = missBy === A ? "b" : "a"; let turn = 0;
      const u = S / 64, T = 0.68, far = Math.abs(gap) / u; let ball = null;
      const throwTo = (M, last) => { if (ball) ball.take(); ball = P.toss(M, "ball", { x: 4, y: 48, d: sgn((M === A ? B : A).x - M.x), vx: (far - 8) / T, vy: 210 + (last ? 30 : 0), g: 618, bounce: 0.6, rest: 1.6 }); };
      const part = (M, me) => (function* () {
        yield* P.wait(M, 0.3, "crouch", "happy"); yield* meet(M);
        for (let k = 0; k <= hits; k++) {
          const mine = k % 2 === me; // whoever's turn it is meets the ball in the air
          if (mine) { const miss = k === hits; if (k) yield* P.wait(M, 0.34, "stand", "focus"); if (miss) { P.puff(M, "bang"); yield* oops(P, M); break; }
            for (let i = 0; i < 20; i++) { const q = i / 20; M.lift = 4 * q * (1 - q) * S * 0.16; if (i === 9) throwTo(M, k === hits - 1); P.rec(M, "air", 0, 0, "happy"); yield; } M.lift = null; M.up = 0; }
          else { const miss = k === hits; if (miss) { yield* P.wait(M, 0.7, "stand", "surprised"); yield* proud(P, M); break; } yield* P.wait(M, (k ? 0.34 : 0) + 20 / 60, "stand", "focus"); }
        }
      })();
      parts = [part(A, 0), part(B, 1)];
    } else if (kind === "copy") { // do what I do, faster and faster
      const rounds = 4 + Math.floor(P.rand() * 2), slip = P.rand() < 0.6; winner = slip ? "a" : "b"; const steps = []; for (let k = 0; k < rounds; k++) steps.push(pickStep(steps[k - 1]));
      parts = [(function* () { for (let k = 0; k < rounds; k++) { const n = R(34 - k * 4); yield* STEPS[steps[k]](P, A, n, 1); A.d = side; yield* P.wait(A, n / 60, "stand"); } yield* meet(A, "stand", slip ? "surprised" : "open"); yield* (slip ? proud(P, A) : P.wait(A, 0.8, "sit", "surprised")); })(),
        (function* () { for (let k = 0; k < rounds; k++) { const n = R(34 - k * 4); yield* P.wait(B, n / 60, "stand", "focus"); if (slip && k === rounds - 1) { P.puff(B, "question"); yield* meet(B); yield* oops(P, B); return; } yield* STEPS[steps[k]](P, B, n, -1); B.d = -side; } yield* meet(B); yield* proud(P, B); })()];
    } else if (kind === "leap") { // leapfrog, away and back
      const gap = Math.abs(B.x - A.x), ahead = side > 0 ? o.hi - B.x : B.x - o.lo, behind = side > 0 ? A.x - o.lo : o.hi - A.x, go = ahead >= behind ? side : -side, n = Math.max(1, Math.min(4, Math.floor(Math.max(ahead, behind) / gap)));
// whoever's at the back hops over; the other one keeps its head down until they've landed
      const other = (M) => (M === A ? B : A), hop = function* (M) { const Q = other(M); M.d = sgn(Q.x - M.x); if (Math.abs(Q.x - M.x) < S) yield* P.stepBack(M, Q.x - M.d * S * 1.1); if (P.w.over(M, Q, "hop", 2.1)) { while (M.air || M.roll > 0) { P.step(M, 0, 0); yield; } } M.v = 0; Q.duck = 0; M.d = go; };
      const down = function* (M, n0, e) { for (let i = 0; i < 60 * 4 && !(at[other(M).who] >= n0); i++) { P.rec(M, "crouch", 0, 0, e); yield; } };
      const fits = (x) => x > o.lo && x < o.hi, ends = (M) => { const Q = other(M), back = (M.x - Q.x) * go < 0 ? M : Q; return [back, back === M ? Q : M]; };
      const turn = function* (M, J, e) { if (J === M) yield* hop(M); else { M.d = sgn(J.x - M.x); yield* down(M, at[M.who] + 1, e); } M.d = go; };
      const part = (M) => (function* () {
        for (let k = 0; k < n; k++) { yield* meet(M, "crouch", "happy"); const [back, lead] = ends(M); if (!fits(lead.x + go * S * 1.2)) break; yield* turn(M, back, k % 2 ? "happy" : "surprised"); }
        yield* meet(M);
        // the wrong way round for going home? One more, back over (against the wall it's the front one that hops)
        if ((A.x - B.x) * (o.a.x - o.b.x) < 0) { const [back, lead] = ends(M); yield* turn(M, fits(lead.x + go * S * 1.2) ? back : lead, "happy"); yield* meet(M); }
        // and back, whoever's in front setting off first
        const home = M === A ? o.a.x : o.b.x, d = sgn(home - M.x), Q = other(M); if (Math.abs(home - M.x) > 2 && (Q.x - M.x) * d > 0) yield* P.wait(M, 0.35, "stand", "happy"); yield* P.go(M, home, { px: 230 }); })();
      parts = [part(A), part(B)];
    } else if (kind === "stare") { // nobody blink
      winner = P.rand() < 0.5 ? "a" : "b"; const len = 2.6 + P.rand() * 2.4;
      const part = (M) => (function* () { yield* meet(M); const n = R(len * 60); for (let i = 0; i < n; i++) { const k = i / n; P.rec(M, "stand", 0, k > 0.45 ? Math.sin(i * 1.4) * 2.2 * k : 0, k > 0.8 && M.who !== winner ? "surprised" : "focus"); yield; } if (M.who !== winner) { yield* P.wait(M, 0.35, "stand", "closed"); P.puff(M, "sweat"); yield* P.wait(M, 1.1, "sit", "dizzy"); } else { yield* P.wait(M, 0.6, "stand", "focus"); yield* proud(P, M); } })();
      parts = [part(A), part(B)];
    } else { // trade: watch this! Then the other one has a go
      const show = function* (M, name) { const f = M.d, act = (window.Life.ACTS[M.id] || {})[name]; if (act) yield* act[2](P, M, M.x, M.x, f); M.lift = null; M.up = 0; if (Math.abs(M.x - (M === A ? o.a.x : o.b.x)) > 2) yield* P.go(M, M === A ? o.a.x : o.b.x, { px: 120 }); M.d = f; };
      const watch = function* (M, done, clap) { for (let i = 0; i < 60 * 9 && !done(); i++) { P.rec(M, "sit", 0, 0, i % 160 > 152 ? "closed" : i > 70 ? "happy" : "open"); yield; } if (clap) yield* (M.person ? P.clip(M, "talk.wow") : STEPS.hop(P, M, 26)); };
      let aDone = false, bDone = false;
      parts = [(function* () { yield* show(A, o.acts.a); aDone = true; yield* watch(A, () => bDone, true); })(), (function* () { yield* watch(B, () => aDone, true); yield* show(B, o.acts.b); bDone = true; })()];
    }
    P.run([A, parts[0]], [B, parts[1]]);
    // back where they stood, facing each other
    P.run([A, (function* () { if (Math.abs(A.x - o.a.x) > 2) yield* P.go(A, o.a.x); })()], [B, (function* () { if (Math.abs(B.x - o.b.x) > 2) yield* P.go(B, o.b.x); })()]);
    A.x = o.a.x; B.x = o.b.x; A.d = side; B.d = -side; for (const M of [A, B]) { M.v = 0; M.up = 0; M.lift = null; M.air = null; M.sq = 1; M.f = P.gy(M.x); P.rec(M, "stand"); } P.tick();
    return { n: A.t.x.length, a: A.t, b: B.t, fx: P.fx, winner };
  }
  // what gets said before and after, whoever wins
  const LINES = {
    dance: { go: ["Dance with me.", "This part's my favorite. Come on!", "I made up a routine. Follow me.", "Feel that? That's a beat.", "One song. Just one."], end: ["We should do that on a stage.", "You've got rhythm. Some.", "My feet did things I didn't ask for.", "Again tomorrow?", "Nobody saw that. Good."] },
    ball: { go: ["I found a ball. Don't let it drop.", "Heads up!", "Keep it in the air. Ready?", "Ball. You. Me. Now."], end: ["That one was the wind.", "So close to a record.", "My head hurts. Worth it.", "Who taught you to aim?"] },
    copy: { go: ["Do what I do.", "Copy me. If you can.", "Let's see how fast you learn.", "Follow along!"], end: ["Too fast?", "You were like a mirror.", "I made that last one up.", "Next time you lead."] },
    trade: { go: ["Watch this.", "I've been practicing something.", "You show me yours, I'll show you mine.", "Wanna see something?"], end: ["Okay, that was good.", "Teach me that one.", "I've seen better. By me.", "How do you even think of that?"] },
    leap: { go: ["Leapfrog. You're the frog.", "Stay low. I'm coming over.", "Don't stand up."], end: ["You're taller than you look.", "I felt your ears.", "My knees. Do I have knees?"] },
    stare: { go: ["Staring contest. Now.", "Don't blink.", "Look at me. No, really look."], end: ["You blinked.", "There was something in my eye.", "I could've gone all day.", "That was weirdly nice."] },
  };
  return { make, LINES, KINDS: Object.keys(LINES), STEPS };
})();
