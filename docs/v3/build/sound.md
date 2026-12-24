# Sound: where it stands

24 December 2026, branch `v31/sound`. **No person has heard any of this. It was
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
- **Voices.** The story, the side quests and all 54 shouts, each fetched before
  it is wanted, from 25 m as you walk up to somebody and from 65 m before a foe
  who will shout.
- **Music.** Iron is the main theme: four notes nearly alone, then the tune.
  Recorded too: the fight, the train, Main Street, the canyon, the mine, Boot
  Hill, the run out of the mine, the count, the way home and the bosses. Made
  in code is what has not loaded.

## Voices: one model for everybody

Jake chose Fish Audio on 23 December; its credit stands under the sound
settings (`licences.md`). Since 24 December every recorded line is spoken by
it, 640 files, from the first clip VoxCPM2 made of each person. A line that is
not recorded stays words on the screen.

## What was measured

- **Iron's level:** range 10.8 LU in the take, 3.7 in the game; its quietest
  two seconds were at -37 dB and are at -30. The playing was not touched.
- **Loops:** about -20.4 LUFS each, over a minute, none clipped.
- **The scenes**, played: 64 of 64 cues heard, the latest 50 ms late.
- **Voices over all else**, 400 to 4000 Hz: 8 to 26 dB in the scenes, 5 to 16
  in the fights with Crowe, the Deacon and Lou.
- **Voice files:** each heard by the recogniser as it ships, and its first 40
  and last 80 ms held against the take. Before 24 December a fixed threshold
  cut soft last sounds ("rails" became "rail"); all were cut again. Words that
  only sound alike were passed by their spelling, not by an ear.

## What a phone may fetch and hold

24 MB decoded. The files of the whole main story, each fetched once, for one
drifter: 8.6 MB of voices, 12.4 MB of music, 2.2 MB of effects, 23 MB in all.
**That is over the 20 MB we set ourselves**, by the seven new tunes. No step of
a quest asks for more than 45 s of speech at once; a test holds that.

## What is still wrong

- Before iOS 16.4 the ring switch may mute the game.
- In the opening, the "m" of "Sam!" (1.04) ends under the fourth whistle.
- Small talk numbered 72 to 94 and 101 is recorded, but not cut and not in the
  game: words on the screen. So are the takes that failed a measure, some 50 of
  the houses, the road, what money buys and those who came home.
- "set a Mass" is what the recogniser hears in Ignacio's 33.20.

## What is missing for a 9

A 9 means: with closed eyes one knows where one is, who is near and how the
fight goes. From the first table of `tools/audio/listen.sh`:

| Stop          | Music | World | What it lacks                         |
|---------------|-------|-------|---------------------------------------|
| Main Street   |  -29  |  -30  | Who is near: small talk half silent   |
| The mesa      |  -28  |  -21  | The tune lies 7 dB under the wind     |
| Boot Hill     |  -29  |  -30  | Nothing found                         |
| The mine      |  -31  |  -25  | The tune lies 6 dB under the cave     |
| The train     |  -50  |  -19  | Its tune is next to nothing, 31 under |
| The fiddler   |  -33  |  -30  | A line beside him is 7 dB clear       |
| Canyon        |  -28  |  -23  | The tune lies 5 dB under the wind     |
| Crowe, scene  |  -33  |  -24  | Nothing found; lines 19 dB clear      |
| Crowe, fight  |  -31  |  -22  | The tune does not follow the fight    |

(dBFS in the game's own output. Speech is at least 12 dB over the rest, but for
the fiddler. The Queen, the Deacon, Bess, Hobb, the count and every line one by
one were not listened to this way yet.)

1. **How the fight goes.** The music is one loop from the first shot to the
   last. It wants a second layer, drums on their own, that comes in when a boss
   turns and drops away when he is nearly down. `score.ts` has the place for
   it; no tune has the file.
2. **Who is near.** The rest of the small talk, recorded.
3. **Where one is.** Horse, bell, howl, saloon and doors are still made in
   code; they are the sounds one knows a place by.
4. **An ear.** No person has listened. `listen.md` says where to begin.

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
