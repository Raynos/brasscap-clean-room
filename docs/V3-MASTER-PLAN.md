# Brasscap Mesa V3: the master plan

Written 22 December 2026 on commit `04010f6`. The live game is V2, so this
builds **V3**. When it was written nothing here was built, except four small
tests made to try the hardest parts. Two hostile reviews of the first draft are
already worked in (`docs/v3/research/opus-plan-review.md`,
`codex-plan-review.md`).

**Reading fast? Sections 1, 2 and 6 are enough.** The rest is for the builders.

**Status: built and closed** (23 December 2026). V3 is on `main`. What it
reached, and what is left for a later version, is in
`docs/v3/build/STATUS.md`; the marks are in `docs/v3/build/judge/twelfth.md`. Jake's answers, which win over anything below:

| Question        | Answer                                            |
|-----------------|---------------------------------------------------|
| Story           | "The Count", in full                              |
| Drifter         | Choose one of three                               |
| Outside kit     | Humanoit first, MakeHuman possible; Fish Audio    |
|                 | voices; MiniMax music. No outside prop models     |
| Spending        | Free or already owned only                        |
| Release         | No row below 7, five rows at 9                    |
| Git             | Commit and push to `main`                         |
| Phone           | No real iPhone. Simulator, and desktop browsers   |
|                 | slowed down. Aim at an iPhone 17 Pro              |
| Testers         | Agents only                                       |
| Open choices    | Never wait. Build more than one version, and put  |
|                 | them on the progress page for Jake to pick        |

So every phone gate below is passed on the simulator and a slowed browser, and
says so. "Strangers", "new players" and "listeners" are fresh agents who have
not seen this plan. Nothing here can prove heat or real iPhone memory.

## 1. The short version

**The game in one breath.** You climb onto a moving train in a dust storm to
free the friend who is working off your debt, and you fail. In the thirteenth
quest you stand on the same roof with everyone the mine ever bought sitting in
the cars, and a silver beast as long as the train coming up beside you.

**What V3 is:**

1. **Polish first, not last.** The known faults are fixed before any new art.
2. **A story worth retelling**, "The Count", with 15 short cutscenes and a
   full voice cast.
3. **A new picture**: carved red rock, a real horizon, people with real faces,
   a real Silver Queen.
4. **Fights with an answer**: foes that react, a parry, a finisher, dead-eye
   that works, and seven bosses that are set pieces.
5. **Western asset packs**, 19 of them, each made for a named place.

**Where we stand.** Brasscap scored **6.82** at its last outside review.
Polish was lowest, at 6.33. The best any room has scored is Driftwood V3's
**7.56**.

**How likely is a 9?** Every row aims at 9, and section 9 says what each one
needs. But Driftwood gained 0.88 in its V3, and the same gain here gives
**7.70**. That is my honest forecast for the first release, and it would be
the best room yet. Eight is a stretch in one round. Nine overall needs nearly
every row at 9, and Driftwood has seven rows there. So the plan is one strong
release, then short rounds on the weakest rows until we get to 9.

**What was tried today** by Astra (GPT-6.3-Astra, run through Codex), in
scratch copies:

| Test         | Good                      | Still wrong               |
|--------------|---------------------------|---------------------------|
| Rock         | Real buttresses and a     | No collision on the new   |
|              | broken skyline; no new    | shelves, floating plants, |
|              | draws on the phone tier   | ribs that repeat          |
| Sheriff Ada  | A believable face from a  | Paler and wider than her  |
|              | painting, in under 20     | painting; never blinked   |
|              | minutes                   | or spoke; far too heavy   |
| Silver Queen | A creature at last, in    | Teeth pass through the    |
|              | one draw plus shadows     | car; not in the fight yet |
| Gun draw     | Hand-set keys look right: | Video gave timing only;   |
|              | hand, holster, clear, aim | its gun grew from a glove |

Look at `docs/v3/art/rock-test/`, `face-test/`, `queen-test/`, `draw-test/`.

## 2. What only Jake can decide

Phase 0 needs only your phone (item 6). Item 4 is needed before the test heads
in phase 1. The look, item 1, waits until you have seen those heads speak.

**1. The look.** Ten paintings compare two looks: `docs/v3/art/README.md`.
A is faceted and rich. B is sculpted, close to a PS5 western.

- **My pick is a blend:** B's people, hands, horses and creatures, standing in
  A's clean-planed world. People are where the two looks really differ, and
  people are what you asked to look like PS5. A world without picture textures
  is what the phone can afford.
- **The case against:** Astra and three Opus reports lean to A. In Nalati a
  smooth rider and horse clashed with a simpler world.
- **So it is tested, not assumed.** We build one head designed for A and one
  for B at the same phone cost, both speak the same line on your iPhone, and
  you choose at the end of phase 1.

**2. The story, "The Count"** (section 5.2). Your drifter did something
shameful, and a deputy you like dies. Two lighter versions are in
`docs/v3/research/story-scenes-voices.md`, section 2.

**3. The drifter.** I recommend choosing one of three painted people at the
start (`docs/v3/art/cast/hero-1.jpg` to `hero-3.jpg`), with two recorded
voices. The cheaper option is one fixed hero. I build one first either way.

