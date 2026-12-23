# Four beasts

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
