# The 56 rows: what each still needs before it can be scored

For the first full scoring, on the eighth merge. It holds no marks and no
opinions, so either judge may read it. The tests are in
[judge-kit.md](../../checks/judge-kit.md).

- **ready**: played or measured already; one look on the new build confirms it.
- **picture**: a still or a short clip on the new build settles it.
- **play**: somebody has to play it, or a check has to run.
- **outside**: needs newcomers, listeners or a real iPhone. It gets the part an
  agent can see, marked "agents only" or "simulated", and is listed apart.

A row whose take is missing on the day is written "not seen", never guessed.

## Ready (6)

| Row | What is there | One look more                         |
|-----|---------------|---------------------------------------|
| W1  | phone, 211 s  | uncut to the hat, phone and desktop   |
| M7  | live fights   | rerun warnings and the killing blow   |
| U2  | 4x, 1.6 Mbit  | strip of the bar; the mine descent    |
| U3  | live buttons  | rerun `live.mjs hud`                  |
| U9  | quests 1 to 4 | quests 5 to 13 in the log only        |
| U11 | quests 1 to 4 | second pass after a reload            |

## A picture or a short clip (21)

| Row | Take                                                          |
|-----|---------------------------------------------------------------|
| G1  | Street, Ada, Queen, High Rim, guns; one unbroken minute       |
| G2  | six sites at 2 m, still and turning                           |
| G3  | Ada and the mare from sun to shade; three lamps               |
| G4  | lift, mission, Hanging Houses, Mother Lode, duel, tunnel bite |
| G5  | seven regions, ground and skyline, names hidden               |
| G6  | gallop, cart, shots into timber, wyrm, storm                  |
| W4  | eight attacks before the blow, no labels                      |
| A1  | three drifters, four sides, sprint, saddle, shade             |
| A2  | starts, stops, turns, vault, draw, frame by frame             |
| A3  | ten blows with the distance at contact; barrels; reload       |
| A4  | eight foes at 2 m and as outlines; the Queen by a car         |
| A5  | hits from two sides, two strengths; four deaths               |
| A6  | 17 townspeople at 30 m as outlines, then at 2 m               |
| A7  | ten jobs, stopped by talk and resumed; five faces speaking    |
| A8  | four gaits from the side, flat and slope; hoof drift          |
| U1  | title, desktop and phone both ways, first and return visit    |
| U5  | 1440 x 900 and 1920 x 1080, idle, armed, talking              |
| U6  | small map at doors, Long Drop, and one train lap              |
| U7  | whole map, its layers, the train moving, after a reload       |
| U8  | rider and mare live, two items compared, a full bag           |
| P1  | every family of building, car, beast, prop: backs, insides    |

## To play or run (23)

| Row | Take                                                          |
|-----|---------------------------------------------------------------|
| W2  | every named stop, out and back                                |
| W3  | quests 5 to 13, with saves to start from                      |
| W5  | seven bosses, both phases (`bosses.mjs`)                      |
| W6  | raid won, a contract, the payroll run; duel is done           |
| W7  | Rim Run, mirrors, wild grey; fence and bottles are done       |
| W8  | five finds, from the rumour to the reward                     |
| W9  | three trips of 15 minutes, gaps timed                         |
| W10 | by the marker to Rosa, Wen, mission, boarding point           |
| W11 | raid, stampede, stranded stage: answered, then a revisit      |
| W12 | the train in each quest and tune, with a time for each        |
| M1  | ten minutes in town before quest 8, ten after                 |
| M2  | level and pay at every quest offer and gate                   |
| M3  | four services found from the well; every open door            |
| M4  | every card, on and off, against its words                     |
| M5  | first gun, contract, hunt; parts at the range; the car        |
| M6  | three spells of 20 minutes, dull moments timed                |
| M8  | whistle, wall, two fences, trees, saddle fire                 |
| M9  | both fighters in view, per camp (`live.mjs`); six handoffs    |
| M11 | a signal, a station, a cleared site: before, after, reload    |
| U10 | 20 taps: accept, buy, sell, compare, cancel                   |
| P2  | every menu and message, phone both ways and desktop           |
| P3  | gallery of cells, full turns, drawn at random                 |
| P4  | `world.ts`, `stops.mjs`, every cage both ways, roof laps      |

## Outside (6)

| Row | What an agent can still see         | What it then needs         |
|-----|-------------------------------------|----------------------------|
| M10 | cue list, states, loudness, words   | five listeners             |
| M12 | whether the story's beats are shown | five new players           |
| U4  | reach and first-try taps, simulated | a real iPhone, five people |
| P5  | memory, garbage, console, simulated | a warm iPhone, 45 minutes  |
| P6  | frame times alone on a calm Mac     | a real iPhone              |
| P7  | an agent's run as far as it gets    | a person's full run        |

W1, W5, W7, M3, M6, M10, M12, U1, U4, U7, U8 and U10 also hold tests that ask
several newcomers. Those tests are never a yes here, so these rows stay at 8 or
under until people have played. U7 is capped at 8 by the review rules.

The lead's rulings: all picture rows are taken on the one build the lead names,
in one evening light. Testers are agents only, so a test that asks newcomers is
never a yes. U4, P5 and P6 are scored on the simulated phone and say so.

## Order on the day

1. The checks that count: `world.ts`, `live.mjs`, `long.mjs`, `stops.mjs`.
2. The gallery and the clips: all 21 picture rows in one evening light.
3. The desktop playthrough, which also gives U5, U9, U10, U11 and M9.
4. Bosses and quests 5 to 13 from saves: W3, W5, W12, M2, M11.
5. The long ones last: W2, W8, W9, M1, M6. If time ends, these are "not seen".
