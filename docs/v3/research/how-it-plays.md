# How Brasscap Mesa plays today, and what V3 must change

Audit of commit `04010f6`, 2026-12-22. Nothing in the game was changed.
Each claim is marked **[ran]** (I measured it with the real code) or **[read]** (I read it in the code and did not see
it happen). Advice and comparisons with other games are my judgement. Paths are under `src/` unless they start with
`docs/` or `tools/`.
The reviewers saw today's camera: its last change (`8580854`) is older than the review. After the review only walkers
and burrowers in rock, saves and Unstuck changed. `NEXT.md` says none of round 3's 27 faults are fixed.

## 0. What I ran
| check | how | result |
|---|---|---|
| wyrm surfacing | real foe and brain, 4 places | 19-72% by a solid |
| straight runs | real drifter, 64 runs of 7 s | 36 end stopped |
| attacker cap | real foe system, 16 runs of 60 s | never above 2 |
| Queen's lap | real track and train speeds | 50% shut (side +1) |
| gun barrels | real models and poses | 19.7 deg off aim |
| camera in camps | real camera, 4,800 frames | lens 0.01 m from a wall |
| talk against mare | real prompt picker, and live | she wins 25% at 1.8 m |
| HUD lists | live, 3 screens, 7 states | 9-14 thumb buttons |
| memory | live, after a forced clean-up | 232 MB, not 1 GB |
| story bot | live, mq01 to mq06 | see item 4 |

"Live" is a headless desktop browser with `?touch`, on the dev server. It is not a phone. No frame time was judged.

## 1. The 13 fix-first items
| # | item | state |
|--:|---|---|
| 1 | Deacon hittable from the nave floor | unclear |
| 2 | wyrms surface clear of walls | **still broken** [ran] |
| 3 | never a third attacker | **holds** in my cases [ran] |
| 4 | Rosa and Wen need no reload | unproved; one real cause found |
| 5 | prompt clear of reload | **still broken** portrait [ran] |
| 6 | sell steppers, taps mid-slide | unclear |
| 7 | talk close-ups for all 17 | still broken by the code [read] |
| 8 | board opens on its daily | **still broken** [read] |
| 9 | first hunt marks a living pack | not checked |
| 10 | barrels meet the aim mark | **still broken** [ran] |
| 11 | touch hints never name keys | coach and prompt fixed [read] |
| 12 | forecourt rail, level signs | no rail found; signs unchecked |
| 13 | Perdition's console clean | warning still in code [read] |

**1. Deacon.** He spawns at y 336.1, on the nave's own floor level (`game/data/dungeon-spawns.ts:35`), behind an altar
1.4 m high (`world/places/mission-top.ts:379-383`). He holds at 9 to 18 m in a room 16 m long (`mission-top.ts:24`),
so the altar, pews and pillars are the suspects. Smallest fix: keep him in front of the altar, and let him move when
he has had no clear line to the drifter for 2 s. Test: a bot in the nave needs a clear shot at least 60% of the time.

**2. Wyrms.** The strike point is the drifter's exact feet when the attack starts (`game/mobs/mob.ts:361`); nothing
asks what stands there. Out of 67 surfacings a place, a solid stood within 2 m in 48 at Perdition (72%), 33 at the
bench wyrm camp (49%), 14 on the flat below (21%) and 13 at the Halt (19%) [ran]. The ring gave its full 1.00 s,
except in 4 of 268: after 8 s under the ground the wyrm comes up where it is with no ring
(`game/mobs/brains.ts:817-820`). Fix: choose the nearest point within 4 m that has 2 m clear and open sky, ring it for
1 s, and never surface without a ring. Such a point exists from 49 or 50 of 50 standing spots at every place tried
[ran].

**3. Attacker cap.** Two slots are shared by every roused foe in the zone (`game/mobs/slots-logic.ts:13`,
`game/mobs/mobs.ts:784-816`). A camp beside an event, 3 to 7 roused: never above 2 slots, never 3 blows inside 1 s
[ran]. Still, a drifter who stood still took 122 blows in 60 s from four foes, and 37 to 48 when circling [ran]. What
reviewers called "four at once" is more likely crowding and rate than the cap. An event also picks its site without
asking if a camp is near (`game/extras/logic.ts:160-171`). Fix: keep the cap; add a shared pause of about 0.7 s
between blows, and refuse event sites within 45 m of a living camp.

