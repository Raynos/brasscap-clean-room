# Brasscap V3: story, cutscenes, voices, music
Research for the V3 plan, 22 December 2026. Nothing here is built.

- **How to read it.** "Seen" means I read it in the code or data, or counted or measured it myself. "Claimed" means a document says so.
  "Proposed" is my design. Play times, word budgets and sizes for V3 are estimates.
- **Not checked.** I did not run the game, open a browser, make or hear any audio, or try anything on a phone. I did not time a real play
  from the start. I read `duels.ts`, `trainfight.ts`, `mobs/brains.ts`, `ambience.ts`, `sfx.ts` and Nine Dragon's scene player only in
  part. Licences are as `localai/docs` states them. Nobody has asked Jake anything here.
- **Pronouns.** The game's text gives none for Rosa, Tobias, Odalys, Amos Clay or Gentleman Ash, so here they are "they".

## 1. The story as it stands
**What works (seen).** The voices on the page: short, dry, each person different ("Jubal is the no one", "It was the solder fumes", "Don't
tell the company. The company is me"). The Queen idea: Crowe "was not digging for silver. He was digging her out." The fight on the train
at the end. Wen's spectacles. R2's verdict (claimed) is that the heart is real.

**Where it sags (seen).**
- The drifter wants nothing. 15 lines, 76 words in the whole game, nearly all prompts such as "And Ma Hobb?"
- The villain is met once, at quest 12 of 13, and says nothing. No boss speaks, bar a line or two from the duellists.
- The best human facts are told, not shown: the shot deputy, the town taking its hats off, the people sold by the Deacon.
- The strongest thread is buried. The Deacon rings a bell "to count them"; Sato counts the cars; Agnes says "Count us now"; Ignacio knows
  the name on every cross; Sato's eleven dead men are in an optional quest at level 17.
- The middle repeats one shape: walk to a place, kill eight, open a thing.

| Quest, level      | High point now            | What the hands do            |
|-------------------|---------------------------|------------------------------|
| 1 End of Line, 1  | None                      | Walk, talk, hit 6 coyotes   |
| 2 A Dollar, 2     | Bottles on the fence      | Aim, shoot; then 6 rustlers  |
| 3 Lazy K, 4       | Longrope, first horse     | Cross a rope bridge; kill 8  |
| 4 Sundown, 5      | The duel. Strong          | Steady the hand, draw        |
| 5 Brass Bell, 6   | Climb to the bell         | Fetch key, kill 6, 8, a boss |
| 6 Long Drop, 8    | The lift ride down        | Ride, walk far, kill 3 wyrms |
| 7 Rope, 10        | Roping a rider            | Throw, haul, unhorse. Good   |
| 8 Gauntlet, 11    | Leap, roofs, Bess, drive  | The best hands in the zone   |
| 9 Houses, 12      | Lacks one; Ma Hobb nearly | Descend, kill 8, boss, cut   |
| 10 Going Down, 13 | The spectacles (words)    | Ride a cage, kill 8, walk    |
| 11 Ore, 15        | Cart ride, pumps start    | Lean, brake, kill 6, turn, 8 |
| 12 Lode, 16       | Crowe; the mesa breathes  | Drive, kill 8, 6, a boss     |
| 13 Queen, 20      | Queen from the train roof | Shoot from a moving roof     |

**Only "go there" or "kill 8" (seen, counted).** Of 67 steps, 15 are "reach", 7 are "talk" and 14 are "kill a number" (92 foes in all): 36
of 67. Quest 1 has nothing else. Quest 12 has five of them in eight steps. Quest 13 has none.

**What hides the best thing.** Quest 8. The first touch of the train is at level 11; before that it is only seen from the rim. R2 says so
too (claimed): "The train and the duel come late". Both R2 reviewers reached level 4 in 11 to 15 minutes, so a first visit can end before
the duel (level 5) and long before the train. Quest 1 is the weakest of the 13.

## 2. The story of V3
### Three versions
- **A. The Count (recommended).** You and Sam rode together for six years. You owed forty dollars; you tossed a coin, and Sam went to the
  mine to work it off while you fetched the money. You come a year late with five dollars. Every time the train whistles it ends with four
  notes that are Sam's old signal. The first deputy to be kind to you is shot in the back over a dollar. The Deacon's ledger shows the
  paper you signed was a sale, and the seller's name is yours. You take the train, and the chain in the cab is empty, because your first
  try got Sam sent below. In the end you bring out everyone who was sold, a whole trainload, with the Silver Queen behind you. The train
  that never stops, stops. The sheriff reads the names. The last name is yours.
- **B. Deadshot Dan.** The town takes you for the hero of the ten dime novels and pays you for things you never did. You go along with it
  for the money. Each quest is a tale you must now make true, told wrong the next day. The real Dan turns up: a broken old printer's hack
  in Perdition. When the Queen wakes, the town looks at you, and there is no book for that. It is funny, light and cheap; the theme is the
  story against the deed. Weakness: nobody in it can be hurt much.
- **C. The Company's Drifter.** You work for the railroad, secretly, buying deeds before the line comes through. You help Kessler, Pruitt
  and Agnes, and each one hands you what you were sent to take. Dandy Jim recognises you. In the middle the town finds out and shuts its
  doors: no shops, no talk. You win them back by tearing up the contract, and end by opening the tunnel and letting the Queen go. The
  boldest. Weakness: half the dialogue and every shop need a second, cold state.

- **Why A.** The game already says it, in the bell, the ledger, the tags, the crosses and the dollar a day. It gives the train a reason
  from the first second. It needs few new places. From B keep one thread: the town tells every deed wrong, and Pim writes it down.
  **Overlap to watch:** Driftwood is a search for a lost sister. Here nobody is lost: you know where Sam is from the first line, and the
  question is what you did.
- **Theme: everybody counts.** Said aloud once, by Agnes. **The arc.** Quest 1: "I owe somebody forty dollars." Quest 4: the county pays
  forty for Dandy Jim (seen: the poster and the reward both say $40), so Amos's death is what pays your debt. Quest 5: the money buys
  nothing; you sold them. Quest 10: you tell Wen the truth: "It came down tails. I said heads." Quest 12: you tell Sam. Sam: "I know. I
  was looking right at it." Quest 13: asked if you are still here, you answer to your name.
- **Three turns that hurt, one that heals.** Amos Clay dies after you have shared a morning (4). The ledger (5). The empty chain and why
  (8, 9). Then Sam knew all along (12).
- **Crowe gets a reason.** The first shaft fell on him when he was a mucker. The company stopped the count on the sixth day. He was below
  for nineteen, and something warm was breathing behind the rock. "She was the only one that stayed." He is the man nobody counted, and
  now he counts people by price. He is heard before he is seen: his orders come down the wire to Wicks (6), through the mine's speaking
  tube (10) and in the cage (12).
- **The ending.** 61 names. 49 answer. Eleven do not: Sato's section crew. The last is the drifter's. Then Larkin's line, which stays word
  for word: "A dollar a day... Stay on, drifter."

### The drifter: name, face, gender
**Seen.** Today's body builder takes a skin, hair, a `female` flag, hat and coat, so either build is cheap there. The art lane has already
painted three different drifters (`docs/v3/art/cast/hero-1.jpg` to `hero-3.jpg`). I found nobody who calls the drifter he or she in a
quest, but Ignacio says "my son" and Fitch says "a man who misses glass".

**Recommendation (proposed).**
- **Face:** before the title fades, three drifters wait on a siding. Swipe, tap, five seconds. Use all three paintings if the art lane can
  afford three bodies; if not, one body with three heads. Change it later at Doc's mirror.
- **Voice:** two recordings of the same words, one lower, one lighter, free to pair with any body.
- **Name:** typed in Amos's deputy book, twelve letters, "Drifter" if skipped. Read, never spoken. It comes back twice: as the seller in
  the ledger and as the last name on the roll. That is why it is worth asking for.
- **Gender:** never asked, never said. People say "drifter", "friend", "you". "My son" goes. Sam's lines avoid it too, and never say
  friend, kin or sweetheart: the player decides what Sam was.

### The 13 quests (proposed)
Names, givers, items and script flags stay where they can, so saves, tests and rewards need the least change.

1. **End of the Line. Storm on the train roof.** Climb aboard, run the roofs, nearly reach the cab, get thrown off. Sato pulls you out;
   the lift takes you up to town. *Canyon, then Main Street.* Reuses the train, its climbing and roof decks, the storm and the lift.
2. **A Dollar a Day. A bet against Amos.** Six bottles each, best shot keeps the dollar; then rustlers come for Pruitt's horses and the
   same fence is your cover. Pruitt shoots from the porch. *Pruitt's.* Reuses the bottle game and rustlers.
3. **The Lazy K. Cross under fire, then your first horse, at once.** The foreman bolts with the deed; June throws you the reins; run them
   down. *Longrope and range.* Reuses the bridge, the horse, the rider brain and the raid's waves.
4. **Sundown on Main Street. The deputy, then the duel, with no walk between.** Amos lets a dollar go and is shot for it. *Saloon porch
   and street.* Reuses the duel whole. The porch, because I saw no saloon interior in the code.
5. **The Brass Bell. Bring down the bell.** Each toll calls more of the flock. Three shots at the pins drop it and end the Deacon's cover
   (R2 calls him a wall). Then the ledger. *Mission.* Reuses the tolling, the stair and the gate.
6. **The Long Drop. Daylight, then silence.** Ride down and see it all. In Perdition a wyrm hunts by sound: stand still on planks while it
   passes, then bait it to break ground. *Perdition.* Reuses the lift and dust wyrms; the hearing is new.
7. **Rope and Iron. Pull a rider out of the saddle.** Good as it is. Drop the count of five: the patrol is the fight. Rosa asks you to
   look for a cousin's name in the ledger. *Rosa's camp, Widow's Bend.* Reuses everything.
8. **Running the Gauntlet. The same roofs, and now you win.** Same gaps, same tunnel, same Bess. Then the empty chain. You pull the cord
   yourself, Sam's four notes, and nothing answers. *The whole loop.* Reuses `trainfight.ts` whole.
9. **The Hanging Houses. Cut the ladders behind them.** Shoot kegs to drop ledges, fight Ma Hobb among her powder, free Wen. Wen: "They
   moved the stoker below the day somebody tried for the cab. Was that you?" *Hanging Houses.* Falling ledges are new.
10. **Going Down. The cage stops halfway and the lamp goes out.** Things climb the cables. Then the spectacles, the ledger number and the
    coin. *No. 1 Shaft, Candlewick.* Reuses the cage, crawlers and spectacles lines. The stop is new.
11. **Ore and Thunder. Ride the cart down as the water falls.** Sappers ride the next track. The water gives back eleven brass tags. You
    carry them to Sato yourself. *Pump House.* Reuses the cart, valve, pumps and the section crew's quest.
12. **The Mother Lode. Crowe, Sam, then run.** Drive in, beat Crowe, and she wakes. Lead the sold hands up to the platform with the roof
    coming down. *Underhalt to the cavern.* Reuses the train, Crowe and the deep crawlers. The run is new.
13. **The Silver Queen. The same fight, with everyone in the cars.** Lamps in every window, voices calling her side. Sam on the whistle,
    Sato driving. Then the count. *The loop, the trestle, the Halt.* Reuses `queen.ts`; the ending is new.

## 3. The cold open
**Seen today:** the title, then seven seconds of automatic walking down the stage road. **Seen, and lucky:** the Widow's Needle is 47 m
from Brasscap Halt and the lift foot is beside it. The lift needs the key only to go down from the top. So a drifter who falls at the
Needle can walk to the lift, ride up, and find the canyon shut behind them until quest 6. **A storm, because** I saw no change of hour in
the zone: dust hides the canyon and saves the daylight view for quest 6.

| Time | First 90 seconds (proposed)                                   |
|------|---------------------------------------------------------------|
| 0:00 | Pick a drifter. Black. A whistle: long, short, short, long.   |
| 0:05 | You are on the caboose ladder already. Push up to climb.      |
| 0:12 | The roof, wind, lamps ahead. Run.                             |
| 0:22 | First gap. The jump is generous; it is hard to miss.          |
| 0:35 | One lookout, half blind with dust. First punches.             |
| 0:48 | "DOWN!" The tunnel mouth. Dodge teaches itself.               |
| 0:58 | Past the coach: lit windows, faces, one chain through them.   |
| 1:10 | The tender. A chained hand on the whistle cord. Sam's notes.  |
| 1:20 | Boiler Bess stands up. Scene 1: thrown off, river, title.     |

Falling early is not a failure: it cuts to the river, and Sato says the same words.

| Time | First ten minutes (proposed)                                       |
|------|--------------------------------------------------------------------|
| 1:30 | River. Sato and a lantern: "First to come off that train alive."   |
| 2:20 | The lift. Scene 2: up the wall, out of the storm, the town.        |
| 3:00 | Amos Clay: coffee, a dry coat, and the book. Type a name.          |
| 3:50 | Dandy Jim shoots your hat off. The duel's camera; you, no gun.     |
| 4:40 | Larkin: a dollar a day. "I owe somebody forty dollars." Level 2.   |
| 5:20 | Fitch, the first revolver. Three coyotes on the way out.           |
| 7:00 | The bottle bet with Amos. Win or lose, a dollar moves.             |
| 8:20 | Rustlers at the fence, both of you shooting.                       |
| 9:40 | The rim, going home. Far below, the train. Sam's four notes.       |

At the rim Amos asks: "Somebody you know?" You: "Used to be." Train, duel, lift, gun and friend, all by minute ten.

**New work it needs:** two or three level-1 roof hands (today's crew are for level 11), a safe fall, a start point on the train,
`front.ts` without the ride-in, and an Amos who can walk and shoot beside you: I found no companion code. The Widow's Bend camp is about
35 m from the Needle, so it must be empty that night. Offer "skip to town" on a second play.

## 4. Cutscenes
**The rule (claimed by Driftwood and Nine Dragon, and I agree):** scenes are for action, reveals and showing the world. Talk stays talk.
Hold to skip, subtitles always, never again after a death. Each is tried in grey without sound; if a stranger cannot follow it, one
repair, then cut. "Free" means the player keeps control. "Yields" means an attack ends it.
**15 scenes, 181 seconds, 22 of them free.** The duel is play and keeps its own camera. Each line: length, framing, move, then the phone.

- **1. Thrown off** (quest 1, 10 s). Before: running at the cab. After: standing up in the river shallows.
  - 2.5 s, close on the chained hand and cord, slow push. Phone: hand in the top third, cord down the middle.
  - 2.0 s, low past your shoulder as Bess rises, still. Phone: Bess head to hip, your hat in the lower corner.
  - 1.0 s, side view flying beside the car, the maul lands, half speed. Phone: tighter, both from the knees up.
  - 2.5 s, from the water looking up, the train crosses the sky and you fall past. Phone: made for it, a tall drop.
  - 2.0 s, black, the four notes, the title.
- **2. Up the wall** (quest 1, 8 s, free). Before: throw the lever. After: walk out of the cage onto the mesa.
  - 4.0 s, over your shoulder in the cage, rising out of the dust. Phone: the wall fills it, a square of light grows.
  - 4.0 s, the cage tops out, the lens lifts 3 m to the street in low sun. Phone: street down the centre, water tower high.
- **3. It is only a dollar** (quest 4, 12 s). Before: you lay a chip on the faro table. After: the duel's mark, at once.
  - 3.0 s, porch table, Amos standing, slow push. "Let it go. It's only a dollar." Phone: Amos full height, Jim's hat low left.
  - 2.5 s, Amos walks at the lens and Jim shrinks behind. Phone: Amos centred, Jim above the shoulder.
  - 1.5 s, still, the flash seen in the window glass. Nobody is seen hit. Phone: the pane fills the width.
  - 3.0 s, straight down, still, a tin star rocks to a stop on boards. Phone: the same.
  - 2.0 s, Jim sits and turns the next card, still: "Whose deal?" Phone: hands and card low, face high.
- **4. The Deacon** (quest 5, 6 s, yields). Before: the last stair. After: the fight.
  - 2.5 s, tilt up the rope to his hands. Phone: natural.
  - 2.0 s, his face, still, counting. Phone: brow to collar.
  - 1.5 s, past his shoulder down the nave to you, still, name card. Phone: him left edge, you small in the centre.
- **5. The bell stops** (quest 5, 14 s). Before: you beat him and shoot the last pin. After: the ledger is in your hands.
  - 3.0 s, the bell swings to a stop, still. Phone: bell fills the top half.
  - 3.0 s, slow track down Main Street, six people stop and hats come off. Phone: three people, one behind another.
  - 2.0 s, Larkin on the porch looks up, still. Phone: hat to star.
  - 4.0 s, the page, following a finger down to "Sam, 212, forty dollars". Phone: the page fills the width, so it can be read.
  - 2.0 s, along the line to "Sold by" and the name you typed. No music, no line. Phone: the name alone.
- **6. Daylight** (quest 6, 8 s, free). Before: pull the lever. After: you can still look about from the cage.
  - 3.0 s, the lens hangs back as the cage drops away. Phone: cage centred, cables to the top edge.
  - 5.0 s, it swings out over the river as the train leaves the tunnel. Phone: river as an S up the frame, train at its foot.
- **7. Boiler Bess** (quest 8, 5 s, yields). Before: the last gap. After: the fight.
  - 2.0 s, the shovel and the fire, close, slow push. Phone: glow in the lower half.
  - 2.0 s, low, tilting up as she stands, maul on shoulder. Phone: head to knees.
  - 1.0 s, still, name card: "You again." Phone: card under the chin.
- **8. The empty chain** (quest 8, 12 s). Before: you take the key and drop into the cab. After: you open the throttle.
  - 3.0 s, your hand on the door, push in. Phone: hand and door edge.
  - 3.5 s, an open cuff swinging on its chain, still. Phone: chain down the middle.
  - 2.5 s, you, hat down, still, no line. Phone: chest up, face under a third of the frame.
  - 3.0 s, side view flying beside her. **You pull the cord.** Four notes, an echo, nothing. Phone: cab in the lower half.
- **9. Ma Hobb** (quest 9, 6 s, yields). Before: the last ladder. After: the fight.
  - 2.5 s, a rocking chair and a fuse lit from a cigar, slow push. Phone: hands and face stacked.
  - 2.0 s, wide, the wharf and all its kegs, slow rise. Phone: from above, kegs up the frame.
  - 1.5 s, Wen caged behind her, still, card. Phone: both in line.
- **10. The wall has scales** (quest 11, 10 s). Before: you turn the valve. After: the tags are lying in the mud.
  - 3.0 s, sinking with the waterline down the rock. Phone: natural.
  - 4.0 s, tracking Pim's lantern along silver plates. Phone: Pim low, wall high.
  - 3.0 s, wide, still, Pim tiny, and the wall breathes, once. Phone: Pim bottom centre, all the rest is wall.
- **11. Crowe** (quest 12, 12 s). Before: the last ladder. After: the fight.
  - 3.0 s, a line of picks stops, tracking along it. Phone: from the end of the line, in depth.
  - 3.0 s, low, pulling back as the armour walks out of steam. Phone: boots to boiler.
  - 3.0 s, his eyes behind the glass, still, his line. Phone: the visor.
  - 2.0 s, Sam at the winch, seeing you, slow push. Phone: waist up.
  - 1.0 s, still, name card. Phone: card at his belt.
- **12. She wakes** (quest 12, 16 s). Before: Crowe's last pipe bursts. After: run, now, with everyone.
  - 3.0 s, his glove flat on the silver wall, still. "There." Phone: hand in the middle.
  - 3.0 s, every lamp flame leans toward the rock, slow push. Phone: one lamp close, others up the frame.
  - 4.0 s, the wall opens into an eye, pull back. Phone: the eye fills the width.
  - 3.0 s, Main Street, still: every glass on Mags's rail slides an inch. Phone: glasses low, street above.
  - 3.0 s, Sam and the hands look at you, still. "Well?" Phone: Sam in front, faces stacked behind.
- **13. She rises** (quest 13, 6 s, free). Before: Sato brakes on the trestle. After: the last fight.
  - 2.5 s, from above, still, the river swells under the bridge. Phone: rails down the middle.
  - 3.5 s, tilt up with her, past the lit cars. Phone: made for it, the tallest thing in the game.
- **14. She falls** (quest 13, 8 s). Before: the last shot. After: you ride home on the roof.
  - 3.0 s, straight down, still, she lets go of the trestle. Phone: her length runs down the frame.
  - 3.0 s, river level, backing away from the wave. Phone: wave to the top third.
  - 2.0 s, still, empty water, then the four notes. Phone: the same.
- **15. The count** (quest 13, 48 s, replaces the 20 s roll). Before: you ride in on the roof. After: the mesa is yours.
  - 6.0 s, at the rail, still, the wheels slow and stop, for the first time in the game. Phone: one wheel, full width.
  - 7.0 s, track along the cars as people climb down. Phone: door by door.
  - 8.0 s, Larkin reads from Amos's book, slow push; voices answer "Here." Phone: Larkin and book, crowd above.
  - 8.0 s, Sato lays eleven tags on the rail, slow track. Eleven names, no answers, hats off. Phone: tags in a line up the frame.
  - 6.0 s, Sam looks at the coin and pockets it, still. "Heads," says Sam. Phone: coin low, face high.
  - 5.0 s, the last line of the page, your name. "Drifter?" **One tap: "Here."** It waits for you. Phone: page fills the width.
  - 8.0 s, crane up over the Halt to the rim and town, the train standing still, time played. Phone: train low, town high.

### The engine
**Seen in Brasscap:** one camera channel, `cam.cine`, and four separate owners that write to it: `duels.ts`, `vistas.ts`, `queen.ts` and
the talk close-up in `rpg/rpg.ts`. I found no scene player, subtitle line or hold-to-skip.

| Port from `../driftwood-clean-room/`               | Lines | How       |
|----------------------------------------------------|-------|-----------|
| `src/game/shots/data.ts`: a scene as data          |    64 | As is, add|
| `src/game/shots/director.ts`: play, skip, rank     |   240 | As is     |
| `src/game/shots/frame.ts`: fit people, wide, tall  |    64 | As is     |
| `src/game/shots/score.ts`: the scene at a time     |    65 | As is     |
| `src/game/shots/spoken.ts`, `page.ts`, `page.css`  |   71+ | Restyle   |
| `src/game/shots/stage.ts`: hands on the game       |   155 | Rewrite   |
| `src/game/shots/talk.ts`, `acting.ts`: patterns    |   158 | Rewrite   |
| `tools/acting/film.mjs`: a sheet of frames         |    69 | New hooks |

- **Moving train:** Driftwood's named points are functions of time, so "bess" or "car4" can follow a car. Read, not tried.
- **Add, copying the idea from Nine Dragon's `src/scene/data.ts`, not its files:** `blacks`, `titles`, `shakes`, `slow`, `presses` (scenes
  8 and 15 need them), `live` and `aboard`. Its player is tied to its own hero and physics.
- **Mouths:** Nine Dragon's `src/hero/anim/lipsync.ts` (108 lines, reads mouth shapes from sound alone), `src/scene/mouth.ts` (39) and
  `tools/voice/mouth.mjs` (136). They need a face that moves. **I found no jaw, lid or mouth control in `src/chars`.** Ask the art lane
  for five: jaw, wide, round, blink, brow. Until then stage faces small and short.
- **First job:** put the four camera owners behind the director's ranks (scene over duel over ride over talk).

## 5. Voices
**Words now (seen, counted by script):** 5,540: main quests 2,208, side quests 2,049, activities 301, idle lines 982. **V3 (proposed):**
about 9,900, plus 850 for the second drifter voice. At Driftwood's pace, about 72 minutes recorded.
**Direction for all:** close, tired, amused; nobody plays the joke. No put-on accents, Sato and Wen above all.

| Person        | Now | V3    | Voice direction                          |
|---------------|-----|-------|------------------------------------------|
| Drifter (two) |  76 |   850 | Dry, low effort; stops before the feeling|
| Sam (new)     |   0 |   500 | Warm, hoarse from coal; teases first     |
| Amos (new)    |   0 |   350 | Young, eager, says too much. Likeable    |
| Ada Larkin    | 680 | 1,000 | Low, level, slow; never raises it        |
| Kenji Sato    | 528 |   900 | Exact, quiet, counts under the breath    |
| Wen Li        | 433 |   700 | Quick, precise, impatient with rock      |
| Rosa Vega     | 450 |   520 | Smiling threat, relaxed, short breath    |
| Emmett Wicks  | 492 |   450 | High, hurried, corrects himself          |
| Agnes Thorne  | 233 |   450 | Deep, worn, immovable; the theme is hers |
| Old Jubal     | 409 |   420 | Toothless, delighted to be right         |
| Bro. Ignacio  | 313 |   380 | Soft, slow, ashamed                      |
| Mags Dolan    | 212 |   380 | Big, brassy, gentle when it matters      |
| Pim           | 230 |   360 | Child, breathless, writing it all down   |
| Hester Pruitt | 278 |   300 | Flat, hard, no spare words               |
| Tobias Reed   | 240 |   260 | Low, patient, as if to a horse           |
| Walt Kessler  | 233 |   260 | Gravel, proud, hates thanks              |
| Odalys Quint  |  46 |   260 | Crisp, exact, kind by stealth            |
| June Kessler  | 129 |   220 | Bright, fast, competitive                |
| Doc Halloran  | 208 |   200 | Plummy, slightly drunk, sincere once     |
| Gideon Fitch  | 187 |   190 | Fussy, hushed; loves guns, not shooting  |
| Crowe         |   – |   150 | Calm, close, through a pipe              |
| Dandy Jim     |   – |    90 | Pretty, bored, wants a crowd             |
| The Deacon    |   – |    80 | A real preacher's warmth, counting       |
| Ma Hobb       |   – |    70 | Sweet grandmother with a fuse            |
| Boiler Bess   |   – |    60 | Shouts, even when it is quiet            |
| Hanged Judge  |   – |    40 | Dry rope, no air                         |
| Gentleman Ash |   – |    40 | Courteous, late, sorry about this        |
| Town, hands   |   – |   400 | Townsfolk, the sold, road drifters       |

- **Tool.** VoxCPM2 designs each voice from the direction above; Drama 3 then acts every line from that clip: Driftwood's method (seen in
  `tools/voice`). Claimed: Drama 3 takes 0.68 s per second of sound, so two takes of 72 minutes is about 1 h 40 min of model time; it uses
  47 GB of memory; it is free under $500k a year and wants "Built with Fish Audio" shown.
