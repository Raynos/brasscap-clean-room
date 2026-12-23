# Sound: where it stands

23 December 2026, branch `v3/sound`. **No person has heard any of this. It was
only measured.** Every phone figure is simulated: a made-up small speaker with
nothing under 400 Hz. No iPhone and no Safari has been tested.

## What works

- **The first tap** on the title starts the sound, and the theme plays while
  the world loads. The sound device is opened before the tap, not inside it.
- **The desk.** Effects, beds, music and voices each have a level; all step
  back while somebody speaks. A limiter stops anything above -1.2 dB.
- **Scenes.** The opening and the Director's eight have their sounds on named
  marks. "She falls" is silent from the killing blow to 1.25 s. In Bess, Hobb
  and Crowe the train, place and music sink before each small sound.
- **The train** is one voice, driven by where she is and how fast she goes.
- **Guns** are recorded, one bang a shot, and the canyon answers from where its
  walls stand. The ground decides the boot and the hoof.
- **Creatures** sound when they strike: coyote, wyrm, crawler, cougar.
- **Voices.** Quests 1 to 4, the raid, and the lines of the eight scenes: 123
  files. A line stays up until its voice is done. Files are fetched before they
  are wanted: by quest step, by scene, and from 25 m as you walk up.
- **Music.** The theme and Main Street are recorded. Everything else is made in
  code, and so is any recording that has not loaded.

## What was measured

| Moment                       | LUFS  |
|------------------------------|-------|
| A fight, staged              | -16.4 |
| The ride in, staged          | -15.7 |
| A storm, staged              | -16.7 |
| Main Street, staged          | -19.4 |
| Thrown off the train, played | -13.3 |
| Sato's bank, played          | -15.0 |

- **The tap**, 5 times each way in turn, 4x slowdown, quiet Mac (load 5 to 7):
  sound calls in the tap 57 ms before, 0.3 ms now; first sound at 0.10 s
  before, 0.05 s now. The page stands 59 ms under the title while the device
  opens. On a busy Mac (load 146 to 177) the old way cost 518 to 1,349 ms.
- **The eight scenes** in the running game: 47 of 47 cues asked for and heard,
  the latest 50 ms after its mark.
- **Voices over all else**, 400 to 4000 Hz, in the eight scenes: 8 to 26 dB.
  Only 13.13 is touched, 0.2 s of it, by the Queen's breach.
- **Talks** of quests 2, 3 and 4, offers and hand-ins: every line within 0.1 s
  of its words, but for two first lines when the drifter was set down beside
  Ada (1.4 and 1.5 s). The 25 m rule came after that.
- **Voice files:** -18.7 to -16.9 LUFS, none clipped, at most 0.03 s of silence
  before and 0.11 s after, words right to the Whisper check.
- **To fetch:** 2.3 MB in `public/audio` (134 kB before the game is up) and
  3.1 MB of voices. One player's quest 1 is 846 kB of voice, quest 2 758 kB.
- **Memory:** 6 to 7 MB decoded in a fight and in the opening, measured before
  the newest recordings. Recorded lines add 8 MB at most, and are counted.

The budget on a phone, agreed by the Lead: 24 MB decoded, 12 MB to fetch.

## What is still wrong

- On an iPhone older than iOS 16.4 the ring switch may mute the game. Safari
  still opens the device inside the tap.
- In the opening, the "m" of "Sam!" (1.04) ends under the fourth whistle.
- The hat scene is being made new; its skip check has to be run on that.
- Howl, snort and saloon: the takes were bad, so they are still made in code.
- The Queen's plates and bite were never measured.
- Bess's coal is only 2 dB over her shovel.

## What is next

1. The fight's music, the Queen's, the train's, then the other seven tracks.
2. The rest of the effects: hits, pain, doors, horse, bell, and four more beds.
3. Memory and download again with everything in, on a phone if there is one.

## Tools, in `tools/audio/`

`door.mjs` and `tap.mjs` (first tap), `hear.mjs` (a scene's cues and level),
`fight.mjs` (a boss's words in the fight), `voices.mjs`, `talks.mjs`,
`beasts.mjs` and `shots.mjs` listen to the running game. `bench.mjs` draws a
moment offline, `measure.py` measures it and the voice files. `queue-all.sh`
records, `pack.py` cuts effects, `score.py` makes loops, and
`tools/voice/record.py` records and cuts the lines.