**4. Rosa's hand-in and Wen's offer.** I did not reproduce the stall at either person: my story run was stopped at
mq06. It did hit the same kind of stall at Sheriff Larkin (mq05): **the interact button chose the mare** [ran].
"Mount" has reach 2.8 m and a bonus of 0.25 (`game/horse.ts:188-195`); people have reach 3 and no bonus
(`game/rpg/rpg.ts:200-208`); the lower score wins (`game/rpg/logic.ts:281`).

| you stand from the speaker | mare within 1.5 m | within 2.8 m |
|---|--:|--:|
| 1.4 m | 40% | 12% |
| 1.8 m | 62% | 25% |
| 2.4 m | 87% | 50% |

(How often the button mounts her instead of talking [ran].) With the mare 6 m away the same talk worked at once. That
fits "fixed by a reload", and a rider who steps down beside Rosa meets it. Two more causes are in the code: one blow
or a new fight closes the talk before Collect or Accept (`game/rpg/logic.ts:479-481`), and Rosa's camp has foes 21 to
29 m off; and Wen's quest needs level 15 while the one before needs 13 (`game/data/quests.ts:414-483`), with only
small talk in between. Fix: a person with a quest marker always beats the mare; a hand-in or offer on screen pauses
the world; Wen says the level needed. Also, the bot's cliff lift did not arrive in 63 s after the lever was pulled
(mq06) [ran, cause unknown].

**5. Prompt.** Portrait, guns out: the prompt lies under reload by 44 x 38 px, and by a person under the second skill
by 19 x 44 px [ran]. It sits 206 px up (`ui/hud.css:959-963`), where reload is (`ui/hud.css:286-298`), and buttons are
drawn over it (`ui/hud.ts:211-226`). Landscape had no overlap [ran]. Fix: while a prompt is up it takes the attack
button's place.

**6. Shop.** Not reproduced. The likely cause: any gain, sale or coin marks the panel dirty and the next frame
rewrites its whole HTML (`ui/panels.ts:549`, `:651`, `:1268`), so a button can vanish between finger down and up, and
taps are read on `click` only (`:543`). The sheet slides for 0.22 s (`ui/panels.css:688-725`). Fix: act on finger down
for steppers, and never rewrite the panel while a finger is on it.

**7. Talk close-ups.** The shot is skipped if the two are under 0.6 m or over 6 m apart, 1.5 m apart in height, or
without a clear line (`game/rpg/rpg.ts:447-530`). Nothing moves two bodies that stand inside each other. Fix: step the
drifter to a marked spot 1.6 m in front of the speaker, and give Wen's cage its own camera spot.

**8. Board.** The first line is still "Nothing new on the board" (`game/rpg/logic.ts:73`), and today's posters are
added after it, a paid one too (`game/rpg/daily.ts:116-131`). Fix: dailies first; say "nothing new" only when there
are none.

**10. Barrels.** At the hip both revolvers point 19.7 deg away from the aim mark: 10 m out, 3 m across to the other
side and 1.7 m high, on every screen [ran]. Aimed it is 6.0 deg; long guns are 3.6 to 4.2 deg off. The poses are fixed
numbers (`game/combat.ts:99-104`) and portrait moves the gun but not its angle (`:245-249`). Fix: solve each gun's
angle to the mark at 10 m.

**11, 12, 13.** The coach has a touch and a key wording for each lesson (`game/coach.ts:39-101`), and the prompt shows an icon
on touch (`ui/hud.ts:360`). Quest and activity text was not searched. A search
for rails found a rim rail only at Perdition (`world/places/perdition.ts:1737`), none at the mission forecourt, where
reviewers fell 34 m. The console warning is `world/places/perdition.ts:77`; I read no live console there.

## 2. Camera
**How it works [read].** One rig for third and first person (`game/camera.ts:213-436`). A 4.3 m arm (`:69`) is swept
from the chest with a 0.24 m ball (`:32`). When shut in, it lifts over the hat, changes shoulder, or turns the
player's own view (`:283-304`). People and plants near the lens fade (`game/bodies.ts`, `game/lens.ts`).