- **Steps.** 1. Write the script as text files and compile them (`tools/story`, seen). 2. Lock it. 3. Design three voices each for Larkin,
  Sato, Sam and both drifters; Jake picks. 4. Record two takes of everything (`record.py`). 5. Check. 6. Bake mouths.
- **Checks.** `pick.py` does word errors with Whisper, pitch, ringing, clipped ends and holes (seen). Add: loudness inside the band
  Driftwood used (claimed −18.7 to −16.1 LUFS), length against the subtitle, and names said the same way every time. Then a person
  listens. No check here can hear a bad performance.
- **Size and streaming.** Driftwood's 507 files take about 21 MB on disk (seen). At that rate V3 is about 34 MB. Nine Dragon plans about 3
  KB a second (claimed), which would be 13 MB; test by ear. One file a line, fetched when the quest is taken, three decoded ahead, ten
  kept, as Driftwood's `src/audio/speech.ts` does (seen). A missing file shows its text and play goes on.
- **Stays text.** Chat box and other riders, bounty posters, item and map text, toasts, collectible pages and epitaphs, the typed name,
  shop talk; and second and later idle lines unless there is time. Sato's three calls in the Queen fight are toasts now: voice those
  first, since a player in that fight is not reading.

## 6. Music and sound
**Seen:** all of it is made in code: eight states (silence, explore, town, combat, boss, duel, mine, victory), about a hundred effects, 13
loops. The train, the storm, the canyon and the Queen have no music of their own. **Claimed (R2):** M10 scored 7 on coverage only; nobody
has listened, and the instruments "may sound thin". **I have not heard it either.** **One idea:** Sam's signal, four notes: long, short,
short, long. It is the whistle, the theme and the last sound of the game.

