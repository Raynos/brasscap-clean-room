# Play 1: what the combat effects lane fixed

The critic's read is [README.md](README.md). Item numbers are its Broken
numbers; R3 and R5 are its Ranked 3 and 5.

Looked at on desktop (1440x900) and phone portrait (402x874 at 2x), on a
server of this lane's own. Each effect was shot in a staged scene that
freezes the game at the moment it happens, and the fight was also shot
live, unfrozen, 40 frames a run. Then played through with
`tools/look/firstplay.sh`: `.shots/firstplay-fx` (desktop) and
`.shots/firstplay-fx-phone` (phone).

| #  | Cause found                  | Change                     | Commit  |
|----|------------------------------|----------------------------|---------|
| 1  | Bar rule `.xp` hit the span  | Bar scoped; small +XP      | 368d6ca |
| 4  | Width in metres, soft ribbon | Width in pixels, hot core  | 8ab0bf3 |
| 5  | Amber threat arc in the HUD  | Flat chevron at the threat | adaed3a |
| 8  | Pose on the sight line, more | Pose, gloves, grip, star   | 6640d60 |
| 14 | Tails held out, dark lining  | Tails fold round the legs  | 258e5fc |
| R3 | One soft glow disc, 110 px   | Star of flat spikes        | 8ab0bf3 |
| R5 | Phone sizes used on desktop  | Desktop sizes up by a half | 368d6ca |