**4. Outside material.** `docs/REMASTER.md` allows only a font from outside.
I recommend also allowing the public-domain MakeHuman body as the base for
people, plus voices from Fish Audio and music from MiniMax, which ask for a
credit on screen. No Epic characters. The other option is to stay strict, with
code-made people and no recorded voices.

**5. When to ship.** I recommend: release V3 when no row is below 7, your
iPhone never reloads, and five rows reach 9 (story, bosses, signature, people,
look). Then rounds until 9. The other option is to hold it until 9 overall.

**6. People and phones.** I need your iPhone 17 Pro at the start and at every
gate, one older iPhone if you have it, and five people who have not played.
Someone must also listen to the voices; no program can.

## 3. What the other rooms and the web taught us

| Source       | Score           | The lesson                           |
|--------------|-----------------|--------------------------------------|
| Driftwood    | 6.68 to 7.56    | New bodies and world paid best;      |
|              |                 | story and distinct places earned the |
|              |                 | 9s; it crashed on an iPhone          |
| Cratefall    | 7.14 to 7.02    | A round of look work did not move    |
|              |                 | the graphics score at all            |
| Mossgate     | 7.07 to 6.94    | Named faults were skipped, then      |
|              |                 | found again; polish fell 0.67        |
| Nine Dragon  | 5.0, an early   | The best faces of any room, but work |
|              | city            | lived on test pages, not in a zone   |
| Signal Dunes | 5.94 to 7.10    | A giant built as plates on a spine;  |
|              |                 | far ranges as real meshes            |
| Sky Reach    | 5.8 to 6.82     | Moving set pieces; one table for     |
|              |                 | rock shape and colour                |
| Nalati       | 6.16 to 6.26    | Every front at once moves nothing;   |
|              |                 | the best horse and ride              |
| Pine Hollow  | 5.40 to 6.42    | Air you can see; quiet as a warning  |

**Five rules follow:**

1. **Fix before you paint.**
2. **Prove one, then repeat.** One face, one cliff, one fight, one scene.
3. **The worst thing on screen sets the score.** Judge random play frames.
4. **Done means live**, played by someone who did not build it.
5. **One idea used everywhere earns the 9s.** Ours is the train.

**From the web and X** (`docs/v3/research/graphics-now.md`):

- The best new red rock, mrdoob's *Erosion* and *Sedona Sunset*, wins with
  real shapes and stored bounced light, not a newer renderer.
- Red Dead Redemption 2 places its haze by hand and lights near and far alike.
- One developer's crash logs show an iPhone 13 killing Safari's graphics
  process at about 300 MB.
- I found no outstanding western in the browser. That space is open.
- 49 searches of X (`docs/v3/research/x-sweep.md`) found the best horse walk
  and train scene we have seen, and a head that fits itself to a painting.

## 4. What polish means here

A program counts these in the real game. Where today's number is a fault, the
check must fail on today's build before its fix counts. Numbers are from
`docs/v3/research/how-it-plays.md`. Its scripts, in `docs/v3/checks/`, are
one-off probes: Solid turns them into real tests first.

| Check                                  | Today      | V3      | By |
|----------------------------------------|-----------:|--------:|---:|
| Straight runs that end stopped         | 36 of 64   | 0 of 80 |  1 |
| The same, on the mare                  | not known  | 0 of 80 |  1 |
| Wyrms surfacing by a wall              | 19 to 72%  | 0       |  1 |
| Attacks with under 1 s of warning      | 4 of 268   | 0       |  1 |
| Blows a minute, standing still         | up to 122  | 40      |  1 |
| Hip gun barrels off the aim mark       | 19.7 deg   | under 1 |  1 |
| Thumb buttons at rest / with guns      | 9 / 13     | 4 / 7   |  1 |
| "Talk" mounts the mare instead         | 25 to 62%  | 0       |  1 |
| Killing blow nobody could see coming   | not known  | 0       |  1 |
| Hero and foe both visible, blades      | not known  | 95%     |  1 |
| Near surface over 15% of the frame     | seen       | 0       |  1 |
| Garbage made each frame                | 1.2 MB     | 50 KB   |  1 |
| Reloads in 30 minutes, Jake's iPhone   | not known  | 0       |  1 |
| Memory growth over three tours         | 37 MB in 1 | none    |  1 |
| Rolling speed at the worst view, phone | not known  | 60 fps  |  4 |
| Longest wait in a boss fight           | 28 to 56 s | 6 s     |  3 |
| Queen hidden or blocked, part of a lap | 44 to 50%  | 10%     |  3 |
| Console errors and warnings            | some       | 0       |  1 |

"By" is the phase that must pass it. The 4 of 268 are wyrms only; other attacks
are not yet counted. The Queen's share is from a model of the track, so it is
measured again in a real fight. Visibility is measured from drawn
pictures, every fight on its own, never as an average that hides a death.
Driftwood set the 95% mark, reached 66%, shipped, and every review named it.

**The seven gun buttons:** fire, aim, dodge, two skills, tonic, wheel. At the
edge of a gap, dodge becomes jump. The wheel holds rope, dynamite, horse,
holster and reload. An empty gun reloads itself. The ammo count is not a
button, and any prompt takes the place of an existing button.
**The four at rest:** attack, dodge, wheel, and a prompt when there is one.

