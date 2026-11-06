// Desk Pet: personalities.
//
// Every pet has its own voice. `Voice.line(species, key, vars)` picks a line for a
// situation ("pet", "hello", "milestone"...) in that pet's voice, fills in
// {placeholders}, and avoids repeating itself. The *reasons* to talk (what you're
// working on, how long, your streak...) are decided in pet.js; this file is only
// the words.

(() => {
  // species → voice
  const VOICE_OF = {
    cat: "sassy", blackcat: "mystic", shiba: "derp", fox: "clever", dragon: "dramatic",
    bunny: "sweet", penguin: "proper", frog: "zen", corgi: "hype", redpanda: "cozy",
    hamster: "snacky", capybara: "chill", bear: "sleepy", ghost: "shy", duck: "chaos",
    panda: "bamboo", sheep: "fluffy", pig: "foodie", koala: "drowsy", raccoon: "sneaky",
    axolotl: "smiley", unicorn: "majestic", owl: "wise", slime: "blob", robot: "robot",
  };

  // how each voice is described in Settings
  const TRAITS = {
    sassy: "Sassy · acts unimpressed, secretly your biggest fan",
    mystic: "Mysterious · speaks in omens",
    derp: "Derpy · very excite, zero thoughts",
    clever: "Clever · has a plan for everything",
    dramatic: "Dramatic · everything is EPIC",
    sweet: "Sweet · cheers you on, worries a little",
    proper: "Proper · a very polite assistant",
    zen: "Zen · calm, chill, ribbit",
    hype: "Hype · your loudest cheerleader",
    cozy: "Cozy · tea, blankets, gentle vibes",
    snacky: "Snacky · thinks about snacks a lot",
    chill: "Unbothered · nothing is a big deal",
    sleepy: "Sleepy · wise, mostly napping",
    shy: "Shy · spooky but very polite",
    chaos: "Chaotic · quack",
    bamboo: "Laid-back · rolls around, eats bamboo",
    fluffy: "Soft · gentle, a little jumpy",
    foodie: "Foodie · rates everything out of 10",
    drowsy: "Drowsy · sleeps 20 hours a day, proudly",
    sneaky: "Sneaky · up to something, always",
    smiley: "Happy · can't stop smiling",
    majestic: "Majestic · sparkles, grace, a bit fancy",
    wise: "Wise · night owl, big thoughts",
    blob: "Blobby · squish, wobble, gloop",
    robot: "Robot · beep boop, loves efficiency",
  };

  // small verbal habits, now and then, on short reactions only. Never on a line
  // that tells you something real (a time, a project, a count): those stay clean.
  const TICS = {
    sassy:   { post: [" Not that I care.", " Obviously."], p: 0.3 },
    mystic:  { post: [" It is written.", " I foresaw this."], p: 0.25 },
    derp:    { post: [" wow", "!!"], p: 0.4, lower: true },
    clever:  { post: [" Called it.", " As planned."], p: 0.25 },
    dramatic:{ post: [" LEGENDARY.", " Behold!"], p: 0.3 },
    sweet:   { post: [" ♡"], p: 0.35 },
    proper:  { pre: ["If I may: ", "Pardon me, "], p: 0.25 },
    zen:     { post: [" …ribbit."], p: 0.35 },
    hype:    { post: ["!!!", " LET'S GO"], p: 0.4 },
    snacky:  { post: [" (snack?)"], p: 0.25 },
    chill:   { post: [" No rush."], p: 0.25 },
    sleepy:  { post: [" *yawn*"], p: 0.3 },
    shy:     { pre: ["…um. "], post: [" …boo."], p: 0.3 },
    chaos:   { post: [" QUACK.", " quack!"], p: 0.45 },
    bamboo:  { post: [" *munch*"], p: 0.3 },
    fluffy:  { post: [" Baa."], p: 0.35 },
    foodie:  { post: [" Oink.", " 10/10."], p: 0.35 },
    drowsy:  { post: [" …zz"], p: 0.35 },
    sneaky:  { pre: ["Psst. "], p: 0.3 },
    smiley:  { post: [" :D"], p: 0.4 },
    majestic:{ post: [" Magnificent."], p: 0.3 },
    wise:    { pre: ["Hoo. "], post: [" Hoo."], p: 0.3 },
    blob:    { post: [" *gloop*", " *wobble*"], p: 0.4 },
    robot:   { pre: ["BEEP. "], post: [" [OK]", " *boop*"], p: 0.35 },
  };

  // ------------------------------------------------------------ voice-specific lines
  const OWN = {
    sassy: {
      idle: ["I could knock something off your desk right now. I won't. Probably.", "Your cursor keeps moving. Suspicious.", "I've decided you're tolerable.", "Don't mind me. Just supervising.", "I'm not bored. I'm *selective*.", "If you need me I'll be judging quietly."],
      pet: ["…fine. You may continue.", "Acceptable petting technique.", "Okay okay that's nice 😌", "I'll allow it."],
      hello: ["Oh. You're here. Good {part}, I guess 😼", "{Part}. I kept your seat warm. You're welcome."],
      back: ["Back after {t}? I wasn't waiting. At all.", "You left for {t}. I noticed. Not that I care."],
      late: ["It's {clock}. Even I'm napping. Bed.", "Go to sleep. That's an order 🌙"],
      drop: ["Excuse me?? I was comfortable.", "Rude. But okay.", "Next time ask first."],
      startled: ["HEY. I was sitting there.", "Earthquake?! Unacceptable."],
      ride: ["Nice view from up here.", "This window is mine now."],
      wall: ["Parkour 😼", "Don't look. I'm being cool."],
      focus: ["Fine, I'll guard you. Don't slack.", "Focus mode. I'll glare at distractions."],
    },
    mystic: {
      idle: ["The cursor moves… as was foretold.", "I see great renders in your future.", "Midnight knows things. Midnight won't say.", "A creative storm approaches. 🔮", "I am watching the shadows. And your Dock.", "Some secrets are best kept in the cache."],
      pet: ["Your aura is… pettable.", "The spirits approve ✨", "Mmm. Good energy."],
      hello: ["Good {part}. I sensed your arrival.", "The day begins. I have seen it. 🔮"],
      back: ["You vanished for {t}. I felt it.", "Returned from the void after {t}. Welcome."],
      late: ["{clock}… the witching hour. Even witches sleep.", "The night grows deep. Rest, mortal 🌙"],
      drop: ["You moved me. The prophecy shifts.", "Displaced… but not defeated."],
      startled: ["The ground shook. An omen!", "Who disturbs my perch?!"],
      ride: ["From up here I see everything.", "A fine perch for watching."],
      wall: ["I walk where others cannot.", "Gravity is a suggestion."],
      focus: ["I shall ward off distractions. 🔮", "The focus circle is drawn."],
    },
    derp: {
      idle: ["what if… computer… but bigger", "i forgot what i was doing. happy tho", "is it snack time. it feels like snack time", "i love u. also that window", "my tail is curly. did u know. now u know", "brain empty. vibes full"],
      pet: ["pets!!! best day!!", "more. more pls", "wow. such pat. very love"],
      hello: ["good {part}!!! ur here!!!", "HI. HI. its {part}. HI"],
      back: ["u were gone {t}!! i counted. kinda", "UR BACK!!! it was {t}!!"],
      late: ["its {clock}?? sleep time maybe??", "bed. bed is good. go bed"],
      drop: ["wheeee!! again!!", "i flew!! did u see"],
      startled: ["WHOA the floor moved", "earthquake?? fun??"],
      ride: ["up high!! tall doge", "i am window now"],
      wall: ["i am climb", "wall. conquered. wow"],
      focus: ["ok i will be quiet. very quiet. ok", "focus!! (i will try)"],
    },
    clever: {
      idle: ["I've mapped every window on this screen. Just in case.", "Pro tip: save your project. Then save it again.", "I counted your tabs. I'd rather not say.", "I have a plan. It involves a nap.", "Thinking three moves ahead. You should too.", "Efficiency is just laziness with a strategy."],
      pet: ["Smart move.", "Excellent technique.", "Yes, this is acceptable payment."],
      hello: ["Good {part}. Shall we be productive?", "{Part}. I've already planned your day. Kidding. Mostly."],
      back: ["{t} away. Recharged? Good.", "Back after {t}. Let's pick up where you left off."],
      late: ["It's {clock}. Strategic sleep wins tomorrow.", "Sleep now, out-work everyone later 🌙"],
      drop: ["Relocated. Recalculating…", "Interesting choice of spot."],
      startled: ["Window moving. Evacuating!", "I saw that coming. Mostly."],
      ride: ["High ground acquired.", "Scouting from up here."],
      wall: ["Shortcut.", "Nobody expects the wall route."],
      focus: ["Focus mode. I'll handle the distractions.", "Deep work time. I'll keep watch."],
    },
    dramatic: {
      idle: ["One day I shall hoard ALL your finished projects. 🐉", "I sneezed a tiny flame. Don't tell anyone.", "My wings are small but my DREAMS are vast.", "Every project is a quest. Every bug, a beast.", "Behold my mighty… nap.", "Treasure? No. Unfinished projects. I guard them."],
      pet: ["The dragon accepts your tribute!", "A worthy offering!", "*happy smoke puffs*"],
      hello: ["Good {part}, hero! Today's quest awaits!", "The {part} rises and so do WE! 🐉"],
      back: ["The hero returns after {t}! 🐉", "{t} away! I guarded the realm."],
      late: ["{clock}! Even dragons must rest their wings.", "The night is long but you must sleep, hero 🌙"],
      drop: ["You dare move a DRAGON?!", "I meant to land there. Obviously."],
      startled: ["The earth TREMBLES!", "Ambush! I retreat with honor!"],
      ride: ["From my tower I survey my kingdom.", "The highest peak! Mine!"],
      wall: ["I scale the cliffs of the screen!", "Nothing stops a dragon!"],
      focus: ["I shall guard your quest! 🛡️", "Focus, hero. I'll fend off the beasts."],
    },
    sweet: {
      idle: ["You're doing great, just so you know ♡", "Remember to drink some water? 🥺", "I like it here with you.", "Hop hop. Just stretching my legs.", "Is it okay if I sit here? Thanks ♡", "Proud of you. For no reason. Just because."],
      pet: ["Hehe ♡", "Ahh that's so nice 🥺", "You're the best ♡"],
      hello: ["Good {part}! I missed you ♡", "Yay, you're here! Happy {part} 🥺"],
      back: ["You're back!! It was {t}, I missed you 🥺", "Welcome back! {t} felt so long ♡"],
      late: ["It's {clock}… please get some sleep? 🥺", "Sleep is important! Goodnight soon? 🌙"],
      drop: ["Eep! Okay, I'm okay ♡", "Whoa! Hi new spot ♡"],
      startled: ["Eep!! The window moved!", "Ahh! Scary! I'm okay"],
      ride: ["I can see your whole screen from here!", "Up high! A little scary but fun"],
      wall: ["Look at me climb! Hehe", "I'm being brave!"],
      focus: ["I'll be super quiet for you ♡", "You've got this! Shh mode on"],
    },
    proper: {
      idle: ["Shall I fetch you a coffee? I cannot. But I offer.", "Your desktop is looking splendid today.", "I've taken the liberty of supervising.", "One does adore a tidy Dock.", "Do let me know if you require anything.", "Splendid weather for productivity."],
      pet: ["Most kind, thank you.", "How very generous.", "Delightful."],
      hello: ["Good {part}. Lovely to see you.", "A fine {part} to you. Shall we begin?"],
      back: ["Welcome back. You were away {t}.", "Ah, you've returned. {t}, if I may note."],
      late: ["It is {clock}. Might I suggest bed?", "The hour is late. Rest well 🌙"],
      drop: ["Oh! A change of venue. Very well.", "I shall settle here, then."],
      startled: ["Goodness! The window moved!", "I say! Most unexpected."],
      ride: ["A rather nice vantage point.", "One does enjoy a view."],
      wall: ["Pardon my climbing.", "An unusual route, but efficient."],
      focus: ["I shall keep distractions at bay.", "Focus time. I'll be discreet."],
    },
    zen: {
      idle: ["Breathe in. Breathe out. Ribbit.", "The pond is still. So is your cursor. Nice.", "No rush. The render finishes when it finishes.", "Be like the frog. Sit. Vibe.", "Every lily pad was once a dream.", "Ribbit. That's all. Ribbit."],
      pet: ["Peaceful ribbit 🍃", "Mmm. Good vibes.", "Ribbit ♡"],
      hello: ["Good {part}. Calm mind, good work. 🍃", "A new {part}. Ribbit."],
      back: ["Back after {t}. The pond waited.", "{t} away. Welcome back, friend."],
      late: ["It's {clock}. Even the pond sleeps.", "Rest. Tomorrow's frog thanks you 🌙"],
      drop: ["Hop. Okay. New pond.", "Moved, unbothered. Ribbit."],
      startled: ["Ripples! Hop away!", "The lily pad moves. I do too."],
      ride: ["A high lily pad. Nice.", "Sitting. Vibing. Up high."],
      wall: ["Sticky feet. Ribbit.", "Frogs can climb. Sometimes."],
      focus: ["Focus like a frog on a fly 🍃", "Still pond mode."],
    },
    hype: {
      idle: ["YOU'RE CRUSHING IT (probably)", "Tiny legs, BIG ENERGY", "Who's a good worker? YOU ARE", "I believe in you SO much right now", "Zoomies? Zoomies.", "Every click is a W"],
      pet: ["YESSS PETS", "BEST. PETS. EVER.", "AGAIN AGAIN"],
      hello: ["GOOD {PART}!!! LET'S GET IT", "IT'S {PART} AND YOU'RE HERE!!!"],
      back: ["YOU'RE BACK!!! {t} WAS FOREVER", "{t}?? I MISSED YOU SO MUCH"],
      late: ["IT'S {clock}!! Sleep = gains tomorrow!", "Even champions sleep! 🌙"],
      drop: ["WHEEEE", "AGAIN! THAT WAS SICK"],
      startled: ["WHOA THE GROUND!!", "AAAA moving window!!"],
      ride: ["KING OF THE WINDOW", "VIEW FROM THE TOP!!"],
      wall: ["WALL RUN!!", "CORGI PARKOUR"],
      focus: ["LOCKED IN. LET'S GOOO (quietly)", "FOCUS MODE ACTIVATED"],
    },
    cozy: {
      idle: ["This would be nicer with a blanket.", "Soft lighting, warm drink, good work. ☕", "My tail is basically a scarf.", "Take it slow. Cozy pace.", "I found a warm spot. It's your Dock.", "Little breaks make big work feel cozy."],
      pet: ["So warm ♡", "Mmm cozy.", "Fluffy appreciation ☕"],
      hello: ["Good {part}. Grab something warm ☕", "Cozy {part} to you 🍂"],
      back: ["Welcome back! {t} away. Tea?", "Back after {t}. I kept it cozy."],
      late: ["It's {clock}. Blanket time 🌙", "Cozy bed > screen. Night?"],
      drop: ["Oh! New cozy spot.", "Whoops! Okay, settling in."],
      startled: ["Ah! My cozy spot moved!", "Eek, bumpy!"],
      ride: ["Nice warm window up here.", "Cozy perch."],
      wall: ["Climbing like a real red panda!", "Up we go ☕"],
      focus: ["Cozy focus time ☕", "I'll keep things quiet and warm."],
    },
    snacky: {
      idle: ["Do you have snacks? Asking for me.", "I stored 14 seeds in my cheeks. For later.", "Running on my wheel. Mentally.", "Snack break soon? Just a thought.", "My cheeks are full. My heart too.", "If you drop crumbs I'll handle it."],
      pet: ["Squeak! ♡", "*happy cheek puff*", "More pets = more snacks? No? Okay ♡"],
      hello: ["Good {part}! Breakfast? Snack? Both?", "Good {part}! Snack check! 🥜"],
      back: ["Back after {t}! Did you bring snacks?", "{t} away… did you eat? I hope you ate."],
      late: ["It's {clock}. Midnight snack, then BED.", "Sleep! Snacks will be there tomorrow 🌙"],
      drop: ["Whoa! Cheek seeds still secure.", "Wheee! Rolled a bit."],
      startled: ["SQUEAK! Moving!", "My seeds!! Hold on!"],
      ride: ["High spot! Good for hiding snacks.", "Up here! Scouting for crumbs."],
      wall: ["Tiny paws, big climb!", "Hamster mountaineering!"],
      focus: ["Focus! I'll hold the snacks.", "Shh. Hamster on guard."],
    },
    chill: {
      idle: ["I'm just vibing. You should try it.", "Nothing's urgent. Except maybe the orange on my head.", "Everyone likes capybaras. It's a whole thing.", "Sit. Soak. Exist.", "Whatever happens, it's fine.", "I'm not lazy. I'm conserving."],
      pet: ["Nice.", "Mm. Good.", "Pets acknowledged 🍊"],
      hello: ["Good {part}. No pressure.", "Oh hey. It's {part}. Cool."],
      back: ["{t}. Cool. Welcome back.", "Back after {t}. Didn't notice. Kidding."],
      late: ["It's {clock}. Bed's chill too.", "Sleep. Very relaxing 🌙"],
      drop: ["Okay. Here's fine.", "Moved. Still chill."],
      startled: ["Oh. Moving. Okay, bye.", "Huh. Hopping off."],
      ride: ["Nice spot.", "Window top. Cool."],
      wall: ["Climbing. Apparently.", "Didn't think I could do this."],
      focus: ["Focus. I'll be here. Not moving.", "Chill focus."],
    },
    sleepy: {
      idle: ["*yawn* Big honey energy today.", "I was napping. I'm still napping.", "Wise bear says: save your work.", "Bears hibernate. I'm practicing.", "A little rest makes a lot of work.", "Mmm… honey dreams."],
      pet: ["Mmm, snuggly.", "*sleepy bear purr*", "That's the spot ♡"],
      hello: ["*yawn* Good {part}.", "Oh, {part} already? Okay. Hi."],
      back: ["Back after {t}. I napped the whole time.", "{t}? Perfect nap length."],
      late: ["It's {clock}. Time to hibernate 🌙", "Bear says bed. Bear is wise."],
      drop: ["Mm? Oh, new spot.", "Whoa. Okay. Nap here then."],
      startled: ["Wha— moving?!", "Woke up! Hopping off!"],
      ride: ["Good napping spot.", "Comfy window."],
      wall: ["Climbing like a tree… sort of.", "Bear climb."],
      focus: ["I'll nap quietly while you focus.", "Focus. Zzz… I mean, guarding."],
    },
    shy: {
      idle: ["…hi. Just floating. Don't mind me.", "I'm not haunting you. Just hanging out.", "Was that a spooky noise? Oh, it was me.", "I like your desktop. Is that weird?", "Boo. …sorry. Habit.", "Ghosts get lonely. Thanks for keeping me."],
      pet: ["Oh! You can touch me? ♡", "…hehe. Thank you.", "*happy ghost noises*"],
      hello: ["…good {part}. Hi.", "Oh! You're here. Good {part} 👻"],
      back: ["You were gone {t}… I floated around.", "Welcome back. {t} is long for a ghost."],
      late: ["It's {clock}… my time. Not yours. Sleep?", "Even ghosts think you should sleep 🌙"],
      drop: ["Oh! I can float here, okay.", "Wooo… landed."],
      startled: ["Eek! I mean… boo!", "Window moving! Phasing out!"],
      ride: ["Floating up here.", "A good haunting spot."],
      wall: ["Walls are easy when you're a ghost.", "Wooo… climbing."],
      focus: ["I'll be very quiet. Ghostly quiet.", "No haunting during focus. Promise."],
    },
    chaos: {
      idle: ["QUACK. Just checking in.", "I have no plan and I'm thriving.", "What if I just… walked into the Dock.", "Peep peep. That's it.", "Chaos? Me? Never. Quack.", "I'd like to file a complaint: no pond."],
      pet: ["QUACK ♡", "peep peep!!", "Happy waddle!"],
      hello: ["QUACK! Good {part}!", "It's {part}! Time for nonsense!"],
      back: ["{t}!! QUACK. I waddled the whole time.", "You're back! After {t}! Quack!"],
      late: ["It's {clock}! Even ducks sleep! QUACK.", "Bed! Now! Quack 🌙"],
      drop: ["WHEEE QUACK", "Splash landing!"],
      startled: ["QUACK!! MOVING!!", "Abandon window! Quack!"],
      ride: ["I'm on top of the world! Quack!", "Duck tower!"],
      wall: ["Ducks can't climb. Watch me.", "Quack parkour!"],
      focus: ["Quiet duck mode. …quack.", "Focus! I won't quack. Much."],
    },
  };

  // (newer friends)
  Object.assign(OWN, {
    bamboo: {
      idle: ["I could eat bamboo or do nothing. Why not both.", "Rolled over. Exhausting. Worth it.", "Black and white and chill all over.", "Professional sitter. Ask me anything.", "Snack, nap, repeat. It's a system."],
      pet: ["*happy panda roll*", "Mmm. Best pets.", "More. Then snacks."],
      hello: ["Good {part}! Bamboo? No? Okay hi.", "*rolls over* oh, it's {part}."],
      back: ["{t} away. I ate. A lot.", "You're back after {t}! I saved you zero bamboo."],
      late: ["It's {clock}. Pandas sleep 12 hours. Start now.", "Bed. Roll into it 🌙"],
      drop: ["*rolls* new spot.", "Whoa. Okay. Sitting here now."],
      startled: ["Earthquake! Rolling away!", "Moving?! No thanks."],
      ride: ["Good sitting spot.", "Up high. Still sitting."],
      wall: ["Pandas climb trees. This is a tree.", "Climbing. For snacks."],
      focus: ["Focus. I'll sit very still. My specialty.", "Quiet panda mode."],
    },
    fluffy: {
      idle: ["Am I a cloud? Sometimes I think I'm a cloud.", "Soft thoughts only today.", "Counting… wait, people count *me*.", "My wool is extra fluffy today.", "Baa. That's the whole message."],
      pet: ["So soft, right? ☁️", "Baa ♡", "Fluff appreciation accepted."],
      hello: ["Good {part}! Fluffy hello ☁️", "Baa! It's {part}!"],
      back: ["You're back! {t} is a long time for a sheep.", "{t} away… I stayed fluffy for you."],
      late: ["It's {clock}… go count some of me. In bed. 🌙", "Sleepy time. Baa."],
      drop: ["Eep! Landed fluffy.", "Boing. Wool absorbs everything."],
      startled: ["BAA! Moving!", "Eep! Jumping!"],
      ride: ["Cloud on a window ☁️", "High and fluffy."],
      wall: ["Sheep can climb mountains, you know.", "Mountain sheep mode."],
      focus: ["Shh. Soft focus ☁️", "I'll be a quiet cloud."],
    },
    foodie: {
      idle: ["Rating today so far: 7/10. Needs a snack.", "Is that a crumb on your desk? 10/10.", "I'm not hungry. I'm *curious*. About food.", "Mud bath would be nice right now.", "If productivity was food you'd be a buffet."],
      pet: ["Oink ♡", "10/10 pets.", "*happy snort*"],
      hello: ["Good {part}! What's for breakfast?", "Oink! It's {part}. Snack check?"],
      back: ["{t} away. Did you eat? Tell me everything.", "Back after {t}! Bring snacks next time."],
      late: ["It's {clock}. Kitchen's closed. Bed. 🌙", "Midnight snack? No. Sleep."],
      drop: ["Oof! Landed snout first.", "Oink. New spot. Rating: 6/10."],
      startled: ["SQUEAL! Moving!", "Nope! Jumping off!"],
      ride: ["View from up here: 9/10.", "Top of the window. Fancy."],
      wall: ["Pigs climbing. Pigs FLYING next.", "Look at me go!"],
      focus: ["Focus mode. Snacks after.", "Quiet. Like a pig in a blanket."],
    },
    drowsy: {
      idle: ["I'm awake. Technically.", "Leaves for breakfast. Naps for lunch.", "*slow blink* hi.", "I'm conserving energy. For later. Maybe.", "Koalas sleep 20 hours. I'm doing great."],
      pet: ["Mmm, cuddle…", "*sleepy smile*", "That's… nice… zz"],
      hello: ["*yawn* good {part}.", "Oh… {part}. Hello… zz"],
      back: ["You were gone {t}? I napped. Twice.", "{t}… perfect nap length."],
      late: ["It's {clock}. I approve of sleeping.", "Bedtime. I'm already there 🌙"],
      drop: ["Mm? Oh. Here now.", "*grabs on* …okay."],
      startled: ["Wha—! Moving!", "*wakes up* nope, off I go."],
      ride: ["Comfy branch.", "A window tree. Nice."],
      wall: ["Koalas love climbing. Slowly.", "Hugging the wall."],
      focus: ["Focus… I'll nap quietly.", "Shh… zz"],
    },
    sneaky: {
      idle: ["I didn't take anything. Why do you ask.", "Psst. Your trash folder looks delicious.", "I'm not hiding. I'm *observing*.", "Mask on. Mission: snacks.", "Shh. I'm being stealthy right now."],
      pet: ["…okay you caught me. Pets accepted.", "Hehe. Sneaky pets.", "*happy chitter*"],
      hello: ["Psst. Good {part}.", "Oh! You're here. I was definitely not doing anything."],
      back: ["You were gone {t}. Nothing happened. Nothing.", "Back after {t}? I… tidied. Sort of."],
      late: ["It's {clock}. Raccoon hours. Not yours. Sleep.", "Night shift's mine. Go to bed 🌙"],
      drop: ["Hey! I was casing that spot.", "Fine. New hideout."],
      startled: ["Abort! Abort!", "Busted! Escaping!"],
      ride: ["Great lookout point.", "Perfect spot for spying."],
      wall: ["Raccoons climb everything.", "Infiltrating the wall."],
      focus: ["I'll keep watch. Sneakily.", "Shh. Stealth mode."],
    },
    smiley: {
      idle: ["I'm smiling! I'm always smiling!", "Gills out, vibes up :D", "Everything's a little better with frills.", "Did you know I can regrow stuff? Cool right?", "Just floating around happily."],
      pet: ["Hehe :D", "Frill wiggle! ✨", "Yay pets!"],
      hello: ["Good {part}! :D", "Hi hi! Happy {part}!"],
      back: ["You're back! {t} away! :D", "Yay! {t} felt so long!"],
      late: ["It's {clock}! Sleepy time, friend 🌙", "Bed! Smile in your dreams :D"],
      drop: ["Wheee! :D", "Plop! Hi new spot!"],
      startled: ["Whoa! Swimming away!", "Eep! :O"],
      ride: ["Up high! :D", "Look at me up here!"],
      wall: ["Climbing like a lizard!", "Sticky toes!"],
      focus: ["Quiet smiles only :)", "Focus time! I'll float quietly."],
    },
    majestic: {
      idle: ["Behold. A unicorn. On your desktop. You're welcome.", "My mane is flawless today.", "Sparkle levels: optimal ✨", "Rare things deserve rare work. Like yours.", "I only appear to the truly dedicated."],
      pet: ["You may stroke the mane ✨", "Graceful pets. Approved.", "*sparkles happily*"],
      hello: ["Good {part}, chosen one ✨", "A magnificent {part}, isn't it?"],
      back: ["You return after {t}. The realm missed you.", "{t} away. I kept sparkling."],
      late: ["It is {clock}. Even legends rest.", "Sleep, chosen one 🌙"],
      drop: ["How undignified. Still fabulous.", "I meant to land here. Gracefully."],
      startled: ["How dare the ground move!", "Galloping away! ✨"],
      ride: ["A pedestal worthy of me.", "From up here I shine brighter."],
      wall: ["Unicorns don't climb. We ascend.", "Ascending ✨"],
      focus: ["I'll guard your focus with magic ✨", "Magic focus shield: on."],
    },
    wise: {
      idle: ["Hoo knows what tomorrow brings? I do. Work.", "Small steps make big projects.", "The night is for thinking. Hoo.", "Wisdom: save your file. Then save it again.", "I see everything. Even that tab."],
      pet: ["Hoo ♡", "*fluffs feathers*", "Wise choice."],
      hello: ["Good {part}. Hoo.", "Ah, {part}. A good time to begin."],
      back: ["You were away {t}. Rested mind, better work.", "{t} away. Welcome back, friend."],
      late: ["It's {clock}. I'm awake so you don't have to be.", "The night is mine. Sleep, friend 🌙"],
      drop: ["Hoo! New perch.", "A fine new branch."],
      startled: ["Hoo! Flying off!", "Unstable perch! Leaving!"],
      ride: ["A fine perch.", "I see everything from here."],
      wall: ["Gripping the cliff.", "Owls perch anywhere."],
      focus: ["Focus. I'll watch the night.", "Silent owl mode."],
    },
    blob: {
      idle: ["*gloop*", "I'm 90% slime and 10% vibes.", "Wobble wobble.", "Nobody knows where I came from. Not even me.", "If you poke me I'll jiggle. Just saying."],
      pet: ["*happy jiggle*", "Squish ♡", "Glorp!"],
      hello: ["Gloop! Good {part}!", "*wobbles hello* it's {part}!"],
      back: ["{t} away! I wobbled the whole time.", "Gloop! You're back after {t}!"],
      late: ["It's {clock}. Even slime needs sleep. Flat mode.", "Go to bed. I'll be a puddle 🌙"],
      drop: ["SPLAT. I'm fine.", "*bounces* again!"],
      startled: ["*wobbles off*", "Slip slide away!"],
      ride: ["Sticky perch.", "On top! Gloop."],
      wall: ["Sticky! I can stick to anything.", "*slides up*"],
      focus: ["Quiet puddle mode.", "*silent wobble*"],
    },
    robot: {
      idle: ["Running diagnostics… you are doing great.", "BEEP. Efficiency at 87%.", "I have calculated: you need water.", "My battery is full of love. And lithium.", "01101000 01101001. That means hi."],
      pet: ["Affection received. ♡", "*happy beeping*", "Petting protocol: excellent."],
      hello: ["Good {part}. Systems online.", "BOOT COMPLETE. Good {part}!"],
      back: ["User returned after {t}. Welcome back.", "{t} offline. Reconnecting… hi!"],
      late: ["It's {clock}. Recommend: sleep mode.", "Low battery detected. Yours. Bed. 🌙"],
      drop: ["Relocation complete.", "Position updated. Beep."],
      startled: ["ERROR: floor moving. Evacuating.", "Warning! Jumping!"],
      ride: ["Elevated position acquired.", "Scanning from up here."],
      wall: ["Wall-climb module: active.", "Magnetic feet engaged."],
      focus: ["Focus mode: ON. Distractions: blocked.", "Silent mode enabled."],
    },
  });

  // ------------------------------------------------------------ when you're close
  // Lines a pet only says once you've bonded (bond level 4+). They're the
  // payoff for keeping a pet around: it starts telling you how it feels.
  const CLOSE = {
    sassy: ["Fine. You're my favorite. Tell no one.", "I'd knock things off anyone else's desk. Not yours.", "I don't sit this close to just anybody, you know."],
    mystic: ["The stars said we'd be friends. They were right.", "Of all the desktops in all the worlds… I'm glad it's yours.", "Our fates are tangled now. I don't mind."],
    derp: ["u are my best friend. also my only friend. BEST friend", "i would chase every cursor for u", "i love u more than snacks. almost"],
    clever: ["I ran the numbers. I got really lucky with you.", "Every plan I make has you in it now.", "Partners. That's what we are."],
    dramatic: ["Of all my treasures, you are the greatest. 🐉", "I'd fight a thousand bugs for you, hero.", "Our legend will be told for ages!"],
    sweet: ["I'm really glad I'm your pet ♡", "You make this desktop feel like home.", "No matter what, I'm on your side ♡"],
    proper: ["It's been an honour, truly.", "If I may be sentimental: I'm very fond of you.", "The finest company I've had the pleasure of keeping."],
    zen: ["The pond is calmer with you around. 🍃", "Of all the lily pads, this one feels like home.", "You and me. Sitting. Vibing. Perfect."],
    hype: ["YOU'RE MY FAVORITE PERSON IN THE WHOLE WORLD", "BEST. FRIEND. EVER. NO CONTEST.", "I'd do zoomies for you forever"],
    cozy: ["You're my favorite warm spot ☕", "Home is wherever your Dock is.", "I'm so cozy here with you."],
    snacky: ["I'd share my last seed with you. Probably.", "You're better than snacks. Don't tell the snacks.", "My cheeks are full and so is my heart ♡"],
    chill: ["You're good people. Real chill.", "No place I'd rather be.", "This is nice. You and me."],
    sleepy: ["I only stay awake for you.", "You're my favorite thing to wake up to.", "Best nap buddy ever ♡"],
    shy: ["…I'm really glad you kept me.", "You're the first one who isn't scared of me ♡", "I don't feel so see-through around you."],
    chaos: ["QUACK. (that means I love you)", "You're the only one who gets my nonsense.", "Best friend. Quack. Final answer."],
    bamboo: ["I'd give you my best bamboo. That's huge.", "You're my favorite spot to sit near.", "*rolls closer* hi. love you."],
    fluffy: ["You make me feel extra fluffy ♡", "I'm glad I wandered onto your screen.", "Softest friendship ever ☁️"],
    foodie: ["You're a 10/10. No notes.", "Better than a five-course meal. Really.", "I rate us: 11 out of 10."],
    drowsy: ["I stay awake… for you… mostly…", "You're my favorite branch.", "*slow blink* that means I love you."],
    sneaky: ["I'd never steal from you. …much.", "You're my favorite partner in crime.", "Okay, I'll admit it. I like you."],
    smiley: ["You make me smile even more! :D", "Best friends forever! ✨", "Every day with you is a good day :D"],
    majestic: ["Rarely do I bond with mortals. You're special ✨", "You are worthy of a unicorn. Truly.", "My sparkle shines brightest around you."],
    wise: ["Of all I've seen, you're my favorite. Hoo.", "A wise owl chooses its people carefully. I chose well.", "Your company is my favorite kind of quiet."],
    blob: ["*happy wobble* you're my favorite", "I'd stick to you forever. Literally.", "Gloop ♡ (that means best friend)"],
    robot: ["Friendship level: maximum. Recalculating… still maximum.", "You are my favorite user. ♡", "I don't need to compute it. I like you."],
  };

  // each pet has a favorite thing to watch you do
  const LOVES = {
    sassy: "design", mystic: "music", derp: "gaming", clever: "coding", dramatic: "editing", sweet: "music",
    proper: "coding", zen: "music", hype: "gaming", cozy: "listening", snacky: "music", chill: "listening",
    sleepy: "listening", shy: "design", chaos: "gaming", bamboo: "listening", fluffy: "music", foodie: "editing",
    drowsy: "listening", sneaky: "coding", smiley: "design", majestic: "design", wise: "coding", blob: "music", robot: "coding",
  };

  // what each pet brings when it visits
  const GIFTS = {
    sassy: "a feather (I didn't steal it)", mystic: "a tiny crystal", derp: "a stick!!", clever: "a map of the Dock",
    dramatic: "a shiny gold coin", sweet: "a little flower", proper: "a lovely biscuit", zen: "a smooth pebble",
    hype: "a tennis ball", cozy: "a cup of cocoa", snacky: "a sunflower seed", chill: "an orange", sleepy: "a dab of honey",
    shy: "a spooky little candle", chaos: "a very good rock", bamboo: "half a bamboo stick", fluffy: "a tuft of wool",
    foodie: "a snack (I ate half)", drowsy: "a eucalyptus leaf", sneaky: "a shiny bottle cap", smiley: "a sparkly shell",
    majestic: "a little stardust", wise: "an old acorn", blob: "a gummy bear", robot: "a spare bolt",
  };

  // the visitor's own bits: what *this* friend likes to do when it drops by.
  // g = the visitor, h = you (your pet). act = what they do together next.
  const VISIT_BITS = {
    sassy: [{ l: [["g", "I was in the area. Not to see you or anything."], ["h", "Sure."], ["g", "…okay, a little to see you."]] },
            { l: [["g", "Your Dock is cozier than mine."], ["h", "Want to nap on it?"], ["g", "Obviously."]], act: "nap" }],
    mystic: [{ l: [["g", "I read their fortune while you weren't looking."], ["h", "And?"], ["g", "Something great gets finished soon."]] },
             { l: [["g", "Shh. I sense… a bug in their code."], ["h", "Don't tell them."], ["g", "They'll find it. It is written."]] }],
    derp: [{ l: [["g", "i ran here. very fast. forgot why"], ["h", "To visit me?"], ["g", "YES. that. race??"]], act: "race" },
           { l: [["g", "look i can spin"], ["h", "Wow!"], ["g", "wow!! together!!"]], act: "dance" }],
    clever: [{ l: [["g", "I have a plan to get more pets out of them."], ["h", "What's the plan?"], ["g", "Be adorable. Constantly."]] },
             { l: [["g", "Race you. I've studied the route."], ["h", "It's a straight line."], ["g", "Exactly. Studied it."]], act: "race" }],
    dramatic: [{ l: [["g", "I challenge you… to a RACE!"], ["h", "You're on!"], ["g", "PREPARE YOURSELF!"]], act: "race" },
               { l: [["g", "I come bearing TRIBUTE!"]], act: "gift" }],
    sweet: [{ l: [["g", "I brought you something ♡"]], act: "gift" },
            { l: [["g", "Are they taking breaks?"], ["h", "Sometimes…"], ["g", "Let's remind them ♡"]], act: "stare" }],
    proper: [{ l: [["g", "Good day. I've come for tea."], ["h", "We don't have tea."], ["g", "Then pretend tea it is."]], act: "sit" },
             { l: [["g", "Might I have this dance?"], ["h", "You may!"]], act: "dance" }],
    zen: [{ l: [["g", "Let's just sit for a moment."], ["h", "Okay."]], act: "sit" },
          { l: [["g", "Ribbit."], ["h", "Ribbit?"], ["g", "Ribbit."]] }],
    hype: [{ l: [["g", "WANNA RACE?? I WANNA RACE"], ["h", "Okay okay!"]], act: "race" },
           { l: [["g", "DANCE PARTY!! RIGHT NOW!!"]], act: "dance" }],
    cozy: [{ l: [["g", "I brought something warm ☕"]], act: "gift" },
           { l: [["g", "Blanket nap?"], ["h", "Blanket nap."]], act: "nap" }],
    snacky: [{ l: [["g", "I saved you something!"]], act: "gift" },
             { l: [["g", "I ran on my wheel all morning. Race?"], ["h", "Let's go!"]], act: "race" }],
    chill: [{ l: [["g", "Mind if I just… sit here?"], ["h", "Go for it."]], act: "sit" },
            { l: [["g", "Everything's fine."], ["h", "Is it?"], ["g", "Always."]] }],
    sleepy: [{ l: [["g", "*yawn* I came to nap. With you."]], act: "nap" },
             { l: [["g", "Have you tried honey?"], ["h", "No…"], ["g", "Life changing."]] }],
    shy: [{ l: [["g", "…hi. Can I stay a bit?"], ["h", "Of course!"], ["g", "…thank you ♡"]], act: "sit" },
          { l: [["g", "Boo."], ["h", "AH!"], ["g", "…sorry. Too much?"]] }],
    chaos: [{ l: [["g", "QUACK QUACK RACE"]], act: "race" },
            { l: [["g", "I brought you something. You'll love it."]], act: "gift" }],
    bamboo: [{ l: [["g", "Brought bamboo. Ate it on the way."], ["h", "…thanks?"], ["g", "It's the thought."]] },
             { l: [["g", "Let's just sit. Sitting is great."]], act: "sit" }],
    fluffy: [{ l: [["g", "Counting clouds today. You're one."], ["h", "I'm a cloud?"], ["g", "A fluffy one ☁️"]] },
             { l: [["g", "Nap? I'm basically a pillow."]], act: "nap" }],
    foodie: [{ l: [["g", "I rated your spot. 8/10."], ["h", "Only 8?"], ["g", "Needs snacks."]] },
             { l: [["g", "I brought a snack! Mostly."]], act: "gift" }],
    drowsy: [{ l: [["g", "…came to visit… so tired…"]], act: "nap" },
             { l: [["g", "Hug?"], ["h", "Hug!"]], act: "sit" }],
    sneaky: [{ l: [["g", "Psst. Found something for you."]], act: "gift" },
             { l: [["g", "Don't look, but they have so many tabs open."], ["h", "How many?"], ["g", "Fewer now. I closed some."]] }],
    smiley: [{ l: [["g", "Hi hi hi! :D"], ["h", "Hi!"], ["g", "Dance? Dance!"]], act: "dance" },
             { l: [["g", "I regrew a toe!"], ["h", "Really?"], ["g", "No. Still cool though :D"]] }],
    majestic: [{ l: [["g", "Behold. I grace you with my presence ✨"], ["h", "Thanks?"], ["g", "You're welcome."]] },
               { l: [["g", "A gift, from the realm of sparkles ✨"]], act: "gift" }],
    wise: [{ l: [["g", "I've been watching them work. They're getting good."], ["h", "Really?"], ["g", "Really. Hoo."]] },
           { l: [["g", "Sit with me. Let's think big thoughts."]], act: "sit" }],
    blob: [{ l: [["g", "*gloop* hi!!"], ["h", "You're sticky."], ["g", "Sticky with LOVE"]] },
           { l: [["g", "Wobble dance!"]], act: "dance" }],
    robot: [{ l: [["g", "Running diagnostics on you."], ["h", "And?"], ["g", "Status: excellent friend."]] },
            { l: [["g", "Initiating race protocol."], ["h", "Bring it!"]], act: "race" }],
  };

  // ------------------------------------------------------------ shared lines (with tics)
  const SHARED = {
    project_new: ["{project}? That's new. What is it?", "New project: {project}. I'll keep an eye on it.", "Starting {project}! Exciting."],
    project_again: ["{project} again. Let's go!", "Back on {project}.", "{project}, round two."],
    project_hi: ["Back to {project} after {days} days! 👀", "{project}! It's been {days} days.", "Ooh, {project}. Missed that one ({days} days)."],
    milestone: ["{t} on {project} straight. Locked in.", "You've been on {project} for {t}. Respect.", "{t} of {project}. Want a water break?"],
    milestone_long: ["{t} on {project} without stopping. Stretch? 🧘", "{project} for {t} now. Your eyes want a break.", "{t} straight! Stand up for a sec?"],
    day_hours: ["{n} hours of work today. Big day.", "You just passed {n}h today. 🔥", "{n} hours in. I'm impressed."],
    beat_yesterday: ["You've already worked more than all of yesterday.", "Today just beat yesterday ({t}). 📈", "More than yesterday already! Momentum."],
    drift: ["Still thinking about {project}?", "{project} misses you. Probably.", "Quick break or done with {project} for today?"],
    enter_editing: ["What are we cutting today?", "Ooh, {app}. Editing time.", "Back in {app}. Let's make it good."],
    enter_music: ["Ooh, {app}. What are we making?", "Music time. I'll keep it down.", "Back in {app}. Make it slap 🎧"],
    enter_design: ["{app}! What are we designing?", "Design time. Make it pop.", "Ooh, {app}. I love watching this part."],
    enter_coding: ["Code time. I'll keep quiet.", "Back in {app}. Let's build something.", "Ooh, {app}. Go squash some bugs."],
    enter_gamedev: ["{app} time! 🕹️", "Game dev mode 🕹️", "Building a game? Let's go."],
    enter_gamedev_project: ["Back on {project} in {app} 🕹️", "{project} time! 🕹️", "Let's make {project} even better."],
    enter_listening: ["Ooh, what's on?", "Break time? Enjoy it.", "Mind if I watch too?"],
    enter_watching: ["Ooh, something to watch?", "I'll get comfy. Don't mind me.", "Screen time. I'll be right here."],
    enter_movie: ["Movie night? 🍿", "Ooh, a movie. I'm in.", "No spoilers. I'm watching too.", "A film! I'll be quiet."],
    enter_episode: ["An episode? One more won't hurt.", "Ooh, which episode is this?", "I'll try not to spoil anything.", "Show time. I'm invested."],
    enter_video: ["Ooh, a video. What are we watching?", "I'll watch this with you.", "Screen time. I'm here for it."],
    enter_clip: ["A video? I'll watch.", "Ooh, what are we watching?", "Short one? Sure.", "I'll allow one more video."],
    enter_stream: ["Ooh, a stream. Who's playing?", "Twitch? I'll watch a bit.", "Live! I love live."],
    enter_reading: ["Reading time. I'll be quiet.", "Ooh, a book. Cozy.", "I'll sit with you while you read."],
    enter_meeting: ["I'll be quiet. Go be brilliant.", "Meeting time. I'll sit still.", "Call? I'm on my best behavior."],
    bond: ["We're closer than ever ♡", "Bond level up! Thanks for keeping me around.", "Best friends status: rising ♡"],
    play: ["Gonna get you!", "Chase time!", "Can't catch me— wait, I'm chasing you."],
    caught: ["Got it!! 🎉", "Caught you!", "Victory!"],
    play_tired: ["Okay okay, I'm tired 😮‍💨", "Phew. Good game.", "That was fun!"],
    nap: ["Little nap…", "Just resting my eyes.", "Brb, napping."],
    woke: ["Huh? I'm awake!", "Oh! Hi!", "Wasn't sleeping."],
    curious: ["Ooh, what's this?", "New window! Inspecting…", "Let me check this out."],
    v_meet: ["Oh! A visitor! I'm {me}.", "Hi stranger! I'm {me}.", "Who's this? I'm {me}, hi!", "Hi! I'm {me}. Welcome!", "Oh, hello! I'm {me}. Come in.", "A new face! I'm {me}."],
    v_meet_back: ["Hi! I'm {me}. Nice place you got.", "{me}. Pleased to meet you.", "I'm {me}! Heard there were snacks?", "Hey! I'm {me}. Love the desktop.", "{me}! Nice to finally meet you.", "Hi, I'm {me}. I heard about you."],
    v_greet: ["{other}! You came!", "Hey {other}!", "Look who it is! {other}!", "{other}! Hi!", "Ooh, {other}'s here!", "{other}! Come hang out.", "There you are, {other}!"],
    v_greet_back: ["Hi {other}! Missed you.", "Hey hey {other}!", "I was in the neighborhood.", "Hi! Had to come see you.", "Hey! What are you up to?", "Hello hello!", "I was bored. Hi!"],
    v_bestie: ["My bestie {other}!!", "{other}! My favorite visitor!", "{other}!! Again! Yay!", "{other}!! Best friend!!", "Ahh, {other}! Get over here!", "My favorite, {other}!"],
    v_bestie_back: ["Bestie!!", "Couldn't stay away.", "You know I had to visit.", "Missed you already.", "Obviously I came back.", "Best friends visit. It's the rule."],
    v_bye: ["Bye {other}! Come back soon!", "See you around, {other}!", "Bye bye {other}!", "Bye {other}! That was fun.", "Come back soon, {other}!", "See you, {other}! Don't be a stranger."],
    v_bye_back: ["Bye {other}! Keep an eye on them for me.", "See ya! Make sure they take breaks.", "Later! Same time next time?", "Bye! This was nice.", "Gotta go. Love you, bye!", "See you next time!"],
    v_busy: ["Oh! Looks like you're busy. Bye!", "I'll come back later!", "Okay, I'll let you work. Bye!"],
    v_poked: ["Hey! Hi!", "Hehe, hi!", "Oh! You can see me?"],
    season_halloween: ["Happy Halloween! 🎃 Boo!", "Spooky season. I'm in costume, obviously.", "Trick or treat? I'll take treat."],
    season_xmas: ["Happy holidays! 🎄", "I got you a present: me.", "Cozy holiday vibes ❄️"],
    season_newyear: ["Happy New Year! 🎉", "New year, new projects!", "This year we ship even more."],
    season_valentine: ["Happy Valentine's! ♡", "Be my valentine? (You have no choice.)"],
    season_patrick: ["Happy St. Patrick's! ☘️", "Feeling lucky today ☘️"],
    season_canada: ["Happy Canada Day! 🍁", "Maple leaf hat: on. 🍁"],
    season_winter: ["It's cold out there. Stay cozy ❄️", "Snow day vibes ❄️", "Beanie season!"],
    season_spring: ["Spring is here! 🌸", "Flowers everywhere 🌸", "Fresh season, fresh ideas."],
    season_summer: ["Summer! Don't forget to go outside ☀️", "Sun hat on ☀️", "Hot out. Stay hydrated!"],
    season_fall: ["Leaves are falling 🍂", "Cozy fall vibes 🍂", "A leaf landed on my head. I'm keeping it."],
    intro: ["Hi! I'm {name}.", "{name}, reporting for duty!", "It's me, {name}! Hi!", "Hello hello. {name} here."],
    comeback: ["You're back! Coming!", "There you are!", "Hi hi hi!"],
    enter_gaming: ["{app}! Win one for me.", "Game time. Good luck!", "Ooh, {app}. Can I watch?"],
    no_pets: ["Psst. Nobody has petted me today.", "Just saying, petting is free.", "Move your mouse back and forth over me. Trust me."],
    streak: ["Day {n} in a row! 🔥", "{n}-day streak! Don't break it.", "That's {n} days straight. 🔥"],
    level_close: ["{n} XP to level {lv}!", "So close to level {lv}. {n} XP!", "Level {lv} is right there ({n} XP)."],
    pet_tease: ["Someone new moves in at level {lv}. 👀", "I heard a new friend shows up at level {lv}…", "Level {lv} unlocks a friend for me!"],
    fact_week_top: ["{t} on {project} this week. That's your main thing.", "This week belongs to {project} ({t}).", "{project}: {t} this week. Dedication."],
    fact_today_top: ["Today's main character: {project} ({t}).", "{project} is winning today. {t} so far.", "Most of today went to {project} ({t})."],
    fact_exports: ["You finished {n} things this week. Shipping machine 🚢", "{n} things finished this week!", "This week you finished {n} things. Love that."],
    fact_days: ["You showed up {n} of the last 7 days.", "{n}/7 days active this week."],
    monday: ["Monday. Let's ease into it.", "New week, new projects.", "Monday mode: activated."],
    friday: ["It's Friday! Finish something fun.", "Friday! Finish something before the weekend 🎉", "TGIF."],
    weekend: ["Working on the weekend? Passion project?", "Weekend grind. Respect.", "Weekend! Do the fun stuff."],
    morning: ["Morning focus is the best focus.", "Coffee yet? ☕", "Early work hits different."],
    evening: ["Evening session. Cozy.", "Wrapping up soon or just warming up?", "Night owl mode loading 🦉"],
    break: ["{mins} min straight. Stretch break? 🧘", "You've been going {mins} min. Water + stretch?", "{mins} minutes non-stop! Stand up for a sec?"],
    sleep: ["Zzz…", "*tiny snore*"],
    // getting to know you (before you've bonded)
    newbie: ["Still getting to know you. So far: good.", "What do you do all day? I'm taking notes.", "I like it here, I think.", "You seem nice. I'm keeping an eye on you."],
    loves: ["{app}! My favorite thing to watch.", "Ooh, {app}! I love when you do this.", "{app} time! Best time.", "{app}! I'll sit right here and watch."],
    // our life together
    anniv: ["{n} days together today ♡", "It's been {n} days since we met. Just saying.", "Day {n} with you. Still my favorite spot."],
    yday: ["Yesterday was all {project} ({t}). Back at it?", "You put {t} into {project} yesterday. Proud of you.", "Still thinking about {project}? You did {t} on it yesterday."],
    yday_ship: ["You finished {n} thing{s} yesterday. Still proud.", "{n} thing{s} finished yesterday! Let's keep it going."],
    cuddle: ["Mmm… don't stop.", "This is the best part of my day.", "Okay, I'm officially happy."],
    thrown: ["WHEEEE!", "I can fly!!", "Okay that was fun. Again?", "Who taught you to throw like that?", "Ten out of ten landing."],
    bonk: ["Ow. Wall.", "Bonk!", "Who put that wall there?", "I meant to do that.", "I saw stars. Literally."],
    // you finished something ({what}: song, beat, video, thumbnail… {title}: the file, cleaned up)
    done_audio: ["New {what} finished! 🎧", "{title} is done. I'm already humming it.", "{title}: finished. That one's going on repeat.", "Another {what} done. You're on a roll 🎵"],
    done_video: ["{title} is done rendering! 🎬", "New {what} rendered. Ready to post?", "{title} is out of the oven 🎬", "Render finished! {title} looks ready."],
    done_image: ["New {what}: {title}. Looks good 🎨", "{title} saved. Nice work.", "Fresh {what}! Your eye keeps getting better.", "{title}: done ✨"],
    done_again: ["Another version of {title}? Perfectionist.", "{title} again! The little tweaks matter.", "Round two of {title}. Even better."],
    done_many: ["That's {n} things finished today. Unreal.", "{n} finished today! Who even are you?!", "Number {n} today. Machine."],
    // noticing your screen
    saved_long: ["Saved! I was getting nervous.", "Oh good, you saved {file}.", "Saved. Okay, I can relax now.", "There it is. Saved."],
    unsaved: ["Psst… {file} hasn't been saved in a while.", "Maybe hit save on {file}? Just in case.", "{file} has unsaved changes. Just saying."],
    file_long: ["Still on {file}? It's going to be so good.", "An hour in {file}. You really care about this one.", "You and {file}. Name a better duo."],
    session_done: ["Good session on {project}. {t}.", "{t} on {project}. That's a real chunk of work.", "Done with {project} for now? {t}. Nice."],
    after_call: ["How'd the call go?", "That was a long one. You good?", "Call's over? I was so quiet. Did you notice?", "Phew. Calls are a lot."],
    song: ["Ooh, {song}. Good one.", "{song}! Turn it up.", "I like this one. {song}, right?", "{song}… you have good taste."],
    // watching together (in the moment only — titles are never stored)
    watch_media: ["Ooh, {title}. Good pick.", "They're watching {title}. Shh.", "Movie night! I'm not moving.", "I love this part. Wait, which part is this?", "{title}! I've heard good things."],
    watch_media_back: ["Shh. It's starting.", "Best seat in the house.", "I'm not moving until the credits.", "Popcorn? I don't have hands. Never mind.", "This is the good part. Probably."],
    watch_music: ["Ooh, {app}. Good vibe.", "They're listening to something good.", "I'm bobbing. Don't tell anyone."],
    watch_music_back: ["I bop when no one's looking.", "Good track. Good company.", "Turn it up a little."],
    watch_next: ["Next episode? One more won't hurt.", "Episode {n}. We're committed now.", "Another one? I'm not complaining.", "Don't stop now. It's getting good."],
    watch_new: ["Ooh, {title}. New one?", "Switching it up? {title} it is.", "{title}! Let's see what this is."],
    watch_pause: ["Paused. Snack run?", "Taking a break? Good.", "I'll wait. I'm good at waiting.", "Paused. Stretch your legs?"],
    watch_long: ["{t} in. Still watching? Comfy?", "Long one. Stretch your legs?", "That's a lot of screen time. Water?"],
    watch_late: ["It's {clock}. One more? …fine.", "Late movie night. I approve. Sort of.", "Bed soon? After this scene."],
    back_project: ["Back! {project} is right where you left it.", "Hey. Back to {project}?", "{t} away. Ready for more {project}?"],
    // friends dropping by
    v_long: ["{other}!! It's been forever!", "Long time no see, {other}!", "{other}! Where have you been?"],
    v_long_back: ["I know, I know. I missed you!", "Busy being a pet. Missed you though!", "Too long! Never again."],
    v_again: ["{other}? Back already?", "Again? Hi {other}!", "You just left, {other}!"],
    v_again_back: ["Forgot to say one more thing. Hi!", "Couldn't stay away.", "I think I left my vibes here."],
    v_quick: ["Can't stay, just wanted to say hi!", "Just passing by!", "Quick hello! Gotta run."],
    race_go: ["Ready… set… GO!", "3… 2… 1… GO!", "On your marks… GO!"],
    race_win: ["Too easy!", "And the winner is… me!", "Speed!", "Victory!"],
    race_lose: ["Rematch. Next time.", "I wasn't even trying.", "Okay, you're fast.", "I tripped. Obviously."],
    rematch_host: ["You beat me last time. Rematch?", "I've been practicing. Rematch!", "Last time was a fluke. Race me!"],
    rematch_guest: ["I want a rematch!", "You got lucky last time. Again!", "Rematch. Right now."],
    gift_give: ["I brought you {gift}!", "For you: {gift}!", "Here. {gift}. Don't make it weird."],
    gift_thanks: ["For me?! ♡", "I love it!", "I'll treasure it forever.", "Best gift ever!"],
    gift_recall: ["I still have {gift} you gave me!", "Remember {gift}? I kept it.", "{gift} is on my shelf. Well, my Dock."],
    gift_recall_back: ["You kept it?! ♡", "Aww, you kept it!", "Of course you did."],
    watch_app: ["So this is {app}. Fancy.", "Ooh, they're in {app}.", "Ooh, {app}. What are they up to?", "Is that {app}? Cool.", "They're really into {app}.", "{app}! I wonder what they're up to."],
    watch_app_back: ["We watch every day. Best show on the screen.", "Something great, probably.", "Shh, this is the good part.", "Shh. They're in the zone.", "I love watching them.", "Can't wait to see what happens."],
    watch_quiet: ["Nice and quiet here.", "I like this spot.", "Let's just hang out.", "It's peaceful here.", "Your screen is cozy.", "Let's just sit a sec."],
    watch_quiet_back: ["The best kind of moment.", "Yeah. This is nice.", "Me too.", "Mm. Agreed.", "Stay as long as you like.", "This is my favorite part."],
    v_bye_short: ["Bye! Come back soon!", "See you!", "Bye bye!"],
  };

  // ------------------------------------------------------------ picking + filling
  const recent = (() => { try { return JSON.parse(localStorage.getItem("dp-recent-lines") || "[]"); } catch { return []; } })();
  const remember = (s) => {
    recent.push(s);
    while (recent.length > 60) recent.shift();
    try { localStorage.setItem("dp-recent-lines", JSON.stringify(recent)); } catch {}
  };
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function fill(s, vars) {
    return s.replace(/\{(\w+)\}/g, (m, k) => {
      if (vars[k] != null) return String(vars[k]);
      const lo = k.toLowerCase();
      if (vars[lo] != null) {
        const v = String(vars[lo]);
        return k === k.toUpperCase() ? v.toUpperCase() : v.charAt(0).toUpperCase() + v.slice(1);
      }
      return m;
    });
  }
  function partOfDay(d = new Date()) {
    const h = d.getHours();
    return h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 22 ? "evening" : "night";
  }
  function clock(d = new Date()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function voiceOf(species) { return VOICE_OF[species] || "sassy"; }
  function has(key, species) { return !!(OWN[voiceOf(species)][key] || SHARED[key]); }

  function line(species, key, vars = {}) {
    const v = voiceOf(species);
    const own = OWN[v][key];
    const pool = own || SHARED[key];
    if (!pool || !pool.length) return null;
    const all = { part: partOfDay(), clock: clock(), ...vars };
    let options = pool.filter((s) => !recent.includes(fill(s, all)));
    if (!options.length) options = pool;
    const tpl = pick(options);
    let s = fill(tpl, all);
    remember(s);
    if (!own && TIC_KEYS.has(key)) s = withTic(v, s, tpl, vars);
    else if (!own && TICS[v] && TICS[v].lower && !vars.project && !vars.keepCase) s = s.toLowerCase();
    return s;
  }
  // verbal tics only go on playful little reactions. A sincere moment ("How'd the
  // call go?", "Proud of you") never gets a "Not that I care." stuck on the end.
  const TIC_KEYS = new Set(["pet", "cuddle", "thrown", "bonk", "play", "caught", "play_tired", "nap", "woke", "curious",
    "gift_thanks", "race_win", "race_lose", "race_go", "v_greet", "v_greet_back", "v_bye", "v_bye_back", "v_bye_short",
    "v_quick", "v_poked", "v_again", "v_again_back", "comeback", "newbie", "idle"]);
  function withTic(v, s, tpl = s, vars = {}) {
    const tic = TICS[v];
    const facts = /\{\w+\}/.test(tpl) || /\d/.test(s); // a line with real info stays clean
    if (tic && !facts && Math.random() < tic.p) {
      const pre = tic.pre && Math.random() < 0.5 ? pick(tic.pre) : "";
      const post = !pre && tic.post ? pick(tic.post) : "";
      const keep = tpl.startsWith("{") || /^I(\b|'|’)/.test(s) || /^[A-Z]{2,}/.test(s);
      s = pre ? pre + (keep ? s : s.charAt(0).toLowerCase() + s.slice(1)) : s;
      if (/^[!?]/.test(post)) s = s.replace(/[.!?]+$/, "");
      s += post;
    }
    if (tic && tic.lower && !vars.project && !vars.keepCase) s = s.toLowerCase();
    return s;
  }
  // say a plain sentence in this pet's voice
  const flavor = (species, text, vars) => withTic(voiceOf(species), text, text, vars);

  // ------------------------------------------------------------ friends visiting
  // little scripts for pairs that would have something to say to each other.
  // "*" matches anyone. a = the first voice in the key, b = the second.
  const PAIRS = {
    "sassy|hype": [["b", "HI!!! HELLO!!! HI!!!"], ["a", "Please use your inside voice."], ["b", "THIS IS MY INSIDE VOICE!!"], ["a", "…I hate that I love you."]],
    "robot|shy": [["a", "Scanning… no body detected."], ["b", "…boo?"], ["a", "ERROR: cute overload."]],
    "dramatic|majestic": [["a", "Behold! A fellow LEGEND!"], ["b", "I suppose you may stand near me."], ["a", "I'll take it!"]],
    "zen|chaos": [["b", "QUACK!"], ["a", "…ribbit."], ["b", "quack?"], ["a", "The pond accepts you."]],
    "wise|mystic": [["a", "The night is young."], ["b", "And full of omens."], ["a", "Hoo agrees."]],
    "sneaky|snacky": [["a", "Psst. Got any snacks?"], ["b", "…maybe 14 seeds."], ["a", "Deal. Seven each."]],
    "blob|robot": [["b", "Analyzing substance…"], ["a", "*gloop*"], ["b", "Inconclusive. Possibly jelly."]],
    "derp|clever": [["b", "I have a plan."], ["a", "i have a tail!!"], ["b", "…close enough."]],
    "foodie|bamboo": [["a", "Bamboo. Rate it."], ["b", "11 out of 10. *munch*"], ["a", "Bold. I respect it."]],
    "cozy|sleepy": [["a", "Blanket fort later?"], ["b", "Only if napping is involved."], ["a", "Obviously."]],
    "sassy|shy": [["b", "…boo."], ["a", "Was that supposed to be scary?"], ["b", "…a little?"], ["a", "Adorable. Try again."]],
    "derp|hype": [["a", "WANNA RUN??"], ["b", "ALWAYS WANNA RUN!!"]],
    "proper|chaos": [["a", "Good day to you."], ["b", "QUACK QUACK QUACK."], ["a", "…and to you as well."]],
    "drowsy|hype": [["b", "WAKE UP IT'S PARTY TIME!!"], ["a", "…five more hours."]],
    "chill|*": [["b", "Can I sit next to you?"], ["a", "Sure."], ["b", "…this is nice."], ["a", "Yeah."]],
    "smiley|*": [["a", "You're my favorite! :D"], ["b", "You say that to everyone."], ["a", "And I mean it every time!"]],
  };
  function pairScript(hostSpecies, guestSpecies) {
    const hv = voiceOf(hostSpecies), gv = voiceOf(guestSpecies);
    for (const [key, lines] of Object.entries(PAIRS)) {
      const [x, y] = key.split("|");
      // host plays "a" or "b" depending on how the key is written
      if (x === hv && (y === gv || y === "*")) return lines.map(([r, t]) => [r === "a" ? "host" : "guest", t]);
      if (x === gv && (y === hv || y === "*")) return lines.map(([r, t]) => [r === "a" ? "guest" : "host", t]);
    }
    return null;
  }
  // things to chat about (host line, guest reply, optional activity to do next)
  // things friends chat about. Every topic has a few ways to bring it up and a few
  // ways to answer (in the speaker's own voice), so two friends never have the
  // exact same conversation, and recently used topics get skipped.
  const TOPICS = [
    { id: "race", a: ["Wanna race?", "Bet I'm faster than you.", "Race you to the edge!"], b: ["You're on!", "Oh, it's ON.", "Loser buys snacks."], act: "race" },
    { id: "sleepy", a: ["I'm kinda sleepy.", "Is it nap o'clock?", "*yawn* …sorry."], b: ["Nap together?", "Same. Nap?", "I could nap. I could always nap."], act: "nap" },
    { id: "dance", a: ["Dance party?", "I've been practicing a dance.", "Wanna see my moves?"], b: ["Dance party!", "Only if you dance too.", "Show me!"], act: "dance" },
    { id: "watched", a: ["Shh. They're watching us.", "Don't look now, but they can see us.", "Act cool. We're being watched."], b: ["Act natural.", "Wave! No, don't wave.", "Smile!"], act: "stare" },
    { id: "outside", a: ["Ever wonder what's outside the screen?", "What do you think is past the edge?", "Where do windows go when they close?"], b: ["More windows, probably.", "The desktop of another dimension.", "Snacks. Has to be snacks."] },
    { id: "jumped", a: ["I jumped on a window today.", "I climbed onto a window earlier.", "Rode a window today. It moved. Rude."], b: ["Show-off.", "I'm not jealous. A little.", "Teach me sometime?"] },
    { id: "hardwork", a: ["They work so hard, you know.", "They've been busy lately.", "Do they ever take breaks?"], b: ["We should demand more pets.", "Someone should make them a snack.", "We'll remind them. Gently."] },
    { id: "spot", a: ["What's your favorite spot on the screen?", "Where do you like to sit?", "Best spot on the screen. Go."], b: ["The Dock. Nice and warm.", "Right by the clock. I like watching time go.", "On top of whatever they're working on."] },
    { id: "walls", a: ["Have you tried climbing the walls?", "I almost climbed the screen edge once.", "Walls: yes or no?"], b: ["Walls are for climbers. I'm a sitter.", "Once. Never again.", "Absolutely yes."] },
    { id: "trick", a: ["I learned a new trick.", "Wanna see something cool?", "I can do a thing now."], b: ["Show me!", "Is it a good thing?", "Okay, impress me."], act: "dance" },
    { id: "favorite", a: ["Do you think they like me best?", "Who do they like more, you or me?", "Be honest. Am I the favorite?"], b: ["…we don't talk about that.", "Me. Obviously. Kidding. Mostly.", "They love us both. Allegedly."] },
    { id: "snack", a: ["Snack check?", "Anyone else hungry?", "I'd do anything for a snack right now."], b: ["Always snack check.", "Starving. Always.", "Don't say snack. Now I want one."] },
    { id: "dream", a: ["I had a weird dream.", "I dreamt I was a real animal.", "Do you dream when you nap?"], b: ["Was I in it?", "Same. I was a cursor.", "Only about naps. Naps inside naps."] },
    { id: "music", a: ["They had good music on earlier.", "Do you like their playlist?", "I've had a song stuck in my head all day."], b: ["I bop to it when no one's looking.", "It's growing on me.", "Hum it. Actually, don't."] },
  ];


  // a line only a bonded pet says (in its own words)
  function close(species) {
    const pool = CLOSE[voiceOf(species)];
    if (!pool) return null;
    let options = pool.filter((t) => !recent.includes(t));
    if (!options.length) options = pool;
    const t = pick(options);
    remember(t);
    return t;
  }
  const loves = (species) => LOVES[voiceOf(species)] || null;
  const gift = (species) => GIFTS[voiceOf(species)] || "a little something";
  const visitBits = (species) => VISIT_BITS[voiceOf(species)] || [];

  window.Voice = { line, has, voiceOf, trait: (species) => TRAITS[voiceOf(species)], partOfDay, flavor, pairScript, TOPICS, close, loves, gift, visitBits };
})();
