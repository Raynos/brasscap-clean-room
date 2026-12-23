# Brasscap Mesa · Blind judging kit
Use V3 plan §§4, 8 and 9. The plan sets release gates. Additional sample sizes, score bands and tolerances here are proposed for consistency. This kit awards no build scores.
- Compare with a finished PS5 western at play distance. Use the same matched reference clips for both judges. Judge deliberate shape, weight, legibility and continuity at speed. Photorealism alone earns nothing. A 7 works with visible compromises. A 9 holds up under scrutiny.
- Producer freezes one release candidate, records build hash, device, OS, viewport, controls, starting save and route per take. Give both independent judges the same anonymous takes in shuffled order, including failures. Hide makers, flags, code, earlier marks and each other’s votes.
- Unless a row names one platform, request native desktop and portrait gameplay at 1× with sound and input timestamps. Include landscape where specified. Use the worse result per check. Phone means physical iPhone 17 Pro. Mark simulation separately. Simulation can show layout only. U4, P5 and P6 require hardware evidence.
- Draw one attempt per requested scene from the raw take list before viewing. Retain every specified trial, death and worst case. Supply clip IDs, timestamps and raw counters synced to video. Score rendered frames first, then step for measurement. Reuse takes across rows.
- For looks, shuffle matching V2, candidate, real rock and known-bad controls. Lock observations before revealing the candidate. Match the five cameras in docs/v3/art. Also record one continuous minute on Main Street walking, talking, turning, drawing, striking and riding into shade.
- For player tests use five first-time players on default settings without coaching. Record their first answer before revealing names or intended actions. For recognition, use shuffled unlabelled samples, one answer each, then compare with a sealed key. Count a sample correct at 4/5 votes unless specified.
- Each row gives evidence, then two tests per line separated by “ + ”. Each side passes only if every clause holds. Both 7 tests earn 7. Add one point per 9 test passed. Neither bonus counts until both 7 tests pass. Reserve 10 for a clean 9 repeated on a second random set that both judges prefer to matched shipped footage.
- Below 7, one base test earns 6, neither earns 5 if the task still works. For defects only, cap at 4 for forced retries, 3 for a required reload, 2 for a blocked task, 1 for lost progress, 0 for confirmed absence of the whole feature. Use the lowest applicable mark.
- Missing proof is ? with the missing take named. Confirmed absent subfeatures fail their test. Status, auditions, paintings, test counts, opt-in models and bot runs cannot prove release play. Record the declared scope and approved cuts before scoring. No silent exclusions.
- Producer note from STATUS.md. Q1 and bottle-run bots do not establish a full clear. Verify the default courier, final voice mix, every cage stop and full Queen timing anew. Renderer MB and simulated draws cannot prove a warm-phone result.
- Each judge returns ID, score, four yes/no results and decisive time or measured value. For differences over one point, replay the disputed evidence and recount independently. Keep both votes. If still over one apart, publish the range and request the one take that would resolve it. Apply §4 ship gates separately. U7 stays capped at 8 pending Jake’s waiver.
- Measurement key. Start attack warning on first visible tell and stop at first possible damage. Count Queen time lost whenever hidden or blocked from attack, once per frame. Score each lap and fight separately. For travel and combat clocks exclude paused menus and recording delays. Count all active time, including waiting. UI tests count every intended tap.
- W5 battle key. Lou ropes at a gallop on the rim, Deacon’s bell falls into the Cistern, Bess opens at the engine, Hobb’s still takes ground, Crowe sheds armour, Thunder is roped and ridden into rock, Queen has six tells, a knock lure, lost empty car and player’s last shot across three laps. Idle means no reachable attack, defence, steering or objective.