## 5. The work

### 5.1 Solid ground

**The 13 fixes in `docs/BORROW-R2.md`.** Checked again today: three fail when
run, four look broken in the code, two look right, four are unproved. Replay
each one first. The causes worth knowing:

- **"Needs a reload" at Rosa and Wen** may be the horse. "Mount" beats "Talk"
  when she stands close; it stalled our test run at Sheriff Larkin. A person
  with a quest always wins, and an offer on screen pauses the world.
- **Unfair wyrms** strike at your exact feet. A clear spot within 4 m was
  there 49 or 50 times in 50. After 8 seconds they also rise with no warning.
- **"Four attackers at once"** is crowding, not the cap. Add a pause between
  blows, one attacker at levels 1 to 3, and no event beside a living camp.
- **Snags** come from a step-round that only knows things under 1.3 m wide.
  Slide along what is off square; vault 0.5 to 1.2 m.

**One camera director.** At least ten pieces of code move the lens today. One
director ranks them: scene, death, talk, boss, fight, ride, play. It judges a
spot by what is drawn, because tents are wider than their collision boxes. If
no spot is good, it fades the thing in the way. The thumb always wins.

**The phone, before anything is added:**

1. Measure on the iPhone from a cold start, with crash logs by cable. The one
   real reading we have, 671,000 triangles at 58 to 60 fps, was on the old
   renderer. Our own limit of 1,075,000 has never been tested on a phone.
2. Trace what makes 1.2 MB of garbage a frame.
3. Upgrade three.js to r188 alone, with pictures before and after. It changes
   the light, so it comes before any look work.
4. Load the mines only when you go down. Survive the browser taking the
   graphics chip away. No compressed (KTX2) textures until a phone proves them.

**The graphics memory budget.** Planned caps, not measurements. The 231 MB is
the renderer's own count on a desktop; the browser adds more on top, so the
real limit comes from the phone session.

| Item                                             |   MB |
|--------------------------------------------------|-----:|
| Today                                            |  231 |
| Signs on one half-size print page                |  -22 |
| Shadow maps, half the memory                     |  -32 |
| Carved rock for the whole zone                   |  +12 |
| Hero                                             |   +7 |
| The one person speaking, face and hair           |  +15 |
| Five named people nearby                         |  +13 |
| Crowd and outlaws, one shared set                |  +11 |
| **V3**                                           |  235 |

**The Main Street triangle budget**, phone, our heaviest view:

| Item                                        |  Triangles |
|---------------------------------------------|-----------:|
| Today                                       |  1,020,000 |
| Far dressing, cut from 365,000 to 150,000   |   -215,000 |
| Carved rock                                 |    +49,000 |
| New people                                  |    +25,000 |
| One speaker's head                          |    +30,000 |
| All packs together (their wish was 254,000) |   +130,000 |
| **V3**                                      |  1,039,000 |

That is a ceiling, not the goal. Our one real phone reading was 671,000, so the
phone tier aims at about **700,000** and packs shrink first. The Queen's
train gets its own table before her fight is built; she costs double when the
shadow redraws, so her far body casts it.

### 5.2 The story: The Count

**Theme: everybody counts.** It is already buried in V2's writing: the
Deacon's ledger, his bell, Sato's eleven brass tags, a dollar a day.

You owed forty dollars. You and Sam tossed a coin for who would work it off at
the mine. You lost, and said you had won. A year later you come back with five
dollars. Sam stokes the mine's train, in chains, and sounds the whistle the
way you two used to: **long, short, short, long**.

- **Quest 1:** you board the train to free Sam, and are thrown off.
- **Quest 4:** Amos Clay, the first deputy to be kind to you, is shot over one
  dollar. You win the duel. The county pays you forty.
- **Quest 5:** the forty buys nothing. The paper you signed was a sale, and
  the seller's name in the ledger is yours.
- **Quest 8:** you take the train. The chain in the cab is empty. Your first
  try got Sam sent below.
- **Quest 10:** you tell Wen the truth about the coin.
- **Quest 12:** you tell Sam, who knew all along. Crowe, buried nineteen days
  in the first shaft and never counted, wakes the thing that kept him company.
- **Quest 13:** everyone he bought rides home. The train has never stopped at
  the Halt for anyone. It stops. All 61 names roll past, and Ada calls a few
  aloud. The last is yours. One tap: "Here."

**The knock.** Astra's plan found the missing half. Miners knock on iron to
ask if anyone is alive: the same pattern, as gaps between blows. The Queen
feels struck iron, not a steam whistle. So the pattern is the whistle, the
knock in the walls, the tune, and in the last fight the way you call her to
the side you choose, away from the people.

**Plot repairs, all on paper before anything is built:**