**Why tents fill the frame.** The arm promises only that a ball does not touch a *collider*. Two gaps:
- The collider is a plain box and the drawn tent is bigger. The A tent is 1.55 m wide each side and 1.95 m high
  (`world/places/camps.ts:117-118`); its box is 1.2 m and 1.6 m (`camps.ts:869`). The lens and the hero can pass
  through the canvas that sticks out.
- Nothing measures how much of the picture a near surface takes.

[ran] The real camera behind the real drifter, 16 straight runs through each of six places: a surface came nearer than
0.3 m in 0 to 3% of frames (nearest 0.01 m), took over a third of the picture in 0 to 5%, and once filled all of it.
Main Street was worst, not the camps. The drifter was hidden from the lens in 0 to 4%. That is several bad moments a minute.

**Why foes hide behind the hero [read].** The camera does swing aside for a fight (`game/camera-logic.ts:130-159`),
but:
- only on foot with a blade out (`game/fightcam.ts:62`), never for a boss or a wyrm (`:83`);
- it frames the nearest foe, not the one the blade will hit (`game/combat.ts:531-545`);
- 35 deg of swing with a foe 2 m off puts about 11 deg between the two, and the hero is about 8 deg wide: still an
  overlap. In portrait it is worse, since the shoulder offset is 0.2 m and not 0.42 (`camera.ts:259`).
- My own fight frame on the phone showed exactly this [ran].

**Why it cannot be fixed piece by piece.** At least ten owners write the same camera: fight camera, combat, horse,
Queen, train, carts, handcar, talk, duels and travel. Five keep a private "boom before me" (`carts.ts:75`,
`handcar.ts:91`, `horse.ts:135`, `queen.ts:54`, `train.ts:108`), so two that overlap can restore the wrong one. At
least four write the player's yaw directly (`duels.ts:414`, `rpg/rpg.ts:559`, `horse.ts:476-487`, `camera.ts:297`).

**The design: one director.** Owners send a request; only the director moves the lens. Highest rank wins, and an owner
that goes away leaves no trace.

| rank | owner | may ask for | may never |
|--:|---|---|---|
| 1 | scene | any lens, cuts, bars | run without a skip |
| 2 | death | one slow orbit, 3 s | cut twice |
| 3 | talk | a two-shot, cuts | start in a fight |
| 4 | boss | two subjects, width, lift | take the thumb's yaw |
| 5 | fight | second subject, side | hide a foe about to hit |
| 6 | ride, train | arm length, look-ahead | keep its own save |
| 7 | play | the arm as today | - |

Rules for all of them:
1. A request names a subject, a second subject, arm, height, side, width of lens and blend time. It never sets a yaw.
   Only the thumb and the director turn the view, and the thumb always wins within 0.2 s.
2. Judge a lens by the picture: cast about 24 rays at *drawn* shapes (add a simple camera hull for tents, wagons and
   awnings). Reject a spot where over 15% of the picture is nearer than 1 m.
3. In a fight, keep hero and target 1.5 hero-widths apart: swing up to 60 deg and lift, with bosses and guns included.
4. Any foe with a blow due in 0.6 s is on screen or has an edge mark.
5. If no spot passes, fade the thing in the way instead of moving the lens.

## 3. Combat feel
Times at normal speed, from input [read]. All of them start in the same frame.

| | light (Bowie) | heavy (Maul) | revolver |
|---|--:|--:|--:|
| damage lands | 128 ms | 605 ms | 0 ms |
| active window | 1 frame | 1 frame | 1 frame |
| hit-stop | 50 ms | 96 ms | **0** (kill 30) |
| next blow allowed | 256 ms | 880 ms | 400 ms |
| all over | 320 ms | 1,100 ms | 400 ms |
| foe is moved | 0.2 m | 0.75 m | - |
| screen shake (squared) | 0.035 | 0.40 | 0.042 |

Sources: `game/data/weapons.ts:31`; `game/combat.ts:32` (contact), `:598` (hit-stop), `:638` (combo gap), `:744-757`
and `:838-846` (gun); `game/mobs/mob.ts:452-464` (knock-down and shove).
- **Buffer.** An attack press waits for the end of a swing (`combat.ts:618`), but a roll throws it away (`:611-614`)
  and a dodge press has no buffer (`game/player.ts:275`). A roll cancels any swing at any time, at no cost.
- **Reaction.** A light hit only flinches the foe. It staggers one only in an unarmoured wind-up (`mob.ts:458-463`),
  so a walking foe keeps walking.
