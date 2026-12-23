# Sound: where it stands

23 December 2026, branch `v3/sound`. **No person has heard any of this. It was
only measured.** Every phone figure is simulated: a made-up small speaker with
nothing under 400 Hz. No iPhone and no Safari has been tested.

## What works

- **The first tap** on the title starts the sound, and the theme plays while
  the world loads. Before, a new game was silent until a second touch.
- **The desk.** Effects, beds, music and voices each have a level; all step
  back while somebody speaks. A limiter stops anything above -1.2 dB.
- **The opening** has its sounds on their frames: chain, whistle, maul, fall,
  splash. No music until Sato's bank.
- **The train** is one voice, driven by where she is and how fast she goes.
- **Guns** are recorded, one bang a shot, and the canyon answers from where its
  walls stand. The ground decides the boot and the hoof.
- **Creatures** sound when they strike: coyote, wyrm, crawler, cougar.
- **Music.** The theme and Main Street are recorded. Everything else is made in
  code, and so is any recording that has not loaded.
- **Voices.** A line stays up until its voice is done. A person's lines are
  fetched as you walk up. `tools/voice/record.py` records them (Story's cast).

## What was measured

| Moment                       | LUFS  |
|------------------------------|-------|
| A fight, staged              | -16.4 |
| The ride in, staged          | -15.7 |
| A storm, staged              | -16.7 |
| Main Street, staged          | -19.4 |
| Thrown off the train, played | -13.3 |
| Sato's bank, played          | -15.0 |

- The aim is about -16 overall.
- **Echo under the shot:** revolver 10 to 18 dB, rifle 13 to 17, coach gun 7 to
  12, by place.
- **Voices** in four scenes and three talks of quests 1 and 2, in the running
  game: each begins within 0.06 s of its words and is said to its end, never
  two at once, the music down to 0.4. With voices off a scene keeps its time.
- **To fetch:** 2.3 MB in `public/audio`; 134 kB of it before the game is up.
- **Memory:** 6 to 7 MB decoded in a fight and in the opening, measured before
  the newest recordings. Recorded lines add 8 MB at most, and are counted.

The plan's section 5.1 has no line for audio. I worked to 24 MB decoded and
12 MB to fetch on a phone. Somebody should agree that or change it.

## What is still wrong

- **No voice is in the game yet.** For quests 1 to 4 and the raid 36 recordings
  are missing: the Mac's memory gate is shut (swap 9.6 GB, limit 8).
- On an iPhone older than iOS 16.4 the ring switch may mute the game.
- The skip check in the coat scene was red once, on slow frames. The limit was
  loosened and it has not been run since.
- Howl, snort and saloon: the takes were bad, so they are still made in code.
- The rockfall is 5 dB over its old self on the pretend phone.
- The Queen's plates and bite were never measured.
- One take of each track was made for most; nobody chose by ear.

## What is next

1. The 36 lines, then quest by quest as Story says the words are final.
2. A fight's music, then the Queen's, the train's and the other seven tracks.
3. The rest of the effects: hits, pain, doors, horse, bell, and beds for the
   rim, river, mine and mission.
4. Memory and download again with everything in, on a phone if there is one.

## Hooks in other lanes' files, each in its own commit

`entry.ts`, `train.ts`, `horse.ts`, `queen.ts`, `mobs/mob.ts`, `rpg/rpg.ts`,
`quests/questlog.ts`, `extras/happenings.ts`, `story/opening.ts`, `director.ts`,
`story.ts`, `chase.ts`, `held.ts`, `ui/panels.ts`, `tools/check-files.ts`.

## Tools, in `tools/audio/`

`door.mjs` (first tap), `voices.mjs` (scenes), `talks.mjs`, `beasts.mjs` and
`shots.mjs` listen to the running game under the browser's own sound rule.
`bench.mjs` draws a moment offline, `measure.py` measures it. `queue-all.sh`
records, `pack.py` cuts effects, `score.py` makes loops.