| Hole found by the review       | Repair                                 |
|--------------------------------|----------------------------------------|
| Sam is sent below in quest 1,  | On the rim in quest 2 the whistle      |
| so who blows the notes later?  | blows plain. The player may notice     |
| The lift to town and the Halt  | Sato pays the winding man for one      |
| let you skip quest 6           | haul; next day it is locked. The       |
|                                | Halt cannot be found before quest 6    |
| Everyone flees the Queen, then | Quest 13 drops from level 20 to 17 and |
| waits four levels              | starts as 12 ends; hunts move after it |
| Cars full of people torn away  | Only the caboose and rear flatcar go,  |
|                                | emptied first, and they leave the line |
| The bell stops, or it falls?   | It falls into the Cistern in the       |
|                                | fight; the scene is the silence after  |
| A skipped name means nothing   | The book already has a name in it,     |
| in the ledger                  | which you may change                   |
| Old saves know no Sam          | Continue shows a one-page story so far |
| Two people called Amos         | The Hanged Judge loses the first name  |

**What stays:** the world, the 17 people, the dry jokes, the duel, Wen's
spectacles, and the best thirty lines word for word. Four "kill some and come
back" side quests go. That is not free: The Hollis Place needs one of them to
open, and the levels fall short. So the quest links and pay are rebuilt, saves
are moved over by a tested rule. `pacing.test.ts` changes with it: level 17 on
reaching quest 13, and level 20 only after the hunts.

**Every quest gets one high point you play.** Today 36 of 67 steps are "go
there", "talk" or "kill a number".

| Quest              | The high point                                |
|--------------------|-----------------------------------------------|
| 1 End of the Line  | Run the train roof in a storm, and lose       |
| 2 A Dollar a Day   | A shooting bet with Amos, then real rustlers  |
| 3 The Lazy K       | The bridge under fire; the first horse chase  |
| 4 Sundown          | Amos falls; the duel at once, no walk between |
| 5 The Brass Bell   | Shoot the bell down; read the ledger          |
| 6 The Long Drop    | Down into daylight; hide from a wyrm that     |
|                    | hunts by sound                                |
| 7 Rope and Iron    | Rope a rider out of the saddle                |
| 8 The Gauntlet     | The same roofs, and now you win               |
| 9 Hanging Houses   | Drop the ledges behind you; free Wen          |
| 10 Going Down      | The cage stops halfway and the lamp goes out  |
| 11 Ore and Thunder | Ride the cart down as the water falls         |
| 12 Mother Lode     | Crowe, Sam, then run with everyone            |
| 13 Silver Queen    | The roof again, with every seat full          |

### 5.3 The first ten minutes

Today no quest puts you on the train before quest 8, at level 11. V3 starts
there.

| Time | Beat                                                      |
|------|-----------------------------------------------------------|
| 0:00 | Pick a drifter. Black. Four notes on a whistle            |
| 0:05 | You are on the caboose ladder; push up to climb           |
| 0:12 | Roofs in a storm: a jump, a punch, "DOWN!", a tunnel      |
| 1:10 | A chained hand on the whistle cord                        |
| 1:20 | Boiler Bess throws you off. River. Title                  |
| 2:20 | The lift rises out of the storm into sunset and the town  |
| 3:00 | Amos: coffee, a dry coat, the coin, a book with your name |
| 3:50 | Dandy Jim shoots your hat off                             |
| 5:20 | Your first revolver                                       |
| 7:00 | The bet with Amos, then rustlers at the fence             |
| 9:40 | The rim. Far below, the train. It whistles plain          |

If you fall early, a ledge catches you until you have seen the hand. This
is the least proven idea here. It is built first in grey blocks with a
throwaway camera, and strangers play it. If it fails twice, the game opens in
the river with the train passing overhead and the hand at its window.

### 5.4 Cutscenes, voices, music

**15 scenes, about three minutes in all**, each written shot by shot with its
phone framing. Scenes are for action, reveals and the world; talk stays talk.
Hold to skip, subtitles always, never replayed after a death. A scene a
stranger cannot follow gets one repair, then it is cut. Protect six: thrown
off the train, "it's only a dollar", the bell, the empty chain, she wakes, the
count. In the count the names roll on screen and a few are spoken; 61 replies
do not fit in 16 seconds.

**Engine:** port Driftwood's scene director (`src/game/shots/`) and rewrite
its stage for our train. It sits on the camera director.

**Voices:** about 9,900 words, from 5,540 today, plus 850 for the second
drifter voice: roughly 72 minutes. VoxCPM2 designs each voice; Fish Audio
Drama 3 acts the lines. Order: mouths move to scratch sound, then the script
is locked after a timed read, then you choose the leads from three each, then
the takes. A listener must name the speaker and the warning over train noise
on a phone. Today no face in the game can move its mouth.

**Music:** 12 recorded tracks from MiniMax Music 3, looped and layered. The
code-made score keeps the duel, the wheels and the four notes, which must
follow the player exactly.

**Sound:** the train first, then guns with a canyon echo, the Queen, the bell,
hooves by ground. The storm has a full sound bed in the code that nothing seems
to switch on. The birds stop *before* an ambush.

### 5.5 The world: rock, horizon, light, air

**Rock.** The "flagstones" every reviewer named are drawn by our own shader
(`blockOf` in `src/base/mat.ts`).

1. Take the painted blocks off **as the carving goes on**. Bare, the wall
   looked airbrushed.
2. Carve the big shapes in `src/world/density.ts`: buttresses and alcoves 8 to
   12 m deep, terraces, a broken cap against the sky, a slope of rubble.
3. One table of rock beds drives shape and colour, so a white band sits on a
   real ledge.