## Corrections by the Judge lane, from running the checks
Codex Astra wrote the kit. These lines change it. Rows marked † below carry an edit.
- **No people here.** Tests that ask four of five newcomers, or listeners, cannot be run in the lanes. Bots and a judge who knows the plot are not newcomers. Such a test is never a yes. Score the row from its other tests, write **agents only** beside the mark, and hold it at 8 or under until people have played.
- **No iPhone here.** Every phone number is simulated: Chromium at 402 × 874 × 3, or the iPhone simulator. It can fail a row (a button off the edge is off the edge) but cannot pass a hardware test. Write **simulated** beside the mark.
- **Both kinds are listed apart** at the end of every scoring, with the take each one still needs, so the owner sees what no agent can settle.
- **Busy machine.** Frame times taken at a load average above about 20 on 18 cores measure the other lanes. Count work instead (draws, triangles, garbage, passes) and take times only on a quiet machine, with the load beside each.
- **Stops are not snags.** A straight run at a house should stop. Lead’s ruling: snags are the mark, 0 of 80, and the stopped count stands beside it. “Barrier” is Solid’s own rule, so a judge looks at a picture of every stop before believing it (`stops.mjs`).
- **A foe just born is not a camera fault.** Count “both visible” from one second after a foe joins, foe by foe, and never as one average across fights: the average hides the two camps where the lens fails.
- **A blow is unseen** when its attacker was drawn for under 0.5 s of the 1.5 s before it landed, and no mark on the edge of the screen pointed at it.
- **Near surface over 15%** is counted from the drawn picture with 4x samples. The headless lens count finds ten times as many and is only a list of places to look.
- **Memory is counted in living things, not only MB.** Dead bodies, shapes and looks still alive after a tour (`leak.mjs`) name the leak. MB alone also counts the test’s own notes.
- **Console lines** count once each, by text. The missing favicon counts too: a player’s console shows it.

## G · Picture
**G1 Look and feel** — Main Street, Ada, Queen, High Rim and twin guns. Pair each locked still with a 10 s turn. Pre-mark subject, silhouette, light direction, ground contact and depth per target. Add the continuous minute.
- **7** In 4/5 shots the subject separates from the background at half size + in 4/5 the figure shares the scene’s light direction and contact shadow.
- **9** Both checks hold in all five while moving + no change of model detail, material or colour breaks the continuous minute.

**G2 Detail** — Slow 2 m passes beside telegraph porch, bank, saloon bar, Lazy K tack, mission altar and mine winch. Hold a close still of each.
- **7** At least five sites have thickness at exposed edges + five show a use-specific detail such as a worn grip or hoof marks.
- **9** All six pass both checks + at every site three adjacent materials remain distinguishable as the camera turns, without visible tiling or texture blur.

**G3 Light** — Follow Ada from porch sun into shadow, the mare under the bridge and the player past saloon, mine and train lamps. Capture both sides of each transition.
- **7** Facial or body detail survives 4/5 transitions + at least two of three lamps light a nearby surface.
- **9** All five retain reflected colour in shadow on both subject and ground + all three lamps show local falloff and a moving highlight without an exposure jump.

**G4 Composition** — Record arrivals at town lift, mission, Hanging Houses and Mother Lode, then duel and tunnel bite. Mark occluded frames and each decisive input.
- **7** In 5/6 the destination or attacker is identifiable within two seconds + no decisive input or landing is hidden.
- **9** All six frame subject and next path before control returns + zero frames with an unintended near obstruction covering over 15% of the view.

**G5 Biomes distinct** — Blind pairs of ground-level and skyline stills at Stage Road, Lazy K, Needles, Sorrow, Perdition, Hollow and Mother Lode. Mask names, HUD and signs.
- **7** Five of seven ground shots match their skyline + five can be named from the full view.
- **9** All seven pairs match + every pair differs from its nearest neighbour in ground and at least one of vegetation, rock profile or airborne light.

**G6 Effects** — Side and chase clips of Lazy K gallop, cart wheels, rounds into timber, wyrm eruption and the Sorrow storm. Include a marked 15 m silhouette.
- **7** Three of four impacts start at contact within two video frames + the storm leaves the route readable at 15 m.
- **9** All four emit material-specific debris that falls or trails in the right direction + near grit, passing veil and distant haze move separately without hiding the threat.

## W · Zone and content
**W1 First five minutes** — Five fresh starts from drifter confirmation. Keep the first 300 s uncut, timed inputs, skips, falls and immediate answers to “Who are you chasing and why?”
- **7** Four reach the river and lift unaided + three identify Sam and the rescue attempt.
- **9** Four play the roof, see the chained hand, fall, ride up and lose the hat within 300 s + four recall the signal and failure without prompts.

**W2 Zone depth** — List all named map stops across surface, canyon and mine. Film the trip out and back from each nearest junction. Log unique action, discovery or shortcut per stop.
- **7** All three levels contain an optional playable detour + at least 75% of stops offer more than arrival credit or another identical pack.
- **9** Every stop yields a distinct encounter, clue, view with a route or useful reward + each level has a player-discovered return route that changes travel.