- **Sound.** A swing at the start and one hit sound at contact, both without a place in the world.
- **"Heavy" is a weapon, not a button.** There is no charged blow, no block and no attack out of a run or a jump.
- **Your own hits taken.** Shake, 30 to 80 ms of hit-stop and 1 m of shove, but the flinch plays only if nothing else
  does (`game/mobs/mobs.ts:345-373`).

A good action game (my judgement) lands a light blow in 80 to 130 ms, keeps it live for 50 to 80 ms, stops for 60 to
100 ms, and always shows a full-body reaction. Brasscap's timing is close. The *answer* from the foe is missing.
**Missing, in the order a player would feel it:**
1. Foes that visibly react to every hit, by side and by strength. Only two hit clips exist, `flinch` (0.32 s) and
   `stagger` (0.70 s) [ran]; the list is in `chars/humanAnim.ts:545`.
2. Hit-stop and a body reaction on gun hits.
3. A stagger you can build: today each hit is judged alone (`game/rules/combat.ts:188-194`).
4. A defence with a reward. A roll has 0.42 s of safety (`player.ts:237`) and gives only the word "DODGE"
   (`mobs.ts:350-353`).
5. A finisher.
6. A hold-to-charge heavy on the same button.
7. Presses kept through a roll, 0.15 to 0.2 s.
8. Blows that sweep for 3 to 5 frames and do not test one.

**What each new verb needs:**
- **Perfect dodge.** If a blow lands in the first 0.15 s of a roll, slow the *foes* to 0.25 for 0.8 s and make the
  next hit a sure stagger. Hook: `mobs.ts:350`. Needs a slow-down for foes alone; today it slows everybody
  (`game/game.ts:351-367`).
- **Parry.** Tap the attack within 0.18 s before a blow lands. The clock is there (`Mob.landsIn()`, `mob.ts:696`).
  Needs a `parryable` flag on each attack, a white glint against a red one, a clip and a spark.
- **Stagger and finisher.** A poise bar for each foe that fills by blow and drains after 3 s. Full: 2.5 s on their
  knees, and attack becomes a paired clip of about 1.4 s with a short director shot. Six clips, two a weapon family.
- **Dead-eye is broken.** The card says 4 s and six marks (`game/data/skills.ts:125-132`). The code multiplies 4 by
  0.3 and hands that over as real seconds: **1.2 s** (`combat.ts:979-982`, `game.ts:350-354`), and never reads `marks`
  or its `mult`. Build it as written: 4 real seconds, up to 6 marks by dragging the thumb, then the shots in a row.
- **Lariat.** It already pulls a common foe to 2.2 m and drops them for 1.7 s (`game/lariat.ts:373-406`,
  `game/lariat-logic.ts:20-22`), at a cost of 0.26 s and a 1.5 s wait. Make it a verb: pull a foe off a ledge, into a
  keg or into another foe, hogtie one who is down, take a shield or a gun, and check a boss in a marked wind-up. The
  hogtie skill has no code (`skills.ts:274`).
- **Not wired.** Skill numbers on cards that nothing reads: knife `bleedFrac`, `armorBreak`, `poiseBreak`, `stun`, `armorPierce`
(`skills.ts:17`, `:59`, `:69`, `:90`). Two blasts use `setTimeout` and ignore pause and slow motion (`combat.ts:941`).

## 4. Gunplay
- **View models [read].** Two gun groups and stiff arms, scaled 0.22 (`combat.ts:106-270`). The reload tips the gun
  and dips it five times: no hand at the cylinder, no shells. Aimed, the left revolver leaves the frame.
- **Recoil.** 1.2 deg, a 0.66 deg kick that springs back, so nothing is left to control (`combat.ts:842-846`).
- **Spread.** 2.5 deg from the hip, 0.6 aimed, +1.5 at a run, +3 in the air (`:731-739`).
- **Thumb aim.** A 9 deg cone, look slowed to 0.55 on a foe, a pull while anyone moves, a 0.2 s snap on aiming, and
  bullets bent up to 1.8 deg (`:671-714`, `:789-797`). This is generous and sound. Missing: a head pull, and a lock
  that stays on one foe.
