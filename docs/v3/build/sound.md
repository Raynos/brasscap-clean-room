# Sound: where it stands

23 December 2026, branch `v3/sound`. **No person has heard any of this. It was
only measured.** Every phone figure is simulated: a made-up small speaker with
nothing under 400 Hz. No iPhone and no Safari has been tested.

## What works

- **The first tap** on the title starts the sound, and the theme plays while
  the world loads. The sound device is opened before the tap, not inside it.
- **The desk.** Effects, beds, music and voices each have a level; all step
  back for a voice, the drifter's own cry most. Nothing goes over -1.2 dB.
- **Scenes.** The opening, the Director's eight, the boarding at Underhalt and
  the bell in the well have their sounds on named marks.
- **Guns, blows, boots and cries** are recorded. The ground decides the boot;
  each of the three drifters cries out at a pitch of their own.
- **Voices.** Every line in the script: the story, the side quests and all 54
  shouts, 477 files, each fetched before it is wanted, from 25 m as you walk
  up to somebody and from 65 m before a foe who will shout.
- **Music.** Iron is the main theme: four notes nearly alone, then the tune.
  Recorded too: the fight, the train, Main Street, the Queen, Crowe's fight,
  the Deacon's fight. Everything else is made in code, and so is any recording
  that has not loaded.

## Voices: two models, one for each person

Jake chose Fish Audio on 23 December; its credit stands under the sound
settings (`licences.md`). Fish speaks for those first heard in quest 5 or later
(`fish` in `tools/voice/cast.json`). Whoever spoke before keeps their VoxCPM2
voice, so nobody changes voice on the way. Both start from the same clip of a
person, so the others can be switched later, each whole.

## What was measured

- **Iron's level:** range 10.8 LU in the take, 3.7 in the game; its quietest
  two seconds were at -37 dB and are at -30. The playing was not touched.
- **Loops:** about -20.4 LUFS each, over a minute, none clipped.
- **The scenes**, played: 64 of 64 cues heard, the latest 50 ms late.
- **Voices over all else**, 400 to 4000 Hz: 8 to 26 dB in the scenes, 5 to 16
  in the fights with Crowe, the Deacon and Lou.
- **Voice files:** -18.7 to -16.7 LUFS, none clipped, words right to the
  Whisper check. Words that only sound alike were passed by their spelling,
  not by an ear.

## What a phone may fetch and hold

24 MB decoded; 6 to 7 in a fight, measured before the last voices. Fetched:

| What one phone fetches        | Limit | Measured |
|-------------------------------|-------|----------|
| Quests 1 to 6 in one sitting  | 12 MB |  9.2 MB  |
| Quests 10 to 13 in one        | 12 MB |  8.4 MB  |
| Whole main story              | 20 MB | 14.9 MB  |

Added up from the files, as if all of it were asked for. Side quests add
4.5 MB of voices, each track still to come about 0.8 MB.

## What is still wrong

- Before iOS 16.4 the ring switch may mute the game.
- In the opening, the "m" of "Sam!" (1.04) ends under the fourth whistle.
- Small talk that has no number in the script is still silent.
- Jubal's 28.01 is heard by the checker as "Hold thunders", Ignacio's 33.20 as
  "set a Mass".

## What is next

Music for the mine, the canyon, Boot Hill, the run out of the mine, the count
at the end; the people shipped with VoxCPM2 through Fish Audio, each whole;
drums of the fight on their own; horse, bell, howl, saloon, doors and some
beds, all still made in code. A person has to listen: Ma Hobb and Lou first,
then Iron.

## Checks that run by themselves

- `bash tools/audio/listen.sh` writes down the game's own output, at the last
  node of the mix, muted on the Mac, at each place, scene and fight; `lines`
  does so for every recorded line. Red: silence, clipping, a line that is
  missing, too soft beside the rest or cut off, two tunes at once. With
  `prove` it must turn red on the title and with the sound turned down.
- `python -B tools/voice/record.py files` hears every finished voice file and
  holds its first and last sounds against the take (needs the takes).

## Tools, in `tools/audio/`

`door`, `tap`, `hear`, `fight`, `voices`, `talks`, `beasts` and `shots.mjs`
listen to the running game; `bench.mjs` draws a moment offline, `measure.py`
measures. `queue.sh` records, `pack.py` cuts effects, `score.py` makes loops,
`tools/voice/record.py` records and cuts the lines.
