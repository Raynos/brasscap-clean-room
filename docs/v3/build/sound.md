# Sound: where it stands

23 December 2026, branch `v3/sound`. **No person has heard any of this. It was
only measured.** Every phone figure is simulated: a made-up small speaker with
nothing under 400 Hz. No iPhone and no Safari has been tested.

## What works

- **The first tap** on the title starts the sound, and the theme plays while
  the world loads. The sound device is opened before the tap, not inside it.
- **The desk.** Effects, beds, music and voices each have a level; all step
  back for a voice, the drifter's own cry most. Nothing goes over -1.2 dB.
- **Scenes.** The opening and the Director's eight have their sounds on named
  marks. In Bess, Hobb and Crowe all else sinks before each small sound.
- **Guns** are recorded, one bang a shot, and the canyon answers from where its
  walls stand. The ground decides the boot; creatures sound when they strike.
- **Voices.** Quests 1 to 4, the raid, and the lines of the eight scenes: 123
  files, each fetched before it is wanted, from 25 m as you walk up to somebody.
  Common foes can call out from where they stand; no such line is recorded yet.
- **Music.** The theme and Main Street are recorded. Everything else is made in
  code, and so is any recording that has not loaded.

## What was measured

- **Loudness**, LUFS: a fight -16.4, the ride in -15.7, a storm -16.7, Main
  Street -19.4 (staged); thrown off the train -13.3, Sato's bank -15.0 (played).
- **The tap**, 5 times each way in turn, 4x slowdown, quiet Mac (load 5 to 7):
  sound calls in the tap 57 ms before, 0.3 ms now; first sound at 0.10 s
  before, 0.05 s now. The page stands 59 ms under the title instead.
- **The eight scenes**, played: 47 of 47 cues heard, the latest 50 ms late.
- **Voices over all else**, 400 to 4000 Hz, in the eight scenes: 8 to 26 dB.
  Only 13.13 is touched, 0.2 s of it, by the Queen's breach. In Crowe's fight,
  guns going, 12.34 to 12.36 stand 9 to 13 dB over all else.
- **Talks** of quests 2 to 4: within 0.1 s of their words, at a sprint too.
- **Voice files:** -18.7 to -16.9 LUFS, none clipped, at most 0.03 s of silence
  before and 0.11 s after, words right to the Whisper check.
- **Files today:** 2.3 MB in `public/audio` and 3.1 MB of voices, 2.8 MB of
  them for one player. No sound file before the tap, 134 kB before the game.
- **Memory:** 6 to 7 MB decoded in a fight, before the last voices.

## What a phone may fetch and hold

24 MB decoded; 12 MB fetched in one sitting of up to two hours; 20 MB for the
whole main story. **Changed by the Lead on 23 December**, from "12 MB to fetch":
the story was 16, then 18, on low estimates of mine, and is 20 because a loop
heard as one now lasts a minute. It moves no more: over it, something shrinks.

| What one phone fetches        | Limit | Estimate |
|-------------------------------|-------|----------|
| Quests 1 to 6 in one sitting  | 12 MB | 11.9 MB  |
| Quests 10 to 13 in one        | 12 MB | 11.5 MB  |
| Whole main story              | 20 MB | 20.2 MB  |

Voices 8.4, with the shouts in a fight; music 10; effects 1.8. **0.2 MB over**:
the loops still to come are cut as near to a minute as they join. The theme
stays at 53 s; longer, it joins badly. Side quests add 4.6 MB more.

## What is still wrong

- Before iOS 16.4 the ring switch may mute the game.
- In the opening, the "m" of "Sam!" (1.04) ends under the fourth whistle.
- The hat scene is being made new; its skip check has to be run on that.
- Howl, snort and saloon: the takes were bad, so they are still made in code.
- The Queen's bite was never measured; Bess's coal is 2 dB over her shovel.

## What is next

Music for fight, train and Queen; boots, blows and pain; new voices and quests 5
to 11, and with them the sitting of quests 1 to 6 is measured; horse and bell;
seven tracks; beds and doors; quests 12, 13; side quests; shouts; the whole sum.

## Tools, in `tools/audio/`

`door.mjs` and `tap.mjs` (first tap), `hear.mjs` (a scene's cues and level),
`fight.mjs` (a boss's words in the fight), `voices.mjs`, `talks.mjs`,
`beasts.mjs` and `shots.mjs` listen to the running game. `bench.mjs` draws a
moment offline, `measure.py` measures it and the voice files. `queue-all.sh`
records, `pack.py` cuts effects, `score.py` makes loops, and
`tools/voice/record.py` records and cuts the lines.