- **Reload.** 1.8 s, all or nothing (`:718-729`). Load round by round, and let fire stop it.
- **Sound.** Layered already: click, thump, crack, boom, tail, 3 to 6 canyon echoes, a metal ring
  (`audio/sfx.ts:206-222`), all synthesised. Missing: a dry indoor version, the bullet's pass, a distinct last round
  and kill sound.

## 5. Movement and the mare
- **Drifter [read].** Walk 2.1, run 5.4, sprint 7.9 m/s, full speed in about 0.15 s, a jump buffer of 0.14 s
  (`player.ts:20-36`). Good numbers.
- **Snags [ran].** 64 straight runs of 7 s from eight hitching posts: 36 ended stopped for over half a second. 11 were
  held by something under 1.3 m high; 28 had a way round within 2.5 m; 8 met the wall 15 deg or more off square.
  Examples: Brasscap (233.9, 78.8), 1.1 m high; Hollis (289.9, 433.2), hit at 56 deg; Lazy K (417.6, 267.7), 0.9 m
  high; Candlewick (132.9, 70.9), 0.4 m.
- **Cause.** The step-round works only for things under about 1.3 m wide (`game/stride-logic.ts:15-42`,
  `player.ts:350-364`). Slide along the wall for anything off square; add a vault for 0.5 to 1.2 m.
- **The mare [read].** Five gaits to 15.5 m/s, turning in about 12 m at a gallop (`game/horse-logic.ts:40-62`), rears
  at a cliff. Whatever takes more than half her speed stops her dead (`game/horse.ts:894-896`, `:972-979`). She should
  turn along a fence, or jump one under 1.3 m.
- **Mount and dismount.** Mounting is a 0.42 to 0.8 s throw to the saddle (`horse.ts:262-274`); getting down 0.38 s.
  No foot in the stirrup, no swing of the leg. She stays where you leave her, in the way: in my boss frame she filled
  half the view and put "Mount" under reload [ran]. She should walk 8 m off when a fight starts.
- **Mounted fire** works, in first person. A third-person mounted aim is what would make a chase look like the genre.

## 6. Bosses
Moves from `game/data/enemies.ts:239-284` and `game/mobs/brains.ts:1007-1339` [read]. Lengths are from `NEXT.md`; I
fought none of them.

| boss | level | length known | moves |
|---|--:|---|--:|
| Lariat Lou | elite | not known | rider |
| The Deacon | 8 | bot died in 30 s | 4 |
| Bess | 11 | not beaten | 5 |
| Ma Hobb | 12 | over 2 min | 4 |
| Crowe | 18 | 34 s (model 85-102) | 7 |
| Silver Queen | 20 | 167 s | **2** |
| Old Thunder | 20 | never tried | 7 |

- **Lariat Lou.** Sags once unhorsed: a common foe. *Set piece:* a chase along the rim; you rope Lou out of the
  saddle, or Lou ropes you.
- **The Deacon.** Three shots, a six-shot fan, bell rings, 2 then 3 acolytes. Sags when he backs off behind the altar.
  *Set piece:* shoot the bell's rope; the bell falls through the floor and the last third is in the crypt.
- **Bess.** Cannot be hurt until her crew are dead (`game/trainfight.ts:146-148`), so 13 crew come before a boss. *Set
  piece:* fight forward car by car as the crew uncouple cars behind you.
- **Ma Hobb.** Throws, kegs, and runs at under 7 m: a long walk after her. *Set piece:* her still blows up in stages
  and closes the ground she runs on.
- **Crowe.** Good variety, dies too fast for a finale. *Set piece:* the armour comes off plate by plate; a lariat on
  the boiler opens the last plate.
- **Old Thunder.** Under the ground 8 to 12 s at a time. *Set piece:* rope him as he surfaces, ride him across the
  basin, and steer him into the rocks.

**The Silver Queen in detail.** She flies 19 m to one side of the train and needs open air there
(`game/queen-logic.ts:8-25`, `game/queen.ts:99-109`, `:239-243`). [ran] from the track data and the train's own
speeds:

| | her side +1 | her side -1 |
|---|--:|--:|
| lap shut, by distance | 62.1% | 57.6% |
| lap shut, by time (69 s lap) | 50.3% | 44.4% |
| longest single wait | 28.5 s | 27.4 s |
| open time in a lap | 34 s | 38 s |