4. Give the new shelves collision, move the plants, and ride every one.
5. Do **not** use the ledge formula in `docs/REMASTER.md`, item 1. Measured on
   one wall, it halved the relief. Rows of stuck-on slabs failed too.

**Horizon.** Four ranks of real mesas, each paler, seen through gaps, over a
plain with washes, scrub and tracks. They replace boxes painted on the sky.

**Light.** The sun never moves, so bake it: warm light bounced from rock into
shade, stored on the mesh, and as light points in the air so people, the mare
and the beasts catch the same glow. Calm the orange paint.

**Air.** Haze placed by hand, with shadow in it; shafts at mine mouths and
saloon windows; dust from hooves and wheels. The storm gets depth, grit round
the lens and shapes at 15 m, in place of one flat orange.

**Ground.** Ruts, hoof prints, pebbles, plants grouped by water and shelter.
Never 40 m of road with nothing to see.

**Two more hours**, if memory allows: dusk after quest 8, lamplight after
quest 12, changed by the story and not a clock. First on the cut list.

### 5.6 People

**The foundry women: take the eyes, not the models.** Eight women and three
men were rendered for this plan. Their eyes are very good. Up close the faces
read as dolls and the hair as slabs, and each costs 129,000 to 313,000
triangles in 61 or more parts. Several are modelled on characters from other
games. **Humanoit** is similar: the lovely faces in its editor are Epic's data
under Epic's terms. Its free parts smooth skin and shape hair. Both the
foundry's eyes and Humanoit's tools get one fair try on our first head, and
are kept only if they win.

**The method** is Nine Dragon's, tried on Ada today:

1. A painted sheet of an invented person: front, three-quarter, side.
2. The public-domain MakeHuman head, moved until it matches the sheet.
3. The paint projected on; hair as cards.
4. Three sizes on one shared skeleton, with jaw, lips, lids and brows.

| Body             | Phone triangles | Seen                         |
|------------------|----------------:|------------------------------|
| Speaker's head   |          30,000 | One at a time, in close talk |
| Hero             |          15,000 | Always                       |
| Named person     |          10,000 | Within 14 m                  |
| Crowd and outlaw |           3,000 | Everywhere else              |

These are targets. Ada's test head has 75,218, and 50,900 of that is hair and
lashes, so hair comes down first.

**Making them different** is what Nalati missed: there, everyone shared one
head. Each of the 17 gets their own skull, age, posture, hands and hat, known
from the outline at 30 m. All of them are painted, with Sam, Amos, the bosses
and three drifters (`docs/v3/art/cast/`). Six places are in `art/places/`.

### 5.7 Motion

- **The draw.** Today a revolver appears where the maul was. Drawing also
  switches to first person, so the first-person draw comes first; the body's
  draw is for duels, scenes and foes. Test A in `docs/v3/art/draw-test/` is
  the pattern.
- **Full-body hits** by side and strength, four falls, a get-up. Today there
  are two hit clips.
- **Weight** comes from hips, planted feet and timing. Every strike lands
  within 15 cm of its target at the moment of the hit.
- **Work.** Ten jobs in town with real tools.

**Jake's video idea was tested on the draw.** The local model gave a usable
take after about five minutes, and tracing it by hand worked. Hand-set keys
looked better and took less time, because a video cannot show how a hand meets
a grip. So: hand keys for anything touching a gun, a horse or a rail; video,
or better a friend filmed on a phone, as the reference for walks, idles and
work. A walk is the next fair test. Every outside clip needs its licence read.

### 5.8 The mare

Fix the ride before the mesh. She stops dead at walls; Nalati's horse turns
along them and leans round trunks. Then: whistle and mount in under 4 s, a low
camera that comes in at speed, a foot in the stirrup, dust from the hooves
that land, and she walks away when a fight starts. Then one owner rebuilds her
with real shoulders, planted feet, four true gaits, neck low and rider
crouched at the gallop. Her painting is `docs/v3/art/cast/mare.jpg`.

### 5.9 Fighting

The timing is already close to a good action game. What is missing is the
foe's *answer*. In the order a player feels it:

1. Every hit moves the whole body, and gun hits stop time for an instant.
2. **Stagger you can build**, then a finisher.
3. **Perfect dodge**: the foes slow, your next hit staggers.
4. **Parry** on a white glint; red means get out of the way.
5. **Hold for a heavy blow.** Presses during a roll are kept.
6. **Every card tells the truth.** Dead-eye promises four seconds and six
   marks; the code gives 1.2 seconds and none. Bleed, armour break, poise
   break, stun, the Spike Driver's armour piercing and hogtie do nothing.
7. **The lariat as a weapon**: off ledges, into kegs, take a shield.
8. **Guns**: real hands, barrels on the mark, round-by-round reload, recoil
   you control.

**Beasts.** Coyotes, wyrms, bats and crawlers each get a new body, a crouch
before the leap and their own death. Rares differ in shape, not only colour.

### 5.10 Bosses and the train

| Boss         | The set piece                                      |
|--------------|----------------------------------------------------|
| Lariat Lou   | A rope duel at the gallop along the rim            |
| The Deacon   | Shoot down his bell; the fight ends in the Cistern |
| Boiler Bess  | Car by car; you reach her at the engine            |
| Ma Hobb      | Her still blows in stages and takes the ground     |
| Crowe        | His armour comes off plate by plate                |
| Old Thunder  | Rope him, ride him, steer him into the rocks       |
| Silver Queen | Below                                              |

