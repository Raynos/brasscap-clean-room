# Brasscap Mesa V3 — Two knocks

“I was riding shotgun on a stagecoach when the wheels started singing. All the miners
here knock twice on iron to ask if anyone’s alive. Something down in the canyon
hit back so hard it broke a harness. Hours later I stole the train, found
out whose names were in the preacher’s book and used that same noise to draw
a mountain of silver away from the last shift. I had to get her to bite the
bridge. After the shooting stopped I tapped the rail twice. I’ve never waited
so long for a sound in a game.”

## The bet

Make the railway carry people we care about. The mine owners count them as
freight. Ada counts them home. A name in the ledger, a stamped lunch pail and
an empty lamp hook all bear Wen Li’s number, 47. Let me make the connection.
Crowe knows what he found. He thinks a beast that follows iron can be driven
like cattle. His last order is to keep the men below and ring the line.

R2 at `55cc218` gave the world 7.42, graphics 7.00 and polish 6.33.
Even perfect graphics and animation alone would take 6.82 to about 7.88.
Driftwood R3 earned 9 for story, identity and NPC models. Its camera earned
7 for composition. Stability got 4 after Jake reported iPhone refreshes.
V3.1 recorded no device test. The outside review adds Jake’s report.

I checked source at `04010f6`, the reviews, captures and paintings. I did
not run the game. All pass marks below are proposals for V3.
Use normal input, default gear earned in play and the live camera. Record
portrait and landscape on iPhone 17 Pro Safari, plus desktop at 1440×900.
Use five new players per blind test. Log failures even when a rescue works.

Signal Dunes R2 made a skyline mountain playable. Sky Reach R1 kept both
reviewers from the board for 15 minutes. Show our train immediately and let
the player steer a horse in seconds. Save ownership for the earned moment.

## Ten changes, ranked by what the player gains

### 1. Keep the danger in the picture

See the knife clear a shoulder, the coyote crouch and a way out past the tent.
Play3 lost part of the foe behind the coat in 10 of 24 desktop fight frames.
R2 still saw walls. `camera.ts` already sweeps a sphere and swings sideways.
`fightcam.ts` excludes bosses from that swing. The raised pivot can skip a sweep.
Score both shoulders and a high view by visible face, weapon and escape space.
Sweep the whole move, including the lift and final blend. Give canvas a collision shape.
Fade thin blockers locally. Move bad arena props before adding camera rules.
- **Risk** — frantic switching. Hold a good side and yield immediately to manual look.
- **Pass** — 20 full turns, zero frames in solids. In each boss and three pack fights,
both bodies and the striking limb read in ≥95% of third-person wind-up frames.
In first person, every attack has a visible tell or a timed direction cue.

### 2. Make the last half hour look as good as the first

The phone stays sharp through town, a storm, a mine descent and a second hunt.
Main Street already costs 296 draws and 1.02M triangles in the budget report.
`governor-logic.ts` waits for 21.5 ms. `governor.ts` ignores gaps over 120 ms.
Log every active frame separately, plus scale, loaded cells and live asset bytes.
Count shadow work separately. Cull by room and sight line inside `world/blocks.ts`.
Preload the next car, faces and lines. Release distant detail and decoded audio.
- **Risk** — asset churn at tunnel mouths. Keep both sides ready across the crossing.
- **Pass** — two 45-minute loops, 60 fps median per stop, 95th percentile ≤18 ms,
no active gap over 100 ms, scale ≥0.85 and no refresh. Repeat after a call.
Compare retained bytes at the same stop each lap. Require a plateau within 5%.

### 3. Make stealing the train and saving it two halves of one skill

I rope a handrail, ring a bell to lure a guard and later lure the Queen.
R2's best moment also had long waits. Sato offers a rope. `lariat.ts` accepts
posts, mobs and fixed anchors. Its ready check excludes the mounted state.
Add a moving hook on a car, a clear landing test and a mounted cast. Reuse
`train.ts` for the leap and `trainfight.ts` for deck-relative dangers.
- **Risk** — the car moves during the jump. Track its handrail every frame.
- **Pass** — 4/5 board within two passes and beat Bess by try three at level 11.
At level 20, 4/5 beat the Queen by try three. No forced idle over six seconds.
Film a clean ten seconds of each fight in portrait without moving the camera
for the recording. See the full sequence below.