One tunnel is 644 m of a 1,150 m loop. To this add 7 s under at each of her two drive-offs, 1.8 s after every rise,
and, for her last third, a wait until the train stops on a trestle: 27 s on average, 56 s at worst. When she is up she
has two moves, spit and slam (`brains.ts:1186-1235`).
So the fight sags for two reasons: half of it is a tunnel, and the other half repeats. *Build it like this:*
1. Make the tunnel part of the fight. She is in there: eyes and lamps in the dark, coils over the roof, tail sweeps to
   duck, a car torn away.
2. Give her six moves: spit, slam, tail sweep along the roofs, a coil round one car (cut her off it), a breath that
   fills a car, a strike from below through the floor. Each stays 1.0 s or more in warning.
3. One change in each lap: lap 1 on the flats, lap 2 loses the rear car, lap 3 on the trestle. The trestle is reached
   by the script, not by waiting.
4. Finish: lariat her jaw to the engine and take her over the trestle. Aim for 3 minutes, and never more than 6 s with
   nothing to do.

## 7. The HUD
[ran] Level 12, horse, lariat, no dynamite. Buttons near the thumbs only, the prompt included when it is up:

| state | portrait | landscape | desktop hotbar |
|---|--:|--:|--:|
| at rest | 9 | 9 | 0 |
| beside a person | 10 | 10 | 1 |
| fight, blade | 9 | 9 | 9 |
| fight, guns | 13 | 13 | 11 |
| on the horse | not caught | 9 | 0 |
| on the horse, guns | not caught | 13 | 11 |
| boss, guns | 14 | 14 | 12 |

The goal is 4 at rest and 7 in a fight. Dynamite adds one more (`combat.ts:511`). On phones five menu buttons and the
tap-to-open map come on top (`ui/hud.ts:48-55`), so 20 things can be pressed in a boss fight.
- **Always there, phone:** attack, skill 1, skill 2, dodge, jump, holster, tonic, lariat, mount; menu (quests, bags,
  character, chat, pause); minimap, region name, tracker, level, dodge pips, money, XP line, stick ring.
- **Added in a fight:** health bar, foe name plates (up to 9, `mobs.ts:198`), edge darts, damage numbers, a coach
  line.
- **Added with guns:** fire (in place of attack), aim, reload, swap, a second fire on the left, ammo, crosshair.
- **Added for a boss:** boss bar, "Mount" if the mare is near.
- **Desktop at rest is right:** six small menu icons, minimap, tracker, region.
- **Inside the middle of the picture** (30-70% across, 22-75% down): portrait skill 2, reload and the prompt;
  landscape aim, lariat and the prompt.
- Quiet mode hides only bars and pips on a phone, never a button (`ui/quiet-logic.ts:34-40`, `ui/hud.css:505-529`).
- The second death within 120 s shows no card: the queue drops a title it has said (`ui/messages-logic.ts:60`,
  `:134-136`; `combat.ts:1088`) [read].

**The way to 4 and 7.**
*Rest:* attack, dodge, one "tools" wheel, and a prompt only when there is one.
*Blade:* attack (hold = heavy), dodge, skill 1, skill 2, tonic, wheel (gun, lariat, dynamite, horse), jump.
*Guns:* fire, aim, dodge, skill 1, skill 2, tonic, wheel. Reload is a tap on the ammo count and happens by itself when
empty. Menus become one button beside the minimap.

## 8. The phone: memory and loading
[ran] on a desktop browser with `?touch`:

| moment | JS heap |
|---|--:|
| town, after a forced clean-up | 232 MB |
| after a tour of 9 places, clean | 269 MB |
| highest on that tour | 310 MB |
| after my HUD runs, no clean-up | 460, 683, 892 MB |

So the 570 MB to 1 GB that reviewers saw is **most likely garbage, not data** (my three high numbers are three page
loads in one browser, portrait, landscape and desktop). The game makes about 1.2 MB of it a frame,
standing still or walking [ran, dev server, coarse counter]; at 60 frames a second that is some 70 MB a second. On a
phone it means clean-up pauses. I did not trace which code makes it. This is the first thing to profile. The 37 MB
growth over the tour may be caches or a leak: unclear.

**What stays (131 MB of arrays, inside the 232):**