**W3 Quests** — Unassisted Q1–13 run with objective log, one decision-to-outcome clip per §5.2 beat, plus Amos’s duel, ledger, empty cab, confession and roll call in full.
- **7** All thirteen hand off or conclude without intervention + at least ten high points require player action beyond walking, dialogue or a kill quota.
- **9** All thirteen deliver the listed playable beat + the ending rolls 61 names, voices a few, leaves eleven tags unanswered and waits for the saved name’s “Here” tap.

**W4 Enemies** — Stop muted, HUD-free clips before impact for four Tin Hands, coyote, wyrm, bat and crawler. Show silhouettes first, then full attacks and successful counters.
- **7** Six of eight attacks are predicted from the windup + six have a demonstrated counter before damage.
- **9** All eight read in outline with at least 1 s warning + all eight have a visible counter and the four beasts differ in approach and recovery.

**W5 Bosses** — Five newcomers per boss at intended level, up to three tries each, uncut from aggro to result. Log both phases, control gaps, win times and Queen target visibility per lap. See battle key below.
- **7** All seven have a recorded unaided win and at least five require a different counter in phase two + no fight goes over 12 s without a useful action.
- **9** All seven deliver both phases and their signature, with four of five winning by try three and median first win 120–240 s each + longest idle gap ≤6 s and Queen blocked ≤10% on every lap.

**W6 Combat activities** — Show a win and loss on a board contract, Tin Hand Raid, duel and payroll run from boarding to payout. Record three payroll strengths and 21 minutes of departure times.
- **7** Three formats demand distinct decisions such as timing, pursuit or defence + those three award completion credit once on success and never on failure.
- **9** All four play through and payroll recurs every ten minutes + each payroll strength changes a demonstrated tactic and offers a corresponding reward.

**W7 Other activities** — Film the start, result and return to Pruitt’s fence, Rim Run, the mirror players, Amos’s bottle bet and the wild grey. Include both horse choices at the finale.
- **7** Three activities can be found and finished unaided + three preserve a result, best time or decision on return.
- **9** All five have a distinct input or deduction + players decode the mirror exchange, settle the bet and see the horse choice reflected at the train.

**W8 Exploring pays** — Draw five finds near story routes and film the search from the nearest NPC, including any rumour, to the find and save record. Include a survey cap, Boot Hill epitaph and off-road chest. Log clue, detour and payout.
- **7** Three finds can be reached from the clue without a marker + four pay or record exactly once across reload.
- **9** All five are traceable and persist + for each, players connect one detail at the find to the earlier rumour without reading the reward text.

**W9 Density and flow** — Time three uncut 15-minute trips, town to Lazy K, Sorrow to Perdition and cage to Mother Lode. Mark first views, choices and encounters including start/end gaps. Exclude pause only.
- **7** Each trip averages ≤40 s between new beats + each has at least three playable encounters and no gap above 90 s.
- **9** No gap exceeds 40 s on any route + every route alternates discovery, action and recovery twice. Repeated loot, barks and HUD updates never reset the clock.

**W10 Built well** — Trace a bot following only the on-screen marker to Ada, Rosa, Wen, bottle post, Longrope, mission, lift and boarding point. Walk back manually. Record stops, wrong floors and prompt range.
- **7** Seven of eight routes reach the correct prompt without a map correction + all eight are traversable both ways without reset where return is allowed.
- **9** Every marker ends on a visible usable target at the right height + no forced detour round invisible barriers, stalled traversal or Talk replaced by Mount.

**W11 Happenings** — Capture natural Tin Hand Raid in town, Lazy K Stampede and Stranded Stage from first distant cue. Pair success with timeout or withdrawal and revisit after saving.
- **7** All three announce a goal before contact + at least two show different success and failure results with correct payment.
- **9** All three can be approached or declined without merging into a live camp + each result leaves an identifiable change in dialogue, site or record after reload.

**W12 Signature** — Index train sight, sound or consequence in each quest and musical cue. Supply a timecode for each. Play Q1 whistle, mine knock, Q8 cab and Q13 plate lure and Halt without captions.
- **7** A train link is documented in ten quests + players match the long-short-short-long whistle and knock.
- **9** All thirteen quests and every score theme carry an audible or visible rail link + players use the iron knock to redirect the Queen and explain why the final stop matters.