Other commits: item 5 also has 8ab0bf3 and 2f9f1b0 (the blade's arc);
item 8 has 8ab0bf3 (the flash), 258e5fc (the grip) and 0a4b94d (the
sparks); item 14 began in 5525aa9; R5 has 53e00a6 (the hurt number).

368d6ca is the HUD lane's commit. It took `hud.css` and `hud.ts` whole
while this lane's hunks for items 1 and R5 were in them, so they landed
there.

In each picture the left or upper half is before.

## 1. A line across the screen at a kill

![xp](fx-01-xp.jpg)

Cause: the XP gain is a `<span class="xp">` among the floating numbers.
The XP bar along the bottom edge is `.xp` too, and its rule (`position:
absolute; left: 0; right: 0; height: 3px;` and a dark background) was
written for any `.xp`. The span took it and became a full-width dark
track with the text at its left end.

Change: the bar's rules are `#ui > .xp`. The number is a small brass
"+45 XP" that rises straight up from above the kill for 1.3 s. It starts
0.85 m over the head, clear of the damage number.

Seen after: desktop and phone, "+45 XP" and "+69 XP" over the kill, no
line, in the staged scene and in both plays.

## 4. The gunman's bullet trail is a milky wedge

![tracer](fx-04-tracer.jpg)

Cause: the streak was a ribbon with its width in metres and a soft
gradient across it. A shot that passes a metre from the lens was 60 to
120 px wide.

Change: streaks are drawn as flat facets with the width held in pixels
(a core 1 to 3.6 px wide inside a soft edge 3 to 12 px wide), cut off
0.3 m in front of the lens, and fading to nothing at the tail.

Seen after: desktop, a shot passing the camera is a thin bright line
about 10 px wide. Phone, the same in the staged scene. A real gunman's
shots in the play frames are thin lines.

Base change: one port in `src/base/ports.ts` (`facets`, three lines and
one row in the table) draws a vec4 vertex colour premultiplied, with
alpha below zero as added light. The star, the flash, the streak and the
blade's arc all use it.

## 5. A gold crescent hangs in the air

![crescent](fx-05-crescent.jpg)

Cause: it is not the blade's arc. It is the HUD's warning of a blow
coming from off screen (`mobs.ts`, drawn into `.hurt-dir`): a half
ellipse of amber gradient 132 px long with a dark rim, on a ring 190 px
from the middle of the screen, turned toward the attacker. That is why
it sat at one distance from the centre in every frame the critic listed
and had nothing near it. Found by hiding the whole scene in a frozen
frame: the crescent stayed.

Change: the warning is a flat amber chevron of two facets, 48 px wide,
with a dark rim, its point toward the threat. The mark for a blow that
landed (the red one on the inner ring) is the same chevron in red.

The blade's arc was changed first, on the critic's guess, and stays
changed: it was a soft gold ribbon. It is now a fan of flat cream
facets that lives 0.085 s after the blade passes, is carried
with the drifter (a lunge left it lying where he had been), and is
filled in round the hand on a slow frame (it was one flat plank from
shoulder to hand).

Seen after: 80 live frames of a coyote fight, desktop and phone, no
crescent. Before the change the same run showed one in about one frame
in ten. The chevrons show amber before a bite and red after it.

## 8. The gun view

![gun view](fx-08-gun-view.jpg)

Causes, four of them:

- Aimed, the gun's pose was on the line of sight, so the back of the
  frame covered the target.
- The revolver's grip was built with `taper`, which is centred on its y,
  but placed as if y were its top. It hung loose under the frame and
  stuck out below the fist: the "orange block".
- The gloves are saddle brown. A hand from the eye in sunset light that
  is orange. The hand material also had a gloss the body does not.
- The flash was a few additive particles. And with two guns the left
  one fired while aiming showed only the right.

Change: aimed, the gun sits low and right, canted in, and the target and
the crosshair are clear. The grip joins the frame and the fist lies
along its rake. The gloves are dulled to a grey brown, the sleeve is the
coat's cream with a cuff, and the gloss is off. The flash is a five
point star with a tongue down the barrel, for 0.042 s, sized by how far
the muzzle is from the eye. The gun in view is the one that fires.

Seen after: desktop, revolvers and the lever rifle, hip and aimed, with
and without a shot. Phone, the same four frames with revolvers. The
critic's run had no phone gun view.

## 14. The dodge roll is a dark lump

![roll](fx-14-roll.jpg)

Cause: in the tumble the duster's two tails were carried part of the way
with the thighs and spread wide, so they stood off the tuck as two flat
boards. Their inner face, the lining, was the coat's colour times 0.42,
near black in shade.

Change: each tail folds in two round its own leg, the upper half over
the seat and the lower half along the back of the thigh, and is let go
as he comes up. The lining is the coat's colour times 0.74.

Seen after: desktop and phone, from behind, four moments of the roll.
The tuck is a cream ball with no boards. Left: for about one frame in
the middle of the roll the camera sees the soles of his boots, his dark
trousers and the crown of his hat, and that frame is still dark. Those
are his clothes. Changing them is not this lane's.

## R3. The hit effect is an airbrushed disc

![hit](fx-r3-hit.jpg)

Cause: a blow threw one soft additive glow particle, which on screen was
a 110 px disc of light over the body it landed on.

Change: a star of six or seven flat spikes with an open middle, reaching
0.44 m (0.56 for a crit or a kill), for 0.11 s. Gold and orange for the
drifter's blows, red for blows he takes. The red spray stays; the puff
behind it is smaller and thinner. A bullet on armour throws a small
white star the same way, and a gunman's tell before a shot is a four
point glint (0a4b94d).

Seen after: desktop and phone, the coyote is whole inside the star.

## R5. Combat text is too small on desktop

![text](fx-r5-text.jpg)

Cause: the numbers, plates and target caption had one size for both
devices, set for a phone held near.

Change, desktop only: damage numbers 29 px (crits 42), "DODGE" 22 px in
cream, XP 20 px; enemy name 15 px on a 150 px plate with an 8 px bar
(11 px for an elite or a boss); the target's name 21 px with a 15 px
bar. The number for a blow he takes is a hotter red with a hard black
edge, because red on red sand was the weakest of them.

Seen after: desktop, all of them in one frame. Phone, unchanged.

## Left

- Coins a kill throws are plain white discs with bloom, 15 cm across.
  Not in the list; seen while hunting the crescent.
- Explosions and the bell and blast rings are still soft additive
  shapes. Not in the list.