| owner | MB | meshes |
|---|--:|--:|
| props, merged buildings | 64.9 | 352 |
| grass positions (`grass_a`) | 20.8 | 688 |
| terrain outside | 16.6 | 419 |
| terrain in the mines | 12.1 | 52 |
| people, foes, horses | 10.9 | 36 |
| stones positions | 5.8 | 656 |

**On the graphics chip**, by the renderer's own count: 231 MB, of which textures 152, vertices 56, indices 22. The
largest are the four shadow targets of 2048 x 2048 (64 MB together, `base/gfx.ts:66-67`), one 2048 x 2816 atlas (29
MB), and the road mask (4 MB).

**At the start** everything loads before the title: physics, all terrain, every building, every spawn, then up to 6 s
of shader building (`game/game.ts:122-338`). Baked files are 11.9 MB: positions 4.9, indices 4.6, attributes 1.6,
heights 0.5, sky probes 0.3 (`world/terrain.ts:236-245`). Rock colliders do stream, within 230 m, but each copies its
arrays (`physics/physics.ts:104-135`).

**What could stream:** the mines (12 MB and their props) behind the lift; buildings by place, with far ones as low
copies; grass within 80 m from one small buffer that is refilled; the whole-rock copies used only far away
(`world/terrain.ts:300-311`). After loading, drop the CPU copy of anything physics does not read. V3's scanned assets
must not land on top of today's load: **set a budget of 250 MB heap and 300 MB graphics first.**

## 9. Checks, so that "fixed" means fixed
Driftwood's `../driftwood-clean-room/tools/polish/run.mjs` runs one muted browser on a simulated 60 Hz clock and fails
on a list of counts. Port it.

| check | target | have today |
|---|---|---|
| attackers with a slot | 2 or fewer | `mobs.fight` peaks |
| blows with no warning | 0 | `mobs.incoming`, partly |
| blows a minute, standing | under 40 | no (`cap.ts` idea) |
| solid within 2 m of a wyrm | 0 of 200 | no |
| straight runs stopped > 0.5 s | 0 of 80 | no |
| same on the mare | 0 of 80 | no |
| near surface > 15% of frame | 0 frames | no |
| hero and attacker both seen | 95% | no |
| barrel to aim mark | under 1 deg | no |
| thumb buttons | 4 rest, 7 fight | no |
| overlaps, middle covered | 0 | no |
| prompt is the speaker's | 100% of 17 | `npcsweep.js`, partly |
| story, mq01-mq13, mare near | no stall | `storyrun.sh`, partly |
| boss length, bot at level | 2-4 min | `boss.js`, by hand |
| dead time in a boss fight | under 6 s | no |
| lines said a minute | 6 or fewer | `hud.said` log |
| garbage a frame | under 50 KB | no |
| heap after clean-up | 250 MB | no |
| draws and triangles | set | `npm run budget:check` |
| console errors, warnings | 0 | no |

Where the existing ones live: `game/mobs/mobs.ts:780` and `:836`, `tools/bots/`, `tools/storyrun.sh`,
`world/headless.node.ts`. The last builds the whole world in seconds with no browser: runs, wyrms, cap, barrels,
prompt and near-surface checks can all be ordinary unit tests. (`npm run bake` first, or they pass without testing.)
Three rules. Every fault in the review gets a counter that is **red before the fix**. Bots use the real buttons and
never teleport to a person. The story bot must play with the mare beside it, on a phone screen, with foes near.

## 10. Not checked
- Rosa's hand-in and Wen's offer themselves; the Deacon's line of sight; the sell stepper; the first hunt's marker
  (9); level signs (12); the live console at Perdition (13).
- No boss was fought. Boss lengths are from `NEXT.md`.
- The mare was not driven in a script: her snags are from reading.
- Not in the cap test: bosses, flyers, beasts, kills in mid-fight.
- 16 of the 80 straight runs never started (two posts did not settle in my set-up), so the Halt and Rosa's camp are
  probably missing from that count.
- The near-surface test uses 144 rays, straight runs and a slowly turning view; it leaves out plants and people.
- No real phone, no Safari, no frame times, no production build, no physics memory. Portrait on the horse was not
  caught.
- Not read in full: `duels.ts`, `bodies.ts`, `mission.ts`, `townlife.ts`, `steed.ts`, `figure.ts`, `ui/minimap.ts`,
  `extras/hud.ts`, the music code.