## M · Life and play
**M1 Feels alive** — Ten continuous minutes each before and after Q8 from saloon to livery, board and depot. Log workers, verbatim overheard lines, train passes and both road riders during an event.
- **7** Six different jobs complete a visible task + at least one independent rider acts and no line occurs three times in ten minutes.
- **9** Ten jobs and two riders act without stealing credit + no repeated line in either tour and one later conversation retells the player’s deed.

**M2 Levels** — Fresh-save ledger at each quest offer, gate and hand-in through postgame hunts. Show XP shortfall, offered job, payout and unlock. Include a converted old save.
- **7** Every level gate has reachable work + both saves advance without a dead prerequisite or forced purchase.
- **9** One identified job covers each shortfall without repeating filler + Q13 opens directly after Q12 at 17 and level 20 follows the hunts.

**M3 A hub** — Five start at the Main Street well. Film finding the board, sheriff, supplies and livery, then enter every advertised open shop, use its service and exit.
- **7** Four find the four services within five minutes unaided + at least three doors lead into usable rooms.
- **9** Six doors lead to distinct staffed interiors with working transactions or jobs + four players take the daily first and ride out without reopening the map.

**M4 Systems** — Inventory every card. Film enabled versus unequipped trials with gear and level fixed on a Tin Hand and armoured foe. Show text, inputs, damage, timers, mark count and status changes, including hogtie and Dead-eye.
- **7** At least 90% of cards reproduce the advertised effect + equipping, saving and returning preserve the selected build.
- **9** Every listed effect, duration and limit matches within one simulation tick or displayed rounding + armour, bleed, poise, stun and rope interactions each change a filmed outcome.

**M5 Loot, economy** — Log money and inventory at first gun, midgame contract, final hunt and all car purchases. Record matched range tests before and after parts, then watch the train return.
- **7** A paid upgrade changes measured recoil, damage or reload + normal quest earnings fund essentials without a repeat grind.
- **9** Players identify fitted parts by sight and firing behaviour in blind pairs + all five car stages visibly accumulate, persist and pass the player on the line.

**M6 Core loop** — Three 20-minute diary videos starting at Q2, Q7 and after the finale. Mark job choice, risk, payout, spend, harder retry and first boredom timestamp. Ask immediately when interest returned.
- **7** All three runs complete a job-to-reinvestment cycle + no reported dull spell lasts ten minutes.
- **9** Each reinvestment changes the next encounter’s tactics + no logged dull spell or stretch without a meaningful decision reaches 60 s outside deliberate pauses.

**M7 Combat fun and fair** — Film Q2 rustlers, raid, Perdition wyrms and Queen. Supply a per-attack timing ledger for every enemy type. Include stationary 60 s trials, every death, attack onset, impact and five players’ cause/counter answers.
- **7** Four players explain their last hit and a working reply + successful dodge, parry and stagger visibly interrupt or change a fight.
- **9** Every attack warns ≥1 s, every lethal blow is visible, ≤40 blows per stationary minute and only one active attacker at levels 1–3 + glint parry, red dodge, perfect slow and follow-up finisher all work on cue.

**M8 Movement, mounts** — Three timed whistles from 30 m at Lazy K. Show stirrup, wall skim, 0.5/1.2 m fences, tree turn, gallop, saddle fire and dismount into combat.
- **7** Mount, manoeuvre and shoot without a reset + both fences and the wall are passed without re-aiming the approach.
- **9** All three whistles to seated control take under 4 s with visible foot contact + mare leans through turns, clears the firing line and leaves the rider in control throughout.

**M9 Camera controls** — Record stick, mouse and touch traces over porch talk, mounted aim, holster, ladder, duel and Queen. Oppose auto-turn at each playable handoff. Count drawn frames per fight.
- **7** All six return control without a stuck view + five accept deliberate correction within 0.5 s.
- **9** All six follow the first manual turn without snapping back + both fighters visible in ≥95% of every blade fight and no unintended near surface covers over 15% of any frame.

