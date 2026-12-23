# Eleven screen marks before the twelfth pass

My marks out of ten against section 9, before the two repairs. U6 and U11
link to earlier play and have new views below. The other nine pictures are
from the twelfth pass. The title and loading are a new game. The town,
quests, goods, enemies and train placement are staged in the running game.
All phone views are simulated. U4 still needs a run on a real iPhone.

| Row and picture | Mark | What I saw |
| --- | ---: | --- |
| [U1 Title](U1.jpg) | 8 | Three portraits. No walk onto the siding. |
| [U2 Loading](U2.jpg) | 8 | Real stages on a still street. |
| [U3 Minimal](U3.jpg) | 8 | Three at rest, five hurt, seven fighting. |
| [U4 Phone](U4.jpg) | 8 simulated | Seven fit sideways with one foe. |
| [U5 Desktop](U5.jpg) | 8 | The bar sleeps. Effects take close reading. |
| [U6 Minimap](U6.jpg) | 6 | Roads show underground. I lose the engine. |
| [U7 Zone](U7.jpg) | 8 | At the cap. Discoveries fill in on paper. |
| [U8 Rider and bag](U8.jpg) | 9 | Live mare. I can pick out the watch. |
| [U9 Quest](U9.jpg) | 8 | A 90 m bearing survives drawing a gun. |
| [U10 Talk and shop](U10.jpg) | 8 | Clear talk, two guns and cash left. |
| [U11 Hints](U11.jpg) | 6 | Already walking when told to walk. |

At rest, a tonic can still join a prompt when hurt. The desk puts effects
near their owner. The zone map has a separate sheet for the galleries.
Some quest turns still take a camera sweep. Fitch compares each gun.

## The two lowest marks

[U6 after](U6-after.jpg) shows the same cage at 120 and 60 metres, then
Underhalt. The upper passage leaves to the west. The lower one runs east
and branches southwest. Underhalt has the track and a green engine. The
first two views still crowd the cage mark when standing right beside it.

[U11 after](U11-after.jpg) shows the opening just before and after a
forward stroke. The movement lesson leaves on that stroke. Drawing the gun
now defers the map lesson, and opening the map retires it for this save.

The third U11 frame shows the roll cue. I staged the caboose five seconds
before the tunnel after a run on a low deck correctly skipped the cue.
The early shout gives warning. The arrows and ring come up when a roll
will count. A touch on the ring started a roll 0.73 game seconds before
the portal. The drifter crossed onto the low flatcar during that roll.

## The Long Drop

[On the way down, stopped and outside](long-drop.jpg), simulated phone.
The ride started at the upper landing with quest 6 staged. The actual
lever moved the cage. Daylight hid the name and returned it as Brasscap.
The stopped cage kept that name. A forward input walked the rider out.
The first grounded sample outside came at 20.660 game seconds and the
label changed to The Sorrow at 22.677. No intermediate name appeared.

A separate descent exposed a footing correction which moved the rider
out before input. It shares the respawn event with a death. Only a death
can now skip the wait. On the corrected run the name changed 2.02 game
seconds after the first grounded sample. The camera can still catch the
edge of the cage roof and a post as the rider steps out.

## Repeating the checks

Use a muted headless agent-browser session with Vite on port 5313.
Run `node tools/screens/u-rows.mjs` for the pictures, or add
`tunnel lift` for just the two ride checks. The script writes JPEGs
and a sampled lift trace to `.shots/rows`. Close the session and server
before reviewing. TypeScript and 176 focused tests passed across 28 files.
