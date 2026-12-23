# Sound: where it stands

22 December 2026, branch `v3/sound`. **No person has heard any of this. It was
only measured.** Every phone figure is simulated: a made-up small speaker with
nothing under 400 Hz.

## What works

- **The desk.** Effects, beds, music and voices each have a level. All of them
  step back while somebody speaks. A limiter stops anything above -1.2 dB.
- **The train** is one voice driven by where she is and how fast she goes: four
  uneven exhaust beats, a knock for each wheel at each rail joint, couplings,
  steam, brakes, tunnels. She is recorded, over a code-made version.
- **The canyon answers** a shot from where the walls stand.
- **The ground** decides the boot and the hoof: sand, rock, wood, iron, water.
- **Birds and insects stop** when something is hunting you, before it shows.
- **Places:** rim, canyon, river, street, saloon, mine, mission, storm, rain.
- **Nothing plays twice alike.** Six plays of the code-made revolver used to
  match at 0.78 in their first tenth of a second (1 is identical); then 0.41.
- Three sounds were written long ago and never started: the storm, the wyrm's
  rumble and its burst. They play now. The Queen has plates and a bite of her
  own, made in code, not yet measured.

## What was measured

| Moment, staged   | Before the mix | Now, LUFS |
|------------------|----------------|-----------|
| A fight          | -17.2          | -15.3     |
| The opening      | -14.9          | -15.5     |
| A ride on her    | -16.8          | -18.6     |
| Main Street      | -24.1          | -20.1     |
| A storm          | -14.3          | -15.3     |

- Loudest true peak in any moment: -2.1 dB. The aim is about -16 LUFS overall.
- **What a phone loses**, decibels: revolver 7 to 3, bullet in flesh 16 to 4,
  blunt hit 19 to 4, boot on wood 16 to 5, the maul 12 to 6.
- **Voices.** Three of Story's lines over the train, the street, a fight and the
  opening: a speech recogniser lost no word, through the pretend phone too. It
  is a machine and three lines, and spoken numbers were not counted.
- **Memory:** 3.3 MB of decoded sound on the street, 6.1 in a fight, 7.1 in the
  opening, in Chrome on this Mac.

The plan's section 5.1 has no line for audio. I worked to 24 MB decoded and
12 MB to fetch on a phone. Somebody should agree that or change it.

## Hooks in other lanes' files, each in its own commit

`extras/happenings.ts`, `story/opening.ts`, `game/train.ts`, `game/horse.ts`,
`game/queen.ts`.

## Tools

`tools/audio/`: `moments.mjs` stages a moment, `bench.mjs` draws it offline with
the game's own engine, `measure.py` measures it. `queue-all.sh` records what is
missing, `pack.py` cuts and packs effects, `score.py` makes the music loop.