### 4. Give every speaker a face, a voice and something to do

Ada pins a notice with her thumb over a name. Wen misses the bridge of her
nose once when you give her glasses back. She sees your face and stops smiling.
In `hud/talk-p` Ada holds out a closed hand. The target gives it a lapel to
grip. Both lips in `chars/head.ts` are bound to the head. A7 scored 6.
Keep the face parameters. Shape each lead’s skull, profile, hands and clothes. Rig lids, gaze, brows, jaw, lips and cheeks. Model teeth and tongue.
Record directed English takes in pairs for all quests, bosses and local calls.
Cast the drifter too. Mark breaths, mouth shapes and looks on the chosen takes.
Give speech its own volume and sized captions. Lower music under calls.
Turn the two knocks into a phrase for guitar, rail hammer and bowed silver.
Drop the score entirely while we wait for the last answer.
- **Risk** — stiff dubbing. Test Ada and Wen in sun and lamplight before the cast.
- **Pass** — all 17 framed from three approaches with eyes and hands clear. In ten
close lines lip closures land within 80 ms. Four listeners in five identify
six leads without labels and repeat the warning over train noise on the phone.

### 5. Put weight through boots, hooves and steel

A heel brakes in sand. The mare gathers before a gap. A maul buckles a knee.
A2 and A8 scored 6. `chars/gait.ts` already times four gaits. Keep its clock.
Key starts, pivots, stops, falls and recoveries in `humanAnim.ts`. Lock stance
feet to ground or car space. Solve knees, reins and stirrups after blending.
Give each weapon a distinct commitment and recovery. Align contact, damage,
hit pause and sound. Dent tin, throw splinters, turn flesh away from the blow.
- **Risk** — heavy controls. Buffer a strike through a roll. Never delay the dodge
for a flourish. Give beasts and rare variants distinct preparation poses.
- **Pass** — in 30 turns, slopes and roof stops, planted feet slip under 5 cm.
Sound and impact agree within two frames at 60 fps. Four of five viewers name
all four gaits and predict 8/10 attacks in muted clips without floor paint.

### 6. Make the rules of a fight trustworthy

A bell draws a ring through the pews. You step inside it and catch the reload.
R2 saw three or four attackers at the Stage. `slots-logic.ts` already says two.
Trace actual wind-ups, bullets and hazards by owner. Bosses bypass the queue.
Reserve through impact across camps and events. Start with one, then allow two.
Check the whole emergence against Rapier before a wyrm commits. Show dust first.
The Deacon spawns at (96.8, 336.1, 219.2), inside the nave in `mission-top.ts`.
Log blocked shots from the door and aisle as he retreats past the altar.
Keep him in the aisle. He pulls the rope, fans his gun and reloads in view.
- **Risk** — queues make fights toothless. Waiting hands flank and expose new cover.
- **Pass** — 50/50 eruptions ≥2 m clear after ≥1 s of dust. No third source in
20 event and camp overlaps. At least 3/5 beat him at level eight from the nave.
Four of five players can explain why they lost before seeing a hint.

### 7. Give the thumbs room and the guns a true sight line

I draw on a bottle. It stays under the mark. My second hand feeds a cartridge.
R2 U3 scored 5. `quiet-logic.ts` opens the tracker in combat. `combat.ts`
clamps hip positions to screen width but uses fixed barrel angles.
Solve each bore toward the sight ray at target depth. Check cover at the muzzle.
Blend draw and holster around that point. Keep gun hands clear of the controls.
Use four actions at rest. In gun stance use fire, aim, roll, reload, holster,
heal and one tool. Hold tool to choose. Replace tool with use at a valid prompt.
Reserve one objective and one expiring notice. Ledger entries can wait.
On desktop add effects, resizable chat, readable comparisons and a live view of equipped gear.
- **Risk** — a changing button steals a tap. Latch its action on touch-down.
- **Pass** — at most four actions at rest and seven in combat. No overlaps at 375×667 or on the test phone in either orientation.
Zero lost taps in 30 rapid buy, sell and quantity changes.
All four guns settle within 1° of intended aim on foot, horseback and roofs.
Touch shows no key names. Test with a keyboard connected too.

