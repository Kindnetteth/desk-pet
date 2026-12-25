// Desk Pet: friendships between pets.
//
// Every pair of pets has its own history: when they met, how often they've hung out, who won the
// races, what they gave each other, which stories they've already told. Switch pets and the new
// one has its own friends (or none yet). Kept on this Mac only.
//
//   Friends.of(a, b)            what these two remember
//   Friends.stage(a, b)         0 strangers · 1 new friends · 2 friends · 3 good friends · 4 best friends
//   Friends.hello(host, guest)  { kind (how they greet, see MEET in moves.js), lines: [["h"|"g", text]] }
//   Friends.story(host, guest)  the next chapter only these two have, once each
window.Friends = (() => {
  const KEY = "dp-pairs", key = (a, b) => (a < b ? a + "|" + b : b + "|" + a);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
  const save = (m) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} };
  const pick = (l) => l[Math.floor(Math.random() * l.length)], DAY = 864e5;
  const isP = (id) => window.Moves.isPerson(id);

  // who clicks with whom, and who can't resist competing
  const RIVALS = ["kaze|ren", "cat|shiba", "blackcat|cat", "fox|raccoon", "byte|nova", "lune|sunny", "dragon|unicorn", "bunny|fox", "corgi|shiba", "kaze|rook", "hamster|raccoon", "kaze|raiden", "momo|ren"];
  const PALS = ["byte|robot", "hazel|blackcat", "hazel|frog", "lune|ghost", "nova|robot", "ren|sunny", "kaze|cat", "rook|owl", "rook|raccoon", "sunny|corgi", "ren|shiba", "ren|dragon", "capybara|duck", "bear|redpanda", "koala|panda", "bunny|sheep", "duck|frog", "axolotl|slime", "owl|blackcat", "pig|hamster", "penguin|capybara", "byte|hamster", "nova|penguin", "lune|blackcat", "hazel|owl", "kaze|fox", "unicorn|sheep", "shiro|ghost", "shiro|fox", "shiro|lune", "raiden|ren", "koala|raiden", "raiden|sheep", "raiden|shiro", "momo|pig", "bear|momo", "momo|sunny", "hamster|momo", "momo|raiden"];
  const has = (L, a, b) => L.includes(a + "|" + b) || L.includes(b + "|" + a);
  const rivals = (a, b) => { const p = of(a, b); return has(RIVALS, a, b) || (p.races || 0) >= 4 && Math.abs((p.w && p.w[a] || 0) - (p.w && p.w[b] || 0)) <= 1; };

  function of(a, b) { return load()[key(a, b)] || { n: 0, pts: 0 }; }
  const level = (p) => (!p.n ? 0 : p.pts >= 22 ? 4 : p.pts >= 11 ? 3 : p.pts >= 4 ? 2 : 1);
  const stage = (a, b) => level(of(a, b));
  const label = (a, b) => (rivals(a, b) && stage(a, b) >= 2 ? (stage(a, b) >= 4 ? "Best rivals" : "Friendly rivals") : ["Haven't met", "New friends", "Friends", "Good friends", "Best friends"][stage(a, b)]);
  function remember(a, b, ev) {
    const m = load(), p = m[key(a, b)] || { n: 0, pts: 0, first: Date.now() };
    p.n++; p.last = Date.now(); p.pts += (ev.quick ? 0.5 : 1) + (ev.act ? 0.5 : 0) + (ev.long ? 0.5 : 0) + (has(PALS, a, b) ? 0.5 : 0);
    if (ev.act && !ev.quick) p.act = ev.act;
    if (ev.acts && ev.acts.length) p.acts = [...(p.acts || []), ...ev.acts].slice(-4); // (so next time it's something else)
    if (ev.winner) { p.w = p.w || {}; p.w[ev.winner] = (p.w[ev.winner] || 0) + 1; p.races = (p.races || 0) + 1; p.lw = ev.winner; }
    if (ev.gift) p.gift = { from: ev.giftFrom, what: ev.gift };
    if (ev.bit != null) p.bit = ev.bit;
    m[key(a, b)] = p; m._recent = [b, ...(m._recent || []).filter((x) => x !== b)].slice(0, 4); save(m);
    return p;
  }
  const mark = (a, b, f) => { const m = load(), p = m[key(a, b)] || { n: 0, pts: 0, first: Date.now() }; f(p); m[key(a, b)] = p; save(m); };
  // before pairs were kept, visits were counted per visitor only: they go to the pet who was here
  function migrate(me) { const m = load(); if (m._v) return; let old = {}; try { old = JSON.parse(localStorage.getItem("dp-friends") || "{}"); } catch {}
    for (const id in old) { const o = old[id]; if (id === me || !o || !o.visits || m[key(me, id)]) continue; const w = {}; if (o.wins) w[me] = o.wins; if (o.losses) w[id] = o.losses; m[key(me, id)] = { n: o.visits, pts: o.visits * 1.5, first: o.last, last: o.last, act: o.lastAct, w, races: (o.wins || 0) + (o.losses || 0), lw: o.lastWinner === "host" ? me : o.lastWinner === "guest" ? id : undefined, gift: o.gift ? { from: id, what: o.gift } : undefined }; }
    m._v = 1; save(m); }
  const list = (me) => { const m = load(); return Object.keys(m).filter((k) => k.includes("|") && k.split("|").includes(me) && m[k].n).map((k) => { const [x, y] = k.split("|"), id = x === me ? y : x; return { id, ...m[k], label: label(me, id), stage: level(m[k]) }; }).sort((a, b) => b.pts - a.pts); };
  // who comes over: not the last few again, a little more often friends, pals and unfinished stories
  function choose(me, pool) { const rec = load()._recent || [], left = pool.filter((id) => !rec.slice(0, Math.min(3, pool.length - 1)).includes(id)), L = left.length ? left : pool;
    const w = L.map((id) => 1 + stage(me, id) * 0.3 + (has(PALS, me, id) || has(RIVALS, me, id) ? 1 : 0) + (nextChapter(me, id) ? 0.8 : 0)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((r -= w[i]) <= 0) return L[i]; return L[0]; }

  // ---------------------------------------------------------------- hello
  // each entry is a small exchange that belongs together. {me} the one speaking, {other} the other one
  const MEET = [
    [["h", "Oh! I don't think we've met. I'm {me}."], ["g", "{me}. I like your spot."]],
    [["g", "Hi! Is this seat taken?"], ["h", "It's a whole floor. I'm {me}."], ["g", "{me}. Pleasure."]],
    [["g", "So you're the one who lives here!"], ["h", "That's me. {me}."], ["g", "I'm {me}! I've seen your Dock from afar."]],
    [["h", "New face! Hello, new face."], ["g", "Hello! It's called {me}."]],
    [["g", "Sorry, is this the way to the menu bar?"], ["h", "Straight up. I'm {me}, by the way."], ["g", "{me}. I might stay down here, actually."]],
    [["h", "Stop right there! …Okay, you look nice."], ["g", "I am nice! I'm {me}."], ["h", "{me}. Welcome."]],
  ];
  const HELLO = {
    1: [
      [["h", "{other}, right? I remembered!"], ["g", "You did! Hi, {other}."]],
      [["g", "I was hoping you'd be here."], ["h", "I'm always here. Hi!"]],
      [["h", "You came back!"], ["g", "Last time was fun."]],
      [["g", "Me again. Is that okay?"], ["h", "Very okay."]],
      [["h", "Hey, {other}. Make yourself at home."], ["g", "Don't mind if I do."]],
    ],
    2: [
      [["g", "Guess who."], ["h", "{other}. You're standing right there."]],
      [["h", "Good timing, I was getting bored."], ["g", "Boredom is my specialty. Fixing it, I mean."]],
      [["g", "What did I miss?"], ["h", "They clicked on a lot of things."], ["g", "Classic."]],
      [["h", "{other}! I saved you the good spot."], ["g", "The one by the edge? You know me."]],
      [["g", "I had a whole joke planned for the way in."], ["h", "And?"], ["g", "Forgot it. Hi."]],
      [["h", "I heard footsteps and hoped it was you."], ["g", "I do have very good footsteps."]],
    ],
    3: [
      [["g", "I told everyone I was busy today."], ["h", "Are you?"], ["g", "Yes. With this."]],
      [["h", "You're late."], ["g", "We never agreed on a time."], ["h", "Still. I was waiting."]],
      [["g", "Okay, sit down, I have news."], ["h", "Good news?"], ["g", "No news. I just missed you."]],
      [["h", "Same as always?"], ["g", "Same as always."]],
      [["g", "Your screen looks cleaner."], ["h", "It isn't."], ["g", "I was being nice."]],
    ],
    4: [
      [["h", "There's my favorite trouble."], ["g", "Your only trouble."]],
      [["g", "Don't get up."], ["h", "I wasn't going to."], ["g", "That's how I know we're close."]],
      [["h", "I knew it was you before you got here."], ["g", "How?"], ["h", "The screen got nicer."]],
      [["g", "Home sweet home."], ["h", "You don't live here."], ["g", "Agree to disagree."]],
    ],
  };
  const AFTER = { // what the last visit was about
    dance: [[["g", "My legs still remember that dance."], ["h", "Mine are trying to forget."]], [["h", "I practiced the dance."], ["g", "Show-off. …Teach me."]]],
    nap: [[["g", "That nap last time? Top three."], ["h", "Only top three?"]], [["h", "You snored, you know."], ["g", "That was the Dock."]]],
    sit: [[["g", "I keep thinking about last time. Just sitting."], ["h", "We're very good at it."]]],
    stare: [[["h", "Do you think they noticed us staring?"], ["g", "They noticed. They always notice."]]],
  };
  const BYE = [ // by how close they are: just met, friends, good friends and up
    [[["g", "It was nice to meet you, {other}."], ["h", "You too. Come by again!"]], [["h", "Glad you stopped by, {other}."], ["g", "Me too. I'll remember the way."]], [["g", "I should head home. Thanks for having me."], ["h", "Anytime."]]],
    [[["g", "Okay, I'm off. Keep an eye on them for me."], ["h", "Always do."]], [["h", "Leaving already?"], ["g", "I'll be back before you miss me."]], [["g", "Same time next time?"], ["h", "I don't own a clock. But yes."]], [["h", "Bye, {other}! That was fun."], ["g", "It really was."]]],
    [[["g", "I'm going. For real this time."], ["h", "You said that ten minutes ago."]], [["g", "Love you, bye!"], ["h", "Love you! Bye!"]], [["h", "Get home safe, {other}."], ["g", "It's forty pixels away."], ["h", "Still."]], [["g", "Miss me yet?"], ["h", "You haven't left."], ["g", "So, yes."]]],
  ];
  const bye = (host, guest) => { const st = stage(host, guest), n = of(host, guest).n; return pick(BYE[!n || st < 1 ? 0 : st < 3 ? 1 : 2]); };
  const TIMES = { 5: [[["h", "Five visits now. I counted."], ["g", "You counted? …I counted too."]]], 10: [[["g", "This is my tenth time here."], ["h", "Double digits! That's official."]]], 25: [[["h", "Twenty-five visits, {other}."], ["g", "And not one boring one."]]], 50: [[["g", "Fifty. Fifty visits."], ["h", "We should put up a plaque."]]] };

  function hello(host, guest, nameOf) {
    const p = of(host, guest), st = level(p), since = p.last ? Date.now() - p.last : Infinity, opts = [], put = (w, id, lines, kind) => opts.push({ w, id, lines, kind });
    const pp = isP(host) && isP(guest), mix = isP(host) !== isP(guest), rv = rivals(host, guest);
    if (!st) { // strangers. Unless you've met another pet of theirs…
      const known = list(guest).filter((q) => q.id !== host).sort((a, b) => b.n - a.n)[0];
      if (known && known.n >= 2) { const o = nameOf(known.id); put(2, "known", pick([[["g", `Oh! I was looking for ${o}.`], ["h", "Just me today. I'm {me}."], ["g", `Any friend of ${o}'s. I'm {me}.`]], [["h", "Have we met? I'm {me}."], ["g", `Not yet! I hang out with ${o} here sometimes.`], ["h", `${o} has good taste.`]]])); }
      MEET.forEach((l, i) => put(0.5, "m" + i, l));
    } else {
      HELLO[st].forEach((l, i) => put(1, "h" + st + i, l));
      if (AFTER[p.act]) AFTER[p.act].forEach((l, i) => put(1.6, "a" + p.act + i, l));
      if (TIMES[p.n + 1]) put(20, "t" + p.n, TIMES[p.n + 1][0]);
      if (p.lw) { const won = p.lw === host, [x, y] = [(p.w && p.w[host]) || 0, (p.w && p.w[guest]) || 0]; put(rv ? 2.6 : 1.2, "win" + p.races, won ? pick([[["g", "I've been training since last time."], ["h", "You'll need it."]], [["h", "Still catching your breath from that race?"], ["g", "I let you win."]]]) : pick([[["h", "Here comes the champion."], ["g", "Please. No autographs."]], [["g", "Ready to lose again?"], ["h", "Last time doesn't count."]]]));
        if (p.races >= 3) put(1.4, "score" + p.races, [["h", x === y ? `It's ${x} all, you know.` : `It's ${Math.max(x, y)} to ${Math.min(x, y)}, you know.`], ["g", x === y ? "Not for long." : y > x ? "I do know. I love knowing." : "I'm building up to something."]]); }
      if (p.gift) put(1.2, "gift", p.gift.from === guest ? [["h", `I still have ${p.gift.what.replace(/\s*\(.*\)/, "")}.`], ["g", "You kept it?"], ["h", "It has its own spot now."]] : [["g", `I still have ${p.gift.what.replace(/\s*\(.*\)/, "")}.`], ["h", "Of course you do."]]);
      if (since < 20 * 60e3) put(9, "again", pick([[["h", "Did you forget something?"], ["g", "Yes. More time here."]], [["g", "I got as far as the edge and turned around."], ["h", "Good."]]]));
      if (since > 14 * DAY) put(6, "long", pick([[["h", "{other}. It's been a while."], ["g", "Too long. Tell me everything."]], [["g", "Did you change the place around?"], ["h", "A little. It's been weeks!"]]]));
      if (st >= 2) put(1.6, "quiet", []); // friends don't always need words
    }
    const said = p.said || []; let L = opts.filter((o) => !said.includes(o.id)); if (!L.length) L = opts;
    let r = Math.random() * L.reduce((a, o) => a + o.w, 0), got = L[L.length - 1]; for (const o of L) if ((r -= o.w) <= 0) { got = o; break; }
    mark(host, guest, (q) => { q.said = [...(q.said || []).filter((x) => x !== got.id), got.id].slice(-6); });
    // and the way they greet each other: strangers are careful, rivals square up, best friends hug
    const kinds = pp ? (!st ? ["bow", "wave", "own"] : rv ? ["rival", "fist", st > 2 ? "five" : "rival"] : st < 3 ? ["five", "wave", "fist"] : ["hug", "five", "laugh"]) : mix ? (!st ? ["wave", "sniff"] : st < 3 ? ["pat", "bounce"] : ["pat", "nuzzle"]) : !st ? ["sniff"] : rv ? ["rival", "bounce"] : st < 3 ? ["bounce", "nuzzle"] : ["nuzzle", "bounce"];
    const left = kinds.filter((k) => k !== p.greet), kind = pick(left.length ? left : kinds); mark(host, guest, (q) => { q.greet = kind; });
    return { kind, lines: got.lines, stage: st, id: got.id };
  }

  // ---------------------------------------------------------------- stories, a chapter per visit
  // a: the first name in the key, b: the second. do: what it leads to
  const S = {
    "ghost|shiro": [
      { l: [["a", "You can… see me? All of me?"], ["b", "You have a leaf on your sheet."], ["a", "Nobody ever tells me!"]] },
      { l: [["a", "The blue ones let me float with them."], ["b", "They asked if you'd come back."], ["a", "They did?!"]], do: "sit" },
      { l: [["b", "They've saved you a place. Third from the left."], ["a", "I've never had a place."]] }],
    "fox|shiro": [
      { l: [["a", "That mask. Is that supposed to be me?"], ["b", "An older fox."], ["a", "Better looking?"], ["b", "Quieter."]] },
      { l: [["a", "Let me try it on."], ["b", "You're already a fox."], ["a", "Double fox. Think bigger."]] },
      { l: [["b", "The mask likes you."], ["a", "It has taste. Does it want a job?"]] }],
    "kaze|shiro": [
      { l: [["a", "Your flames gave away my hiding spot."], ["b", "They thought you looked lonely."], ["a", "I was hiding."], ["b", "They know."]] },
      { l: [["a", "Hold still. One is sitting on my shoulder."], ["b", "It's asleep."], ["a", "…I'll hold still."]] },
      { l: [["b", "You hum when you think you're alone."], ["a", "I do not."], ["b", "The small one knows the tune now."]] }],
    "lune|shiro": [
      { l: [["a", "Finally, someone who keeps proper hours."], ["b", "I couldn't sleep."], ["a", "Nor should you. The night is wasted on sleepers."]] },
      { l: [["a", "Lend me a flame. My balcony needs mood."], ["b", "You have to ask it."], ["a", "…Would you, small flame, do me the honour?"]] },
      { l: [["a", "It's still on my balcony, you know."], ["b", "It writes to me."], ["a", "It WRITES?"]], do: "dance" }],
    "momo|ren": [
      { l: [["b", "One hundred and one push-ups!"], ["a", "One hundred and two!"], ["b", "You weren't even counting!"], ["a", "Neither were you!"]] },
      { l: [["a", "Rematch! Right now!"], ["b", "We just tied!"], ["a", "I hate ties. They taste like nothing."]], do: "race" },
      { l: [["b", "How do you hit so hard?"], ["a", "I think about the last bun."], ["b", "…That's beautiful."]] }],
    "momo|pig": [
      { l: [["b", "You gonna finish that?"], ["a", "Yes."], ["b", "Respect."]] },
      { l: [["a", "I brought two buns. One each."], ["b", "You did that for me?"], ["a", "I ate four on the way."]], do: "sit" }],
    "bear|momo": [
      { l: [["b", "Arm wrestle!"], ["a", "I just woke up."], ["b", "So I win?"], ["a", "Sure."], ["b", "Doesn't count. AGAIN."]] },
      { l: [["a", "I have honey."], ["b", "I have buns."], ["a", "…We've been fools."]], do: "sit" }],
    "momo|sunny": [
      { l: [["b", "Be my bodyguard on tour!"], ["a", "Is there catering?"], ["b", "So much catering."], ["a", "I'd die for you."]] },
      { l: [["b", "Try the dance, but gentler."], ["a", "That WAS gentle."], ["b", "The stage has a hole."]], do: "dance" }],
    "hamster|momo": [
      { l: [["b", "How much fits in those cheeks?"], ["a", "Yes."], ["b", "Teach me, master."]] },
      { l: [["a", "We're the same size, you know."], ["b", "And the same strong!"], ["a", "I ran nine kilometres last night."], ["b", "Okay, stronger."]] }],
    "momo|raiden": [
      { l: [["a", "Fight me!"], ["b", "We did. You lost."], ["a", "WHEN?"]], do: "race" },
      { l: [["a", "Your lightning toasted my bun."], ["b", "Sorry."], ["a", "No. Do it again."]] }],
    "kaze|raiden": [
      { l: [["b", "You're fast."], ["a", "You're loud."], ["b", "That's the thunder. It's always late."]] },
      { l: [["a", "I was behind you for an hour."], ["b", "I was asleep for an hour."], ["a", "…That explains the snoring."]], do: "race" },
      { l: [["b", "I never hear you coming."], ["a", "I always hear you leaving."], ["b", "Heh. Good one."]] }],
    "raiden|ren": [
      { l: [["b", "Teach me the lightning thing!!"], ["a", "Step one. Nap."], ["b", "And step two?"], ["a", "…zz"]] },
      { l: [["b", "I napped for a week! Now what?"], ["a", "Now go."], ["b", "Go where?"], ["a", "Too slow."]], do: "race" },
      { l: [["a", "You blinked."], ["b", "You weren't even moving!"], ["a", "Look at your scarf."], ["b", "WHEN DID YOU TIE A BOW?"]] }],
    "koala|raiden": [
      { l: [["b", "You sleep twenty hours a day?"], ["a", "On busy days."], ["b", "…Teach me."]], do: "nap" },
      { l: [["a", "You were tossing and sparking."], ["b", "Bad dream. I was awake in it."]] }],
    "raiden|sheep": [
      { l: [["b", "Please don't touch the wool."], ["a", "Why?"], ["b", "You're staticky. I'd become a dandelion."]] },
      { l: [["a", "I touched the wool."], ["b", "I noticed. I'm twice as big."], ["a", "It suits you."]] }],
    "raiden|shiro": [
      { l: [["a", "Your flames keep circling me."], ["b", "They think you're a cousin."], ["a", "Hm. Hi, cousins."]] },
      { l: [["b", "You always count after the flash."], ["a", "So I know how far away it is."], ["b", "And if it's zero?"], ["a", "Then it's me."]], do: "sit" }],
    "kaze|ren": [
      { l: [["b", "Teach me the smoke thing."], ["a", "What smoke thing."], ["b", "The… you just did it!"]] },
      { l: [["b", "I made my own smoke bomb. It's flour."], ["a", "…How's the kitchen?"], ["b", "White."]], do: "race" },
      { l: [["a", "You're getting faster."], ["b", "Did you just COMPLIMENT me?"], ["a", "No."], ["b", "You did!!"]] }],
    "kaze|rook": [
      { l: [["b", "You left no footprints. Suspicious."], ["a", "Or skilled."], ["b", "I'll write down both."]] },
      { l: [["b", "I've been following you for three days."], ["a", "I know. I've been following you for four."]] },
      { l: [["a", "Your hat gives you away."], ["b", "Your scarf is two metres long."], ["a", "…Fair."]] }],
    "lune|sunny": [
      { l: [["b", "You'd look SO cute on stage!"], ["a", "I do not do… daylight."], ["b", "It's a night show!"], ["a", "…Go on."]] },
      { l: [["a", "I learned one dance move. For research."], ["b", "Show me show me show me!"]], do: "dance" },
      { l: [["b", "The crowd asked about you."], ["a", "What crowd?"], ["b", "Me. I'm the crowd."]] }],
    "blackcat|hazel": [
      { l: [["b", "Every witch needs a black cat, you know."], ["a", "Every cat needs a lap."], ["b", "Deal?"], ["a", "I'll consider it."]] },
      { l: [["a", "I considered it."], ["b", "And?"], ["a", "I'm already on the broom."]] },
      { l: [["b", "I named a potion after you."], ["a", "What does it do?"], ["b", "Ignores people. Then naps."]], do: "nap" }],
    "frog|hazel": [
      { l: [["b", "Before you ask: no, I didn't turn you into that."], ["a", "Ribbit."], ["b", "You were always a frog?"], ["a", "Ribbit."]] },
      { l: [["b", "I need one frog-shaped opinion. More mint?"], ["a", "More mint."]], do: "sit" }],
    "byte|robot": [
      { l: [["a", "Whoa. What are your specs?"], ["b", "Sufficient."], ["a", "That's the coolest answer possible."]] },
      { l: [["b", "I have finished your game."], ["a", "All of it?"], ["b", "In 0.4 seconds. The ending was sad."]] },
      { l: [["a", "Wanna play co-op?"], ["b", "Define co-op."], ["a", "You and me, same team."], ["b", "Definition saved."]], do: "dance" }],
    "byte|nova": [
      { l: [["b", "That board. Is it regulation?"], ["a", "It has stickers."], ["b", "So, no."]] },
      { l: [["a", "I beat your space record."], ["b", "In a video game."], ["a", "Still space."]], do: "race" },
      { l: [["b", "I need a pilot who breaks rules."], ["a", "Where do I sign?"], ["b", "See, you're supposed to read it first."]] }],
    "nova|robot": [
      { l: [["a", "Status report."], ["b", "All systems nominal, Captain."], ["a", "Finally. Someone who gets it."]] },
      { l: [["b", "Captain. Permission to enjoy this visit?"], ["a", "Granted. That's an order."]], do: "sit" }],
    "ghost|lune": [
      { l: [["a", "…you're not scared of me?"], ["b", "Dear, I sleep in a coffin."], ["a", "…is it cozy?"], ["b", "Extremely."]] },
      { l: [["b", "We should haunt something together."], ["a", "…could we haunt the snack folder?"], ["b", "I knew I liked you."]] }],
    "ren|sunny": [
      { l: [["b", "You shout your moves out loud. I love that."], ["a", "It adds power!"], ["b", "I sing mine. Same thing!"]] },
      { l: [["a", "I wrote you a battle song."], ["b", "How does it go?"], ["a", "AAAAAAAH!"], ["b", "…I can work with that."]], do: "dance" }],
    "owl|rook": [
      { l: [["b", "You see everything from up there. Any leads?"], ["a", "Whoo?"], ["b", "That's what I'm asking."]] },
      { l: [["a", "The cookie thief is a bear."], ["b", "Evidence?"], ["a", "He told me. He was very sorry."]] }],
    "raccoon|rook": [
      { l: [["b", "Where were you on the night of the missing sandwich?"], ["a", "Eating a sandwich."], ["b", "…You're not very good at this."]] },
      { l: [["a", "I'm turning my life around."], ["b", "Really?"], ["a", "No. Here's your hat back."]] }],
    "cat|shiba": [
      { l: [["b", "hi cat. friend??"], ["a", "I'm busy."], ["b", "doing what"], ["a", "Ignoring you."], ["b", "wow can i help"]] },
      { l: [["b", "i brought ball"], ["a", "I don't play ball."], ["b", "ok. i leave it here"], ["a", "…Push it closer."]], do: "race" },
      { l: [["a", "I may have told someone you're not terrible."], ["b", "BEST DAY OF MY LIFE"]] }],
    "bunny|fox": [
      { l: [["a", "Um. You're not going to chase me, right?"], ["b", "Only if you'd enjoy it."], ["a", "…a little?"]], do: "race" },
      { l: [["b", "People assume we're enemies."], ["a", "We share snacks."], ["b", "Don't tell them. It's good for my image."]] }],
    "dragon|ren": [
      { l: [["b", "A REAL DRAGON!"], ["a", "A REAL HERO!"], ["b", "Do we fight?"], ["a", "I'd rather have a snack."], ["b", "SAME."]] },
      { l: [["a", "I practiced my roar for you."], ["b", "I practiced not being scared."], ["a", "rawr."], ["b", "Aaah! It's so good!"]] }],
    "duck|frog": [
      { l: [["a", "Pond?"], ["b", "Pond."], ["a", "There is no pond."], ["b", "The pond is where we sit."]], do: "sit" },
      { l: [["a", "QUACK."], ["b", "Well said."]] }],
    "capybara|duck": [
      { l: [["b", "Can I sit on your head?"], ["a", "Sure."], ["b", "You didn't even ask why."], ["a", "Nope."]] },
      { l: [["b", "I told a goose about you."], ["a", "How'd it go?"], ["b", "He's calmer now."]], do: "sit" }],
    "cat|kaze": [
      { l: [["b", "You move without a sound."], ["a", "You're almost as good."], ["b", "…Almost?"]] },
      { l: [["a", "I knocked something off a shelf in complete silence."], ["b", "Master."]] }],
    "hazel|lune": [
      { l: [["b", "What's in the cauldron?"], ["a", "Tomato soup."], ["b", "I have never felt so understood."]], do: "sit" },
      { l: [["a", "Full moon tonight. Broom ride?"], ["b", "I'll fly myself, thank you. Race you."]], do: "race" }],
    "corgi|sunny": [
      { l: [["a", "YOU'RE FAMOUS!!"], ["b", "You're adorable!"], ["a", "I'M YOUR BIGGEST FAN!! I'M ALSO VERY SHORT!!"]], do: "dance" }],
    "kaze|sunny": [
      { l: [["b", "Smile, Kaze!"], ["a", "I am smiling."], ["b", "Under there?"], ["a", "You'll never know."]] },
      { l: [["b", "I need a backup dancer who can disappear."], ["a", "During the show?"], ["b", "On the last beat!"], ["a", "…I'm listening."]], do: "dance" }],
    "nova|ren": [
      { l: [["b", "Captain! Take me to space!"], ["a", "Can you follow orders?"], ["b", "No!"], ["a", "Honest. I like that."]] },
      { l: [["a", "I put your name on the crew list."], ["b", "Really?!"], ["a", "Under 'cargo'. For now."]] }],
    "hazel|rook": [{ l: [["b", "Someone's been brewing after midnight."], ["a", "Would you like a cup?"], ["b", "…I'll need it for evidence."]], do: "sit" }],
    "byte|kaze": [
      { l: [["a", "Bro, what's your movement speed?"], ["b", "Enough."], ["a", "You have to be maxed out."]], do: "race" },
      { l: [["a", "I tried your roll. I hit a wall."], ["b", "Roll earlier."], ["a", "It was a big wall."]] }],
  };
  const chaptersOf = (a, b) => { const k = S[a + "|" + b] ? a + "|" + b : S[b + "|" + a] ? b + "|" + a : null; return k ? { k, list: S[k] } : null; };
  function nextChapter(a, b) { const c = chaptersOf(a, b); return c ? c.list[of(a, b).ch || 0] || null : null; }
  function story(host, guest) { const c = nextChapter(host, guest); if (!c) return null; const first = chaptersOf(host, guest).k.split("|")[0]; mark(host, guest, (p) => { p.ch = (p.ch || 0) + 1; }); return { act: c.do, lines: c.l.map(([w, t]) => [(w === "a") === (first === host) ? "h" : "g", t]) }; }
  // the voices' own little script: once per pair, then it's told
  const once = (host, guest, what) => { const p = of(host, guest); if ((p.once || []).includes(what)) return false; mark(host, guest, (q) => { q.once = [...(q.once || []), what]; }); return true; };
  return { of, stage, label, remember, mark, migrate, list, choose, hello, bye, story, once, rivals, STORIES: S, HELLO, MEET };
})();