Each lasts 2 to 4 minutes, has two real phases, and four of five new players
win by the third try. Today Bess cannot be hurt until six guards die; reaching
the engine opens her instead, so guards lost with a car cannot block her.

**Stealing the train.** The boarding marker stands 41.8 m from the nearest
rail. Move it to a tested run beside the slowdown, so you gallop alongside,
choose your car and jump. Sato's promised rope can be thrown from the saddle.

**The Silver Queen.** Today a tunnel hides her for almost half of each lap,
and she has two moves. V3:

- **Her new body**: head, jaw, lids, and plates that break off and show her
  health. A bite dents the car, and the car shakes.
- **In the tunnel she is with you**: an eye in the lamplight, coils over the
  roof, a tail to duck, the empty caboose torn away.
- **Six moves**, each with a full second of warning.
- **The knock.** Strike the brass plate on one side and she comes to it. Her
  bite lodges in a beam; hit the tooth.
- **Three laps**: the flats, the empty flatcar lost, the trestle. The script
  brings the trestle, not a wait.
- She rises while the train is moving. It stops only once, at home.
- You land the last shot. The camera never takes it from you.

One attack in the bending tunnel is built and played before the other five.

### 5.11 The asset packs

Nine Dragon's art branch holds 6,342 GLB models in 1,724 packs. About 6% of
the packs reached a page of the game, because most were made without a place
to go. Its importer, though, brought in 91 props in about 90 minutes. **We
copy the importer and the hand placement, and make fewer, better things.** The
list with sizes and pass marks is in `docs/v3/research/asset-packs.md`. Its
254,000 triangles for Main Street are cut to 130,000 by section 5.1.

| Step | Packs                                                      |
|-----:|------------------------------------------------------------|
|    A | The importer; one shared page for signs and posters; crate,|
|      | wagon and revolver as proof                                |
|    B | Rock kit; far land; guns and hands; hats and garments;     |
|      | Main Street and shop rooms; saloon; lamps and signs; paper |
|    C | Plants and ground; livery and tack; wagons; food and       |
|      | clutter; train; mine and lift; silver and crystal          |
|    D | Tin Hand camps; ranch; Perdition; mission and graves       |

- Work goes on an `art` branch, one folder a pack. A piece enters the game the
  day it passes. Two failed rounds and it is dropped.
- Each pack starts with one hero piece, judged in its real place at 2 m and
  15 m. A pack passes as a set, in its named job, not by one good prop.
- No picture textures per prop; paint, shape and shader grain, as today.
- Six shops open their doors, and only rooms a job uses.

### 5.12 A zone that remembers

- **The railway changes the land.** Each signal, station or gang cleared puts
  back lamps, smoke, flags and people, on the map and in the save.
- **People keep hours by the train.** Two sets of forty town lines, none twice
  in ten minutes. The town retells your deeds wrong the next day. Two other
  riders use the roads and help in events without taking your reward.
- **A fight you choose:** a silver payroll run on the train every ten minutes,
  at three strengths.
- **Money keeps its use:** gun parts you see and feel, and one late goal, your
  own railway car, fitted out in five stages that everyone sees go by.
- **Five small stories.** Two are worth naming: two lookouts on opposite
  rims, one an outlaw, who play draughts by flashing mirrors; and a wild grey
  horse you can tame or let go, who then runs beside the train at the end.
- **Finds** begin with a rumour and sit near the story's path.

### 5.13 Screens

- **A marker that is true.** It ends at something you can see, shows up and
  down, and is tested by a bot that walks only where it points.
- **Both maps** show height layers, doors, the train moving, and where you
  have been. The zone map is drawn by hand.
- **Bag and shop:** compare at a glance, no lost taps, the daily job first on
  the board. The character page shows your real rider and mare, live.
- **Desktop** gets its own bar that hides when idle, effects shown on you and
  your foe, and a talk window sized for a desk.
- **Loading** shows the real world arriving, with an honest bar.

## 6. The phases

A phase ends when its gate passes, not when a clock does. For scale, Driftwood
V3 took 11 h 40 min on the clock and about 83 lane-hours, then crashed on the
phone. This plan is larger.

### Phase 0: the truth

Phone session one. Replay the 13 fixes. Build the checks. Upgrade three.js.
Repair the story on paper. Grey test of the opening and of the ending.

**Gate:** real phone limits written into section 5.1, and strangers can follow
the grey opening and ending.

### Phase 1: solid, and the whole road in grey

All of 5.1, the ride, the phone screen, fair fights. Beside it, **all 13
quests playable from end to end with today's art**, levels and saves working.
The script for quests 1 to 5 is locked. Two heads, A and B, speak on the
iPhone; those heads are the only new art allowed.

**Gate:** every check marked 1 is green; 30 minutes on the iPhone without a
reload; five new players get through quest 5 with no help; one person finishes
all 13 on a phone. **Jake chooses the look.**

### Phase 2: one perfect piece