### 8. Give every direction a foreground, a route and a horizon

From the High Rim I follow a wash to a broken windmill, then see a cap glint.
R8 found less detail in 18/21 frames. After the shader fix, the Lazy K cliff
still scored 1.84 for detail against 3.77 in the painting. Rebuild its ledges.
Use the same rock layers to place ledges, split blocks and fallen scree.
Shape distant skylines in mesh. Group sage, cholla and grass by runoff. Leave
the riding line clear. Set wheel ruts, pale tailings, black shale and trampled
straw under Stage Road, Telegraph Hill, Needles and Lazy K respectively.
Break the Lode's diamonds with dark ribs. Frame one cold vein in warm timbers.
Put oil, tools and long baked shadows under the pump. Wet the Sorrow's banks.
- **Risk** — clutter and snags. Give new scatter its own seed. Check all solid edges.
- **Pass** — 12 stops × six bearings. At least four bearings per stop show a named
landmark. Four of five identify all four mesa roads without signs. Blind judges
prefer V3 in ≥16/19 paired views and in ≥8/10 random ten-second walks.

### 9. Send me to the next action and let me finish it

The arrow stops at the gate I can open. When I turn in a rescue, Wen is there.
R2 needed reloads around Rosa and Wen. `questlog.ts` can point to a place
centre. `pacing.test.ts` expects half the side work. Neither guarantees a route.
Mark a reachable approach to a living pack, ladder, lift or speaker. Hold that
step until crossed. Show layer and next ascent on both maps. Sign band changes.
Open the Pruitt gate. Slide horse and rider along glancing fence contacts.
Use the same death view every time. Name the cause and show the wake point.
Recheck giver state after rewards, full bags and scene skips. Offer the exact
payable poster at a level gate. Put the daily straight on the board.
- **Risk** — automatic recovery hides a bad route. Count every Unstuck intervention.
- **Pass** — all 13 chapters on the release build in each layout. No debug moves, forced reloads or rescues. Repeat both hand-ins with full bags. Ride 18 approaches
with no snag over 0.5 s. Guard the mission lip. Fail clearly on a missing bake.

### 10. Make the town keep time by the train

Fitch stops filing when the whistle fails. Two familiar riders head for the
smoke. A miner I saved brings a lamp back to the empty hook.
R2 M1 and M11 scored 6. Work rounds already exist in `townlife-logic.ts`.
Tie eight jobs to real props and train position. Let two road riders answer
events and help without taking kill credit. Change cargo, crowds and prices
after a rescue or loss. Leave a recovery job. Keep services available.
After victory, offer a silver payroll run every ten minutes. Buy a lighter
carbine stock for quick draws or a heavy one for lower recoil. Show both at Fitch’s.
`shops.ts` already lists gear through level 20 despite NEXT's older cutoff.
- **Risk** — runaway rewards like Cratefall R3. Price against actual net earnings.
- **Pass** — see eight jobs in two laps. Win and lose the same event on separate
saves. Each outcome survives Continue. Four of five find the next run unaided.
One run buys neither stock outright. Three successful runs buy either.

## What stays exactly as it is, and what goes

Keep the 500 m cube, four exits, rail spline, three layers, single sunset,
saloon facade, trestle outline, white beds, Hollow boardwalk and brass UI skin.
Keep the duel's two taps, roof protection on rolls, deliberate jump off, record books, grey and yellow quest marks, gear choices and Kessler's gift of the bay.
Keep the WebGPU/TSL base, Rapier and safe-ground saves. Migrate active steps.

Cut the auto-walk, twin opening quotas, duplicate counters, blanket hit washes,
floating fence cube, stale banners and three empty victory pans. Cut a full
day cycle, extra weapon classes and another dungeon from V3 scope. Spend that
time on the places between jobs. Preserve optional exploration and a real loss.

