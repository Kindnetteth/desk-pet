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

  // small verbal habits sprinkled onto shared lines
  const TICS = {
    sassy:   { post: [" Not that I care.", " Obviously.", ""], p: 0.35 },
    mystic:  { pre: ["The stars say: ", "I foresaw this. ", ""], p: 0.3 },
    derp:    { post: [" wow", " much yes", "!!"], p: 0.45, lower: true },
    clever:  { post: [" Called it.", " As planned.", ""], p: 0.3 },
    dramatic:{ post: [" LEGENDARY.", " Behold!", ""], p: 0.35 },
    sweet:   { post: [" 🥺", " ♡", ""], p: 0.4 },
    proper:  { pre: ["If I may: ", "Pardon me, ", ""], p: 0.35 },
    zen:     { post: [" …ribbit.", " 🍃", ""], p: 0.45 },
    hype:    { post: [" LET'S GOOO", "!!!", " 🔥"], p: 0.5 },
    cozy:    { post: [" ☕", " 🍂", ""], p: 0.35 },
    snacky:  { post: [" (snack?)", " 🥜", ""], p: 0.4 },
    chill:   { post: [" No rush.", " 🍊", ""], p: 0.35 },
    sleepy:  { post: [" *yawn*", " 💤", ""], p: 0.35 },
    shy:     { pre: ["…um. ", "", ""], post: [" …boo.", ""], p: 0.45 },
    chaos:   { post: [" QUACK.", " quack!", " 🦆"], p: 0.5 },
    bamboo:  { post: [" *munch*", " 🎋", ""], p: 0.35 },
    fluffy:  { post: [" Baa.", " ☁️", ""], p: 0.4 },
    foodie:  { post: [" Oink.", " 10/10.", ""], p: 0.4 },
    drowsy:  { post: [" …zz", " *slow blink*", ""], p: 0.4 },
    sneaky:  { pre: ["Psst. ", "", ""], post: [" 🦝", ""], p: 0.4 },
    smiley:  { post: [" :D", " ✨", ""], p: 0.45 },
    majestic:{ post: [" ✨", " Magnificent.", ""], p: 0.4 },
    wise:    { pre: ["Hoo. ", "", ""], post: [" Hoo.", ""], p: 0.4 },
    blob:    { post: [" *gloop*", " *wobble*", ""], p: 0.45 },
    robot:   { pre: ["BEEP. ", "", ""], post: [" [OK]", " *boop*", ""], p: 0.45 },
  };

  // ------------------------------------------------------------ voice-specific lines
  const OWN = {
    sassy: {
      idle: ["I could knock something off your desk right now. I won't. Probably.", "Your cursor keeps moving. Suspicious.", "I've decided you're tolerable.", "Don't mind me. Just supervising.", "I'm not bored. I'm *selective*.", "If you need me I'll be judging quietly."],
      pet: ["…fine. You may continue.", "Acceptable petting technique.", "Okay okay that's nice 😌", "I'll allow it."],
      hello: ["Oh. You're here. Good {part}, I guess 😼", "{Part}. I kept your seat warm. You're welcome."],
      back: ["Back after {t}? I wasn't waiting. At all.", "You left for {t}. I noticed. Not that I care."],
      late: ["It's {clock}. Even I'm napping. Bed.", "Go to sleep, human. That's an order 🌙"],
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
      idle: ["One day I shall hoard ALL your exports. 🐉", "I sneezed a tiny flame. Don't tell anyone.", "My wings are small but my DREAMS are vast.", "Every project is a quest. Every bug, a beast.", "Behold my mighty… nap.", "Treasure? No. Unfinished projects. I guard them."],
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
      pet: ["Hehe ♡", "Ahh that's so nice 🥺", "Best human ever ♡"],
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

  // ------------------------------------------------------------ shared lines (with tics)
  const SHARED = {
    project_new: ["New project? {project}. Ooh ✨", "{project}? Haven't seen that one before 👀", "Starting {project}! Exciting."],
    project_again: ["{project} again. Let's go!", "Back on {project} 👀", "{project} round two."],
    project_hi: ["Back to {project} after {days} days! 👀", "{project}! It's been {days} days.", "Ooh, {project}. Missed that one ({days} days)."],
    milestone: ["{t} on {project} straight. Locked in.", "You've been on {project} for {t}. Respect.", "{t} of {project}. Want a water break?"],
    milestone_long: ["{t} on {project} without stopping. Stretch? 🧘", "{project} for {t} now. Your eyes want a break.", "{t} straight! Stand up for a sec?"],
    day_hours: ["{n} hours of work today. Big day.", "You just passed {n}h today. 🔥", "{n} hours in. I'm impressed."],
    beat_yesterday: ["You've already worked more than all of yesterday.", "Today just beat yesterday ({t}). 📈", "More than yesterday already! Momentum."],
    hopping: ["Lots of app hopping… stuck on something?", "You've switched apps a lot. Need a reset?", "Bouncing between apps. Maybe pick one thing?"],
    drift: ["Still thinking about {project}?", "{project} misses you. Probably.", "Quick break or done with {project} for today?"],
    enter_editing: ["Editing time! 🎬", "What are we cutting today?", "Make it cinematic 🎬"],
    enter_music: ["Music time! 🎧", "Beat time 🎵", "Make it slap 🎧"],
    enter_design: ["Thumbnail time? 🎨", "Make it pop ✨", "Design mode 🎨"],
    enter_coding: ["Code time 💻", "Let's build stuff.", "Squash some bugs 🐛"],
    enter_gamedev: ["{app} time! 🕹️", "Game dev mode 🕹️", "Building a game? Let's go."],
    enter_gamedev_project: ["Back on {project} in {app} 🕹️", "{project} time! 🕹️", "Let's make {project} even better."],
    enter_listening: ["Ooh, music 🎧", "Vibing with you 🎶", "Good tunes?"],
    bond: ["We're closer than ever ♡", "Bond level up! Thanks for keeping me around.", "Best friends status: rising ♡"],
    play: ["Gonna get you!", "Chase time!", "Can't catch me— wait, I'm chasing you."],
    caught: ["Got it!! 🎉", "Caught you!", "Victory!"],
    play_tired: ["Okay okay, I'm tired 😮‍💨", "Phew. Good game.", "That was fun!"],
    nap: ["Little nap…", "Just resting my eyes.", "Brb, napping."],
    woke: ["Huh? I'm awake!", "Oh! Hi!", "Wasn't sleeping."],
    curious: ["Ooh, what's this?", "New window! Inspecting…", "Let me check this out."],
    v_meet: ["Oh! A visitor! I'm {me}.", "Hi stranger! I'm {me}.", "Who's this? I'm {me}, hi!"],
    v_meet_back: ["Hi! I'm {me}. Nice place you got.", "{me}. Pleased to meet you.", "I'm {me}! Heard there were snacks?"],
    v_greet: ["{other}! You came!", "Hey {other}!", "Look who it is! {other}!"],
    v_greet_back: ["Hi {other}! Missed you.", "Hey hey {other}!", "I was in the neighborhood."],
    v_bestie: ["My bestie {other}!!", "{other}! My favorite visitor!", "{other}!! Again! Yay!"],
    v_bestie_back: ["Bestie!!", "Couldn't stay away.", "You know I had to visit."],
    v_bye: ["Bye {other}! Come back soon!", "See you around, {other}!", "Bye bye {other}!"],
    v_bye_back: ["Bye {other}! Keep an eye on our human.", "See ya! Make sure they take breaks.", "Later! Same time next time?"],
    v_busy: ["Oh! Looks like you're busy. Bye!", "I'll come back later!", "Okay, I'll let you work. Bye!"],
    v_poked: ["Hey! Hi!", "Hehe, hi human!", "Oh! You can see me?"],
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
    enter_gaming: ["Game break! 🎮", "GG in advance 🎮", "Win one for me 🎮"],
    no_pets: ["Psst. Nobody has petted me today.", "Just saying, petting is free.", "Wiggle your mouse over me. Trust me."],
    streak: ["Day {n} in a row! 🔥", "{n}-day streak! Don't break it.", "That's {n} days straight. 🔥"],
    level_close: ["{n} XP to level {lv}!", "So close to level {lv}. {n} XP!", "Level {lv} is right there ({n} XP)."],
    pet_tease: ["Someone new moves in at level {lv}. 👀", "I heard a new friend shows up at level {lv}…", "Level {lv} unlocks a friend for me!"],
    fact_week_top: ["{t} on {project} this week. That's your main thing.", "This week belongs to {project} ({t}).", "{project}: {t} this week. Dedication."],
    fact_today_top: ["Today's main character: {project} ({t}).", "{project} is winning today. {t} so far.", "Most of today went to {project} ({t})."],
    fact_exports: ["{n} exports this week. Shipping machine 🚢", "{n} things finished this week!", "This week: {n} exports. Love that."],
    fact_days: ["You showed up {n} of the last 7 days.", "{n}/7 days active this week."],
    monday: ["Monday. Let's ease into it.", "New week, new projects.", "Monday mode: activated."],
    friday: ["It's Friday! Finish something fun.", "Friday! Export something before the weekend 🎉", "TGIF."],
    weekend: ["Working on the weekend? Passion project?", "Weekend grind. Respect.", "Weekend! Do the fun stuff."],
    morning: ["Morning focus is the best focus.", "Coffee yet? ☕", "Early work hits different."],
    evening: ["Evening session. Cozy.", "Wrapping up soon or just warming up?", "Night owl mode loading 🦉"],
    break: ["{mins} min straight. Stretch break? 🧘", "You've been going {mins} min. Water + stretch?", "{mins} minutes non-stop! Stand up for a sec?"],
    sleep: ["Zzz…", "*tiny snore*"],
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
    if (!own) s = withTic(v, s, tpl, vars);
    return s;
  }
  function withTic(v, s, tpl = s, vars = {}) {
    const tic = TICS[v];
    if (tic && Math.random() < tic.p) {
      const pre = tic.pre ? pick(tic.pre) : "", post = tic.post ? pick(tic.post) : "";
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
  const TOPICS = [
    { a: "Wanna race?", b: "You're on!", act: "chase" },
    { a: "I'm kinda sleepy.", b: "Nap together?", act: "nap" },
    { a: "Dance party?", b: "Dance party!", act: "dance" },
    { a: "Shh. Our human is watching.", b: "Act natural.", act: "stare" },
    { a: "Ever wonder what's outside the screen?", b: "More windows, probably." },
    { a: "I jumped on a window today.", b: "Show-off." },
    { a: "Our human works so hard.", b: "We should demand more pets." },
    { a: "What's your favorite spot on the screen?", b: "The Dock. Nice and warm." },
    { a: "Have you tried climbing the walls?", b: "Walls are for climbers. I'm a sitter." },
    { a: "I learned a new trick.", b: "Show me!", act: "dance" },
    { a: "Do you think they like me best?", b: "…we don't talk about that." },
    { a: "Snack check?", b: "Always snack check." },
  ];


  window.Voice = { line, has, voiceOf, trait: (species) => TRAITS[voiceOf(species)], partOfDay, flavor, pairScript, TOPICS };
})();