**Quests 1 to 5 finished**: the opening, Main Street, Ada, Amos, the first
hero, one carved cliff, the mare, the duel, the bell, with voices, music and
scenes, pack step A and the pieces of step B it needs. Beside it, one Queen
attack in the tunnel.

**Gate:** one unbroken minute of play, walking, talking, turning, drawing,
hitting and riding from sun into shade, is judged beside footage of a shipped
PS5 western. Two outside reviewers give no row it shows less than 8. Jake
plays it on the iPhone and wants the rest. **This is the point to stop or
change course.**

### Phase 3: the zone

The other eight quests, all people, bosses and packs. The cut list is fixed at
**halfway**, when two outside reviewers, a reviewer who only reads code, and a
full run on the phone have reported. Weak rows are worked before new content.

**Gate:** the whole story played by hand on desktop and phone with no debug
moves; every check marked 3 green; every boss within its time; nobody's daily
log shows a dull ten minutes.

### Phase 4: freeze

Only fixes. Every approach walked in reverse, every place turned round in at
2 m, every scene skipped and interrupted.

**Gate:** all of section 4 green on the exact build that ships, 60 fps at the
worst views, and two 45-minute runs on a warm iPhone.

### Phase 5: judge, ship, go again

Two blind reviewers score the 56 rows with random clips and phone recordings.
Ship by the rule Jake chose in section 2. Then take the five lowest rows and
go again, until 9.

## 7. Who does what

At most **five lanes at once**. Driftwood planned four, ran about ten, and
lost work to collisions. The lead merges and owns `main`.

| Lane     | Owns                                                |
|----------|-----------------------------------------------------|
| Solid    | Camera, movement, snags, screens, phone, memory,    |
|          | every check. Can block any merge                    |
| World    | Rock, horizon, light, air, ground, importer, and    |
|          | every pack not named below                          |
| People   | Heroes, townspeople, outlaws, faces, clips, and the |
|          | hats and garments pack                              |
| Beasts   | Combat, bosses, mare, creatures, the Queen, and the |
|          | guns and hands pack                                 |
| Story    | Quests, scenes, script, voices, music, town life,   |
|          | money, saves                                        |

- **Opus 5.6 for every lane**, extra-high effort for the camera, the bake and
  the Queen. No Fable.
- **Astra, through Codex and `hc`**, for concept paintings, blind judging and
  hard proofs. Only 3% of its weekly limit was left when this was written.
- Each lane has its own worktree, small tested commits and a handover file.
- The maker never passes their own work. Three tries on a look, then drop it.
- Run `npm run bake` before trusting the tests; some pass silently without it.
- Someone plays the build each day and writes down the second it got dull.
  That line decides what is built next.

## 8. How the look is judged

1. Each target painting gets a fixed camera and five named things to match.
2. Fresh judges see pictures only, never code: V2, V3, real photographs of
   red rock, and one known-bad frame, shuffled. Every vote is kept and shown.
3. Each round names one biggest gap. No detail score to chase: one of those is
   how the flagstones got in.
4. Phone size and desktop, moving as well as still.

## 9. The 56 rows

R2 is the last outside score. U4 and P6 were never scored: they need a phone.

| Row                    | R2 | What earns the 9                      |
|------------------------|---:|---------------------------------------|
| G1 Look and feel       |  7 | People and world clearly one picture  |
| G2 Detail              |  7 | Any road or room holds at 2 m         |
| G3 Light               |  8 | Bounced light in shade, real lamps    |
| G4 Composition         |  6 | Lens never lost; framed arrivals      |
| G5 Biomes distinct     |  8 | Own ground, plants and air each       |
| G6 Effects             |  6 | Dust, splinters, a storm with depth   |
| W1 First five minutes  |  7 | The roof, the fall, the lift, the hat |
| W2 Zone depth          |  8 | Every place worth a detour            |
| W3 Quests              |  8 | The Count; a high point in each       |
| W4 Enemies             |  8 | New beasts; tells read in outline     |
| W5 Bosses              |  7 | Seven set pieces, no wait over 6 s    |
| W6 Combat activities   |  7 | The payroll run, three strengths      |
| W7 Other activities    |  8 | The mirrors, the bet, the wild grey   |
| W8 Exploring pays      |  7 | Rumours; each find a small story      |
| W9 Density and flow    |  7 | Something new every 40 s              |
| W10 Built well         |  6 | No snags; a marker that is true       |
| W11 Happenings         |  8 | Seen coming, answered, remembered     |
| W12 Signature          |  8 | The train in every quest and tune     |
| M1 Feels alive         |  6 | Ten jobs, two riders, no repeats      |
| M2 Levels              |  7 | No gate without a job that opens it   |
| M3 A hub               |  8 | Six open doors on Main Street         |
| M4 Systems             |  8 | Every card does what it says          |
| M5 Loot, economy       |  6 | Gun parts you feel; your own car      |
| M6 Core loop           |  7 | No dead minute in the daily log       |
| M7 Combat fun and fair |  6 | Reactions, parry; you know why        |
| M8 Movement, mounts    |  7 | Along walls, over fences, saddle fire |
| M9 Camera controls     |  7 | One director; the thumb wins          |
| M10 Audio              |  7 | Full cast, 12 tracks, heard by people |
| M11 World and return   |  6 | The railway changes the land for good |
| M12 Verdict            |  7 | A stranger retells the story          |
| A1 Hero model          |  7 | The painted drifter, in play          |
| A2 Hero motion         |  6 | The draw, starts, stops, weight       |
| A3 Combat animation    |  7 | Contact within 15 cm; finishers       |
| A4 Enemy models        |  7 | Four outlaws, four beasts, the Queen  |
| A5 Enemy animation     |  7 | Hits by side and strength; four falls |
| A6 NPC models          |  7 | 17 people known from a shadow         |
| A7 NPC animation       |  6 | Work with tools; faces that speak     |
| A8 Mounts, creatures   |  6 | The mare, planted at every gait       |
| U1 Title               |  8 | Drifters on a siding, over the world  |
| U2 Loading             |  6 | Belongs to the world, and is honest   |
| U3 HUD minimal         |  5 | Four at rest, seven in a fight        |
| U4 HUD on the phone    |  ? | The same, on a real iPhone            |
| U5 HUD on desktop      |  6 | Its own bar and effects               |
| U6 Minimap             |  7 | Heights, doors, the train             |
| U7 Zone map            |  7 | Hand-drawn, layered, remembers you    |
| U8 Character and bag   |  7 | The real rider and mare, live         |
| U9 Quest HUD           |  7 | One next step, somewhere visible      |
| U10 Chat and shop      |  7 | Compare at a glance; no lost taps     |
| U11 Hints              |  7 | Each once, only when needed           |
| P1 No placeholder      |  7 | No box, blank side or painted room    |
| P2 No slop             |  6 | No overlaps, no false words           |
| P3 Every square metre  |  6 | Turn right round anywhere at 2 m      |
| P4 Physics             |  5 | Runs, rides, wyrms pass section 4     |
| P5 Stability           |  7 | 45 minutes, twice, warm phone         |
| P6 Frame rate          |  ? | 60 fps at the worst view              |
| P7 Really done         |  7 | One unedited run on the release build |