**M10 Audio** — Supply final voice and music cue list with timestamped in-game takes. Five listeners identify speaker or danger and transcribe ten lines or warnings from uncaptioned roof, duel, mine and finale clips on speaker and headphones.
- **7** Eight of ten cues are understood by four listeners + speech, impacts and music enter and leave cleanly in all four scenes.
- **9** Every speaking role and all twelve tracks are heard in context + four listeners identify speaker or danger on all ten, including the whistle over wheels and warning before the tunnel.

**M11 World and return** — Matched before, after, reload and next-visit views of each restored signal, station and cleared gang site. Pair map state with local flags, lamps, smoke and people.
- **7** One example of each kind survives fast travel + at least two remain changed after a cold reload.
- **9** Every changed site agrees with its map and save + every kind changes subsequent travel, service or human behaviour beyond decoration.

**M12 Verdict** — Five fresh finishers separately answer “What happened, what did you do, would you play another area?” Keep unprompted recordings. Key the debt lie, sale, empty chain, rescue and final response.
- **7** Three retell three linked beats correctly + three would continue and name a specific playable moment.
- **9** Four retell at least four beats including their responsibility and the last “Here” + four would continue and give a concrete reason grounded in play.

## A · Models and motion
**A1 Hero model** — For each drifter, match cast/hero-1 to hero-3 at front, side, rear and talk distance on Main Street. Repeat at a sprint, mounted and in shade.
- **7** Each is matched to the correct sheet from behind + face, hands and outfit hold without gaps in all three idle angles.
- **9** Each keeps the sheet’s hat, profile, shoulder line, outer garment and signature accessory + no clipping, detached straps or visible model swaps through all transitions.

**A2 Hero motion** — Track feet and prop contacts at native frame rate through two starts, abrupt stops, reversals, ledge vaults and holster-to-aim draws at the ranch and in the duel.
- **7** At least 8/10 moves show weight transfer before direction changes + both draws pass hand to grip to clear barrel to aim in order.
- **9** All ten keep planted boots within 5 cm until lift + gun stays seated in the palm, coat follows the hips and the stop settles without a pose jump.

**A3 Combat animation** — Synchronous side and player clips of ten melee contacts at Tin Hand camp including parry, heavy and finisher. Supply hit-frame distances, both barrel errors at three ranges and an interrupted reload.
- **7** Eight contacts land within 25 cm on the damage frame + recoil and individual rounds match the shot and ammo counts.
- **9** Every contact including the finisher lands within 15 cm + both hip barrels stay under 1° error at all ranges and firing interrupts after exactly the loaded rounds.

**A4 Enemy models** — Unlabelled approach and 2 m turns of Tin Hand cutthroat, bruiser, lookout and dynamiter, coyote, wyrm, bat and crawler. Include rare pairs and Queen beside a car.
- **7** Six of eight roles or species read before attacking + the Queen shows an articulated jaw and recognisable silver body at combat distance.
- **9** All eight read by shape and every rare differs in outline + Queen’s eye, lids, teeth and shedding plates remain attached and clear on the tunnel bend.

**A5 Enemy animation** — Hit one outlaw from left and right with light and heavy attacks. Show four deaths, knockdown and recovery, plus coyote, wyrm, bat and crawler attacks and deaths in place.
- **7** At least three of four hits turn the body away from impact + two distinct falls end on the ground and a survivor rises without a snap.
- **9** All four reactions distinguish direction and force through hips and feet + four distinct human falls and four species-specific anticipation and death sequences land without sliding.

**A6 NPC models** — Capture all 17 townspeople at 30 m in neutral silhouette, then at 2 m and in talk at their workplaces. Match to a shuffled cast key without labels or scenery.
- **7** At least 13/17 silhouettes match + all 17 close views match the correct job and age group.
- **9** All 17 match in silhouette + every close view preserves three preregistered sheet features across the approach, with no shared face mistaken for another.

**A7 NPC animation** — Ten complete work cycles including smith, stable and saloon, interrupted by talk and resumed. Close 10 s voiced samples of Ada, Amos, Wen, Rosa and Sato with timecoded blinks and /p/, /b/ or /m/ sounds.
- **7** Seven tasks keep tool in hand and meet the work surface + four speakers blink and move jaw with phrases.
- **9** All ten tasks contact, pause and resume without snapping + all five speakers form visible lip closures within 100 ms of paired sounds and look toward the listener.

