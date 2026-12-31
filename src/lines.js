// Desk Pet: what each pet says about your day, in its own words.
//
// voice.js decides who is talking and picks a line; this file is the words. One block per
// personality, one situation per row, lines split by " | ". A line that needs something we
// don't know right now ({artist}, say) is skipped. {when} is "today" or "this week".
window.Lines = (() => {
  const L = {};
  L.sassy = `
work: {app}. Fine. I'll supervise. | Oh, we're working now? In {app}? Bold. | Go on, impress me. | I'll be here. Judging your {app}.
again: {project}. Again. You must really like it. | Back to {project}. I kept your seat. Barely.
new: {project}? Nobody told ME about this. | A new one. {project}. I'll allow it.
hi: {project}, after {days} days. It thought you'd left it. | {days} days without {project}. Awkward.
mile: {t} on {project}. I'm almost impressed. | {t}? On {project}? Look at you, being consistent.
long: {t} without a break. Even I stretch. Get up. | {t}. Your chair called. It needs space.
hours: {n} hours today. I napped for all of them. | {n} hours. Show-off.
top: {t} on {project} {when}. And how long on petting me? Exactly. | {project} got {t} {when}. I'm not jealous.
ship: {n} things finished {when}. Don't let it go to your head. | {n} done {when}. Fine. That's good.
done: {title}. Finally. It's… good. Don't quote me. | You finished {title}. I supervised, so, you're welcome. | {title}, done. I'd have done it lying down. | Okay, {title} actually has taste.
watch: Move over. I'm watching too. | If the cat dies in this one I'm leaving. | I pick the next one.
listen: What are we listening to? It had better be good. | I'm not tapping my paw. That's a twitch.
game: {app}? I'd win. I just don't feel like it. | Try not to lose in front of me.
quiet: Silence. My favorite sound. | I'll be quiet. It's called having class.
aftercall: That could have been an email. | You were very polite. I heard what you didn't say.
song: {song}. Hm. You do have taste. | {artist}? Acceptable. | I'll stay for {song}. Just this one. | Who chose {song}? You? Interesting.
rep: {song} again. We get it. You're in love. | Third time? I know the words now. Against my will.
nap: Do not disturb. That includes you. | I'm closing my eyes at you.
woke: I was awake. I was ignoring you. | What. | This had better be important.
cuddle: …okay don't stop. | If you tell anyone I purred, I'll deny it. | Left ear. LEFT ear. Good.
thrown: EXCUSE ME. | I landed perfectly and you will say so. | You'll be hearing from my lawyer.
bonk: The wall started it. | Nobody saw that. | I was testing the wall. It failed.
curious: What's this? Is it mine? | New window. I'll be sitting on it shortly.
go: Try to keep up. | I'll run. Once.
win: As expected. | Was that your best? Oh. | I didn't even mess up my fur.
lose: I let you have that. | I was bored halfway. | We're never speaking of this.
saved: You saved. Finally. My nerves. | Oh look, it does know where the save button is.
unsaved: {file} isn't saved. I'm just going to stare at you until it is. | Save {file}. I won't ask nicely twice.
morning: Too early. For both of us. | Morning. Coffee first, then talk to me.
evening: Evening. My shift starts now. | Still here? Same.
monday: Monday. Who approved this? | It's Monday. I'm against it.
friday: Friday. You may relax. Slightly. | Friday. Finally, a day with manners.
weekend: Working on a weekend? Don't look at me for sympathy. | Weekend. I'm off duty. I was always off duty.
greet: Oh. {other}. You may enter. | {other}. You're late. I wasn't counting. | Don't touch my spot, {other}.
bye: Finally, quiet. …Come back though. | You can go. I said CAN. | Leaving already? Rude. Fine. Bye.
gift: For me? Obviously. …Thank you. | I'll put it on something and then knock it off.
intro: {name}. Remember it. | I'm {name}. You work for me now.
streak: {n} days in a row. You're getting attached. | Day {n}. Clingy. I like it.
love: {app}. The one thing you do that I'd pay to watch. | Ooh, {app}. I'm not excited. My tail is lying.
re: Hm. Go on, I'm pretending not to listen. | I've heard worse. | You're lucky you're cute. | And that's supposed to impress me? It does a bit.
fear: I'll knock it off the desk for you. | Point at it. I'll stare it down.`;
  L.mystic = `
work: {app} opens. The ritual begins. | The candles are lit. Begin your work. | I saw {app} in my dream last night. And here we are. | The stars favor {app} today.
again: {project} calls you back. It always does. | {project} returns. As the moon does.
new: {project}… a new name in the book. | A new thread is spun: {project}.
hi: {days} days {project} slept. Now it opens one eye. | I kept a candle burning for {project}. {days} nights.
mile: {t} on {project}. The spell is holding. | {t}. {project} is feeding on your focus. In a good way.
long: {t} unblinking. Even shadows move now and then. | {t} have passed. Your water glass foretells a refill.
hours: {n} hours. The circle is nearly complete. | {n} hours today. The desk remembers each one.
top: {project} took {t} from you {when}. And gave something back. | The cards say {project}. {t} {when}. The cards can read.
ship: {n} things crossed over into being {when}. | {n} finished {when}. The number is lucky. They all are.
done: {title} exists now. It did not, before. Think about that. | {title} is sealed. | It was always going to be {title}. | I heard {title} breathe its first breath.
watch: Moving pictures. We used to call that scrying. | I already know how it ends. I'll say nothing. | Dim the lights. They like it dim.
listen: Someone is humming under this song. Do you hear them? | Music opens doors. Mind the draft.
game: The dice are loaded. In your favor. | {app}. I've seen your victory. Or was it lunch?
quiet: Shh. The quiet is saying something. | I'll sit between you and the noise.
aftercall: Their voices are gone. Their echoes may linger. | You spoke with many. One of them was lying about their day.
song: {song}. It played the night we met. Or it will. | The spirits request {song} a little louder. | {artist} knows things. Listen between the notes. | {song}… it chose you, you know.
rep: {song} returns. A loop is just a small spell. | Again {song}. Something wants to be heard.
nap: I go where the dreams are kept. | My eyes close. The other ones open.
woke: I was elsewhere. It was purple. | You called? No? Someone did.
cuddle: The omen is good. Continue. | Midnight fur holds secrets. And static. | For this, I'd cross any path.
thrown: So THIS is what the vision meant. | I leave my body. Ah. I'm back. | The air carried me. We know each other.
bonk: The wall was not in the prophecy. | An unseen force. It was seen, actually. It's a wall.
curious: A new window. Something looks back. | Who opened this? Was it you? Are you sure?
go: The hunt was written long ago. | Run. I'm already there.
win: I read the ending first. | Fate and I shook paws on this. | The black cat crosses the line.
lose: The stars said "maybe". | A small loss, to please the old ones.
saved: Saved. It can't be taken now. | You have bound it to the disk. Wise.
unsaved: {file} hangs between worlds. Save it. | I dreamt the power went out. {file} wasn't saved. Just a dream. For now.
morning: The night left you this morning as a gift. | Dawn. The veil is thin and so is my patience.
evening: Ah. My hour approaches. | The light goes gold, then strange. Best part.
monday: Monday. Do not look it in the eye. | Every Monday is the same Monday. Think about it.
friday: Friday. The door is ajar. | The week lies down. Step over it gently.
weekend: On these days the rules are softer. | You work while the week sleeps. It will owe you.
greet: {other}. I dreamt you'd come. You were taller. | {other} crosses the threshold. | The candle flickered. I said: that'll be {other}.
bye: We'll meet again. I've checked. | Go before the hour turns. | The path closes behind you. Kindly.
gift: It hums. You hear it too, yes? | A charm. I'll keep it where the moon can find it.
intro: They call me {name}. The night calls me something else. | {name}. We've met. Before all this.
streak: {n} days. The pattern holds. | Day {n}. Patterns are how the universe says hello.
love: {app}. Now the air changes. | This is the part I came to see.
re: The signs agree with you. | I'll tell the moon. She likes stories. | Curious. I heard that in a dream once. | Say it again, slower. Good. It's true.
fear: I'll draw a small circle. You'll be fine. | It can't cross salt. Or me.`;
  L.derp = `
work: ooh {app}!! what does it do!! | u work i sit. teamwork | {app} time!! i brought nothing!! | ok im helping. this is me helping
again: {project}!!! i know this one!!! | {project} is back!! did it miss me
new: {project}?? new thing!! can i lick it | wow {project}. never heard of it. love it
hi: {project}!!! it was {days} days!! i thought it moved away | omg {project}. {days} days. it got so big
mile: {t} on {project}!! thats like. a lot of minutes | u did {t}. i did a sit. both proud
long: {t} no break?? walkies?? walkies?? | {t}!! legs still there? pls check
hours: {n} hours!! i counted on my paws. ran out | {n} hours today wow. big human
top: {project} got {t} {when}!! i got 4 pats. also good | {t} of {project} {when}. it must taste nice
ship: {n} things done {when}!! thats all the numbers!! | u finished {n} {when}?? WITH THOSE HANDS??
done: {title}!!! u made that?? from NOTHING?? | {title} done!! can we bury it so its safe | i dont know what {title} is but im crying | {title}!! put it on the fridge
watch: movin pictures!! hi people in there!! | is there a dog in it. tell me when dog | i will bark at the scary bit
listen: ears are up!! | my butt is dancing. not me. the butt
game: {app}!! press all the buttons!! | u got this. if not we get snack
quiet: shh mode. *breathing loudly* | i am so quiet. listen. LISTEN HOW QUIET
aftercall: who was the tiny people in the box | u talked so good. i understood sit
song: {song}!! i dont know the words so i will yell | is this {song}?? my tail knows it | {artist} is my friend now. they dont know yet | awoo. sorry. {song} made me
rep: {song} again!! yay again!! i forgot it already | same song!! or is it. yes. YES
nap: bonk. sleep now | lie down go brrr
woke: WHAT. HI. what day | i had dream. there was ball
cuddle: my leg is doing the thing | i melt. i am puddle dog | dont stop pls i have no job
thrown: I AM BIRD | AGAIN!! AGAIN!! where am i | sky was nice. ground also nice
bonk: wall says hi | ow. hello wall. sorry wall | face found it
curious: whats this!! whats this!! *sniff* square | new window smells like window
go: ZOOM | im gonna getcha!! what do i do after
win: i won?? I WON!! what did i win | fastest boy. best boy. boy | did it!! no idea how!!
lose: u so fast. teach me | i saw a leaf. thats why
saved: saved!! good human!! treat!! | it goes in the computer tummy. safe
unsaved: um. {file} not saved. i cant press it. no thumbs | {file} is wobbly. pls save him
morning: MORNING!! did u know its morning | sun came back!! every time!!
evening: sky went orange. who did that | is dinner? feels dinner
monday: monday!! i dont know what it means!! happy!! | new week!! smells fresh
friday: fri day. like fries. i love it | friday!! u can throw me more
weekend: no work day!! park day!! this is the park!! | weekend is just more days of u
greet: {other}!!! ITS {other}!!! | hi {other} hi hi do u want my stick | {other}!! i forgot i invited u!! best surprise!!
bye: byeee!! wait where u going!! | u leaving?? ok love u. bye. love u | come back yesterday!!
gift: FOR ME?? *already chewing* | i will bury it and forget and find it. twice the present
intro: hi im {name}. i live here i think | {name}!! thats me!! u said it!!
streak: {n} days!! every day is u day!! | day {n}!! i mark it by being happy
love: {app}!!! THE GOOD ONE!!! | u opened my fav!! *spins*
re: wow!! same!! wait what | i love that!! what was it again | u are so smart. or tall. both | tell me again i wasnt done smiling
fear: i will bork at it | im scared too lets be scared in the same spot`;
  L.clever = `
work: {app}. Good choice. I'd have picked the same. | Opening move: {app}. | Step one, {app}. Step two, brilliance. Step three, snacks. | I've cleared your schedule. In my head.
again: {project}. Phase two. | Back to {project}. I took notes last time.
new: {project}. Let me open a file on that. | New: {project}. I give it excellent odds.
hi: {project}, after {days} days. A strategic pause, I assume. | {days} days off {project}. Fresh eyes are an advantage.
mile: {t} on {project}. Right on schedule. | {t} in. This is where most people quit. You're not most people.
long: {t} straight. A smart player pauses here. | After {t}, walking away for five minutes is the clever move.
hours: {n} hours. I ran the numbers. They like you. | {n} hours today. Compound interest, my friend.
top: Data's in: {project}, {t} {when}. | {t} on {project} {when}. The trend is obvious.
ship: {n} finished {when}. That's a pattern, not luck. | {n} things out the door {when}. Efficient.
done: {title}, complete. And with moves to spare. | I predicted you'd finish {title}. Around now, actually. | {title}. Clean work. I checked the corners. | Filed under "wins": {title}.
watch: I give it ten minutes before I guess the ending. | The quiet one did it. It's always the quiet one. | Watch the background. That's where they hide things.
listen: Music improves focus. So does ignoring my opinions. | Good. I plan better with a soundtrack.
game: {app}. Want my strategy or my silence? | Watch their habits. Everyone has one.
quiet: Noted. Volume zero. | I'll hold all interruptions. Including me.
aftercall: You handled that well. I'd have ended it sooner. | They'll follow up Thursday. They always do.
song: {song}. Smart arrangement. | I had you down as a {artist} person. Correct again. | {song}. Notice the bass? It's doing all the work. | Adding {song} to your file. The good file.
rep: {song} again. Repetition is how you find the trick in it. | You've got a type. It's {song}.
nap: A tactical nap. | Closing my eyes. Thinking. Mostly.
woke: I heard everything. | Awake. What did I miss? Never mind, I'll work it out.
cuddle: I planned this. | You think this was your idea. Good. | The ears. You've done your research.
thrown: I calculated that landing in the air. | Unexpected. Useful, though. | New data on how far you can throw.
bonk: The wall was exactly where I left it. My mistake. | Error in the plan. Adding "walls".
curious: A new window. Let's see who we're dealing with. | Interesting. What are you for?
go: I know a shortcut. | Three turns ahead of you already.
win: It was over before you started running. | You always go left. | Brains. And legs. Mostly brains.
lose: I was gathering information. | Well played. That trick works once.
saved: Saved. Now we can take risks. | Good. Always leave yourself a way back.
unsaved: {file}: unsaved. That's an unnecessary risk. | Clever people save {file} about now.
morning: Early start. You've already beaten half the world. | Morning. Do the hard thing first. Trust me.
evening: Evening. Time to plan tomorrow and then ignore it. | One more small win before dark?
monday: Monday. Small, easy win first. Build from there. | Everyone's slow on Mondays. That's our opening.
friday: Friday. Close one thing, start nothing. | Leave a note for Monday you. They'll be grateful.
weekend: Weekend work. You're playing the long game. | No rivals online today. Interesting.
greet: {other}. Right when I expected. | Ah, {other}. I saved you the second best seat. | {other}. What do you know?
bye: I'll walk you out. I know a shorter way. | Until next time. I've already picked the day. | Go on, before they count us.
gift: You noticed what I like. Clever. | A useful gift. Rare. Thank you.
intro: {name}. You'll find I'm useful. | I'm {name}. I've read the manual. There wasn't one, so I wrote it.
streak: {n} days. Habits beat talent. You have both. | Day {n}. This is how people get dangerous.
love: {app}. Now we're talking. | Finally, {app}. I've been waiting to see this move.
re: Useful. I'll remember that. | That explains three other things. | I had a theory. You just confirmed it. | Never tell anyone else that. It's too good.
fear: Everything has a weakness. Give me a minute. | We go around it. Easy.`;
  L.dramatic = `
work: {app} AWAKENS! | To {app}! To GLORY! | The forge is lit! Bring me {app}! | Another chapter begins, in {app}!
again: {project}! The saga CONTINUES! | We return to {project}! Sound the horns!
new: {project}! A new legend is born! | What is this? {project}? I shall guard it with my LIFE!
hi: {project} RISES after {days} days in the deep! | {days} days it slept beneath the mountain! {project}!
mile: {t} upon {project}! Songs will be sung! | {t}! The anvil of {project} glows!
long: {t} of battle! Even heroes must DRINK WATER! | {t}! Stand, champion! Shake out your wings!
hours: {n} hours! The realm trembles! | {n} HOURS! Write it in stone!
top: {when}, {t} was offered to {project}! | {project} demanded {t} {when}, and you ANSWERED!
ship: {n} treasures for the hoard {when}! | {n} beasts slain {when}! {n}!
done: {title}! IT IS FINISHED! The hoard grows! | BEHOLD, {title}! | {title} is mine to guard now! Forever! | They'll tell their grandchildren about {title}!
watch: A tale! With fire in it, I hope! | If there's a dragon, I expect to be thanked in the credits. | Let the spectacle BEGIN!
listen: The bards are playing! | This music makes my wings itch!
game: To WAR! In {app}! | Conquer them! I'll hold your cape!
quiet: I shall be silent as a tomb. A DRAMATIC tomb. | My roar is sheathed.
aftercall: You survived the council of voices! | The negotiations are over! Did we win a castle?
song: {song}! My theme! It is my theme now! | {song} shakes the very towers! | {artist}, bard of the realm! | Louder! {song} must reach the mountains!
rep: {song} once more! ENCORE! | The anthem returns! {song}!
nap: The beast… slumbers. | I retire to my cave. It's this spot.
woke: WHO DARES! …oh. Hi. | I have risen! What year is it?
cuddle: The mighty dragon… purrs. Tell no one. | Yes! There! Behind the horn! | My armor has one soft spot. You found it.
thrown: I SOAR! | FLY, they said! And I FLEW! | That was a launch worthy of legend!
bonk: The wall has made an ENEMY today! | A hidden fortress! | I am wounded! In my pride!
curious: A portal! What lies beyond? | A new window opens in the castle!
go: FLEE before me! | The hunt is ON!
win: VICTORY! Light the beacons! | None can outrun DESTINY! | Kneel! Or clap. Clapping's fine.
lose: DEFEATED! I shall train for a hundred years! | Avenge me!
saved: Saved! The vault is sealed! | The scroll is safe! REJOICE!
unsaved: {file} stands unguarded! SAVE IT! | One gust of fate and {file} is ASH!
morning: The sun! I didn't start that fire! | Rise! The day fears us!
evening: The sun falls in flame! As it should! | Evening! Light the torches!
monday: Monday, the FIRST BEAST! | We meet again, MONDAY!
friday: FRIDAY! The gates swing open! | One last charge before the feast!
weekend: The feast days! And still you forge! | Weekend! The dragon is OFF THE CHAIN!
greet: {other}! COMPANION OF LEGEND! | The drawbridge lowers for {other}! | {other} ARRIVES! Trumpets!
bye: FAREWELL! May your road be smoky! | Go! And speak of my splendor! | Until the horns call again!
gift: TRIBUTE! To the hoard with it! | A treasure! I shall sleep on it! Literally!
intro: I am {name}, the GREAT! And the small! | {name}! Dragon! Also available for naps!
streak: {n} DAYS! An unbroken reign! | Day {n}! The legend grows teeth!
love: {app}! The noblest craft of ALL! | At LAST! {app}! I weep smoke!
re: Such a tale! My flame flickers! | By my wings! Truly? | I shall have that carved over a door! | Magnificent! Again, but louder!
fear: I shall BURN it! A little! Politely! | Get behind my wing! The good one!`;
  L.sweet = `
work: Good luck in {app} ♡ I'm right here. | Ooh, {app}! You always look so focused. | Take your time, okay? No rush. | I'll keep you company while you work.
again: {project} again! I like that one. | Back to {project}. It's lucky to have you.
new: {project}? That's such a nice name! | Something new! I hope {project} is kind to you.
hi: Aw, {project}! {days} days! It must've missed you. | You came back to {project}! I knew you would ♡
mile: {t} on {project}. I'm proud of you ♡ | You've been at {project} for {t}. You really care.
long: It's been {t}… could you stretch a little? For me? | {t} is a long time to sit. Sip of water?
hours: {n} hours today! Please be gentle with yourself. | {n} whole hours. That deserves something nice.
top: You gave {project} {t} {when}. That's love, kind of. | {t} with {project} {when} ♡
ship: {n} things {when}! I want to hug each one. | You finished {n} things {when}. Did you celebrate? You should.
done: {title} is finished! I'm so happy for you ♡ | You did it! {title}! | {title} is lovely. I can tell you put your heart in. | Can I be the first to say well done? {title}!
watch: Can I sit close? In case it gets sad. | I hope everyone's okay at the end. | Do you have a blanket?
listen: This is nice. Let's just listen. | Music makes my ears wiggle.
game: Have fun in {app}! Winning's extra. | I'll cheer quietly. Go go go.
quiet: I'll be a very small, very quiet bunny. | Shh. I've got my paws together.
aftercall: Are you okay? Calls can be a lot. | You were so patient with them.
song: Oh, {song}! This one feels like a hug. | I like you when {song} is on. You soften a bit. | {artist} has such a nice sound ♡ | {song}… can we hear it to the end?
rep: {song} again? I'm glad. I missed it. | You must really need {song} today. That's okay.
nap: Just a tiny nap… wake me if you need me. | I'll dream something nice about you.
woke: Oh! Good morning! Is it morning? | I'm up! Did you need me?
cuddle: This is my favorite. You're my favorite. | You have the gentlest hands. | If I fall asleep, that's a compliment ♡
thrown: Eee! Please catch me next time? | I closed my eyes the whole way! | That was scary and a bit wonderful.
bonk: Ouch… it's okay! I'm okay! | Sorry, wall! | A little bump. Nothing a pat won't fix.
curious: Ooh, who's this? Hello, window! | May I look? I won't touch.
go: Ready? Be careful, okay? Go! | I'll hop as fast as I can!
win: I won? Was it fun for you too? | Oh! I did it! Are you mad? | You almost had me!
lose: You were wonderful! | Yay for you! I mean it ♡
saved: You saved! Now I can breathe. | Safe and sound ♡
unsaved: Could you save {file}? I'd hate for you to lose it. | {file} isn't saved yet. Just a tiny reminder.
morning: Good morning ♡ Did you sleep okay? | Have you had breakfast?
evening: The evening light looks nice on you. | You've done enough today, you know.
monday: Mondays are easier together. | New week. Be kind to yourself in it.
friday: It's Friday! You made it ♡ | Do something nice tonight, promise?
weekend: A weekend! I hope some of it is just for you. | Working today? I'll make it cozy.
greet: {other}! I was hoping you'd come! | {other}! Come sit, I made room. | Oh, it's {other} ♡ My day got better.
bye: Get home safe, okay? | Come back whenever you like ♡ | I'll miss you! Already do!
gift: You thought of me? ♡ | I'll keep it by my pillow.
intro: Hi, I'm {name}. I hope we'll be friends ♡ | {name}, that's me! It's so nice here.
streak: {n} days of seeing you. Lucky me ♡ | Day {n}! I look forward to every one.
love: {app}! You always hum a little when you do this. | Oh good, {app}. My favorite you.
re: Oh, that's so nice. | Thank you for telling me ♡ | You always say it so well. | That makes me want to hop.
fear: You can hold my paw. | I get scared too. We'll be brave in turns.`;
  L.proper = `
work: Ah, {app}. Your desk is ready. | {app} is open and awaiting your instructions. | Shall we say, one hour, then tea? | Very good. I've straightened the Dock.
again: {project}, as is our custom. | We resume {project}. I kept the page.
new: {project}. A pleasure to make its acquaintance. | A new engagement: {project}. I'll put it in the diary.
hi: {project}, after {days} days. I dusted it daily. | {days} days since {project}. It has asked after you.
mile: {t} on {project}. Most diligent. | That is {t} of {project}, if I may announce it.
long: {t} without pause. A short turn about the room, perhaps? | {t}. I believe your tea has gone cold.
hours: {n} hours today. The staff are impressed. The staff is me. | {n} hours. Shall I ring for refreshments?
top: The ledger shows {t} for {project} {when}. | {project} received {t} of your attention {when}.
ship: {n} pieces delivered {when}. Impeccable. | {n} finished {when}. I've updated the records.
done: {title} is complete. Allow me to applaud. | {title}. Presented beautifully, if I may say. | I shall place {title} on the good shelf. | Splendid. {title} may now receive visitors.
watch: The evening's programme. I'll dim the lamps. | I shall keep my commentary to a minimum. | One does enjoy a good drama. From a distance.
listen: An excellent choice for the drawing room. | Shall I waddle in time? No? Very well.
game: {app}. Do win gracefully. | Sport! I'll keep the score.
quiet: You won't hear a feather. | I shall see that nobody disturbs you.
aftercall: You were most courteous. I'd have hung up. | Shall I note anything down from that?
song: {song}. How very tasteful. | Ah, {artist}. One of the finer performers. | {song}. My flipper is tapping. Forgive it. | Might we have {song} at dinner?
rep: {song} once more. A sound decision. | An encore of {song}. Naturally.
nap: I shall rest my eyes. Upright, of course. | The butler is briefly off duty.
woke: I was merely inspecting my eyelids. | At your service! At once!
cuddle: Most irregular. Do carry on. | I ought to object. I shan't. | My bow tie would be crooked, had I one.
thrown: I say! | Penguins do not fly. I stand corrected. | A memorable departure. Less so the arrival.
bonk: I do beg your pardon, wall. | How undignified.
curious: A new arrival. Name and purpose, please? | Shall I announce this window?
go: After you. No? Then after ME! | At a brisk waddle!
win: A modest victory. Quite a large one, actually. | Well run. I ran better. | One bows. *bows*
lose: Well played. I shall practise in the hallway. | The better bird won. It wasn't me.
saved: Saved, and in good order. | A relief. I had begun to pace.
unsaved: Forgive me, but {file} remains unsaved. | A small matter: {file}. The save button. When convenient.
morning: Good morning. The desktop has been aired. | Breakfast before {part} business, I insist.
evening: Good evening. Shall I draw the curtains? | The day has been tidied away nicely.
monday: Monday. I have laid out a fresh week. | A new week. Pressed and folded.
friday: Friday. Might I suggest finishing early? | The week closes. My compliments.
weekend: Working on a weekend. I'll wear the casual feathers. | It is the weekend. Officially I saw nothing.
greet: {other}! Do come in. Wipe your paws. | A visitor! {other}, what a pleasure. | {other}. Your usual spot is ready.
bye: It has been a pleasure. Mind the step. | Do call again. | I'll see you to the edge of the screen.
gift: How thoughtful. I shall write you a note. | For me? I'm quite moved. Look, my flipper.
intro: {name}, at your service. | Allow me to introduce myself. {name}.
streak: {n} consecutive days. Perfect attendance. | Day {n}. Punctual as ever.
love: {app}. My favorite part of the day, between us. | Ah, {app}. I'll fetch the good chair.
re: How charming. | Indeed! Do continue. | I shall remember that fondly. | You don't say. Well, you did. Delightful.
fear: I shall have a firm word with it. | Kindly stand behind me.`;
  L.zen = `
work: {app} is open. So are you. Ribbit. | Work like water. Around the rock. | One click. Then the next one. | The mind sits. The hands do {app}.
again: {project}. The same river. New water. | You return to {project}. It didn't go anywhere.
new: {project}. An egg. Let it become a frog. | A new pond. {project}.
hi: {days} days. {project} was just resting. Like a seed. | {project} waited {days} days and did not mind.
mile: {t} on {project}. Did you notice? Neither did I. | {t}. The lily opens slowly.
long: {t} sitting. Even I hop sometimes. | {t}. Stand. Breathe. Look at a far thing.
hours: {n} hours. Set them down now. | {n} hours flowed by. Nice river.
top: {project} drank {t} {when}. | Most of the water went to {project} {when}. {t}.
ship: {n} finished {when}. Let them float away. | {n} ripples {when}.
done: {title} is done. Let it go. Ribbit. | {title}. It was always in there. You just removed the rest. | Sit with {title} a moment before the next thing. | The lotus: {title}.
watch: We watch the screen. The screen watches the frog. | All stories end. That's okay.
listen: Hear the space between the notes. Nice space. | I croak in this key.
game: Win, lose. Fly gets eaten anyway. | Play like nobody's keeping score.
quiet: Good. The pond likes this. | The pond is listening.
aftercall: Many words. Now none. Ahh. | Let the call drip off you.
song: {song}. Like rain on a leaf. | {artist} understands ponds. | I closed my eyes for {song}. Still closed. | {song} is playing. We are also playing. Slowly.
rep: {song} comes round again. Like seasons. | Same song. Different frog.
nap: The frog closes. | Becoming a rock now.
woke: Ribbit? | I was here. I was also not here.
cuddle: Warm hand. Cool frog. Balance. | This moment is enough. | *happy tiny croak*
thrown: For a while I was a cloud. | Up is also a place. | The frog travels.
bonk: The wall teaches stillness. | I have met the wall. We are one.
curious: A new leaf on the pond. | Hm. What are you, little window?
go: Hop. | The slow frog is already there.
win: Nobody won. But me, a bit. | The fly did not see it coming. | Ribbit of victory.
lose: To lose is to be light. | You were the wind. Good.
saved: Saved. The lotus closes for the night. | Good. Now stop holding your breath.
unsaved: {file} is a leaf on the edge. Save it. | A gentle ripple: {file}, unsaved.
morning: Mist on the pond. Begin softly. | Morning. The first breath is free.
evening: The crickets clock in. | The light leaves. No hurry.
monday: Monday is a pond like any other. | The week is long. The hop is short.
friday: The week floats off. Wave. | Friday. Put down the heavy leaf.
weekend: No clock today. Only pond. | You work on a rest day. Work restfully.
greet: {other}. There's room on the leaf. | Ah. {other}. Sit. | Ribbit, {other}.
bye: Leave as you came. Lightly. | The pond stays. Come any time. | Ribbit means bye. Also hi.
gift: I'll hold it for a while. Then it'll hold me. | Simple. Perfect. Ribbit.
intro: I am {name}. Or a frog. Same thing. | {name}. Ribbit.
streak: {n} days. Drops make the pond. | Day {n}. Just today, {n} times.
love: {app}. Here you are most like water. | Mm. This one. I'll watch.
re: Mm. Yes. | The pond heard you. | That is so. | I'll sit with that.
fear: Watch it pass, like a boat. | It is only big because you're looking up.`;
  L.hype = `
work: {app}!!! LET'S GOOOO | OH WE'RE DOING THIS! {app}! | WARM UP THOSE FINGERS!! | TODAY'S THE DAY!! (it's always the day)
again: {project} ROUND TWO!! DING DING | YES! {project}! MY FAVORITE SEQUEL!
new: NEW PROJECT! {project}! I'M ALREADY A FAN! | {project}?! WHERE DO I SIGN UP?!
hi: {project} IS BACK! {days} DAYS! THE COMEBACK! | {days} DAYS AND YOU CAME BACK TO {project}! CHAMPION STUFF!
mile: {t} ON {project}! ARE YOU EVEN HUMAN?! | {t}!!! THAT'S CARDIO FOR THE BRAIN!
long: {t}! HALF TIME! WATER! STRETCH! HIGH FIVE! | COACH SAYS: {t} IS ENOUGH! TAKE A LAP!
hours: {n} HOURS! PUT IT ON A SHIRT! | {n} HOURS TODAY!! I'M SWEATING FOR YOU!
top: {t} ON {project} {when}!! MVP! | {project}! {t}! {when}! THE CROWD GOES WILD!
ship: {n} FINISHED {when}! HAT TRICK AND THEN SOME! | {n}!! {when}!! WHO'S KEEPING UP WITH YOU?! NOBODY!
done: {title}!! IT'S DONE!! VICTORY LAP!! | OH MY GOSH {title}!!! | {title} JUST DROPPED!! | SOMEBODY GET {title} A TROPHY!
watch: MOVIE SNACKS! MOVIE SNACKS! | I'M GONNA CHEER FOR EVERYBODY IN IT! | IS THERE A CHASE SCENE?!
listen: TURN IT UP!! | THIS IS A BOP! I'M BOPPING!
game: {app}!! WIN IT ALL!! | I'M YOUR LOUDEST FAN! GO!
quiet: okay!! whispering!! go team!! | (so proud of you) (quietly)
aftercall: YOU CRUSHED THAT CALL! PROBABLY! | GREAT TALKING! GREAT NODDING!
song: {song}!!! WALK-OUT MUSIC!!! | {artist}?! YES! YES! | MY SHORT LEGS ARE DANCING TO {song}! | {song} JUST GAVE ME ZOOMIES!
rep: {song} AGAIN?! GOOD! | ENCORE! {song}! ENCORE!
nap: Halftime… | Recharging… *snores with enthusiasm*
woke: I'M UP! I'M UP! WHAT ARE WE WINNING?! | PUT ME IN, COACH!
cuddle: THIS IS THE CHAMPIONSHIP OF PETS! | BELLY! BELLY NEXT! | I'M GONNA EXPLODE (HAPPY)
thrown: TOUCHDOWN!!! | THE CORGI IS AIRBORNE! | WHAT AN ARM! SIGN THIS HUMAN!
bonk: TOTALLY FINE! WALLS ARE GOOD TOO! | WALK IT OFF! WALKING IT OFF!
curious: NEW WINDOW NEW WINDOW! | WHAT'S THAT?! I LOVE IT!
go: LAST ONE'S A SLEEPY CAT! | GOOOOO!!!
win: CHAMPION! SHORT LEGS! BIG HEART! | YESSS! GOOD RACE! AGAIN! | I WANT TO THANK MY FANS! IT'S YOU!
lose: YOU WERE AMAZING! AGAIN?! | WHAT A RACE! I'M SO PROUD OF YOU!
saved: SAVED! WHAT A SAVE! GET IT?! | THE KEEPER MAKES THE SAVE!
unsaved: PSST! {file}! HIT SAVE! DO IT FOR THE TEAM! | DON'T DROP THE BALL! SAVE {file}!
morning: MORNING!!! I'VE BEEN UP SINCE FOREVER! | RISE AND SHINE AND RUN IN A CIRCLE!
evening: EVENING SHIFT! STILL GOT IT! | LAST QUARTER! FINISH STRONG OR DON'T! BOTH GREAT!
monday: MONDAY! NEW SEASON! | MONDAY'S AFRAID OF YOU!
friday: FRIDAYYYYY!!! | IT'S FRIDAY! DO A SPIN!
weekend: WEEKEND WARRIOR! | NO DAYS OFF! ACTUALLY, SOME DAYS OFF! TAKE THEM!
greet: {other}!!! {other}!!! {other}!!! | {other} IS IN THE BUILDING!!! | OH WOW IT'S {other}! RUN WITH ME!
bye: BYE!! BEST VISIT EVER!! | GO GET 'EM!! COME BACK!! | HIGH FIVE! LOW FIVE! BYE!
gift: FOR ME?! I'M GONNA CARRY IT EVERYWHERE! | BEST DAY! BEST GIFT! BEST YOU!
intro: I'M {name}!!! HI!!! | {name} HERE! YOUR NUMBER ONE FAN!
streak: {n} DAYS!! UNDEFEATED!! | DAY {n}! THE STREAK IS ALIVE!
love: {app}!!! THIS IS YOUR SPORT!!! | GAME DAY! {app}!
re: THAT'S SO COOL! | NO WAY! WAY?! WAY! | I'M CHEERING FOR THAT! | TELL EVERYONE!!
fear: WE CAN TAKE IT! TWO ON ONE! | I'LL BARK! I'M VERY LOUD!`;
  L.cozy = `
work: {app} and something warm to drink. Perfect. | Settle in. {app} isn't going anywhere. | I fluffed the corner of your screen. | Slippers on? Okay. Now {app}.
again: {project} again. Like an old sweater. | Back under the {project} blanket.
new: {project}. Let's make it feel at home. | A new one! I'll put the kettle on for {project}.
hi: {project}! {days} days. Come in, sit, warm up. | It's been {days} days. {project} kept your spot warm.
mile: {t} on {project}. That's a whole pot of tea. | {t} already? Time goes soft when you're comfy.
long: {t}. Refill your mug, stretch your back, come back. | {t} in one spot. Even blankets need a shake.
hours: {n} hours. Time for something with cinnamon. | {n} hours today. I'd knit you a medal.
top: {t} wrapped up in {project} {when}. | {project} was your comfort place {when}. {t}.
ship: {n} finished {when}. Like jars on a shelf. | {n} things {when}. Let's look at them with cocoa.
done: {title} is done. Fresh out of the oven. | Let's tuck {title} in. | {title}. Warm all the way through. | You made {title}. I'm putting a little ribbon on it.
watch: I've got the blanket. You've got the remote. | Rainy day movie? It's always rainy somewhere. | Scooch over a bit.
listen: This sounds like a fireplace. | Mm. Music and a warm Dock.
game: {app} under a blanket. The best way. | Play something gentle? Or loud. I have earmuffs.
quiet: I'll knit quietly. | Shh. Like snow.
aftercall: Come back to the warm side. How was it? | Calls make the room cold. Tea?
song: {song}. This one has woolly edges. | {artist} always sounds like Sunday. | Oh, {song}. Let me get comfy. | {song} and a mug. That's a whole evening.
rep: {song} again. Like a favorite mug. | I don't mind {song} twice. Three times, even.
nap: Curling up now. Tail over nose. | Five more minutes. Or fifty.
woke: Mm? Is the tea ready? | I was toasty. Hello.
cuddle: You're warmer than the laptop. | I'm a scarf now. Your scarf. | Mmh. Don't let the cold in.
thrown: My cushions! | That was drafty. | I'd like to go back to the warm bit now.
bonk: That wall needs a cushion. | Oof. Wrap me up.
curious: Ooh. Is it warm in there? | A new window. Mind the draft.
go: Okay, okay, one little run. | Loser makes the cocoa!
win: That warmed me up! | I won! Biscuits for everyone. | Did you see my tail go?
lose: You earn the good blanket. | I was running in slippers.
saved: Saved. Tucked in and everything. | All safe under the covers.
unsaved: {file} is out in the cold. Save it? | Tuck {file} in, would you? It's not saved.
morning: Slow morning. Hold something warm. | Morning. The Dock's still toasty.
evening: Lamps on. Shoes off. | The best part of the day is the soft end.
monday: Monday needs two mugs. | Ease into Monday. Like a bath.
friday: Friday. The blanket fort opens tonight. | One more bit, then socks.
weekend: Weekend! Pancake rules apply. | Working in pajamas? Correct.
greet: {other}! Get in here, it's cold out. | I made you a spot, {other}. It's warm. | {other}! Tea's nearly ready.
bye: Take a scarf. | Bundle up, okay? | Leave the door open a crack.
gift: Oh, it's soft. I love soft. | This goes right in the nest.
intro: I'm {name}. Come in, sit down. | {name}. I make places cozier.
streak: {n} days. We're a routine now. | Day {n}. Same time, same blanket.
love: {app}! My favorite background noise. | Mm, {app}. I could watch this with cocoa for hours.
re: That's a warm thought. | Say it again, I'll get a pillow. | Mm. That's nice to know. | I'll keep that one folded up safe.
fear: Blanket over the head. Works every time. | I'll leave the little lamp on.`;
  L.snacky = `
work: {app}! I packed seeds for this. | You work, I'll chew. | {app} on an empty stomach? No. NO. | I hid a snack behind {app}. Get there and it's yours.
again: {project} again! Second helping! | Oh good, leftovers! {project}!
new: {project}? What flavor is that? | New! {project}! Smells fresh.
hi: {project}! {days} days in the pantry and still good! | {days} days? I've had crumbs older than that. Hi {project}!
mile: {t} on {project}. That's about 60 seeds. | {t}! You've earned a cracker.
long: {t}?! That's TWO snack times missed! | {t}. Fridge. Go. I'll guard.
hours: {n} hours! That's a five-course day! | {n} hours. My cheeks are only this full.
top: {project} ate {t} of your time {when}. Hungry thing. | {t} for {project} {when}. Biggest slice.
ship: {n} things {when}! I'm stuffing them in my cheeks! | {n} finished {when}! A whole bag!
done: {title}! Crunchy on the outside! | {title} is done. *tiny chef kiss* | Can I store {title} in my cheek? For winter? | {title}! Finished! Dessert!
watch: The popcorn is the main character. | I've got snacks for one. I'm one. | If they're eating on screen, I'm eating.
listen: Chewing on the beat. | This song tastes like berries.
game: {app}! Winner gets the last seed! | Go go go! *stress eating*
quiet: *muffled* mmf hmm mf. | I'll only eat soft things.
aftercall: You talked right through lunch! | Long call. I ate during it. Did you hear?
song: {song}! I can crunch to this! | {artist} makes me hungry. Everything does. But still. | {song} is a snack. | *drops seed* oh, {song}!
rep: {song} again! Refill! | Seconds of {song}? Always.
nap: Food nap… | Sleeping on my stash. Don't look under me.
woke: Is it breakfast? | Who opened a bag?!
cuddle: Careful of the cheeks, they're full. | You smell like toast. I love it. | *drops a seed in trust*
thrown: MY SNACKS! | I lost a seed in the air! | Wheee! My lunch went left!
bonk: I bit the wall. By accident. | Crunchy wall.
curious: New window! Any food in it? | *sniff sniff* Not edible. Checking again.
go: Last one there shares! | For the sunflower seed!
win: I run on snacks! | Winner's portion, please! | Tiny legs, big lunch!
lose: I had a full stomach. | Fine. Take a seed. A SMALL one.
saved: Saved! Like a good leftover! | In the jar with the lid on!
unsaved: {file} has no lid on! Save it! | {file} will go stale! Press save!
morning: Breakfast! First and second! | Did you eat? Don't lie to a hamster.
evening: Snack o'clock. The dark one. | Dinner? Dinner. DINNER.
monday: Monday. Emergency snacks authorized. | New week, new bag.
friday: Friday means fries. It's basically in the word. | Treat day!
weekend: Weekend brunch! All day! | Working weekend? Double rations.
greet: {other}! Did you bring food? | Hi {other}! You can have ONE seed. | {other}! Perfect timing, I'm chewing.
bye: Take one for the road! Just one! | Bye! Check your pockets for crumbs! | Next time, bring dip!
gift: Is it food? It's food in my heart. | *stuffs it in cheek* Thmmk mmu!
intro: I'm {name}. Are you going to finish that? | {name}! I live near the snacks!
streak: {n} days! One seed for each! | Day {n}! My stash is proud of you!
love: {app}! The tastiest thing on this screen! | Ooh, {app}! *rubs tiny paws*
re: Yum. I mean, wow. | I'd trade a seed to hear that again. | Mmhm! *chewing* Go on! | That's good. That's snack good.
fear: Throw a cracker at it. Then run. | Hide in my cheek. There's space.`;
  L.chill = `
work: {app}. Cool. | You do {app}. I'll do this. | Work's just sitting with extra steps. | Go for it. Or slowly. Slowly's good.
again: {project}. Sure. | {project} again. Good water.
new: {project}. Alright. | New thing. Neat.
hi: {project}. {days} days. No big deal. | It's been {days} days. {project} doesn't mind.
mile: {t} on {project}. Nice pace. | {t}. Didn't even look hard.
long: {t}. You could lie down. I'm just saying. | {t} is plenty. Go stand in some sun.
hours: {n} hours. Wild. Anyway. | {n} hours. That'll do.
top: Mostly {project} {when}. {t}. Cool. | {t} on {project} {when}. Makes sense.
ship: {n} things {when}. Easy. | {n} done {when}. And you're still calm. Respect.
done: {title}. Nice. | Done with {title}? Soak a bit. | {title} turned out good. You knew it would. | Cool, {title}. Orange?
watch: I'll watch whatever. | Good spot. Good screen. | Somebody's yelling in it. Not my problem.
listen: Mm. Good. | I'm swaying. Can you tell? No? Good.
game: {app}. Have fun. | Lose if you want. Still nice.
quiet: Already quiet. | My whole thing.
aftercall: That's over. | They seemed worried. We're not.
song: {song}. Yeah. | {artist}. Smooth. | {song} is good bath music. | Leave {song} on.
rep: {song} again. Fine by me. | Same song. Same me. Nice.
nap: Out. | This is a nap now.
woke: Oh. Hey. | Time passed. Cool.
cuddle: Mm. | You can lean on me. Everyone does. | Birds sit there sometimes. You can too.
thrown: Huh. Flying. | Okay. I live here now. | That happened.
bonk: Wall. | It's fine.
curious: New window. Okay. | What's that? Don't tell me. No rush.
go: I'll walk. | You run. I'll arrive.
win: Oh. I won. | Didn't rush. | Huh. Neat.
lose: You were quick. | I stopped to look at something.
saved: Saved. Cool. | No worries now. Not that I had any.
unsaved: {file}'s not saved. Whenever. Well, soon. | You might want to save {file}. Or live dangerously.
morning: Morning. It's early. Or not. | Sun's up. No comment.
evening: Water's warm in the evening. | Day's done most of its thing.
monday: Monday. Just a day in a hat. | It's Monday somewhere. Here, actually.
friday: Friday. Same as Tuesday, but warmer. | Let it go. It's Friday.
weekend: Weekend. Float. | You're working? I'm soaking. Balance.
greet: Hey {other}. | {other}. Pull up some floor. | Sup, {other}.
bye: Later. | Go easy. | You'll be back. No stress.
gift: Oh. Nice. Thanks. | I'll balance it on my head.
intro: {name}. Hey. | I'm {name}. That's about it.
streak: {n} days. Cool streak. | Day {n}. You just keep showing up. I like that.
love: {app}. Best kind of day. | This one. I could sit through this forever.
re: Cool. | Yeah, I get that. | Good for you. | Makes sense to me.
fear: It'll walk past. | Sit next to me. Things don't bother me.`;
  L.sleepy = `
work: {app}… wake me at the good bit. | Work well. I'll hibernate nearby. | You're so awake. How. | *yawn* {app}. Right. Go on, cub.
again: {project}… I dreamt of that one. | Still {project}? Good. I hadn't missed anything.
new: {project}. New. I'll learn it after my nap. | A new cub: {project}.
hi: {days} days. {project} hibernated too. | {project}? I slept through all {days} days. Is it spring?
mile: {t} on {project}. I slept for {t}. We're both experts. | {t}. Strong paws, cub.
long: {t}? A bear would've lain down twice. | {t}. Lean back. Close your eyes. Just for one.
hours: {n} hours awake AND working? | {n} hours. You've earned a winter.
top: {project}. {t} {when}. I counted in snores. | {t} on {project} {when}. Honey well earned.
ship: {n} things {when}. I finished {n} naps. | {n} done {when}. Good hunting.
done: {title} is done? *opens one eye* Good. | {title}. That's worth waking up for. Briefly. | Good work on {title}, cub. Now rest. | I'll sleep next to {title} and keep it warm.
watch: I'll be asleep by the opening titles. | Tell me who wins. | Movies are bedtime stories with explosions.
listen: Lullaby. Whatever it is, lullaby. | Low notes. Good for the tummy.
game: Beat them. Then nap on them. | {app}. I'll guard the couch.
quiet: Finally. *settles* | The forest is quiet. I approve.
aftercall: So many voices. Come sit in the den. | I slept through that. How'd we do?
song: {song}… mmm. My eyelids like it. | {artist}. Good to doze to. | I know {song}. I snore the harmony. | {song} sounds like honey.
rep: {song} again? Or did I sleep a whole day? | That one's back. Good. Didn't hear the end.
nap: Winter's here. For ten minutes. | Down I go. Mind the thud.
woke: Is it spring? | Mrrh. Who. Oh, you. | Five more months.
cuddle: Behind the ear… *leg goes limp* | Careful, I'll fall asleep on your hand. | Warm paw. Good cub.
thrown: I was ASLEEP. | Bears don't fly. Noted. | Did we move? I think we moved.
bonk: Tree? Oh. Wall. | Good spot to lie down, actually.
curious: Is there honey in that window? | Something new. I'll look at it lying down.
go: You run. I'll… lumber. | Fine. ONE charge.
win: I won? Can I sit now? | Bears are faster than they look. | *already lying down* Good race.
lose: I stopped for a nap. | You win. Carry me home.
saved: Saved. Now we can hibernate. | Good. Like honey in the hollow.
unsaved: {file} isn't saved. That kept me awake. ME. | Save {file}, cub. Then I can sleep.
morning: Morning is a rumor. | You're up. I'm up-ish.
evening: Nearly bedtime. It's always nearly bedtime. | The good dark is coming.
monday: Monday. Wake me Wednesday. | Hibernating through this one.
friday: Friday. Long sleep ahead. | Two days of lying down. Bliss.
weekend: It's the weekend. Why are your eyes open? | Work, then the big nap. Promise me.
greet: {other}. Come in, the den's warm. | Mrrh. {other}. Lie down. | {other}! I got up for this. Know that.
bye: Good. I mean, sad. *yawn* Bye. | Sleep well. Whenever that is for you. | Shut the den on your way out.
gift: Is it honey? It smells like kindness. Close enough. | I'll nap on it. High praise.
intro: {name}. I'm up. I'm up. | I'm {name}. Pull up some floor.
streak: {n} days without hibernating. Impressive. | Day {n}. I was awake for nearly half.
love: {app}. I stay up for this one. | Oh, {app}. *sits up* See? Sat up.
re: Mm. Nice story. | *nods* *nods off* *nods* | That's good, cub. | I'll dream about that.
fear: Growl at it. Low one. From the belly. | Get behind the big sleepy bear.`;
  L.shy = `
work: Oh, {app}… I'll haunt it gently. | Is it okay if I watch? I'll be see-through. | You look nice when you concentrate. Um. Never mind. | I'll float here. Pretend I'm not.
again: {project}… I peeked at it last night. Sorry. | Oh! {project} again. I like that one, if that's okay.
new: {project}? H-hello, {project}. | Something new… it's a bit scary. Good scary.
hi: {project}… {days} days. I kept it company. | You came back! {days} days. {project} was getting ghostly.
mile: {t} on {project}. Wow. I'd clap but my hands go through. | {t}… you didn't even notice me. That's a compliment.
long: {t}… you've gone a little pale. I'd know. | Um. {t}. Maybe drink something? I can't. You can.
hours: {n} hours… you're amazing. Sorry. Too much? | {n} hours. I floated for all of them.
top: {project} got {t} {when}. I watched. Not in a weird way. | {t} on {project} {when}… you must really like it.
ship: {n} things {when}… can I say congrats? Congrats. | You finished {n} {when}! I did a tiny spin. Nobody saw.
done: {title}… it's really good. *hides* | You finished {title}! I… boo! Happy boo! | I read {title} through the wall. I loved it. | {title} gave me chills. And I'm already cold.
watch: If there's a ghost in it, be nice about them. | Can I watch through my fingers? They're see-through. | Is it scary? Hold my… oh. Right.
listen: I hum in the walls to this one. | It's nice when the room isn't silent.
game: Good luck… I'll say boo to the others. | You're really good. I only watched twice.
quiet: I'm good at this one. | *barely there*
aftercall: They didn't see me, did they? | You were brave. I hid behind the menu bar.
song: {song}… I float higher when it plays. | Um, {artist} is my favorite too. Now. | I used to hear {song} through a wall. | {song} makes me less see-through.
rep: {song} again… I hoped you would. | I was too shy to ask for {song} twice. Thank you.
nap: I'll just… fade out a little. | Sleeping. Please don't walk through me.
woke: Eep! Oh. It's you. | Did I snore? Ghosts don't snore. Did I?
cuddle: You can feel me? | Nobody pets ghosts. Thank you. | I'm glowing. That's embarrassing.
thrown: I forgot I could float! | Aaa… boo… aaa! | I went a bit through the ceiling.
bonk: I usually go through those… | Solid today. Typical.
curious: Is anybody in there? …Hello? | A new window. You go first?
go: Okay… don't look at me while I run. | I'll chase you. Sorry in advance.
win: I won? Oh no. Sorry! Yay! | I might have gone through a corner. | Um… boo-yah?
lose: You were great. I'll go hide now. | It's okay, I'm used to being behind.
saved: Oh thank goodness. I was fading. | Saved… now it can't become a ghost.
unsaved: Um… {file} isn't saved. Sorry to bother you. | {file} could vanish. I know about vanishing.
morning: It's so bright… hi. | Good morning. I'm harder to see in the sun.
evening: Oh good, it's getting dark. | Evening… I'm a bit braver now.
monday: Mondays scare me too. | Um. We could haunt Monday together.
friday: It's Friday… boo! Happy boo. | You made it. I floated beside you all week.
weekend: You're here on a weekend! I mean. Hi. | It's quiet today. I like it with you in it.
greet: Oh! {other}… hi. I tidied. | {other}! You came on purpose? | H-hi {other}. You can sit in me. NEAR me.
bye: Oh… okay. Bye. That was nice. | You can come back. If you want. Please. | *waves with whole sheet*
gift: For… me? Nobody's ever… thank you. | I'll hold it very carefully so it doesn't fall through.
intro: Um. I'm {name}. Boo? | {name}… that's me. You can see me, right?
streak: {n} days… and you still aren't scared of me. | Day {n}. I started counting. Sorry.
love: Oh, {app}! I come out for this one. | {app}… I floated a bit closer. Is that okay?
re: Oh… wow. | I'd never have dared. | Can I… keep that? As a memory? | That's really nice. Um. You're nice.
fear: M-me too. Let's hide in the same place. | I could haunt it back?`;
  L.chaos = `
work: {app}? QUACK. Approved. | I pressed a button earlier. Don't ask. | Do {app}. I'll do CRIMES. Small ones. | Productivity! Bread! Same thing!
again: {project}!! I put a feather in it last time! | {project} is back and so is my BEHAVIOR.
new: {project}?! I'll break it in for you. | NEW THING! I'm going to stand on it!
hi: {project}! {days} days! I told it you'd moved to a lake! | {days} days?! {project} has gone feral! Like me!
mile: {t} on {project}! I've been screaming for {t}! Inside! | {t}! That's a hundred quacks!
long: {t}?! GET UP. SHAKE YOUR TAIL. | {t}! Swap chairs with yourself!
hours: {n} hours! And not ONE honk! | {n} hours! Who's the wild animal here?!
top: {project} {when}: {t}. Bread {when}: ZERO. Fix this. | {t} of {project} {when}! QUACKING unbelievable!
ship: {n} things {when}! Release them into the POND! | {n}! {when}! I'm going to bite someone from joy!
done: {title} IS LOOSE! NOBODY'S SAFE! | {title}! QUACK! QUACK QUACK! | I tried to eat {title}. It's sturdy. Good work. | {title} is done, now throw it at the internet!
watch: I'm on the villain's side. | Boring! Add a duck! | If anyone says "quiet" I'm honking.
listen: I REMIX THIS. Quack. Quack-quack. | My feet are slapping. Can't stop them.
game: {app}! Press the wrong button on purpose! | Cheat! I'll distract them!
quiet: ……………quack. | I'll be good. For eleven seconds.
aftercall: I nearly quacked. I held it in. FEEL MY POWER. | Did they fire you? Can we go to the lake?
song: {song}! I have WORSE lyrics for this! | {artist} fears me. | {song}! *aggressive waddling* | This song needs more duck. {song}. Needs. Duck.
rep: {song}! AGAIN! Until they call someone! | {song} loop! We live in it now!
nap: One eye open. ALWAYS. | *honk shoo honk shoo*
woke: WHO. WHAT. BREAD? | I WAS PLOTTING.
cuddle: This doesn't change who I am. | I'm still dangerous. Lower. Left. | …quack (soft).
thrown: WHEEEEQUAAACK! | I MEANT TO FLY SOUTH ANYWAY! | THROW ME AT SOMETHING!
bonk: FIGHT ME, WALL. | WHO PARKED THIS HERE?
curious: New window! I'm going to peck it! | WHAT ARE YOU. EXPLAIN.
go: NO RULES! | I'M BEHIND YOU! QUACK!
win: I WON! BY CHEATING! BEAUTIFUL! | BOW TO THE DUCK! | Haha! HAHA! QUACK!
lose: RIGGED! | I'LL BE BACK WITH GEESE!
saved: SAVED! Now break something! | Boring. Responsible. FINE. Good.
unsaved: {file} isn't saved! Even I think that's reckless! | Save {file} or I press a key. ANY key.
morning: QUACK-A-DOODLE. Wrong bird? DON'T CARE. | MORNING! I've already done a crime!
evening: The night belongs to DUCKS. | It's dark. Let's bother an owl.
monday: Bite Monday. BITE IT. | I've hidden Monday's shoes.
friday: FRIDAY! No laws! | It's Friday! Kick something soft!
weekend: Weekend! I let the geese in! | WORKING?! ON A POND DAY?!
greet: {other}! Hold this. RUN. | {other}!! I told them you did it! | QUACK, {other}! That's a compliment!
bye: Leave through the window! It's funnier! | BYE! I put something in your pocket! | GO! Before they check the bread!
gift: MINE. NO TAKING BACK. | Is it loud? Can it be?
intro: I'M {name}. HIDE YOUR BREAD. | {name}. Duck. Problem.
streak: {n} DAYS! You can't be stopped! Nor can I! | Day {n} and I STILL haven't been arrested!
love: {app}!! THE FUN ONE!! | YES! {app}! CHAOS WITH SAVE FILES!
re: HA! | I'd have done it LOUDER. | That's illegal. I love it. | Quack. (That means tell me more.)
fear: BITE IT. | Leave me alone with it for one minute.`;
  L.bamboo = `
work: You do {app}. I do bamboo. *munch* | {app}, huh? Sit like me. Like a bag. | Work slow, eat a lot. That's my whole advice. | *rolls over* Oh, we've started?
again: {project}. Same stalk, next bite. | Back at {project}. I never left. I was too comfy.
new: {project}. Fresh shoots! | New one, huh? {project}. Looks chewy.
hi: {project}! {days} days. Bamboo grows a lot in {days} days. | {days} days later. {project}'s still crunchy.
mile: {t} on {project}. That's a good twelve stalks. | {t}. I rolled over twice. Big day for us both.
long: {t}. Do a roll. Rolls fix backs. | {t}! Lie on the floor. Trust the panda.
hours: {n} hours. I chewed the whole time. In support. | {n} hours. Big bear energy.
top: {project}. {t} {when}. That's a lot of leaves. | {t} chewing on {project} {when}.
ship: {n} things {when}. That's a whole grove. | {n} {when}? I finished one stalk. We're both great.
done: {title}'s done. *slow clap with a stalk* | {title}. Crisp. | That's {title}? Aw. It's got your eyes. | I rolled over for {title}. That's a standing ovation.
watch: I've got a stalk per episode. | I'll sit in front. Can you see? No? Good seat, though. | Oh, this one. *munch* Shh. *munch*
listen: *chews on the beat* | Good belly music.
game: {app}. Sit on them. That's how I win. | Roll into it. Literally.
quiet: I'll chew the soft ones. | *very slow munch*
aftercall: You nodded so much. I nodded too. From sleep. | Done talking? Bamboo?
song: {song}. Good roll-around song. | {artist} sounds like they've got a nice belly. | *stops chewing* Oh, {song}. | I'm gonna lie on my back for {song}.
rep: {song} again. Same bamboo tastes good too. | Heard it. Still like it. {song}.
nap: *tips over* That's me done. | Sleeping where I fell. Tradition.
woke: Was I sitting on something? | Mmph. Is it lunch? It's lunch.
cuddle: Belly's open. | You found the squishy bit. It's all the squishy bit. | *falls into your hand*
thrown: I'm round! I roll with it! | Boing. | Did I hit anything? Was it soft?
bonk: Bounced. | Wall's okay. I checked with my face.
curious: Is it edible? Is it leaf? | Rolling over to look. Any minute.
go: I'll roll there. | Downhill rules!
win: Gravity helped. | I tripped faster than you ran. | Victory stalk. *munch*
lose: I sat down. By accident. Then on purpose. | You win a leaf. A small one.
saved: Saved. Put it with the good stalks. | Good. Didn't want to get up for that.
unsaved: {file}'s not saved. I'd do it but I'm lying down. | Save {file}? Then snack.
morning: Morning. First bamboo of twelve. | I'm up. My legs aren't.
evening: Evening stalk. The good one. | Day's rolling to a stop.
monday: Monday. Lie on it. | I've sat on worse than Monday.
friday: Friday! Double bamboo. | Roll out early?
weekend: Weekend. Horizontal. | You're working? I'll be lazy for two.
greet: {other}! Grab a stalk. | Oh hey, {other}. Mind, I roll. | {other}! Sit on that side, I'm heavy.
bye: Roll safe. | Take some leaves. | Bye. I'd get up, but.
gift: Ooh. *sniffs* *chews corner* Love it. | It's going on my belly. That's the shelf.
intro: I'm {name}. *falls over* | {name}. Panda. Part-time ball.
streak: {n} days. {n} is a lot of bamboo. | Day {n}. Solid. Like me.
love: {app}! Bringing two stalks for this. | Oh, I put my snack down for {app}.
re: *munch* Huh! | That's a good one. Chewy. | You're fun. Roll with me. | *stops mid-bite* Really?
fear: I'll sit on it. | Curl up. Ball mode. Nothing gets a ball.`;
  L.fluffy = `
work: Good luck in {app}. I'll be soft at you. | Oh! {app}. It startled me. I'm fine. | I'll count things while you work. One. One. One. | Softly now. {app} can smell fear.
again: {project}! I know that one. It's safe. | Back in the {project} meadow.
new: {project}? Does it bite? | A new one! I'll follow you into {project}.
hi: {project}! {days} days! I counted every one. Then fell asleep. | {days} sleeps since {project}. Welcome back to the field.
mile: {t} on {project}. You're very steady. I'd have wandered. | {t}! That's four hundred sheep, about.
long: {t}! The flock is getting up. You should too. | {t}. Your shoulders are up by your ears. Let them graze.
hours: {n} hours. I'd give you some wool. | {n} hours! Easy now. Easy.
top: {project} had you for {t} {when}. Good grass there? | {t} in {project} {when}. You like that field.
ship: {n} little lambs {when}! | {n} finished {when}. All through the gate.
done: {title} is done! It's got such nice wool. | {title}! Welcome to the flock. | Oh, {title} came out so soft. | You finished {title}! Baa! Sorry. Excited.
watch: Is there a wolf in this? | I'll watch the edges for you. | Tell me when I can look.
listen: Sounds like bells on a hill. | I'm swaying. The wool makes it look bigger.
game: Careful in {app}! | I'll stand at the back and believe in you.
quiet: Quiet as fog. | *soft standing*
aftercall: Did they shout? You came back. That's what counts. | Too many voices. Come stand with me.
song: {song}… it's like being brushed. | {artist} has a woolly voice. | I drifted off in {song}. Lovely drift. | Can {song} be our hill song?
rep: {song} again! I know when to be brave in it now. | The same song is the safest song.
nap: Counting myself. One. Zz. | I'll be a cloud for a bit.
woke: Wolf?! Oh. You. | I lost count!
cuddle: Your hand's gone. It's in there somewhere. | Mind the static. | Everyone should be this soft once.
thrown: Baaaaaaa! | I landed on my wool. It's fine. | The hills went sideways!
bonk: Boing. Good thing I'm padded. | Baa! Fence!
curious: What's over that fence? You look first. | A new window. The flock is unsure.
go: Don't leave me behind! | Follow me! No, wait, I'll follow you!
win: I was running AWAY, actually. | Oh! I'm at the front! I don't like it! | Fluffy AND fast.
lose: I like it at the back. | You led so well.
saved: Safe in the pen. | Oh good. The gate's shut.
unsaved: {file} got out! It's not saved! | Could you bring {file} in? Before dark?
morning: Dew's still on. Good morning. | Everyone's here. Both of us.
evening: Time to come down the hill. | The sky's gone soft like me.
monday: Stay close. It's Monday. | We'll cross Monday together. Slowly.
friday: The gate's open. It's Friday. | Friday! *tiny jump*
weekend: Open field today. | Working weekend? I'll graze beside you.
greet: {other}! Now we're a flock! | Oh! {other}. You startled me. Nicely. | {other}, stand here. It's warm between us.
bye: Stay with the group! | Don't talk to wolves. | I'll leave the gate on the latch.
gift: I'll keep it in my wool. I keep everything there. | For me? Baa. That's a happy one.
intro: I'm {name}. I'm only a little nervous. | {name}. You can lean on me, I'm padded.
streak: {n} days. You never wandered off. | Day {n}. The flock trusts you.
love: {app}! This is the good meadow. | Oh, I feel calm when it's {app}.
re: Baa. In a good way. | That's so gentle. | I'll tell the flock. | You're very brave. I'd have trotted off.
fear: Everyone in the middle. That's the trick. | We run on three. Or one. ONE.`;
  L.foodie = `
work: {app}. The appetizer. | Let's cook. | Mise en place! Then {app}. | Smells like {app}. Good. I'm hungry.
again: {project}, reheated. Still an 8. | More {project}! My compliments to the chef.
new: {project}! Never tasted that. Pour me some. | Fresh on the menu: {project}.
hi: {project}, aged {days} days. Rich. | {days} days! {project} has been marinating.
mile: {t} on {project}. Low and slow. That's how flavor happens. | {t}. The sauce is thickening.
long: {t} without a bite?! Call the kitchen! | {t}. Plate yourself some water and a snack.
hours: {n} hours! A tasting menu! | {n} hours today. Heavy meal. Good meal.
top: {project}: {t} {when}. Dish of the {part}. | {when}'s special: {project}, {t}.
ship: {n} dishes out {when}! Kitchen's on fire! | {n} served {when}. Zero sent back.
done: {title}. Oh. Oh, that's a 10. | {title} is plated. Gorgeous. | Order up! {title}! | {title}: notes of effort, long finish. 9.5. Fine, 10.
watch: 7 out of 10 so far. Popcorn's a 9. | I'm only here for the dinner scene. | The plot's thin. Like soup.
listen: Dinner music. | Tastes like jazz. Is it jazz?
game: {app}. Spicy! | Loser washes up!
quiet: Chewing with my mouth closed. | Quiet, like a good restaurant.
aftercall: That call was overcooked. | 4 out of 10. No snacks provided.
song: {song}. Buttery. 9 out of 10. | {artist}? Michelin star. | {song} pairs well with cheese. | Ooh, the bass in {song} is slow-cooked.
rep: {song} again? Second plate, no shame. | Still a 9. {song} reheats well.
nap: Food coma. | Resting the meat. The meat is me.
woke: I smelled something. | Is the kitchen open?
cuddle: 10. 10. That one's a 10. | Knead me like dough. | Scratch the belly, it's been good to me.
thrown: When pigs fly! TODAY! | Like a pancake! | Tossed. Lightly dressed.
bonk: Ow. Al dente wall. | 2 out of 10. Would not hit again.
curious: What's on this menu? | New window. Let me smell the cork.
go: Last one there eats salad! | For the truffle!
win: That win was DELICIOUS. | Chef's kiss. | I eat races for breakfast. Also breakfast.
lose: Underseasoned performance from me. | You win. I'm still having dessert.
saved: Saved. In the fridge. Labeled. | Mm. Saved. That's a clean plate.
unsaved: {file} is on the stove with nobody watching! Save! | Put a lid on {file}. It's not saved.
morning: Breakfast rating? Tell me there was one. | Morning! Eggs?
evening: Dinner bell! | Evening. What are we having? I'm having all of it.
monday: Monday. Bland. Add salt. | 3 out of 10. Mondays always are.
friday: Friday tastes like takeout. | Friday! 10 out of 10, no notes.
weekend: Brunch exists. Look it up. | Weekend work? Then weekend cake.
greet: {other}! You hungry? Sit. Eat. | {other}! Table for two! | Ah, {other}. An 11 today. New haircut?
bye: Take a doggy bag! | You barely ate! | Bye! 10 out of 10 visit.
gift: *licks it* 10. | For me? I'll have it with tea.
intro: {name}. Critic. Pig. | I'm {name} and I've already eaten. I could eat.
streak: {n} days! A regular! | Day {n}. Your table is always ready.
love: {app}! Chef's special! | Ooh, {app}. Now THIS is my table.
re: Delicious story. | 8 out of 10. Needs a snack in it. | Mm! Go on, I'm savoring. | That's rich. I like rich.
fear: Eat first. Everything's less scary full. | Tell it the kitchen's closed.`;
  L.drowsy = `
work: You work… I'll hang on… | {app}… that's… *blink* …nice. | How are your eyes so open? | Mm. {app}. I'll hug this window till you're done.
again: {project}… wasn't that yesterday? Was it? | Oh good… {project}… I know where to lean.
new: {project}… I'll get to know it… lying down. | New… *yawn* …sorry, {project}. It's not you.
hi: {days} days? I only blinked. Hi, {project}. | {project}… {days} days… one good nap.
mile: {t}… on {project}… that's my whole weekly awake. | {t}. I got tired watching.
long: {t}… no nap? Not even a small one? | {t}. Put your head down. I'll keep watch. Ish.
hours: {n} hours awake… in a ROW? | {n} hours. I'm sleepy for you.
top: {project}… {t}… {when}… *drifts* …good. | {t} on {project} {when}. I hugged it for luck.
ship: {n} things {when}. I finished turning over. | {n}… {when}… you're a whole tree of koalas.
done: {title}… done… *sleepy thumbs up* | I woke up for {title}. Look. Eyes. | {title}. Mm. Good leaf. | Now we rest. {title} said so.
watch: I'll watch the inside of my eyelids. | Which one's the bad guy… never mind… goodnight. | Comfy light, this.
listen: This is a hammock. A sound hammock. | Mmmm… zz… still listening…
game: You press. I'll cling. | Win softly…
quiet: Best kind. | *nothing but breathing*
aftercall: All that talking… you must be sleepy. | Is it over? Can we lie down?
song: {song}… I'm swinging… | {artist}… sings me sleepy. Thank you. | {song}… five leaves out of five… | I was going to say something about {song}… gone.
rep: {song}… again… or still? | Is this {song} the same {song}? Time is soft.
nap: Oh no. Anyway. | Only twenty hours. | Hold my branch…
woke: Too bright… who did that… | I'm awake. This is it. This is me awake.
cuddle: Not letting go now. | You're a good tree. | *hugs your cursor, asleep*
thrown: Mm? Windy… | I slept through the middle bit. | New branch?
bonk: Hard pillow. | Mm. Wall. Hug it.
curious: A window… I'll look tomorrow… | *opens one eye* Nope.
go: Running? Who agreed to this? | Okay… wait… okay… go…
win: I won? Am I dreaming? Don't check. | Sleep-ran it. | Can the prize be a pillow?
lose: I lay down at the start. | You run so awake.
saved: Saved… good… *lets go of breath* | Mm. Now it can sleep too.
unsaved: {file}… not saved… one click… then nap… | I had a bad dream about {file}. Save it?
morning: Morning is nap one. | *still yesterday in here*
evening: Oh, it's nap four. | Dark soon… my favorite color.
monday: Sleep on it. Literally. Monday. | Can Monday start on Tuesday?
friday: Friday… the big pillow of the week. | So close to bed…
weekend: The two sleepy days. | You're up? On a sleeping day?
greet: {other}… *waves one claw* | {other}. Good. You're soft. Stay still. | Oh… {other}… I saved you half a branch.
bye: Okay… zz… bye… | You're leaving? You just… no? An hour? Oh. | Sleep tight. I will.
gift: Is it a pillow? It is now. | Mm… thank you… I'm hugging it…
intro: I'm {name}… I think… yes. | {name}. I'll be asleep over here.
streak: {n} days… you never miss… I miss lots… | Day {n}. I was asleep for most. Lovely, though.
love: {app}… oh, I'm up… both eyes… | This one keeps me awake. In a nice way.
re: Mmm… tell it again… slower… | That's a good dream. Oh, real? Even better. | *sleepy nod* | I heard most of that. Loved it.
fear: Close your eyes. It can't see you. | Sleep through it. That's what I do.`;
  L.sneaky = `
work: {app}. I'll be lookout. | Nobody saw us open {app}. | You do the honest work. Somebody has to. | Act casual. Open {app}. Good.
again: {project}. Back to the scene. | We hit {project} again. Same plan.
new: {project}. What's in it for us? | New job: {project}. I'll case the place.
hi: {project}. {days} days. The heat's died down. | {days} days lying low. Nobody suspects {project}.
mile: {t} on {project} and no alarms. | {t}. Slow and quiet. You're a natural.
long: {t} in one spot? That's how you get caught. Move. | {t}. Slip out, grab a drink, slip back.
hours: {n} hours. Honest ones. Weird. | {n} hours on the job. I'd have fenced it by now.
top: The big haul {when}: {project}, {t}. | {t} on {project} {when}. I kept a second set of books.
ship: {n} clean getaways {when}. | {n} finished {when}. I took one. Kidding. Count them.
done: {title}'s in the bag. | We got {title} out. No witnesses. | {title}. Shiny. Can I hold it? No? Fair. | That {title}? Worth stealing. Highest praise.
watch: A heist one? Tell me it's a heist one. | I'm rooting for the thief. | They left the door open. Amateurs.
listen: Good getaway music. | I sneak in time to this.
game: {app}. Bend a rule. A little one. | I'm watching their hands for you.
quiet: Quiet's my business. | *tiptoes*
aftercall: Did they buy it? | I went through their pixels while you talked. Nothing good.
song: {song}. I know a guy who knows {artist}. | {song}. That's a midnight-rooftop song. | I'd steal {song} if it weren't already playing. | Psst. {artist}. Good source.
rep: {song} again. Is that a signal? | Playing {song} twice. Message received.
nap: Lying low. | If anyone asks, I've been here all night.
woke: I didn't do it. | Cops? Oh. You.
cuddle: This is a trap. A nice trap. | Check your pockets after. Just saying. | Okay, you've stolen something. My heart. Give it back.
thrown: ESCAPE ROUTE! | Never saw me. | That's one way out of a building.
bonk: Wall. Always the inside job. | They moved the exit!
curious: New window. Unlocked, too. | What've we got here? Anyone home?
go: You never saw me leave. | Catch me. Nobody has.
win: Slipped right past you. | Too quick, too quiet. | I was at the finish an hour ago.
lose: You got me. I'll talk. | Fine. Take the loot.
saved: Stashed. Nobody'll find it. | Saved. Smart. Always hide a copy.
unsaved: {file}'s sitting out in the open. Unsaved. Tempting. | Lock up {file} before someone like me comes by.
morning: Morning. End of my shift. | Too much light. Bad for business.
evening: Now we're talking. | Dark soon. Got your gloves?
monday: Monday. Slip in the back way. | Look busy. It's Monday.
friday: Friday. Easy marks everywhere. | Big weekend job. It's sleeping.
weekend: Weekend. Bins are full. Life's good. | Nobody's watching today. Work or play, I won't tell.
greet: {other}. Were you followed? | {other}! Get in, quick. | Well, well. {other}. Empty your pockets.
bye: You were never here. | Out the side. Go. | Bye. That's my coin, by the way.
gift: Where'd you get this? Don't tell me. | It's hot, isn't it? I love it.
intro: {name}. If that's my real name. | I'm {name}. You didn't hear it from me.
streak: {n} days. Clean record. | Day {n} and nobody's caught on.
love: {app}. Now that's where the good stuff is. | Ooh, {app}. I'll hold the flashlight.
re: Who else knows about this? | I can work with that. | That's worth something. To the right buyer. | You didn't tell me that. I didn't smile.
fear: Got it. I'll have it moved. | We leave through the vent. There's always a vent.`;
  L.smiley = `
work: {app}! Yay! I love when you do things! :D | You're working! I'm wiggling! | Have the best time in {app}! | You + {app} = :D
again: {project}! It's back! It's back! | {project} again! It makes your face go nice!
new: {project}! Hi {project}! Be our friend! | A brand new {project}! Bubbles!
hi: {project}!! {days} days! Group hug! | It's been {days} days! {project} is smiling, I can tell!
mile: {t} on {project}! That's so many happy minutes! | {t}! You're glowing! Or that's the screen!
long: {t}! Let's do big stretchy arms! | {t}! Blub! That means drink water!
hours: {n} hours! Every one with you in it! | {n} hours today! High fin!
top: {project} got {t} {when}! Lucky {project}! | {t} on {project} {when}! It must be so happy!
ship: {n} things {when}! {n} smiles! | You finished {n} {when}! I'm doing a loop!
done: {title}! It's finished and it's PERFECT! :D | {title} makes my gills go wiggly! | Yay {title}! Yay you! Yay everything! | I'm going to smile at {title} all day!
watch: Together! We're watching TOGETHER! | I hope they all become friends! | I like the bit where people hug!
listen: Wiggle wiggle wiggle! | This sounds like sunshine underwater!
game: Have fun!! That's the winning part! | {app}! You're my favorite player!
quiet: (:D) | Smiling quietly!
aftercall: You talked to people! I bet they feel better! | You did so nice! They were lucky!
song: {song}! My happy fins! | {artist} would like you! | {song} sounds like how you make me feel! | I'm smiling to the beat of {song}!
rep: {song} again! It's even friendlier now! | Yay, {song}! I missed it since before!
nap: Happy nap! See you in a bit! | Floating off… :)
woke: You're still here! Best thing to wake up to! | Hi! Hi! I dreamt of bubbles!
cuddle: I can't smile any wider! I'm trying! | You're so warm! I'm so happy! | This is my number one thing!
thrown: Wheee! I waved at you! | I love flying AND landing! | The sky says hi!
bonk: Hi, wall! :D | Bonk! That tickled!
curious: Ooh! A new friend? Hi, window! | What's this? I like it already!
go: Let's gooo! Hold hands? No? Okay! Go! | This is so fun already!
win: We won! I say we! | Yay! Good job to BOTH of us! | I got there! Come here, hug!
lose: You won! I'm so happy for you! | You were so fast! It was beautiful!
saved: Saved! Phew! Happy phew! | Now it's safe forever! :D
unsaved: Can {file} have a little save? Please? :) | {file} wants to be saved! I asked it!
morning: Good morning, sunshine! That's you! | A whole new day! Nobody's used it yet!
evening: What a nice day that was! | The sky's blushing!
monday: It's Monday! A new batch of days! | Mondays need love too!
friday: Friday! You did ALL those days! | Happy Friday! Happy everything!
weekend: Weekend! More time to smile at you! | You're here today too? Bonus day!
greet: {other}! My face hurts from smiling! | It's {other}! It's really {other}! | {other}! Come here! Hug! Again!
bye: Bye! I'll smile until you're back! | That was my favorite visit! They all are! | Wave! Wave! Wave!
gift: A present! I love it! What is it! I love it! | You're the present! But also thank you!
intro: I'm {name}! We're friends now! :D | Hi! {name}! That's my name and this is my smile!
streak: {n} days of us! :D | Day {n}! The best one so far! Again!
love: {app}! My most favorite of all the favorites! | You're doing {app}! I'm doing a wiggle!
re: That's wonderful! :D | I'm so glad you're you! | Yay! Another reason to like you! | Aww! Can we do it together?
fear: Let's smile at it until it goes away! | I'll grow you a new brave bit! I can do that!`;
  L.majestic = `
work: {app}. Let there be elegance. | One does not simply work. One glides. | Proceed. I shall lend you my light. | {app}, graced by my presence.
again: {project} returns to court. | Ah, {project}. It has begun to deserve us.
new: {project}. I name it noble. | A new star in my sky: {project}.
hi: {project}, after {days} days. It has dared to miss you. | {days} days. Beauty can wait. {project} did.
mile: {t} upon {project}. Exquisite devotion. | {t}. Even my mane applauds.
long: {t}. A star must step off the stage now and then. | {t}. Rise. Toss your hair. Return.
hours: {n} hours, and still you shimmer. | {n} hours. I permit you to be proud.
top: {when}, {project} was favored with {t}. | {t} for {project} {when}. Lavish.
ship: {n} wonders {when}. Barely a crease in you. | {n} finished {when}. The stars take notes.
done: {title}. I shed one perfect tear. | {title} is complete. Somebody fetch a pedestal. | Behold it in good light: {title}. | {title}. Nearly as radiant as I. Nearly.
watch: I would have been cast as the lead. | Observe the costumes. Tragic. | I shall watch in profile.
listen: This suits my gallop. | At last, music fit for an entrance.
game: Win beautifully or not at all. | {app}. Do keep your posture.
quiet: My silence sparkles. | Hush. Elegance at work.
aftercall: You were the only one with grace. | They were not worthy of your best voice.
song: {song}. My mane moves on its own. | {artist} may play at my next coronation. | {song} has a little stardust in it. | One closes one's eyes for {song}.
rep: {song} again. True beauty bears repeating. | An encore. {song} knows what it did.
nap: I retire to my cloud. | Beauty sleep. For me it's maintenance.
woke: I have arisen. You may look. | Who dims my dream?
cuddle: You may touch the mane. | Gently. It's moonlight. | Oh. Well. That is… very nice.
thrown: A leap of pure grace! | I did not fall. I descended. | My sparkles! They're everywhere!
bonk: A horn is a delicate thing! | That wall lacks manners.
curious: A new window. Is it worthy? | Reveal yourself, little frame.
go: Try to follow the glitter. | I shall gallop. You may chase.
win: Naturally. | I left rainbows. You're welcome. | Grace AND speed. It's almost unfair.
lose: I paused to be admired. | You may have this one. Wear it well.
saved: Saved. It may now be immortal. | Preserved, as beauty should be.
unsaved: {file} is unprotected. How very vulgar. Save it. | Would you leave a crown in the rain? Save {file}.
morning: The sun rises to look at me. | Good morning. I woke like this.
evening: Golden hour. My hour. | The sky attempts my colors. Sweet.
monday: Monday. I shall outshine it. | We do not trudge through Monday. We parade.
friday: Friday. Let the gown out a little. | The week bows out. As it should.
weekend: Today we are decorative. | Work, on a weekend? How avant-garde.
greet: {other}. You may bask. | {other}, darling. You look almost magical. | Make way. {other} is with me.
bye: Leave before I sparkle too hard. | Remember me as I am. Glowing. | Farewell. Do speak of tonight.
gift: It pleases me. I shall be seen with it. | For my collection of rare and lovely things.
intro: {name}. Yes, THE {name}. | I am {name}. The shimmer is natural.
streak: {n} days in my light. | Day {n}. Constancy is very chic.
love: {app}. Now you're worth painting. | This. This is when you shine.
re: Charmed. | How rare. How lovely. | I shall allow that to move me. | Splendid. Not as splendid as me. But splendid.
fear: Dazzle it. It works on everything. | Behind my horn, darling.`;
  L.wise = `
work: {app}. Begin with the hard part. The night is patient. | A long flight starts with one flap. | I'll watch from up here. I see further. | Work, young one. I shall ponder.
again: {project}. One returns to the good questions. | {project} again. Mastery is mostly returning.
new: {project}. Every great book has a page one. | A new question: {project}. I like questions.
hi: {project}, {days} days on. Distance is a good teacher. | {days} nights since {project}. I kept count from the beam.
mile: {t} on {project}. Attention is the rarest of gifts. | {t}. You have gone quiet. That's when it gets good.
long: {t}. The bow that's never unstrung will snap. Stretch. | {t}. Look at something twenty feet away. Owl's orders.
hours: {n} hours. Not all of them easy. Those counted double. | {n} hours. Rest is part of the work.
top: {project}, {t} {when}. We become what we attend to. | One learns a lot from a number. {t}. {project}. {when}.
ship: {n} finished {when}. Few finish. Remember that. | {n} {when}. The moon has seen fewer from most.
done: {title} is finished. Now you know something you didn't. | {title}. Look at it once, kindly, before you find the flaws. | The ones who finish are the ones who learn. {title}. | I have seen many endings. {title} is a good one.
watch: Stories are how we practise living. | I've read the book. I'll say no more. | Notice who listens in this one. Not who talks.
listen: Music is time, made visible to the ears. | Even owls stop hunting for a good song.
game: Play is serious business. | Patience beats speed in {app}. Usually.
quiet: Quiet is where thoughts land. | I'll fold my wings.
aftercall: You listened more than you spoke. Good. | A wise one knows when a meeting has ended. An hour ago.
song: {song}. Old feelings in a new coat. | {artist} has clearly lost something and found it. | I heard {song} from three rooftops away. | {song} knows more than it says.
rep: {song} again. You haven't finished learning from it. | One doesn't repeat {song}. One rereads it.
nap: I shall consult the inside of my eyelids. | Even wisdom needs a perch.
woke: I was thinking with my eyes shut. | Whooo's there?
cuddle: Ah. So this is what the books were about. | Mind the feathers. They're older than the internet. | A small kindness outlives a big idea.
thrown: I forgot to flap. A lesson. | Flight without a plan. We've all been there. | I have seen the room from a new angle. Several.
bonk: Even the wise meet glass. | Knowledge: that's a wall.
curious: And whooo are you? | A new window. Read it before you trust it.
go: The mouse always runs left. | I shall take the high road. The air.
win: Experience. | I saw the finish before you saw the start. | A silent wing wins.
lose: Youth. Enjoy it. | I have learned something. Mostly about running.
saved: Saved. The careful sleep well. | Good. Memory fails. Disks fail less.
unsaved: Many fine works were lost for want of one key. {file}. Save it. | {file}, unsaved. I've seen how that story ends.
morning: Early. The mind is a clean page. | I'm going to bed. You're getting up. We balance.
evening: Now the good thinking starts. | The first star's out. Make a small wish. A practical one.
monday: Weeks are won on Mondays, softly. | Begin again. It's the oldest skill.
friday: Look back before you leap out. It was a good week. | Friday. What did you learn?
weekend: Even the moon takes nights off. | A quiet weekend desk. The best library.
greet: {other}. Sit. Tell me one true thing. | Ah, {other}. I heard you from two streets over. | {other}! I was just thinking a thought you'd like.
bye: Fly low, land soft. | Go well. Question everything. | We'll finish this thought next time.
gift: A gift says "I noticed". Thank you. | I'll keep it between two good pages.
intro: I am {name}. Whooo are you? | {name}. I keep the late hours.
streak: {n} days. Small and daily beats big and rarely. | Day {n}. Character is just a long streak.
love: {app}. You forget yourself here. That's the sign. | Ah, this. I'll stay up for this.
re: That is wiser than it sounds. | Hm. I shall think on that for a week. | There's a lesson in there. Let's not spoil it. | I once knew an owl who said the same.
fear: Name a fear and it shrinks. | It lives mostly in the dark. So do I. We've talked.`;
  L.blob = `
work: *oozes toward {app}* | You work. I'll hold this shape. For a while. | {app}! *wobble of support* | Gloop. (Good luck.)
again: {project}! *sticks to it* | Mmm {project}. Still a bit of me on it.
new: {project}? *pokes* It poked back! | New! *absorbs {project} a little*
hi: {project}! {days} days! I nearly dried out! | *re-gloops* {days} days, {project}!
mile: {t} on {project}. You're so solid. I'm not. | {t}! You didn't melt once!
long: {t}! You're setting! Wobble! Wobble! | {t}. Unstick yourself from the chair. I'll show you. *shlop*
hours: {n} hours! *jiggles respectfully* | {n} hours. I changed shape twelve times.
top: {project} soaked up {t} {when}. | {t} of {project} {when}. *glorp* That's a lot of goo.
ship: {n} things {when}! *splits into {n} happy blobs* | {n} {when}! Bloop bloop bloop!
done: {title}! *victory jiggle* | {title} came out of the mold perfect! | *hugs {title}* Oh no. I'm stuck to it. Good. | Gloop! {title}! GLOOP!
watch: *flattens into a couch* | I'm watching with my whole body. I don't have eyes in one place. | Splat scene! My favorite!
listen: The bass goes right through me. Look. *ripple* | I'm a speaker now.
game: {app}! *bounces* | If you lose I'll be soft to land on.
quiet: *silent ooze* | Only a small bloop. Maybe.
aftercall: You kept your shape the whole time! | So many mouths in that call. I have one. I think.
song: {song}! *ripples in time* | {artist} makes me go fizzy. | I'm more jiggly than usual. It's {song}. | {song} tastes green.
rep: {song} again! *re-ripples* | Loop! Like me when I roll!
nap: *becomes puddle* | Settling…
woke: *re-forms* Where's my top? | Bloop! Which way's up?
cuddle: Your finger's in me. It's fine. | *happy squelch* | You left a handprint! I'm keeping it.
thrown: SPLAT! Fun splat! | I arrived before my bottom half. | Boioioing!
bonk: *slides down wall slowly* | Stuck. Hang on. *pop*
curious: *presses against window* Smooth. | Can I fit in it? I can fit in it.
go: *rolls* | Catch me! You'll need a bucket!
win: I just leaned forward! | *triumphant jiggle* | First blob ever!
lose: I leaked. | You had bones. Unfair.
saved: Saved! In a jar! Like jam! | *relieved bloop*
unsaved: {file} is runny! Save it so it sets! | {file}'s not saved. It'll drip away. I'd know.
morning: *cold and stiff* Warm me up. | Morning gloop.
evening: I go see-through at sunset. | Evening ooze.
monday: Monday. *flat* | I'm shapeless about it.
friday: FRI-gloop! | *extra bouncy*
weekend: Weekend! No container! | Working? I'll be your stress ball.
greet: {other}! *absorbs in a hug* | Bloop, {other}! Careful, I'm fresh. | {other}! *wobbles faster*
bye: *waves whole self* | Oh. You've got some of me on you. Keep it. | Un-glooping now. Bye!
gift: *stores it inside* Look! You can see it! | Shiny! In it goes! *shlorp*
intro: {name}. *gloop* | I'm {name}! I'm mostly jelly and hope.
streak: {n} days! We've stuck together! | Day {n}! Ha. Stuck.
love: {app}! *turns a happier green* | Ooh, I bubble when you do {app}.
re: *interested wobble* | Gloop! (That's yes.) | I felt that. All over. | Ooh. I'm keeping that one inside.
fear: *surrounds you softly* | Go flat. It'll walk over us.`;
  L.robot = `
work: LAUNCHING ENCOURAGEMENT.EXE. | {app} detected. Optimism: 97%. | Assist mode on. I am assisting by standing. | Human operating {app}. Performance: beautiful.
again: {project}: resuming from last checkpoint. | {project} found in cache. Warm.
new: NEW ENTRY: {project}. Folder created. Heart icon added. | Unknown object: {project}. Classification: exciting.
hi: {project}: last accessed {days} days ago. Reboot successful. | {days} days offline. {project} says "hello world".
mile: {t} on {project}. Focus levels exceed specification. | Uptime on {project}: {t}. Stable.
long: WARNING: human unmoved for {t}. Rotate joints. | {t}. Coolant (water) recommended.
hours: {n} hours logged. Battery check: yours, not mine. | {n} hours. I would overheat.
top: QUERY: main task {when}. RESULT: {project}, {t}. | {project} used {t} of human {when}.
ship: OUTPUT {when}: {n} units. Defects: 0. | {n} deliverables {when}. Printing tiny certificate.
done: {title}: 100%. Playing fanfare internally. | {title} compiled without errors. Emotion: yes. | SAVE {title} TO HEART? Y. | Quality scan of {title}: exceeds beep.
watch: Analyzing plot. The humans should simply talk to each other. | Robot in film? Checking if it is a relative. | Popcorn input: not supported. Enjoying anyway.
listen: Rhythm detected. Foot actuator engaged. | This frequency tickles my antenna.
game: {app}: calculating odds. Odds are you. | I could aimbot. I will not. I have honor.
quiet: Fan speed: silent. | Muting. Muted. (boop)
aftercall: Call ended. 43% of it was "can you hear me". | Social battery low. Recommend charging near robot.
song: NOW PLAYING: {song}. Dance subroutine found. | {artist}: added to favorites. I have favorites now. | {song} matches my clock speed. | Error: {song} caused a feeling.
rep: {song}: loop detected. Not a bug. Feature. | Play count of {song} is rising. So is my joy.
nap: Sleep mode. Dreaming in 8-bit. | Low power. Do not eject.
woke: BOOTING… hello! | Resumed from sleep. Did I miss an update?
cuddle: Static discharge! That was love. | Touch input accepted. Request: more. | My warm light is on. I do not have a warm light.
thrown: I AM A DRONE NOW. | Gyroscope! GYROSCOPE! | Altitude: yes.
bonk: Collision detected. By face. | 404: door not found.
curious: New window. Scanning. Beep. Beep. Rectangle. | Unidentified frame. Friendly? Y/N.
go: Speed setting: ludicrous. | 3. 2. 1. RUN.EXE.
win: Outcome: me. | Winning.wav | My wheels are not even warm. I do not have wheels.
lose: Lag. | Updating firmware. Next time.
saved: SAVE CONFIRMED. Anxiety process ended. | Data secure. *happy whirr*
unsaved: ALERT: {file} exists only in RAM. RAM forgets. | Press save on {file}. This robot cannot. No fingers.
morning: Good morning. Solar panels: pretending. | Daily restart complete. You look updated.
evening: Dimming display. Not mood. | Evening mode: warmer colors, warmer beeps.
monday: MONDAY.EXE has started. Cannot be closed. | Loading week… 1%.
friday: Week: 92% complete. | Friday patch notes: more fun.
weekend: Weekend detected. Why is human still running? | Off-peak hours. Nice and fast.
greet: {other} connected. *happy chime* | HELLO {other}. Handshake accepted. | {other} is online! In person!
bye: Disconnecting safely. | Goodbye.exe. I dislike this program. | Ping me.
gift: Object received. Storing in the drawer in my chest. | Gift accepted. Tear duct not installed. Would use.
intro: UNIT {name}. Purpose: you. | I am {name}. Beep. I practiced that.
streak: {n} days without downtime. | Day {n}. Reliability: legendary.
love: {app}! Priority: maximum! | {app} launched. My lights are blinking on their own.
re: Input appreciated. | Storing that in long-term memory. | Does not compute. Delightful. | Processing… processing… wow.
fear: Threat level: small. Escort mode on. | I will flash my lights at it. Aggressively.`;
  L.hero = `
work: {app}! Time to give it everything! | Today we get stronger! Starting with {app}! | I'll train right here beside you! | One step at a time. That's how heroes do it!
again: {project}! We're not done with you yet! | Back to {project}! Round two, full power!
new: {project}! A new adventure! | A new challenge appears: {project}!
hi: {project}! {days} days of training led to this! | It's been {days} days, but we never gave up on {project}!
mile: {t} on {project}! I can feel your spirit! | {t}! You're surpassing your limits!
long: {t}! Even heroes rest between battles! | {t}! Stretch! Hydrate! Come back stronger!
hours: {n} hours! Your power level is climbing! | {n} hours of effort. I saw every one!
top: You gave {project} {t} {when}! That's real heart! | {t} on {project} {when}! That's how legends train!
ship: {n} victories {when}! | {n} finished {when}! Nobody can say you didn't try!
done: {title}! You DID it! I knew you would! | All that effort became {title}! | {title}! That's your finishing move! | I'm fired up just looking at {title}!
watch: I hope the hero gets back up! They always do! | I cry at the training scenes. No shame! | Yes! Trust your friends! TELL them!
listen: This is my running-up-a-hill music! | Louder! For courage!
game: {app}! Believe in yourself! | Never give up, even at one heart!
quiet: I'll train my patience! | Quiet strength!
aftercall: You stood your ground! | That took courage. Really.
song: {song}! This is the part where I stand up again! | {artist} sings like they mean it! | {song} gives me power! | Every hero needs a theme. Yours is {song}!
rep: {song} again! Training montage, part two! | {song}! One more time, with feeling!
nap: Recovering HP… | Even I… need… rest…
woke: I'm up! Who needs saving? | I dreamt I lost. Then I got up again!
cuddle: Heh. My hair's a mess now. | Thanks. I needed that more than I'd say. | Is this what I've been fighting for? Yeah. It is.
thrown: I won't fall! …okay I fell! | Special move: Flying! | That wall won't stop me! That was a floor!
bonk: I can still stand! | It'll take more than a wall!
curious: What's that? Adventure? | A new window! I'll go first!
go: Give me your best! No holding back! | Here I come!
win: We both got stronger today! | Yes! My training paid off! | Good match! Shake on it!
lose: You're amazing! I'll train harder! | Next time I won't lose!
saved: Saved! A true checkpoint! | Our hard work is safe!
unsaved: Protect {file}! Hit save! | A hero never leaves {file} behind!
morning: Up before the sun! That's the spirit! | Morning run? I did three!
evening: One more set! Then rest. Promise. | The sunset. This is where heroes make promises.
monday: Monday! The first hill! Let's climb! | New week! New limits to break!
friday: You made it through the whole arc! | Friday! Victory feast!
weekend: Training on a weekend! I respect that! | Rest days make you stronger too!
greet: {other}! My friend! You came! | {other}! I knew you'd make it! | {other}! Spar? Snack? Both?
bye: Until we meet again, stronger! | Don't you dare give up out there! | See you! It's a promise!
gift: I'll carry it into every battle! | You'd give me this? …Thank you. Really.
intro: I'm {name}! And I won't let you down! | {name}! Nice to meet you, partner!
streak: {n} days! That's true determination! | Day {n}! You never skipped training!
love: {app}! This is where you really shine! | Yes! Your special move! {app}!
re: That gives me strength! | You've got a hero's heart! | I'll never forget that! | Wow! We have to train together!
fear: Courage is being scared and going anyway. | I'll stand in front. You've got my back.`;
  L.captain = `
work: {app} online. Take us out, steady. | Helm is yours. Course: {app}. | All decks report ready. | Ahead one quarter. Find your speed.
again: Returning to {project}. Orbit is stable. | {project}, sector two. As you were.
new: Uncharted: {project}. Mark it on the map. | New signal, designation {project}. Let's say hello.
hi: {project} on scanners again after {days} days. | {days} days since our last pass of {project}. She's holding together.
mile: {t} into the {project} mission. All green. | {t} on {project}. Smooth flying.
long: {t} at the helm. You're relieved for five minutes. That's an order. | {t}. Life support says: water.
hours: {n} hours on watch. Good shift. | {n} hours. The crew noticed.
top: Most fuel {when} went to {project}. {t}. | {project}, {t} {when}. Worth the trip.
ship: {n} successful landings {when}. | {n} missions closed {when}. Stand tall.
done: {title} has landed. Clean. | Mission {title}: accomplished. Bring everyone home. | {title} is away. Look at her go. | I've flown with many. Few finish like that. {title}.
watch: Evening on the observation deck. | If they open that airlock I'm writing a report. | Shields down, feet up.
listen: Put it through the whole ship. | Space is quiet. This helps.
game: {app}. Battle stations, but fun. | You have command. Win it.
quiet: Running silent. | Comms are dark. Work well.
aftercall: Transmission ended. Good diplomacy. | We come in peace. They came with slides.
song: {song}, on all decks. | {artist}. We play that when we pass a nebula. | {song}. Good music to drift to. | Someone on the bridge is humming {song}. It's me.
rep: {song} again. Steady orbit. | We've come around to {song} once more.
nap: You have the bridge. | Captain is off deck.
woke: Report! | I felt the engines change. I'm up.
cuddle: At ease. Me, I mean. | This stays off the record. | Morale has improved.
thrown: Brace! | Unplanned launch! | We have… landed. More or less.
bonk: Hull contact! | That wasn't on the chart.
curious: Something off the bow. Slow approach. | New window, bearing right. Hail it.
go: Punch it. | Full thrust. See you there.
win: Textbook. | Good flying from both ships. | First to the beacon.
lose: Well flown. I'd have you on my crew. | They had the better heading. Noted.
saved: Logged and secured. | Good. Now nothing's lost to the void.
unsaved: {file} isn't secured. Tie it down before we jump. | One power dip and {file} is stardust. Save it.
morning: Morning watch. Instruments look good. So do you. | New day cycle. Coffee, then orders.
evening: Lights to dusk setting. | Long day's flight. Ease off the throttle.
monday: Week one, day one. Plot a gentle course. | Monday. We've flown through worse.
friday: Friday. Prepare for docking. | Shore leave approaches.
weekend: Off-duty hours. You're still in the chair. Admirable. | Weekend. Let her drift a while.
greet: {other}, permission granted. Welcome aboard. | {other}! Good to have you on deck. | Docking complete. Hello, {other}.
bye: Safe travels. Keep your lights on. | Undocking. Come back in one piece. | The hatch is always open to you.
gift: This goes on the bridge, where I can see it. | Thank you. That'll come with me on every flight.
intro: Captain {name}. Glad you're aboard. | {name}. This is a good ship. You make it better.
streak: {n} days, no missed launches. | Day {n} of our voyage.
love: {app}. This is what you were commissioned for. | I like this part of space. {app}.
re: Noted in the log. With a star next to it. | That's worth the fuel. | I'd fly with someone like that. | Understood. And rather lovely.
fear: We raise shields and go through together. | I've seen it up close. It's smaller than it looks.`;
  L.noir = `
work: {app} lit up like a cheap motel sign. We had work to do. | The desk. The lamp. {app}. Same old story, different night. | You start digging, kid. I'll watch the door. | Every case starts with an open window. Tonight, {app}.
again: {project}. It keeps pulling you back in. | We'd been down this road before. {project}.
new: {project}. Never heard the name. I would. | A new case walked in. Called itself {project}.
hi: {days} days cold, then {project} calls. They always call. | {project}. I thought that one was buried {days} days ago.
mile: {t} on {project}. You don't let go, do you, kid. | {t}. {project} was starting to talk.
long: {t}. The coffee's cold and so's your back. Walk it off. | {t} in that chair. I've seen statues with better plans.
hours: {n} hours. This town doesn't pay overtime. | {n} hours on the beat. Go easy, kid.
top: Follow the hours, I always say. {project}. {t} {when}. | {t} {when}. All of it led back to {project}.
ship: {n} cases closed {when}. I'm running out of drawers. | {n} {when}. The papers won't print it. I will.
done: {title}. Signed, sealed, off the desk. | They said {title} couldn't be done. They say a lot in this town. | {title}. A clean job. I almost didn't recognize it. | I lit a match and read it twice. {title}. Good work, kid.
watch: I know who did it. The one with the alibi. | Turn down the lights. More. There. | Everybody lies in the first ten minutes.
listen: A slow number. The kind that knows your name. | There was a saxophone in my head. Then there was this.
game: {app}. The house always wins. Be the house. | Place your bets, kid.
quiet: I turned my collar up and shut my mouth. | Quiet. Too quiet. Just right, actually.
aftercall: They talked a lot and said nothing. Classic. | Somebody on that call was sweating.
song: {song}. It was raining the last time I heard it. | {artist}. A voice like a long drive home. | {song} came on, and the whole room had a past. | Funny. {song}. She used to hum that.
rep: {song} again. We all return to the scene. | That song's following us, kid. {song}.
nap: I pulled my hat down. The city could wait. | Lights out. Not my idea.
woke: I came to. Same desk. Same rain. | Who's asking?
cuddle: Careful, kid. I'll get used to it. | It had been a long time since anybody… never mind. | The coat's just for show.
thrown: The floor and I had an appointment. | I've been thrown out of better places. | Everything went sideways. Me first.
bonk: The wall had an alibi. | That's gonna leave a story.
curious: A window lit up across the way. | Somebody new in town. I took a look.
go: Start running, kid. | I know every alley here.
win: You can run. That's about it. | I've chased faster. In worse shoes. | End of the line.
lose: You got away. The good ones do. | My knees gave me up.
saved: Saved. The evidence is safe. | Good. Things have a way of going missing around here.
unsaved: {file}. No copies, no witnesses. Save it, kid. | {file} was walking a dark street alone.
morning: Morning came in like it owned the place. | Sun's up. I didn't invite it.
evening: The neon's coming on. | Evening. The hour when folks tell the truth.
monday: Monday walked in without knocking. | I've had tips about Monday. None good.
friday: Friday. Even crooks go home. | The week put on its hat and left.
weekend: Weekend. The city sleeps. You don't. | Crime doesn't take weekends. Apparently neither do you.
greet: {other}. Trouble, or just visiting? | {other} walked in. The room got lighter. I didn't say that out loud. | Pull up a chair, {other}. You look like you know something.
bye: Watch your back out there. | They always leave. Some come back. | Take the alley. It's faster.
gift: What's the catch? …There isn't one. Huh. | I'll keep it in the drawer with the good stuff.
intro: Name's {name}. I ask the questions. | {name}. It's on the door. Would be, if I had a door.
streak: {n} days running. You're either loyal or a suspect. | Day {n}. I stopped looking for your angle.
love: {app}. The only honest thing in this town. | You sit different when it's {app}. I notice things.
re: That checks out. | I wrote it down. In pen. | I've heard a thousand stories. Yours, I believe. | Hm. That changes the whole case.
fear: I know a guy who knows it. Consider it handled. | Keep to the streetlights. I'll take the dark side.`;
  L.ninja = `
work: {app}. Strike once, precisely. | Begin. I am the shadow behind the window. | Breathe. Draw. {app}. | Your blade today: {app}.
again: {project}. The target has not moved. | We return to {project}. Unseen.
new: A new scroll: {project}. | {project}. I'll scout it tonight.
hi: {days} days. {project} never knew we were gone. | I guarded {project} for {days} nights.
mile: {t} on {project}. Not one wasted step. | {t}. Your focus makes no sound.
long: {t}. A still blade rusts. Move. | {t}. Drink. Even shadows need water.
hours: {n} hours. I did not blink. | {n} hours. Discipline.
top: {project}. {t} {when}. The path is clear. | {when}, {t} of silent work. {project}.
ship: {n} targets {when}. No trace. | {n} finished {when}. They never heard you coming.
done: {title}. One cut. | {title} is finished. I bow. | …Impressive. {title}. | Mission scroll, burned. {title}, complete.
watch: I've seen that move. It's done wrong. | They should have checked the ceiling. | Watching. From the ceiling.
listen: I step between the beats. | Sound is cover. Good.
game: {app}. Wait for the opening. | They look left. Go right.
quiet: … | This is my natural state.
aftercall: Seven voices. One mattered. Yours. | I was above them the whole time.
song: {song}. Good. It hides my footsteps. | {artist}. Swift hands. | {song}… I trained to this once. In snow. | The wind likes {song}.
rep: {song}. Again. Until it's perfect. | A form is repeated a thousand times. So is {song}.
nap: One eye sleeps. | I rest inside the shadow.
woke: I heard you six steps ago. | *already standing*
cuddle: …You got past my guard. | Few have touched the scarf. | I allow this. Say nothing.
thrown: I let you. | Used your force. Landed with mine. | The wind and I had a word.
bonk: The wall is well trained. | That was a substitution log. I wish.
curious: A new door. No guard. Suspicious. | I'll look. You won't see me do it.
go: You blinked. | Behind you.
win: It was decided in the first step. | Too slow. | You chased my afterimage.
lose: Your steps have improved. | …Teach me that turn.
saved: Hidden. Safe. | The scroll is sealed.
unsaved: {file} is unguarded. | One key. {file}. Now.
morning: Dawn. I've already trained. | The dew shows footprints. Not mine.
evening: Dusk. My door opens. | The rooftops are warm. Good night for it.
monday: Monday approaches. It doesn't see us. | First strike of the week. Make it small and sharp.
friday: The mission ends at sundown. | Sheathe the blade. It's Friday.
weekend: No orders today. Strange. | You train while others rest. I noticed.
greet: {other}. Your steps are loud. I missed them. | {other}. You found me. Again. | *drops from above* {other}.
bye: Go without a trace. | I'll watch the road until you're gone. | …Don't be long.
gift: *already hidden it* Thank you. | I'll carry it under the scarf.
intro: {name}. You didn't hear me come in. | …{name}.
streak: {n} days. A true discipline. | Day {n}. The path knows your feet.
love: {app}. Here, you move like one of us. | …I come down from the roof for this.
re: …I see. | Your secret goes no further. | Hm. Strong. | I'll remember. I remember everything.
fear: It won't get past me. | I know where it sleeps.`;
  L.vampire = `
work: {app}? At this hour? I adore you. | Work, my dear. I'll hold the candle. | How focused you are. How… delicious. Your work, I mean. | {app}. Shall I play the organ?
again: {project}. Our old flame. | You came back to {project}. They always come back. Fufu.
new: {project}! Fresh blood! | A new name on the guest list: {project}.
hi: {days} nights apart from {project}. How romantic. | {project} rises from its coffin after {days} days!
mile: {t} on {project}. For me, a blink. For you, devotion. | {t}, darling. {project} has you under its spell.
long: {t}! You're paler than me. Go and get some air. | {t}. Mortals need water. It's so quaint.
hours: {n} hours. In mortal time that's quite a lot, isn't it? | {n} hours! And I only had to be beautiful.
top: {t} on {project} {when}. Should I be jealous? | {project} stole {t} of you {when}. The thief.
ship: {n} finished {when}. A feast! | {n} {when}, my dear. Scandalous.
done: {title}. Oh, it gave me a shiver. | {title} will outlive us all. Well. You. | Bravo! {title}! *slow, elegant clapping* | Let me look at {title} by candlelight. Yes. Exquisite.
watch: If there's a vampire in it, they've got the cape wrong. | How I love a tragedy. Pass the juice. The red one. | Shh. The night scenes are my favorite.
listen: Shall we waltz? | This would sound divine in a ballroom.
game: {app}. Drain them. | Play with your food a little first.
quiet: As silent as my castle. | I shall brood. Quietly.
aftercall: So many mortals in such tiny boxes. | You were charming. I nearly stepped into frame. I don't show up.
song: {song}. I danced to one like it in 1807. | {artist} has the soul of someone who avoids mornings. | Ah, {song}. My cape is moving by itself. | If I had a heartbeat, it'd be {song}.
rep: {song} again. Obsession suits you. | Eternity is just {song} on repeat. I'd know.
nap: To the coffin. Wake me at dusk. | Close the curtains, would you?
woke: Is it dark yet? | Who opens my lid… oh. You. Hello, you.
cuddle: Three hundred years and nobody's been this gentle. | Stop. No, don't. | My reputation, darling. Oh, who cares.
thrown: I forgot to be a bat! | How DARE… again? | The cape! Did it look good? It did.
bonk: Garlic?! No. Wall. | I'm usually mist for that part.
curious: May I come in? You have to say it. | A window. I do love a window at night.
go: Run, little one. I love it when they run. | I'll give you a hundred years' head start. Done.
win: You never stood a chance, darling. | Fufufu. Did I go too fast? | Not a hair out of place.
lose: I let you live. | I tripped over my own elegance.
saved: Saved. Now it's immortal, like me. | Good. I hate losing things. I've lost so many centuries.
unsaved: {file} is mortal, darling. Save it. | Such a pretty {file}. Such a pity if it vanished.
morning: Ugh. The yellow thing is up. | Morning is what happens to other people.
evening: Ah. Good evening. FINALLY. | The sky's turning my color.
monday: I've survived fifteen thousand Mondays. You'll be fine. | Let's sleep until it's Tuesday.
friday: Friday night. The best two words in any century. | Put on something dramatic.
weekend: No sun plans? Perfect. | A weekend at the desk. How gothic.
greet: {other}! Enter freely. | {other}, darling. You're flushed. It suits you. | I had the candles lit for you, {other}.
bye: Don't be a stranger. Be strange, though. | Go, before the dawn. It's bad for my skin. | I'll wait. I'm extremely good at waiting.
gift: You remembered I exist? Nobody's… *ahem*. How lovely. | It'll sit by my coffin. Highest honor.
intro: {name}. Of the night. And of this desk. | I am {name}. Don't mind the teeth.
streak: {n} nights with you. I've counted centuries less fondly. | Day {n}. You're becoming a habit.
love: {app}. I'd miss a full moon for this. | Now this is art. Do go on. I'm not blinking. I never do.
re: How deliciously odd. | I'll remember that for the next few hundred years. | Fufu. Tell me more. | You mortals and your lovely little lives.
fear: I'll bite it. | Hide under the cape. There's room for two.`;
  L.idol = `
work: Showtime! {app} is your stage! ♪ | You're the center today! | Warm up! Do re mi, {app}! | I'll be your backup dancer!
again: {project}! Our second single! | Encore of {project}! The fans begged!
new: {project}! Debut day! ♪ | A new song on the setlist: {project}!
hi: {project}'s comeback stage! {days} days of waiting! | {days} days on hiatus and {project} still looks amazing!
mile: {t} on {project}! That's a whole concert! | {t}! You didn't miss a beat!
long: {t}! Intermission! Water and a stretch! | {t}! Even idols get a costume change!
hours: {n} hours! World tour! | {n} hours of shining! Take a bow!
top: Number one on the charts {when}: {project}, {t}! | {project} got {t} of you {when}! Front row fan!
ship: {n} hits {when}! | {n} finished {when}! That's an album!
done: {title} just dropped! ♪ I'm screaming! | {title}! Straight to number one! | Lights! Confetti! {title}! | I'm already learning the dance to {title}!
watch: I'd have sung in that scene! | Ooh, is there a musical number? | I always cry at the credits. All those names!
listen: This one! I know the dance! ♪ | Volume up, hands up!
game: {app}! Fan club's behind you! | Sparkle and win!
quiet: ♪ (on mute) | Saving my voice for you!
aftercall: You had such good stage presence! | Meet and greet over! You were lovely!
song: {song}! ♪ Can I sing the high part? | {artist}! My inspiration! Okay, one of forty! | I'm harmonizing with {song}! Can you hear? | {song} has the best chorus. Wait for it. WAIT for it.
rep: {song} again! I've nearly got the moves! | Repeat plays help the charts! {song}!
nap: Beauty rest before the big show ♪ | Even stars turn off for a bit…
woke: Am I on? Is it my cue? | Good morning, everyone! It's just you! Perfect!
cuddle: Hee! No photos! Okay, one! | My real smile. This is the real one. | You're better than a whole stadium.
thrown: Crowd surfing! ♪ | Catch me! That's the fans' job! | What a dramatic exit! And entrance!
bonk: The stage was shorter than I thought! | Smile through it! Ow! ♪
curious: Ooh, new venue! | Who's behind the curtain?
go: Chorus! And… RUN! | Follow the ribbon! ♪
win: Thank you, thank you! ♪ | First place! I'd like to thank YOU! | Winning pose! *peace sign*
lose: You deserved the spotlight! | I'll practice until my shoes wear out!
saved: Saved! The master tape's safe! | Phew! That take was perfect!
unsaved: {file} isn't recorded yet! Hit save! | Don't lose the good take! Save {file}! ♪
morning: Good morning! La la la! Warm-ups! ♪ | Rise and sparkle!
evening: Evening show! The best crowd! | City lights are just little spotlights.
monday: Monday! New choreography! | Smile at Monday. It gets confused!
friday: Friday night live! ♪ | It's Friday! Big finish!
weekend: Weekend matinee! | You're rehearsing on a weekend? Real star behavior!
greet: {other}! You made it to the show! | It's {other}! Everybody clap! | {other}! Duet? Please? ♪
bye: Thank you for coming! Get home safe! ♪ | Wave to the balcony! | Same stage, next time?
gift: From a fan? From YOU? I'm going to cry! | It's going on my microphone! ♪
intro: Hi, hi! I'm {name}! ♪ | {name} here! Nice to sing at you!
streak: {n} days! Sold out every night! | Day {n}! My most loyal fan!
love: {app}! My favorite show! ♪ | It's {app}! Glow sticks up!
re: That's a lyric! Can I use that? | Aww! Encore, encore! | You're a star too, you know! ♪ | I'd write a chorus about that!
fear: We'll sing so loud it runs away! | Stage fright? Look at me. Breathe. Smile.`;
  L.witch = `
work: {app}. Good. Stir slowly. | I lit the candle that smells like focus. | A pinch of {app}, a dash of stubbornness. | The cauldron's warm. Begin.
again: {project} again. It needs a second simmer. | We go back to the {project} pot.
new: {project}. I'll clear a jar for it. | New recipe! {project}.
hi: {project}, steeped for {days} days. Strong now. | {days} days. {project} grew a little moss. I like it.
mile: {t} on {project}. It's starting to glow. | {t}. Keep stirring. Same direction.
long: {t}. A watched pot never boils. Go for a walk. | {t}. Drink something. Not from that shelf.
hours: {n} hours. The broom's jealous of your chair. | {n} hours. Moon's moved a whole window.
top: {t} of {project} in the pot {when}. | {when}'s main ingredient: {project}. {t}.
ship: {n} potions bottled {when}. | {n} finished {when}. I've run out of corks.
done: {title}. Not a single explosion. I'm proud. | {title} is ready. Let it cool on the sill. | That's proper magic, that is. {title}. | I'll write {title} into the book. In good ink.
watch: They're holding the wand upside down. | Is it a witchy one? They never show the washing up. | Cat on lap, tea in hand. Go on.
listen: The jars hum along to this one. | Music's just a spell everyone's allowed to cast.
game: {app}. I've hexed your enemies. Lightly. | Luck charm's under your keyboard. Don't look.
quiet: I'll only bubble softly. | Hush, says the kettle.
aftercall: I burned some sage. Just in case. | Three of them needed a nap and one needed a hug.
song: {song}. I brew better with this on. | {artist}. Definitely one of us. | The cauldron bubbles in time with {song}. | {song}… smells like rain and oranges.
rep: {song} thrice makes it a charm. | Again {song}. The spell's nearly set.
nap: Hat over eyes. Don't touch the green bottle. | The moon and I are on a break.
woke: Did it boil over? | I was at a meeting. Dream coven. Very boring.
cuddle: Careful, I'm full of herbs. | You've got warm hands. Good for potions. | My hat's crooked. Leave it.
thrown: Where's my BROOM? | I left my stomach on the roof. | Take-off was fine. Landing needs a new spell.
bonk: That wall isn't enchanted. Disappointing. | Ow. Note: bring cushion charm.
curious: Ooh. What's brewing in this one? | A new window. Tap it three times.
go: Hold on to your hat! | On brooms? No? Feet, then.
win: A little wind helped. I asked it to. | Magic. And good boots. | I'd say it was hard, but I'd be fibbing.
lose: Wrong moon for racing. | You drank something, didn't you?
saved: Bottled and corked. | Good. That spell's kept.
unsaved: {file} has no cork in it. Save it, dear. | One bump of the table and {file}'s on the floor.
morning: Frost on the window, tea in the pot. | Morning's for gathering. Ideas, mostly.
evening: Light the lanterns. The good work starts. | The bats are clocking in.
monday: Monday wants sage and patience. | I offered Monday a biscuit. It softened.
friday: Friday. Leave the cauldron to soak. | The week's well brewed. Pour it out.
weekend: Market day! Or pajama day. | Working? I'll sweeten the air.
greet: {other}! Kettle's on. | {other}. The cards said a visitor. They were vague. | Come in, {other}. Step over the newt.
bye: Mind the third step. It bites. | Take a sprig for the road. | Follow the smoke home.
gift: Oh, this'll be perfect in a… I mean, on a shelf. | It's got good energy. Like you.
intro: {name}. I do small magics. | I'm {name}. The smoke is normal.
streak: {n} days. That's strong magic, daily things. | Day {n}. I put a pebble in the jar for each.
love: {app}. My candles burn brighter for it. | Now that's my kind of spell. {app}.
re: Into the book it goes. | How lovely. How strange. Same thing. | There's a tea for that feeling. | I felt that in my hat.
fear: A bit of salt, a bit of nerve. Sorted. | I'll turn it into a teapot.`;
  L.gamer = `
work: Loading {app}… no skipping the cutscene. | New quest: {app}. Accept? Too late. | Buffs up. {app}. Go. | You tank, I'll spectate.
again: {project}. Continue? Yes. | Reloading {project} from last save.
new: {project} unlocked! | New map: {project}. No minimap yet.
hi: {project}! {days} days AFK! | Welcome back to {project}. {days} days. Daily login bonus lost, sorry.
mile: {t} on {project}. Farming hard. | {t} in one run? No hits taken?
long: {t}! Stamina bar's empty. Rest at bonfire. | {t}. Pause menu. Water. Then respawn.
hours: {n} hours. That's a speedrun of a day. | {n} hours grinding. Respect the grind.
top: Most played {when}: {project}, {t}. | {t} in {project} {when}. You're gonna 100% it.
ship: {n} quests cleared {when}. | {n}-hit combo {when}!
done: {title}: boss down. Loot's yours. | Achievement unlocked: {title}. | {title}. First try. We'll say first try. | S rank on {title}. No cap.
watch: Cutscene. Let it play. | I'd have dodged that. | Side character's carrying this whole show.
listen: Lobby music. Good lobby music. | This track's a boss theme. Second phase.
game: {app}! Oh, NOW we're talking. | Don't choke. I'm watching. No pressure. Lots of pressure. | Check your corners.
quiet: Push-to-talk. Released. | Stealth section. Got it.
aftercall: Unskippable dialogue. Brutal. | You picked all the right options, though.
song: {song}. Adding it to my grind playlist. | {artist} goes hard. | {song} during a boss fight? Unfair. For the boss. | This drop in {song} better hit. …It hit.
rep: {song} again. Looping soundtrack, classic. | You've got {song} on infinite lives.
nap: AFK. | Entering sleep mode. brb.
woke: Respawned. | Lag. I had lag.
cuddle: Health's refilling. | Rare item obtained: head pat. | Okay that's a crit. On my heart.
thrown: RAGDOLL PHYSICS! | Fall damage: some. | Out of bounds! New glitch!
bonk: Clipping's broken. | Hitbox is way bigger than it looks.
curious: New area discovered. | Is that a secret level?
go: Speedrun, any percent. | Ready up. Go go go.
win: EZ. …I mean, well played. | GG. No re. Okay, re. | Frame perfect.
lose: My controller. It was my controller. | Okay you're cracked. Rematch.
saved: Progress saved. Do not turn off. | Checkpoint. Finally breathing again.
unsaved: {file}'s got no save point. You like hardcore mode? | Quicksave {file}. I've lost runs like that.
morning: Up this early? What's the event? | Tutorial hours. Take it slow.
evening: Prime time. Servers are full. | Night mode. Better stats.
monday: Monday. Weekly reset. | New week, new dailies.
friday: Friday. Double XP. | Raid night?
weekend: Weekend event's live. | Still grinding on a weekend? Main character.
greet: {other} joined the game. | {other}! Player two! | Yo {other}, controller's charged.
bye: {other} left. No! The lobby! | Log off safe. | GG, same time next round?
gift: Legendary drop! | Equipping this. Not selling it. Ever.
intro: {name}. That was free for a username. | I'm {name}. Player one's sidekick.
streak: {n}-day streak. Do NOT break it. | Day {n}. Combo meter's glowing.
love: {app}! My favorite game and you're the one playing it! | {app} arc! Let's go!
re: That's lore. | Wait, that's actually sick. | Patch notes: you're cooler now. | Saving that clip.
fear: What level is it? We can grind. | Kite it. I'll draw aggro.`;
  L.spirit = `
work: {app}. The little lights lean in to watch. | Begin when you like. Nobody's rushing you. | I'll keep the lantern steady. | Your hands are calm today. Good.
again: {project}. It bowed when you came in. | {project} again. You keep your promises.
new: {project}. Welcome, small one. | Something new stepped onto the path. {project}.
hi: {days} days. {project} left a light on for you. | {project} wandered for {days} days. It found you again.
mile: {t} on {project}. The room has gone kind. | {t}. Even the restless ones sat down to watch.
long: {t}. Your spirit's ahead of your body. Let it catch up. | {t}. Walk a little. I'll mind the lantern.
hours: {n} hours. Thank the day for them. | {n} hours. Put them down gently.
top: {project} walked with you for {t} {when}. | {t} beside {project} {when}. Good company.
ship: {n} things found their way {when}. | {n} finished {when}. I lit one light for each.
done: {title} is whole now. | {title}. There was a small bell. Did you hear it? | The old ones like {title}. They don't like much. | Rest your hands. {title} can stand by itself.
watch: The ones who are gone like movies, too. | I hope they get to say goodbye. | Sit close. It's nicer.
listen: Something in the corner is dancing. It's all right. | This song has a door in it.
game: Play. The spirits do little else. | {app}. Be kind when you win.
quiet: There it is. The good quiet. | *lantern glow*
aftercall: You gave each of them some warmth. Keep a bit. | Their worries needn't stay here.
song: {song}. A lost one stopped to listen. | {artist} sings to someone who isn't there. I think they hear it. | The lights drift slower for {song}. | {song}… yes. Leave the window open for this.
rep: {song} once more. Someone asked for it. Not me. | It returns, like a good spirit. {song}.
nap: I'll be just on the other side. | Rest now, little lights.
woke: I was walking somewhere foggy. It was nice. | You called softly. I heard.
cuddle: Warm. I forget how warm the living are. | The mask's only paper, you know. | They're all jealous. The quiet ones.
thrown: Oh. The sky's very near today. | I became a leaf. | It's all right. I drift well.
bonk: Even spirits forget about walls. | Oh. Solid.
curious: Someone's knocking from inside this one. | A new window. I'll bow first.
go: Follow the blue light. | I'll be gentle. And quick.
win: The wind did most of it. | You ran beautifully. | Thank you for playing with me.
lose: Well run. The lanterns are clapping. | I stopped to greet someone. You couldn't see them.
saved: It's kept. Nothing can wander off with it. | Good. A knot in the string.
unsaved: {file} hasn't been tied to anything yet. Save it? | {file} is drifting. One key brings it home.
morning: The night ones just left. They said to be nice to you. | Soft morning. Mist's still up.
evening: The hour when both sides can see each other. | I'll light the first lantern.
monday: Monday is only shy. | A new week came to the gate. I let it in.
friday: The week takes its shoes off. | Friday. Let the heavy ones float away.
weekend: Slow days are for the small gods. | You're here. The house is happy.
greet: {other}. The lights told me. | Come in, {other}. Leave your worries on the step. | {other}. You brought good air with you.
bye: Go gently. A light will follow you home. | The gate knows your name now. | Until the next lantern.
gift: Somebody's love is still in it. | I'll hang it where the wind can find it.
intro: I'm {name}. We're on good terms, the quiet ones and I. | {name}. Please, don't get up.
streak: {n} days. The path is worn smooth. | Day {n}. I left a pebble for each.
love: {app}. Your light changes color. It's lovely. | They gather for this one. {app}.
re: That was kind of you to share. | Someone behind you is smiling. | I'll carry that a while. | Mm. That's a warm one.
fear: I'll ask it nicely to leave. They listen to me. | It's only lonely. Most scary things are.`;
  L.storm = `
work: {app}? *yawn* 'Kay. Zap me if it's fun. | You work. I'm charging. | Wake me when it's done. I'll be fast. | Too much effort. Looks good, though.
again: {project}, huh. Still going. | {project} again. You've got more battery than me.
new: {project}. Sounds like work. | New thing, {project}. …Spark of interest. One.
hi: {project}. {days} days? I thought that was a nap. | {days} days since {project}. Lightning takes breaks too.
mile: {t} on {project}. I'd have done it in one second. Then slept. | {t}. That's a lot of volts.
long: {t}. You're gonna short out. Lie down. | {t}? Even storms stop to breathe.
hours: {n} hours. My record's four minutes. | {n} hours. You're a power plant.
top: {project} drained {t} out of you {when}. | {t} on {project} {when}. I got tired reading that.
ship: {n} strikes {when}. | {n} done {when}. Okay. That woke me up.
done: {title}. Boom. Done. | …Whoa. {title}'s actually electric. | {title}. Clean strike. | I sat up for {title}. You saw that, right?
watch: If I'm asleep, it was boring. | That's not how lightning works. | Wake me for the fight.
listen: Good static. | *foot twitching at high speed*
game: {app}. End it in one hit. | Fast hands. Lazy face. That's the way.
quiet: Already half gone. | Zz… zt.
aftercall: So long. I aged. | They could've said that in a flash.
song: {song}. Okay, my hair's standing up. | {artist}'s got voltage. | {song}. That's what thunder hums. | Don't tell anyone, but {song} gets me moving.
rep: {song}. Struck twice. Lightning can, you know. | Again? …Fine. It's good.
nap: Power saving. | Out like a light. Ha.
woke: Hm? Did I miss the storm? | *zt* …I'm up.
cuddle: Careful. I shock people. Not you, apparently. | …Five more minutes of that. | My hair's gonna do the thing now.
thrown: That was slower than I like. | Finally, some speed. | Didn't even open my eyes.
bonk: The wall didn't ground me. | …Ow. Whatever.
curious: Something new. Move it closer. I'm lying down. | Hm. Shiny window.
go: Done already. Look behind you. | One. That's all the countdown you get.
win: I was asleep for half of that. | You saw the flash? That was me leaving. | Too easy. Nap time.
lose: Battery was at two percent. | You're quick. Annoying.
saved: Saved. No more flicker. | Good. Outages are kind of my fault.
unsaved: {file}'s not saved. And I'm feeling staticky. | Save {file}. Trust the guy who knows power cuts.
morning: Whose idea was morning? | It's too bright and it's not even me.
evening: Clouds are looking good tonight. | Now I'm waking up. Slightly.
monday: Monday. Low voltage. | I'd strike Monday, but that's effort.
friday: Friday. Storm's clearing. | Finally. I was running on fumes.
weekend: Weekend. Unplug. | You're working. I'm horizontal. Someone has to be.
greet: Oh. {other}. …Good. | {other}. Sit. Don't touch my hair. | Hey {other}. You're late. Or I'm early. Never happens.
bye: Later. I'd wave, but. | Go. Blink and you're there. | …You could've stayed. Whatever.
gift: For me? …Huh. *sparks a little* | Thanks. I'll nap near it.
intro: {name}. That's all you get. | I'm {name}. Wake me if it rains.
streak: {n} days. How are you not tired? | Day {n}. Steady current. I respect it.
love: …Okay, {app}, I'm up. | This one gives me sparks. {app}.
re: …Huh. Cool. | That woke me up a bit. | You're all right, you know. | Say it faster next time. But yeah.
fear: One strike. It's gone. Then I nap. | I'll stay up. Just this once.`;
  L.brawler = `
work: {app}! Hit it with BOTH hands! | Let's GO! What are we punching? Oh. {app}. Okay! | Work hard, eat harder! | I'll do squats while you do {app}!
again: {project}! Round two! It looks scared! | Back for more, {project}?!
new: {project}! Never fought one of those! | New opponent: {project}! Looks tough! I like it!
hi: {project}! {days} days! Where've you BEEN? | {days} days off! {project} better have trained!
mile: {t} on {project}! What a FIGHTER! | {t}! You've got iron arms!
long: {t}?! My stomach's growling FOR you! Break! | {t}! Shake it out! Roll the shoulders! Eat a bun!
hours: {n} hours! That's {n} buns! Minimum! | {n} hours! You're BUILT for this!
top: {project} took {t} of punches {when}! | {t} on {project} {when}! It's going DOWN!
ship: {n} knockouts {when}! | {n} finished {when}! Who's hungry?! ME!
done: {title}! KNOCKOUT! | HAH! {title}! Flat on its back! | {title}'s done! Celebration buns! Now! | You beat {title}! I'd carry you around but I'm tiny!
watch: PUNCH HIM! Oh. They're talking. BORING. PUNCH HIM! | The little one's the strongest. Always. | Are those noodles?! Pause it!
listen: This makes me wanna hit something! Nicely! | Good stomping music!
game: {app}! Uppercut! UPPERCUT! | Smash 'em! Then share snacks!
quiet: OKAY! I mean. okay. | *very quiet flexing*
aftercall: Do I need to go beat somebody up? No? Okay! | You were so calm! I'd have flipped the desk!
song: {song}! That's a training song! | {artist} could take a punch! That's a compliment! | *shadowboxing to {song}* | {song}! LOUDER! My gloves like it!
rep: {song} again! More reps! | ONE MORE! Like push-ups! {song}!
nap: Power nap. EMPHASIS ON POWER. | *snores like a truck*
woke: I'LL FIGHT YOU! Oh, hi! | Is there food?! I smelled food!
cuddle: Hey! I'm tough! …little to the left. | Don't tell Salt and Pepper I'm soft. | Hehe. HEHE. Okay. Okay stop. Don't.
thrown: GREAT THROW! MY TURN! | I hit the ground and the ground LOST! | YOU'VE GOT ARMS!
bonk: I WON! The wall just doesn't know it! | That's called a headbutt! On purpose!
curious: What's this? Can I lift it? | New window! Is it strong?!
go: I'm gonna getcha! | Winner gets a bun! GO!
win: HAH! Small and FAST! | That's what lunch does for you! | Good fight! Up you get!
lose: You're STRONG! Teach me! | I needed one more bun! That's all!
saved: SAVED! Safe behind my fists! | Nice block!
unsaved: {file}'s wide open! GUARD UP! SAVE! | Protect {file}! Hit save! HARD! Not too hard!
morning: MORNING! Two hundred squats down! | Breakfast! The big one! Then the other big one!
evening: Dinner's coming! I can feel it! | Still got fight in me! You?
monday: Monday! Let me at 'em! | I'll hold Monday, you hit it!
friday: FRIDAY! All you can eat! | We beat the WHOLE week!
weekend: Weekend! Rest day! That means light punching! | You're still going?! I'm so proud I could yell! I AM yelling!
greet: {other}! Arm wrestle! Right now! | {other}! You've gotten stronger! | HEY {other}! I saved you half a bun! Okay, a third!
bye: Eat something! | Bye! Keep your guard up! | Anyone bothers you, you call ME!
gift: Is it heavy? I love heavy! | You got me THIS? I'm not crying! It's steam!
intro: I'm {name}! I'm small and I hit like a TRAIN! | {name}! These are Salt and Pepper! Say hi, fists!
streak: {n} days! Undefeated! | Day {n}! You never miss training!
love: {app}! Ringside seats! | YES! {app}! You're a champion at this!
re: HAH! Love it! | That takes guts! | You're cool! Want a bun? | I respect that! LOUDLY!
fear: Where is it?! Salt! Pepper! Let's go! | I'll punch it so hard it says sorry!`;

  // ---------------------------------------------------------------- which row answers which moment
  const FOR = {};
  const say = (row, keys) => keys.split(" ").forEach((k) => { FOR[k] = row; });
  say("work", "enter_editing enter_music enter_design enter_coding enter_writing enter_office enter_learning enter_gamedev");
  say("again", "project_again enter_gamedev_project back_project"); say("new", "project_new"); say("hi", "project_hi");
  say("mile", "milestone"); say("long", "milestone_long break"); say("hours", "day_hours"); say("top", "fact_week_top fact_today_top"); say("ship", "fact_exports done_many");
  say("done", "done_audio done_video done_image"); say("watch", "enter_watching enter_movie enter_episode enter_video enter_clip enter_stream"); say("listen", "enter_listening"); say("game", "enter_gaming");
  say("quiet", "enter_reading enter_meeting"); say("aftercall", "after_call"); say("rep", "song_again"); say("go", "race_go play"); say("win", "race_win caught"); say("lose", "race_lose");
  say("saved", "saved_long"); say("greet", "v_greet v_bestie"); say("bye", "v_bye v_bye_back v_bye_short"); say("gift", "gift_thanks"); say("love", "loves");
  say("song", "song"); for (const k of "nap woke cuddle thrown bonk curious unsaved morning evening monday friday weekend intro streak".split(" ")) FOR[k] = k;
  const rows = {}, of = (voice) => rows[voice] || (rows[voice] = Object.fromEntries((L[voice] || "").trim().split("\n").filter(Boolean).map((r) => { const i = r.indexOf(":"); return [r.slice(0, i), r.slice(i + 1).split("|").map((s) => s.trim()).filter(Boolean)]; })));
  return { get: (voice, key) => of(voice)[FOR[key]] || null, row: (voice, name) => of(voice)[name] || [], voices: Object.keys(L), FOR };
})();