## The look I would ship

Stay faceted. Give people believable anatomy and individual performances.
In the painted Ada, hat shadow, the angle of the eyes and a clenched lapel carry
the scene. Put polygons into those edges. Give her a sun crease and make the
coat bunch in her fist. Keep the broad planes across her cheeks and the mesa.
Even the painted Queen is a pale stack. Depart from that target on purpose.

This fits Jake's style A and the ten laws. Bake fixed light and occlusion.
Use one atmosphere for rock, horizon and storm. Let moving dust leave a dark
foreground. Limit glow to emitters. Keep detail several pixels wide in play.
The phone has 12 lamps and no screen-space AO. Give it the same foot contact,
facial shadows and attack silhouettes as desktop. Spend desktop surplus on
distance, secondary motion and shadow quality. Verify the reported tier.

Near-real heads and scanned-looking rock could raise G2 and A1 in stills.
They also demand skin, hair, hands, cloth, teeth and motion of equal quality.
More texture memory and shading compete with frame time and cast variety.
A weak match risks G1, A2, A7, P2 and P6. Cratefall R2 flagged mixed faces.
Nalati R2 scored hero 7 and motion 5. Driftwood R3 earned G1 and A6 at 9
with decisive stylisation. I would aim for those two 9s and test G2 and A2
separately. No room proves a photoreal score or a phone cost for this game.
Challenge the choice with the same Ada line and cliff ride in both styles.
Switch only if four of five prefer realism in motion and the phone still passes.

## Ten minutes from New Game

Times are goals for a first visit. Let wanderers leave and return. Keep a still of the live title through warm-up. Show real load progress on a rail ticket.

- **0:00–0:10** Hear two taps under the stage driver's boot. Cut to the train far below. The third blow snaps a trace. Swing from the box onto the loose horse.
- **0:10–1:00** Steer the loose lead horse beside the coach on the Stage Road. One wide bend. Miss the bend and the driver pulls up to help. No death lesson yet.
- **1:00–2:15** The team balks. Drop down with the knife. One coyote crouches against a pale wheel. Dodge, strike, then defend the other flank. The pack runs when its leader falls.
- **2:15–3:00** Free the snagged harness. Ride into town beside the coach. Hand the horse back. Ada meets the stage and pays you in front of the driver. This completes mq01.
- **3:00–4:00** At Fitch's bench, choose the Navies' grip. Draw on a swinging plate. Holster to see his dry reaction. One tap takes the job.
- **4:00–5:30** Follow cut wire to Pruitt's open gate. Shoot three bottles for a time. The last shot spooks stolen cattle beyond the fence. A full record attempt stays optional.
- **5:30–7:15** Outdraw a rustler on a glint, then flank his partner through the wash. Shoot the pen latch. The cattle head home. A missed draw becomes a normal fight.
- **7:15–8:30** Recover Pruitt's saddle from the pen. Carry it past the board. Ada points out the brand. Turn in mq02. If short of level four, the highlighted poster names a live, nearby quarry. Offer a standing hunt if today's is spent.
- **8:30–10:00** Head east with June as guide. At the Longrope, see a train plume cut across the gulf below and a second line of dust follow it. The bridge sways. You steer. The bay is still earned at the ranch.

Tune combat XP for level two by Fitch. Make level four by the bridge cost at most one extra hunt. Keep most early XP on fighting. Test the lowest-paying spawns. Delay overlapping events until the team is safe. R2's first gun draw took 461 s in one run. Require 4/5 new players to fire by 4 min and reach the bridge by 10.

## Steal the Brasscap & Sorrow