**A8 Mounts, creatures** — Side and low rear tracking on Lazy K level ground and a slope. Three strides each of walk, trot, canter and gallop. Include mount, turn and a running herd.
- **7** Three gaits have distinct footfall sequences + rider stays seated with feet at stirrups on the turn.
- **9** All four show correct beat order with ≤5 cm planted hoof drift on both surfaces + neck and rider lower at speed, dust starts at ground strikes and herd feet follow the slope.

## U · Interface
**U1 Title** — Cold and returning title screen through Play, drifter selection and roof control. Capture desktop and both phone orientations, including the siding, train and sky.
- **7** Title and primary action are readable and unobstructed in all views + four newcomers start without instructions.
- **9** Drifters stand on a siding in the moving world with matching light and perspective + all five reach the selected rider without a false choice, layout jump or wrong body.

**U2 Loading** — Record cold, cached and throttled starts plus first mine descent. Overlay elapsed time, completed loading stages, bar position and first accepted movement.
- **7** Each wait longer than 1 s gives feedback + progress never retreats or reports ready while input is still blocked.
- **9** Every progress advance corresponds to measured work even under throttling + the actual destination comes into view without a blank flash, missing floor or late scenery burst.

**U3 HUD minimal** — Native captures at rest, Ada beside the mare, guns drawn, gap, empty gun, wheel and Queen bite. Count simultaneous action targets excluding movement stick and open wheel options.
- **7** No more than four at rest or seven armed + reticle, health and current target stay clear of prompts.
- **9** Fire, aim, dodge, two skills, tonic and wheel fit, with jump or prompts replacing controls + rope, dynamite, horse, holster and reload are accessible by wheel, ammo is passive and empty guns reload.

**U4 HUD on the phone** — Film real hands and screen in both orientations, ten actions per person per orientation. Five players each move, aim, fire, dodge, use both skills, drink, open wheel, reload and talk at Ada’s porch and a camp.
- **7** At least 90/100 intended actions register first try + all ten actions are reachable in both orientations without controls overlapping.
- **9** At least 98/100 first tries and zero wrong actions + neither thumb hides the target or warning during simultaneous movement and aim, including rotation near the safe edges.

**U5 HUD on desktop** — Keyboard and mouse footage at 1440×900 and 1920×1080. Idle ten seconds, draw, apply a timed effect to self and foe, talk to Ada and return.
- **7** Key labels match actual inputs without touch controls + no panel obscures the target or clips dialogue at either size.
- **9** Desktop bar hides while idle and returns on action + both effects expire on the correct frame within one displayed tick and dialogue reads without resizing.

**U6 Minimap** — Match world and map at two Main Street doors, above and below Long Drop and during one train circuit. Mark four track crossings and approach each on foot.
- **7** Heading and correct exit agree at all four stops + both shop entrances are locatable on foot.
- **9** Height arrows change correctly on descent and ascent with no wrong-floor prompt + the train passes all four landmarks on the map within 1 s of the world.

**U7 Zone map** — Full map and layer changes from ranch to mission, Hanging Houses, Perdition and mine. Record a moving train, two door pins and exploration before and after reload. Cap awarded score at 8 until waived.
- **7** Players select the correct layer and route for four of five destinations + both pins lead to usable doors.
- **9** Hand-drawn terrain and explicit connections let players trace all five including vertical transfers + train position updates in motion and visited ground survives reload. Record raw and capped marks.

**U8 Character and bag** — At the livery, orbit the current rider and mare. Change hat, weapon and tack where supported, compare two items, equip one, sort a full bag and reload.
- **7** Worn items and counts match after equip and reload + four players identify the better item for a stated stat on first inspection.
- **9** Live rider and actual mare match the world through rotation and gear changes + all five compare gains and losses in under 5 s without switching pages or losing selection.

**U9 Quest HUD** — Record tracker, log and actual destination at each Q1–13 handoff. Include a side job interrupted by a boss, resumption, Long Drop levels and the empty cab.
- **7** At least 12/13 next steps match the log and are actionable + no completed objective persists after reopening the save.
- **9** All thirteen show one visible next action with correct height or entrance + the boss order replaces the old task and restores it exactly once afterward.

**U10 Chat and shop** — At Ada, Rosa and Wen with mare nearby, then Fitch, mercantile and daily board. Record 20 timed taps including accept, advance, compare, buy, sell and cancel with balances.
- **7** Each quest talk wins over Mount and pauses danger + all transactions and cancels reconcile, with at least 18/20 intended taps accepted.
- **9** All 20 taps act exactly once with no hidden text + four players compare price and stat change within 5 s and see the daily on opening the board.