The review rules cap U7 at 8. Driftwood's cap was lifted; ours needs Jake's
word. When something in section 11 is cut, its rows are looked at again.

## 10. The biggest risks

| Risk                               | What we do                        |
|------------------------------------|-----------------------------------|
| It crashes on the iPhone           | Phone at every gate; memory is    |
|                                    | paid for before it is spent       |
| People and world do not match      | Two heads on a phone in phase 1   |
| Look work eats the round           | Solid first; three tries only     |
| The new opening confuses           | Grey test; river opening instead  |
| Voices on still faces look worse   | Mouths before any recording       |
| Too much: 13 quests, 19 packs      | The cut list, fixed at halfway    |
| Lanes undo each other              | Five at most; one owner a file    |
| A bot passes what a person cannot  | Real buttons, mare and foes near, |
|                                    | and a person plays too            |
| "People for sale" is mishandled    | Names, lines and lives for all;   |
|                                    | never scenery                     |

## 11. What is not in V3

No new map or region, no day clock, no new weapon class, no extra dungeon, no
real multiplayer, no live global lighting, no virtual geometry.

**If we must cut, in this order:** the two extra hours, small stories 4 and 5,
the second and third drifter, step D packs beyond their hero pieces, shop
rooms past the first three. **Never cut:** the phone work, the lens, the
opening, Ada, the Queen, the count.

## 12. The first day

1. Jake: look at the pictures, answer items 2 to 6 of section 2, reset Codex.
2. Phone session one, and the garbage trace.
3. Three small fixes you will feel at once: the mare stops stealing talks,
   barrels meet the mark, wyrms rise in the clear.
4. The three.js upgrade, alone.
5. Grey blocks for the roof run.

## 13. The evidence

In `docs/v3/research/`. Each file says what was seen and what was not.

| File                           | What it holds                     |
|--------------------------------|-----------------------------------|
| `how-it-plays.md`              | The game audited and measured     |
| `story-scenes-voices.md`       | Story, 15 scenes, cast, music     |
| `asset-packs.md`               | 19 packs and the pipeline         |
| `people-foundry-and-motion.md` | Foundry, Humanoit, the video idea |
| `graphics-now.md`              | The web, December 2026            |
| `x-sweep.md`                   | X: 49 searches, the best posts    |
| `codex-independent-plan.md`    | Astra's own V3 plan, "Two knocks" |
| `driftwood-v3.md`              | How the best room was made        |
| `nine-dragon.md`               | Faces, judging, what went wrong   |
| `cratefall-mossgate.md`        | Why two V3s scored lower          |
| `signal-dunes-sky-reach.md`    | Rock, far land, the giant         |
| `nalati-pine-hollow.md`        | The horse, air and fear           |
| `opus-plan-review.md`          | 28 faults found in the first draft|
| `codex-plan-review.md`         | 14 more, from Astra               |

Pictures are in `docs/v3/art/`: ten look paintings, 29 cast sheets, six places
and four tests with their patches. Where this plan and a research file disagree,
this plan is newer.

**Not checked by anyone yet:** a real iPhone; any sound; a speaking face; a
head designed for look A; the new Queen in the real fight; carved rock you can
stand on; the two budgets in section 5.1, which are sums, not measurements.