1. **Read the line.** Rosa teaches a moving hook on a rolling ore wagon after the bluff. Sato's dial follows actual speed, acceleration and the Halt slowdown. The 1,150 m loop takes 89.8 s at constant cruise. The train slows to 5.2 m/s at the Halt. Require ±2 s over five normal passes.
2. **Meet it.** I measured Widow's pin at (292,244) against `layout.ts` and `spline.ts`. It is 41.8 m from rail. Even the 25 m arrival circle ends short of jump range. Keep the Needle as a landmark. Mark a tested run alongside the track near (256,222), then mark the moving hook.
3. **Commit.** Give the mare 50 m of clear ground along the rail. At 13 m/s she barely gains on 12.8 m/s cruise. Start abreast at the slowdown. Jump within 5.2 m laterally or loop the caboose from farther out. A miss leaves a clear run to the Halt. Offer “Wait for next pass” there.
4. **Take the rear.** Duck the lookout behind the cupola. Shoot the chain to spill freight on the flatcar or go over the yellow boxcar. The released chain rings twice. A hammer answers from the tender.
5. **Cross the coach.** Ring the roof bell to draw a guard out. Jump the gap as he fires. Take the red boxcar by blade or from behind cover. Replace six specific shotgunner kills and Bess's hidden shield with two visible steam locks. Both can be cut or shot from either end.
6. **Take the tender.** Bess vents one side, then sweeps the safe side with her maul. Roll behind her. A miss buries the head in coal. Vent her armour with the tender valve. Take her key. The pail under the seat bears a number from the Deacon's book.
7. **Own it.** Whistle to clear a work gang. Brake for a red signal, then outrun the camp guns. Today `train:captured` fires on entering drive. Keep it. Require a second event at the far signal to finish. Save cleared locks and key on death. Allow a platform start or boarding out of order.

## The Silver Queen, level 20

- **Set the trap.** Wen goes back for the last shift. Throw the points at Underhalt. Her handcar can escape down the siding once the Queen takes the bait. Keep the main loop intact. Show the signal turn. Sato drives. Put a loan rifle and sticks in the roof rack. Show two brass striker plates, one on each side.
- **First pass, 100–66%.** A ripple overtakes the caboose. She runs parallel, then bends her head down to eye level. Fold overlapping silver plates over a dark, flexing spine. Show an eye and a broken drill tooth. Attach hit zones to jaw and plates so the old upright capsule cannot swallow a shot. Let the player shoot the opening jaw after a spit or break a cheek plate with powder.
- **First dive.** Use the seven-second dive in `brains.ts`. Her shadow passes under the car. Step across the roof to evade buckling boards. Strike the far plate to draw her into the next clear span. If you miss, Sato rings late. You lose a shot. The handcar escapes.
- **Every tunnel.** Use `QueenHunt.survey` to schedule by distance. At 24 m/s start each warning at least 36 m ahead. Keep her underground. Her back lifts the sleepers ahead. A lamp swings toward the next burst. Dodge to the other end or shoot a hanging ore sack to absorb it. Alternate with blasts of steam you can shut off. Leave time to reload.
- **Second pass, 66–33%.** She feints at the old side. Two flashes on the other rail reveal the true one. A sideways jaw sweep catches anyone who stays put. Change cars or roll through. Her missed bite lodges in a roof beam. Hit the exposed tooth with steel or lead.
- **Run for the bridge.** Two drive-offs still advance mq13. Sato calls the brakes. Carry a loose striker to the marked socket while the cars slow. An early hit buys a longer opening. Sato sets it himself if you miss. Keep the existing stop at midspan.
- **Last third.** The river drains back from a huge coil. Choose a side and ring the striker. Dodge the bite. She clamps the bridge shoe. Shoot the cracked tooth or plant a stick and withdraw. Two good traps expose the throat. A normal player attack kills her. Never cut away for that hit.
- **After.** Let the silver go dark scale by scale. Tap the rail to knock twice. Wait three beats. Wen answers with two taps and two flashes from the siding. At the Halt the crew steps off. Ada crosses out the last missing name at hand-in.
- **Proof.** Preserve stage, supplies and striker state on retry. Offer “Retry this phase” within 15 s. Restore a safe roof position and the matching train speed. Test loss, reload and a kill at each threshold. Aim for 120–210 s on a clean win. Beat it from front and rear with sound off. The existing Queen bot teleports back after falls and aims directly. It cannot certify this.

## Twelve cuts that earn control of the camera