| Track (recorded)  | Where it plays                     | Layers             |
|-------------------|------------------------------------|--------------------|
| 1 The Mesa        | Title, rim, riding                 | Calm; gallop adds  |
| 2 Brasscap        | Town. Upright piano, some laughter | One                |
| 3 The Sorrow      | Canyon floor, wide and lonely      | One                |
| 4 Boot Hill       | Graves, mission, Perdition         | One                |
| 5 The Hollow      | Mines, before the pumps            | Pumps add a beat   |
| 6 Hands Up        | Common fights                      | Low, full          |
| 7 The Train       | On or beside her                   | Ride, fight, Bess  |
| 8 The Flock       | Deacon, Ma Hobb                    | One                |
| 9 Tinplate        | Crowe. Hammers and breath          | One                |
| 10 The Queen      | Hunt, trestle                      | Chase, up close    |
| 11 Everybody Out  | The run in quest 12                | One                |
| 12 The Count      | Ending. One fiddle, then everyone  | One                |

**Made how.** MiniMax Music 3 with Driftwood's `gen_minimax.py` and `loop.py`. Claimed: a take needs about 224 s, so 12 tracks at four
takes is about 3 hours; many stop at 30 to 65 s; it ignores the key asked for and about half the tempo requests; some takes sing; its name
must be shown in the product. **So do not ask it for the four notes.** Measure each chosen loop's key, and let Brasscap's own synth play
the four notes on top, in tune. Layers come from splitting one take into parts (Nine Dragon plans this with Demucs; I did not see it
working). Two stereo loops of 75 s decoded are about 53 MB, a lot beside this world on an iPhone: use mono beds, keep one loop and a short
tail, or stream them.