**U11 Hints** — Two passes including death and reload through roof jump, tunnel duck, draw, wheel and whistle. Pair a new player with one already performing each input. Include skip.
- **7** Four of five hints arrive before the required action + no debug text or incorrect device glyph appears.
- **9** All five appear only for the unperformed action and once per save + success or dismissal clears them without hiding the next hazard or repeating after reload.

## P · Finish and reliability
**P1 No placeholder** — Inventory sheet and in-world turns of every building type, vehicle, creature and prop family. Check backs, insides and undersides at the bank, camp, lift, freight car and mine.
- **7** All quest-critical objects have finished readable forms + at least 95% of sampled families have complete backs and sides.
- **9** No proxy boxes, blank faces, debug colours or missing surfaces across the inventory + every accessible room has depth, working entry and furnishings appropriate to its use.

**P2 No slop** — Capture every menu and message state at both orientations and desktop, longest player name, subtitles with alerts, boss plus quest, shop plus bag. Check every visible sign, card and prompt against action.
- **7** No obscured action, price, warning or misleading instruction + at most two cosmetic collisions or typos in the entire set.
- **9** Zero clipping, overlaps, duplicates or spelling errors + every label, icon, number and promised action agrees with the result, including after rotation.

**P3 Every square metre** — Map the full traversable area by 20 m cells and every interior. Mark all visited cells on a coverage image. Supply 360° sweeps at 2 m from surfaces, reverse approaches, and full-size clips of ten randomly drawn cells per level plus all flagged faults.
- **7** All sampled routes have continuous ground and closed scenery + at least 90% of sweeps show no floating object, visible seam or popping side.
- **9** Coverage includes every reachable cell, room, shelf and reverse face with no visible gaps or floats + every sample holds through a full turn without popping, stretched surfaces or exposed void.

**P4 Physics** † — §4 route logs and worst clips. Same 80 straight 7 s runs on foot and mounted, 160 angled rides, 50 wall-adjacent eruptions at Perdition and mine, every cage stop both ways and three roof laps. Add two pictures of every stop.
- **7** At most four snags per 80 and eight per 160 angled rides + all cage and roof transfers retain control without trapping or falling through.
- **9** Zero snags in either set, the stopped count beside it, and every stop is against something a player can see and would not try to pass, with no body sunk into it + zero wyrms in walls or buildings, missed decks or forced rescues, including the previously intermittent cage stop.

**P5 Stability** † — Warm the iPhone with 10 minutes of play, then record two consecutive 45-minute runs through town, mine and Queen. Supply OS/browser and console logs, reload counters, allocations per frame and settled memory after each of three identical tours. Test background, graphics loss and death.
- **7** First 30 minutes have zero crashes, forced refreshes or locks, and the settled heap grows under 10 MB a tour (a steady leak passes 30 minutes on a desktop and kills a phone) + save, quest and bag survive death and background return.
- **9** Both full runs recover graphics and finish with no reload, lost state, console error or warning + mean allocation ≤50 KB/frame and no net retained growth from tour one to three after equal settling.

**P6 Frame rate** — Physical phone presentation timestamps synced to both P5 runs. Count distinct frames in (t−1 s, t] at every display refresh without rounding. Hold busy Main Street, storm, mine, raid and tunnel bite for 60 s each or repeat the encounter. Report worst rolling 1 s fps, 99th percentile interval and longest frame per view.
- **7** Every view sustains ≥30 presented fps in its worst full second + no active-play frame takes over 100 ms.
- **9** Every rolling second reaches 60 presented frames at the shipping setting, including the hottest repeat + 99% of intervals are ≤20 ms and none exceeds 50 ms.

**P7 Really done** — Unedited release play by hand on desktop and phone, fresh save through all 13 quests, Count, credits, reload and free ride. Include death/retry, old-save migration, each scene skipped and interrupted in separate replays, and signed §4 results.
- **7** One complete human run reaches the saved ending with ordinary controls and no intervention + restart and migration retain earned progress.
- **9** Desktop and physical phone both finish unassisted on the identical release revision with all §4 checks green + all 15 scenes resume or skip with correct control, reward and next step, including the final tap.
