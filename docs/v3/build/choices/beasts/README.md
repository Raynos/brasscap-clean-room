# Beasts of the mesa

The first row of each comparison comes from the cast sheet. Below it are
the old and new rigs at the same scale, including the rare on the right.
The neutral camera uses flat shading. The fight strips use the game camera
on a simulated 402 × 874 screen at 3× with tier=phone. Each starts with
four common enemies placed near the player and their combat AI active.
The test keeps the player alive. The scene is otherwise clear of spawns.

Motion rows show travel into a turn, anticipation through recovery, a
hit from either side followed by stagger, and death through settling.
The last row samples a full second every four frames at 60 Hz. Each black
outline has a 60 px wide cell. The game lengthens short attacks to give
a full second before damage, including any time spent in the air.
CPU is elapsed time inside CreatureBody.update averaged over four bodies
for 128 frames, excluding brains, navigation, physics and rendering.
Draw counts use per-mesh render callbacks across passes. Storage includes
the index, attributes of all three levels and the skeleton matrix array.

## Coyote

The old silhouette had a long tube for a muzzle and sharp bent sticks
for hind legs. The new eye sits under a brow, the muzzle narrows, the
black saddle breaks over dusty flanks, and the ghost has a tall pale ruff.
For the leap she lowers her chest, leads with the forepaws and raises
the brush. The hind feet could still fold closer under the body.

The old mesh had 600 triangles. The new common has 3,200 / 1,706 / 490.
In the simulated fight all four appeared together for 84 frames. Peaks
were eight draws total, two per animal and 16,636 submitted triangles.
Mesh and skeleton storage was 198,440 bytes per animal. The mean body
update was 0.034 ms per animal over 512 samples. At 30 and 60 Hz through
a 0.55 rad/s turn at 1.8, 4.6 and 8 m/s, planted paw centre drift stayed
below 0.01 mm on level ground. The base leap winds up for 0.50 s. The
game extends it to 0.55 s, then the animal travels for 0.45 s.

## Canyon Wyrm

The warning is a ridge of broken shale at the booked eruption point.
Eight stones lift and scatter. The cap stays underground until the strike,
then four toothed plates part. The river animal carries four swept horns.
The old tube had 868 triangles. The new common has 6,560 / 1,656 / 430
and uses 355,492 bytes. In the simulated fight four were drawn together
for 93 frames. Peak submissions were eight draws, two per animal, and
32,864 triangles. A body update averaged 0.016 ms over 512 samples.
One of the four erupted during the run. At close range its back can
obscure the player. The neutral view cuts the new rig at ground level.
The old view includes the section below ground. The sign row zooms in
on the lifting stones. It returns to full scale as the animal rises.

## Deep Crawler

The old eight legs swung from one point each. A bent knee now places
each foot. At 30 and 60 Hz the worst planted drift stayed below 0.01 mm
on level ground at Queensguard scale. The test goes forward and sideways
at 1.4, 3.3 and 6 body units per second, turning at 0.7 rad/s. The attack
strip shows the sting, leap and rare pincers. The split crystal crown
leaves the barb a path. The raised claws read best from an angle.

The old mesh had 930 triangles. The new common has 3,654 / 1,638 / 368,
using 201,688 bytes. In the simulated fight all four were drawn together
for 80 frames. Peaks were eight draws, two per animal and 17,136 triangles.
Two melee attacks fired. Mean update was 0.042 ms over 512 samples.
Direct sunlight can still wash the indigo out of the top of the shell.

## Cave Bat

The membrane follows the elbow, wrist, four fingers and trailing feet.
The ghost has higher ears, long points and a white bib. A common bat
spanned up to 0.951 m in flight, 0.503 m near the end of the warning
and 0.926 m on braking. The warning lasts one second after the game
extends it. The camera looks slightly up at the new bat. The old bat
was seen from slightly above, at the same scale.

The old mesh had 501 triangles. The new common has 2,876 / 1,166 / 170
and uses 162,772 bytes. In the simulated fight all four were drawn for
77 frames, with peaks of eight draws, two per animal and 11,582 triangles.
Mean update was 0.011 ms over 512 samples. Two swoops began. After the
first wide frame the strip crops in on the first attacker from 0.27 to
1.37 seconds. The white parry cue briefly covers much of this small foe.

## Vulture

Six primaries on each hand spread in the glide. The wrists fold for the
swoop, feet reach past the breast and the wings flare on the way out.
The Bone Picker has a heavier ruff, pale coverts and a red eye. The extra
strip shows the rig landing and lifting off. Combat AI stays airborne.
The wingtips still bunch together when seen edge on during the turn.

The old mesh had 474 triangles. The new one has 3,110 / 1,876 / 362 and
uses 260,664 bytes. Four appeared together for 78 simulated phone frames,
peaking at eight draws, two per bird, and 17,476 submitted triangles.
Mean body time was 0.023 ms over 512 samples. The fight strip follows one
bird through 1.28 s of the swoop. In rig space the span closed from
2.28 m to 1.34 m. Both sets of talons settled within 3 mm of the ground.

## Lazy K longhorns

