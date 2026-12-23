# Judge, round 1 (open: quests 6 to 13 and most of the 56 rows still to come)

What was played, measured and found, on builds from c732d20 to 973c8e84. Every
phone number is **simulated**: a 402 x 874 page at 3x on a Mac. Heat, memory
pressure and real Safari are not proved. Marks for the 56 rows are not here.

## The checks of section 4

| Check                            | Measured               | Build    | State |
|----------------------------------|------------------------|----------|-------|
| Straight runs on foot, 80        | 0 snags, 30 stopped *  | c732d20  | fail  |
| The same on the mare, 80         | 0 snags, 29 stopped ** | c732d20  | part  |
| Wyrms surfacing by a wall        | 0 of 106               | c732d20  | pass  |
| Attacks with under 1 s warning   | 6 of 762, 1 in doubt   | c732d20  | fail  |
| Blows a minute, standing still   | 33 (mark 40)           | c732d20  | pass  |
| Hip gun barrels off the mark     | 0.00 degrees           | c732d20  | pass  |
| Thumb buttons, rest / guns       | 3 / 7 (marks 4 and 7)  | 973c8e84 | pass  |
| "Talk" mounts the mare           | 0 of 262 ***           | 973c8e84 | pass  |
| Killing blow nobody saw coming   | -                      | -        | none  |
| Hero and foe both seen, blades   | 19 of 30 camps at 95%  | 9f7101b  | fail  |
| Near surface over 15%, drawn     | 1 of 840 pictures      | 9f7101b  | fail  |
| Garbage a frame, phone / desktop | 379 / 475 KB (mark 50) | c732d20  | fail  |
| Reloads in 30 min, real iPhone   | -                      | -        | none  |
| Memory over three tours          | 243, 237, 241 MB       | 9be2f1d  | pass  |
| Rolling speed, worst view        | -                      | -        | none  |
| Longest wait in a boss fight     | -                      | -        | none  |
| Queen hidden or blocked          | -                      | -        | none  |
| Console errors and warnings      | several                | ca01ca9e | fail  |

\* By picture one of the 30 was a snag. \*\* Ten of the 29 stops were looked at.
\*\*\* 9 of the 262 talks went to Pim's ore cart. "None" is not measured. The runs,
mare, wyrms, warnings, blows, guns and lens were not run on 973c8e84: the lead
has them run once, on v3/eleventh.

Start of a new game on 973c8e84, on a quiet Mac, simulated, middles of three:

| Phone made slower by          | From the choice | From opening |
|-------------------------------|-----------------|--------------|
| 4x, page only                 | 4.7 s           | 5.2 s        |
| 4x, worker threads as well    | 7.5 s           | 8.0 s        |
| 1.6 Mbit/s, quick tap         | 43.2 s          | 44.0 s       |
| 1.6 Mbit/s, 15 s on the title | 28.9 s          | 44.0 s       |

9.11 MB in 45 files, at most: that count could hold a few files asked for just
after the first picture (mended in 41642d3f, not measured again). Black from about 3.9 to 5.3 s after the choice at 4x. On
ca01ca9e: the first tap starts the sound, seven of seven roof lanes land, and no
placed pieces share corners.

## Played as a stranger: phone, portrait, quests 1 to 4

The worst faults, in order of worth. Pictures are in `r1/`.

1. Amos's death does not show: they stand and smile with the hat through their
   face (`amos-shot-but-standing.jpg`). Scenes, Story. Mended on 5ed6f18d, seen
   by me: hat, shot, hand in the dust, "Amos." (`amos-dies-and-it-shows.jpg`).
2. Triangles many metres long across the town (`stretched-pieces.jpg`). Props.
   Mended, seen by me on the phone.
3. The first gap between the cars caught every runner (`roof-gap.jpg`). Story.
   Mended, seen by me.
4. Random events run over the story: the bottle shoot answers "Not now", and a
   panel stays up through the ranch quest (`not-now-trouble.jpg`). Story.
5. In the raid, wave 2 stands idle 65 m away until it is found
   (`raid-wave-nowhere.jpg`). Beasts. Mended on 5ed6f18d for waves 1 and 2; two
   of wave 3 still stood 46 to 49 m off for about 15 s.
6. The duel needs two taps and never says so (`duel-says-nothing.jpg`). Beasts.
7. Old flat bodies beside the new ones, in one picture. People. Coming with the
   eighth merge.
8. The bad fence stops shots through its gaps and above its top rail
   (`fence-stops-shots.jpg`). Town.
9. A man walks on air over the ranch house (`walks-over-the-roof.jpg`). Town.
10. The wheel picks by direction, not by what the thumb is on
    (`wheel-slide.jpg`). Screens.

## Desktop to quest 4, then quest 5 on the phone (Story's bot played, I watched)

Desktop was 27 minutes on 3d403075, 1440 x 900; quest 5 was on 973c8e84.
"Said mended" means the lane says so and I have not looked yet.

1. The mouse no longer turns the view after a talk. Solid. Said mended,
   tenth.
2. The siege of the Lazy K has nobody in it (`siege-with-nobody-in-it.jpg`), and
   the chase ends in one frame (`the-catch-is-one-frame.jpg`). Said mended,
   eleventh.
3. A foe that breaks off cannot be hurt (`coyote-immune.jpg`), and foes come back
   after 75 s. Beasts. Said mended, tenth.
4. Quest 4's card says Amos dies (`the-card-that-tells-you-amos-dies.jpg`).
   Mended on e20ed7cb, seen by me on desktop.
5. Two bruisers stand through the stair at the Halt
   (`bruiser-in-the-stair.jpg`). Beasts.
6. The Deacon's bar covers the acolyte's name, and "Read the page" waits 52 s
   without saying why (`deacon-two-bars-and-a-silent-wait.jpg`). Screens, Story.
7. Agnes looks masked; Ignacio's fist is in the face
   (`agnes-mask-ignacio-fist.jpg`). People.

What was great: the hand on the cord and the fall; the ride up the wall; the
Longrope, on foot and on the mare; June's shout and the mare rearing; the duel's
staging; "It's exactly enough."; the ledger page, "Sold by Rio Calder".

## Not done in this round yet

- Quests 6 to 13.
- Fight clips, frame by frame, of each weapon, foe and the mare.
- The whole test suite, run once by me on the final build.
- The 56 rows. [rows-sheet.md](rows-sheet.md) says what each still needs.

## Mistakes of mine that were corrected

- Early phone timings came from a page that was not held still; they are void.
- The first load numbers had an idle second browser open; the table above
  replaces them.
- I first blamed the camera for the beams across the player. It was fault 2.
- Some lost time in quests 3 and 4 was my own robot's. It is not counted.
- 69.8 s on the slow line was measured on a server that did not compress. Void.
- The page froze once in the Deacon's fight with the bot inside it. A slow page
  later was the bot, by profile. The freeze itself was never caught; one clean
  run went past it.
