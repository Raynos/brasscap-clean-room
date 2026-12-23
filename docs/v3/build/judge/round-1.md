# Judge, round 1 (open: the desktop run and the 56 rows are still to come)

What was played, measured and found, on builds from c732d20 to ca01ca9e. Every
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
| Thumb buttons, rest / guns       | 3 or 4 / 7             | c732d20  | pass  |
| "Talk" mounts the mare           | 0 of 262               | 9f7101b  | pass  |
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
"None" is not measured. All of these run again on the build the lead names.

Beyond section 4, on ca01ca9e:

| Check                         | Measured                   | State |
|-------------------------------|----------------------------|-------|
| Choice to first frame, 4x     | 16.0 s (goal 12)           | fail  |
| The same on 1.6 Mbit/s        | 69.8 s, 12.6 MB            | -     |
| First tap starts the sound    | yes, New game and Continue | pass  |
| Seven roof lanes, running on  | 7 of 7 land                | pass  |
| Placed pieces sharing corners | 0, after 125 s, phone      | pass  |

The two load numbers are middles of three, at load averages of 101 to 169, and
both are too long: the Mac was busy, and my server sent code uncompressed, about
5 MB a real host would save. Review's quiet runs on a newer build gave 4.5 s at
4x and 24.8 s at 1.6 Mbit/s after 15 s on the title. The 4x never slows worker
threads, so 4.5 s is a best case. Both are taken again on the ninth.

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

What was great: the hand on the cord and the fall; the ride up the wall; the
Longrope, on foot and on the mare; June's shout and the mare rearing; the duel's
staging; "It's exactly enough."

## Not done in this round yet

- The desktop playthrough, and any play of quests 5 to 13.
- Fight clips, frame by frame, of each weapon, foe and the mare.
- The whole test suite, run once by me on the final build.
- The 56 rows. [rows-sheet.md](rows-sheet.md) says what each still needs.

## Mistakes of mine that were corrected

- Early phone timings came from a page that was not held still; they are void.
- The first load numbers had an idle second browser open; 16.0 s replaces them.
- I first blamed the camera for the beams across the player. It was fault 2.
- Some lost time in quests 3 and 4 was my own robot's. It is not counted.
- 69.8 s on the slow line was measured on a server that did not compress. Void.