The stock comparison shows the sheet, old boxes and new herd. The last two
rows show grazing and raising the head with a weight shift. On the simulated
phone the first five views match the old pens. The last view moves east to
the open range. In the follow-up strip the resting steer lies east of the rack.
The herd now mixes solid, belted, pied and dark-backed coats.

The old standing prop had 344 triangles. The new standing steer uses 892
near and 304 at 60 m. Lying down it uses 756 and 280. The nine animals
in this build share one skin and one draw per pass. Across colour and shadow
we saw two draws, with 4,928 triangles per pass from the pens and 5,516
from the range. Each animal switches independently. The muzzle rose from
3 cm to 1.02 m on the flat. Four planted soles stay fixed. Two solid boxes
follow the barrel and neck at each animal's yaw and placement scale.
Collision stays fixed through head turns, so the horn tips are decorative.

## Rattler

A 32-segment spine carries two rows of diamonds. The jaws open, fangs
unfold and the neck draws into an S as the rattle shakes to one side.
The king has a deeper chestnut hide, raised brows and a seven-piece
rattle. The bite reaches 1.20 m from the local origin on the contact
frame. The old body had 438 triangles. The new one uses 4,308 / 1,558 /
414 and 210,424 bytes. Four were drawn together for all 128 simulated
phone frames. Peak submissions were eight draws and 23,464 triangles.
Mean body time was 0.032 ms over 512 samples. The attack flash can
obscure the fangs. The body near the tail still folds tightly at full
extension. The close crops follow one attack from coil through recoil.

The later distance strip shows the darker diamonds on olive at 10, 6
and 3 m in the simulated game camera, cropped in pairs. Directly above,
the dark patches hold up better than at a grazing angle.

## Giant Scorpion

Five amber links rise above a dark hooked barb. The old common had 870
triangles. The new one has 3,678 / 1,630 / 352, using 201,688 bytes.
The eight-foot solver is shared with the mine crawler at the smaller
0.90 m body length. The emperor has a wider shield, dark crushers and
ivory tips. The pincers have teeth on both edges and a gap of 15 cm
at rest, 37 cm in warning and 3 cm at the pinch. Some teeth disappear
when viewed from directly in front.

In the simulated phone fight, four were visible for 75 frames with
25,328 triangles and eight draws at peak. Mean body time was 0.036 ms
over 512 samples. The extra strip shows the 1.05 s sting, a low gather
and the emperor opening both claws.

## Cougar

A low 0.72 m back, broad cheeks, rounded ears, a long tail and a black
tip distinguish the cat. The Painted Cougar carries its tail higher
and has a brick-red ridge. The first two extra rows show the ears fold,
chest drop by 0.23 m and forepaws lead. The third shows a single swipe.
The smaller ears sit farther apart, the brow slopes over narrow eyes
and the deeper jaw opens in the crouch to show both fangs. The tail
can overlap the face when viewed from directly in front.

The old mesh had 588 triangles. The new one has 3,784 / 1,836 / 412,
using 210,288 bytes. Four were together for 80 frames in the simulated
phone fight. Six crops follow one pounce. Peaks were eight draws and
18,584 submitted triangles. Mean body time was 0.053 ms for 512 samples.
The shared coyote and cat foot solver now releases a paw that would be
pulled past its reach when speeds change abruptly. On a flat turning
course at 30 and 60 Hz, planted paw drift was below 0.01 mm.

## Main Street dog

[The dog](dog-motion.jpg) shares the coyote skeleton and foot placement.
A separate brown and white coat, floppy ears, white blaze and wagging tail
fit in 1,352 triangles. The standing shoulder is 0.50 m high. There is one
dog in Brasscap and one draw, with no extra shadow pass or combat body.

[Simulated street views](dog-simulated.jpg) advance the patrol between
shots. The dog crosses Main Street, sniffs and sits by the porch. F and
the [touch prompt](dog-prompt.jpg) each started the wag. A nearby shot
sent the dog behind the trough. The dog returns after the noise stops.
The dog tilts its head for a still player and steps to 1.05 m on use.
The crown is 0.614–0.621 m high while seated. Street walkers steer round
the dog and take the kneeling pair together. The walker tests leave over
0.75 m to a stationary dog. A running dog can still cross someone's path.

[The yard gate](yard-simulated.jpg) adds a 1.40 m pied steer facing
the rail and a dark steer under the lean-to. All eleven cattle share
one skin. The simulated inspection submitted 6,720 triangles per pass
beside the gate. Some views also drew the moving shadow pass. A sage
bush 35 cm from the pied steer's root was cleared without moving the
other nine animals. [The shoulder](shoulder-simulated.jpg) follows the
blade down to the elbow. The pale patch crosses the joint. The change
brings a standing steer to 896 triangles near and a lying one to 744.

[The worker-built yard](yard-worker-simulated.jpg) starts from New Game
on the title screen. The worker returned all eleven placements. One skin
with 55 bones reached the simulated gate view, 6,592 triangles per pass.
The live dog test also plays the step, sit and wag against the kneeling
courier. Peak hand distance from the moving crown was 2.82 cm across
30 and 60 Hz.