**How it changes.** Add `train`, `storm`, `canyon` and `queen` to `decideMusic` in `src/game/audiobridge.ts`.
- **Fight:** add the "full" layer on the beat; do not change track for two coyotes. Drop it after four seconds (that hold exists).
- **Train:** speed sets the wheel beat, which stays in code so it matches the rails. Tunnels cut everything but drums.
- **Storm:** close a filter over the track until only the low end and the wind are left; open it as the dust clears.
- **Voices** push music down about 7.5 dB (Driftwood's figure, claimed). The ledger and the empty chain have none at all.

- **What the code-made score keeps.** The duel, whole: the slowing beat, the watch chime and the heartbeat follow the player in a way a
  recording cannot. The victory sting. The four notes. And the full score as a stand-in until files arrive.
- **Effects worth remaking, in order:** 1. the train (whistle, chuff, wheels, brakes): it is the star; 2. the guns, near and with a canyon
  echo; 3. the Queen and wyrms; 4. the mission bell; 5. hooves by ground; 6. dynamite; 7. people's grunts and falls, from the voice tool
  so they match the speaker. Leave the UI, coins and small clicks in code. Tools (claimed): MOSS-SoundEffect v2, about 54 s a take, open
  licence; Stable Audio 3 Medium, about 1 s a take, needs registering and a credit line.

## 7. Side quests and town life

| Do        | Quests                                                           |
|-----------|------------------------------------------------------------------|
| Cut 4     | Root Cellar, Stingers, Deep Tonic, Company Business              |
| Move 1    | The Section Crew, into quest 11                                  |
| Rewrite 5 | Old Scratch, Unquiet Graves, Needles Wire, Gate Rock, Widowmaker |
| Keep 10   | Dead Air, Stampede, Hollis, Raid, Devil's Staircase, Buttercup,  |
|           | First Survey, Wyrm Weather, Old Thunder, Hanged Judge            |

The four cut are "kill some and come back". Their experience and rewards must go elsewhere, or levels fall short; the walkthrough test
should show it. Save the best lines: "I need both hands for the next forty years" belongs in quest 2.
- **Old Scratch:** he steals from you first (your hat, then your supper). Track him; he is guarding a lame pup. Your choice.
- **Unquiet Graves:** one robber is digging for a brother. Put lockets back by matching epitaphs, which the game already has.
- **Needles Wire:** Wicks talks you along the wire itself, in clicks, and goes quiet at the wrong moment.
- **Gate Rock:** Rosa and you, two ropes, one powder wagon, no shots, or everything goes up.
- **The Widowmaker:** Wen hunts it by numbers; you are the bait on a rail cart. It is the Queen's young, and she answers.

**Five new small stories, for places no quest names (seen by search):**
1. **On Account** (Brasscap Depot; Odalys, who has no quest). A shelf of parcels for people the Deacon sold. Ride three to their doors;
   gallop and they break. The last is a year old, from Sam, to you: gloves, and "Bring your own forty."
2. **Two Chairs** (The Sentinels). Two lookouts on two rims, one of them Tin Hand, have played draughts by mirror for a year. One stops
   answering. You flash the mirror, learn the moves, and ride round to see why. Bring one chair to the other.
3. **The Preacher's Shadow** (The Preacher). The Deacon's old bell-ringer, deaf now, buries people where the rock's shadow points. I saw
   no change of hour in the code, so the shadow is a true hand. Dig, read, carry the names to Ignacio.
4. **The Toll** (Gulch Bridge). An old keeper takes no coin, only something true. Your answers come from what this save has really done.
   Then the Whitlock twins come to cross, and you hold the bridge.
5. **The Grey** (Anvil Butte, June). A wild horse nobody can rope. Lariat, hold, breathe with it, or let it go. If you let it go, it runs
   beside the train in the last quest.

**Town life.** Seen: 7 of the 17 have a working round; 12 townsfolk share six lines, and R2 saw two say the same one. Proposed: forty
short townsfolk lines in five sets that change with the story, none twice in ten minutes; each great deed is retold wrong the next day;
and after quest 13 the sold hands live there: miners at the bar, Sam at the Halt, a cross for Amos.

## 8. Order, yes, risks
**Order of work.** Nothing is recorded before the script is locked, and the ending is tested as early as the opening.
1. Jake answers the list below.
2. Grey test, no voice, no art: the roof run, scenes 1 and 2, and scene 15. A stranger plays them. Repair once, or change plan.
3. The director, `stage.ts`, subtitles, skip; the four camera owners behind it.
4. The whole script in text: 13 quests, bosses, side stories. The walkthrough test passes. Read it aloud once. Lock.
5. Five lead voices and the four-note theme, for Jake's ears.
6. Quests 1 to 5 finished with voice, music and effects, as one slice. Judge it on a real iPhone. This is the go or stop point.
7. Quests 6 to 9; then 10 to 13 (fill the Queen's dead tunnel legs with voices); then side stories, town lines, the second voice.

**Needs Jake's yes before building.**
1. Version A, B or C. And, in A, that the player learns their own drifter did a shameful thing.
2. Amos, only a name today, is met and dies. Sam is new, and lives. The opening moves from the stage road to the train.
3. Three drifters to choose from or one fixed; a typed name; two recorded drifter voices.
4. Cutting four side quests, and moving the section crew into the main story.
5. On-screen credits for Fish Audio and MiniMax, and their limits if the game ever earns money.
6. Pronouns for Rosa, Tobias, Odalys and Amos. (The Hanged Judge is also an Amos: rename one, or make it matter.)
7. Someone to listen, twice: the cast, and the finished slice.

**Risks.**
- **The iPhone.** Driftwood's top complaint is crashes on Jake's phone (claimed, R3). Voice, music and crowds all add memory. Do not plan
  on drawing 49 people: show about sixteen, and make the rest voices, windows and lamps.
- **People for sale.** Debt and forced labour need care. Keep the sold a mixed crowd, with names and lines, never scenery.
- **A guilty hero.** Some players will say "I did not do that". The paper was a trick and the toss was not: real, but small.
- **Skippers and still faces.** Say each turn in one line of play too. If moving mouths slip, stage wider.
- **The opening** is the least proved part. If it fails the grey test, start in the river with the train going by overhead.
- **Losing the good lines.** Mark today's best thirty as untouchable, and check them after every rewrite.
