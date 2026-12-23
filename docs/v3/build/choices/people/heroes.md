# The sheepskin and the red blanket

The choice on the siding travels through `TitleAnswer.drifter` and
`rideAddress` to `flags.drifter`. The same flag selects speech. The table in
`src/story/drifters.ts` maps 0 to `drifter-h`, 1 to `spike-h`, and 2 to
`survey-h`. During New game the terrain download starts that one body load.
Continue waits for the validated save. An old save without the flag gets the
courier. The old wardrobe remains available with `?oldbody` or if a body fails
to load.

The opening and the later scenes pose the live player. Handholds follow
sockets on the same skeleton. The Rider page takes a standing copy of that
skeleton and its clothes. Scenes use the same hat bone and hand sockets
regardless of the braid, bag or blanket. The dialogue uses the same words
for all three players. No pronouns, voices, hit volumes, speed, weapon
reach or starter gear were changed.

The two coats are cut to different bodies. Both take the courier's hands
from the wrist down, including the finger curl used for the lift and reins.
The driver carries the maul outside the right thigh while the hand is free.
It moves to a loop behind the belt when the player takes up a weapon, rides
or uses a handhold. It is packed with the clothing and gives no attack.

## Phone comparisons

[New game and the three drifters](drifters.jpg) shows the tenth's text
choices beside the bodies they select. No player files were requested
on that page before a choice.

The two sheets show the running game at 402 × 874 with device scale 3.
The nearer views use the game’s people viewer on Main Street and under
the Mesa House porch. The profile is a true side view alongside the
painting’s three-quarter view. The action views use the live player with
a tracking camera. The last panel of each sheet shows the starting coat.

| | Sheet | Views alongside the paintings | In game |
| --- | --- | --- | --- |
| Driver | [Eight views](spike-sheet.jpg) | [Front](spike-front.jpg) · [Side](spike-side.jpg) · [Back](spike-back.jpg) · [Face](spike-close.jpg) | [Walk, aim, ride](spike-play.jpg) · [New, Rider, Continue](spike-choice.jpg) |
| Surveyor | [Eight views](survey-sheet.jpg) | [Front](survey-front.jpg) · [Side](survey-side.jpg) · [Back](survey-back.jpg) · [Face](survey-close.jpg) | [Walk, aim, ride](survey-play.jpg) · [New, Rider, Continue](survey-choice.jpg) |

## What shipped

| Body | Near triangles | Middle | Far | kB by the first picture | kB with near mesh |
| --- | ---: | ---: | ---: | ---: | ---: |
| Courier | 43,166 | 14,837 | 2,492 | 510 | 999 |
| Spike driver | 43,037 | 13,962 | 2,461 | 559 | 1,102 |
| Surveyor | 39,973 | 13,965 | 2,391 | 516 | 974 |

Triangle counts come from the shipped binaries after packing.
The two new bodies draw in three pieces up close and at middle distance,
one at the far level. Both hats ride on bone 27. The table counts only
the chosen body's files in a cold New game, using packed file sizes
in decimal kB for an ASTC phone. The first picture is the game's `boot:frame`
mark. The first pose uses the middle mesh already in the main file. The
two phone textures and that file are the only body requests before the
mark. The next update can ask for the near mesh. In the roof opening,
the change happened under the fade on this phone simulation. Continue
also requested only the chosen body.

## Differences from the paintings

The shared skeleton keeps the driver's reach and height the same as the
courier's. His shoulders look narrower than in the painting. The sheepskin
is rounder and less shaggy, and the silver in his beard breaks into short
flecks. The surveyor's blanket sits higher across the chest and shows less
of the shirt and brass hardware. The curls, fingers and blanket stripe
lose definition at distance. The blanket uses bone weights, so it can
still meet the sleeve in extreme poses. These views come from a simulated phone.

## Contacts and clothing

`spike_layers` and `survey_layers` return the shirt and trousers with belt
gear, the outer coat, and the boots as separate lists. The surveyor's
trousers tuck into the selected shaft height. The bare hands belong to the
skin mesh. The hat travels separately with bone 27. The game joins the
selected clothing into one draw. The driver's hammer uses the spare back
skirt bone. The duster follows the two side bones, leaving that one free.

Each drifter fetches a single wardrobe on the first change from the starting
clothes. The driver’s file is 481,375 bytes, the surveyor’s 484,422 and the
courier’s 498,499. A preview dresses a separate copy. Returning to the
original outfit restores the pieces from the starting file. The heaviest
near combinations use 43,048 triangles for the driver and 41,239 for the
surveyor. Both keep their own belt equipment through every change.

The [driver](spike-worn.jpg) and [surveyor](survey-worn.jpg) wear their
starting clothes, jacket, vest, canvas duster, serape and breastplate in
that order. In the duster the driver holds his upper arm farther out to
clear the coat while his grip stays in the same place on the shaft.

The existing climb clip still moves the torso. After it runs, the hands
and feet follow the three rungs in each metre of the built ladder. A slide
puts both hands on the rails. At a hatch with no projecting stiles the hands
let go as the top rung drops below the chest. The game still controls the
floor, velocity, mounting, slide and release.

On both timber and rope, each of the four contact points landed within
10 mm of a rung in 92 of 160 samples going up and down. Every sample had
at least one supporting hand and one supporting boot. These are shaft
and sole markers measured on the animated skeleton. The reins check uses
the deformed finger mesh. Its worst gap was 0.047 mm. The gun checks compare
the hands and both revolver and lever-action poses with the courier. The
hammer checks also cut the actual shaft mesh across the grip at all three
levels of detail.

## Rebuild

Use a private copy of the workshop described in [People](../../people.md)
with the fitted `hero-2-target.npz` and `hero-3-target.npz`. Set `WORK` to
the copy. Run the three steps for each name.

```sh
for name in spike survey; do
  for step in fit paint pack; do
    PERSON="$name" bash tools/people/build.sh "$step" H || exit 1
  done
done
```

The three 480 × 600 WebP cards use the near models on Main Street.
The courier holds the strap of the mailbag, the driver balances the maul
on his shoulder, and the surveyor turns to show the tube and compass.
With Vite running, set `BASE_URL` and `AGENT_BROWSER_SESSION` to the
private server and browser. Run `node tools/look/drifter-cards.mjs`.
Pass `courier`, `spike` or `survey` to retake just one. The script keeps
the source captures in `.shots` and caps each card at 35,000 bytes.