Use the player's gear and the live world. Stage a portrait shot and a wide shot for each. Keep ordinary talk voiced and tappable. Caption every line and important sound. One timeline owns `cam.cine` across talk, vistas, duels and the ending. Pause danger. Hold to skip. Restore input, heading and ride state on the same beat. Test skip at every shot boundary and Continue after every scene. No replay on death.

1. **Stage, 8 s.** Boot on iron → wheels below → trace snaps. Teaches the sound and hands over a crisis.
2. **Ada's dollar, 6 s.** Coin stops spinning → her thumb hides a name beside 47 → she looks toward the shaft. Makes the pay personal.
3. **Lazy K, 7 s.** June cuts the lead → close on the bay's ear → match to the saddle view. Makes the first permanent mount feel earned.
4. **Dandy Jim, 6 s.** Between boots → his eyes flick to the bell → your empty hand. Teaches where to watch. Return before the draw cue.
5. **The ledger, 9 s.** Bell rope goes slack → names beside prices → the name Ada hid, Wen Li, beside 47. Exposes what the Deacon sold.
6. **Long Drop, 8 s.** Cage lip passes the horizon → look straight down → engine cuts beneath your boots. Shows the way to the Halt.
7. **Bess's cab, 6 s.** Key turns → lunch pail rolls → stamped number fills the frame. Gives Rosa a lead. End on the throttle.
8. **Hanging Houses, 7 s.** Broken lock → Wen feels for missing glasses → two taps on the bars answered across the gorge. The prisoners have a language.
9. **First descent, 10 s.** Last strip of sky → black glass of the cage lamp → hundreds of lamps in the Hollow. Reveals a town where we expected a pit.
10. **Pumps, 8 s.** Flywheel bites → water drops → a silver seam contracts against the stroke. Shows the new route and the first sign of life.
11. **Crowe, 12 s.** His drill falls quiet → survey curls over his hand → the cavern draws breath and an eye opens. Explains the moving dust.
12. **Payday, 16 s.** Pail on a family table → Wen hangs up lamp 47 → Ada pays one last dollar → whistle over Main Street. Let me walk to Mags's free rye.

## Build order and exit tests

1. **Baseline first.** Replay the 13 BORROW fixes on this checkout. Log evidence by build. Test the real phone before adding detail. Include the Perdition warning flood and a clean launch without baked terrain. Capture the same rough turns, hand-ins and missed jumps for every comparison.
2. **Prove the hard parts together.** In parallel build the camera and route tests, Ada's acted hand-in, the Widow boarding strip with one Queen attack, and a cliff with a tunnel mouth. Join them on the phone. Share one clock, contact markers, lighting and memory budget.
3. **Make a playable campaign.** Connect all 13 quests in rough form. Test levels, death, full bags and old saves. Run four jobs in parallel. Finish bodies and motion, landscapes, combat and UI, and the voiced scenes. Lock lines before final takes. Review at halfway while scenes can still be cut.
4. **Freeze.** Walk every approach in reverse. Repeat the worst cases in a storm. Listen through phone speakers. Require clean runs from New Game to credits on the release build in all three layouts. Use a real phone for both touch runs. Recheck after any fix. Reshoot media last.
5. **Judge.** Two blind reviewers use R2's 56 rows. Give them device traces and random play clips. Target ≥9 in each category. Publish unknowns separately. A failed test stays open even if the average clears nine.

## Three likely failures

1. **Safari reloads just as the mine opens.** Two casts, audio and distant cells overlap. Measure peak memory during transitions. Evict before loading the next group.
2. **The film wins and the fight loses.** The trailer shows the tooth. The player sees a railing. Fail the encounter on the worst car, with a real thumb over Fire.
3. **A passing script hides an impossible step.** Driftwood's final build missed both full phone runs. Mossgate's Stair leaked twice. Require fresh input on the actual candidate and keep every reported failure as a replay.

## Where I expect the other plan to miss

My guess is it will buy a new cast before finding out how long we see a face, trust a two-slot counter and put the best shot of the Queen in a movie. Start with one hand taking a coin, one clean boarding from a bad angle and one playable bite. If those three moments work with the HUD on, the rest of the team has a standard it can actually use.
