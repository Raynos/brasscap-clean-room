"""A line of speech as a sound for the browser and a track of mouth shapes.

    python say.py take.wav out-folder larkin-late

The times of the sounds were read off the take's spectrogram by hand; `SHAPES` says what a mouth does for each.
"""
import json
import subprocess
import sys

# how the mouth stands for each sound: moves of the face, 0 to 1
SHAPES = {
    'rest': {}, 'hold': {'press': .18},
    'Y': {'jaw': .10, 'pucker': .38, 'funnel': .12}, 'R': {'jaw': .15, 'pucker': .42, 'funnel': .28}, 'L': {'jaw': .22, 'upperUp': .12, 'lowerDown': .15},
    'EH': {'jaw': .40, 'stretch': .22, 'lowerDown': .25, 'upperUp': .10}, 'IH': {'jaw': .26, 'stretch': .28, 'lowerDown': .20}, 'IY': {'jaw': .15, 'stretch': .48, 'lowerDown': .24, 'upperUp': .12},
    'AE': {'jaw': .36, 'stretch': .18, 'lowerDown': .22}, 'AH': {'jaw': .48, 'lowerDown': .16, 'upperUp': .10}, 'AO': {'jaw': .52, 'funnel': .42, 'lowerDown': .10}, 'AA': {'jaw': .68, 'lowerDown': .20, 'upperUp': .08},
    'T': {'jaw': .10, 'stretch': .10, 'lowerDown': .18}, 'N': {'jaw': .13, 'lowerDown': .14}, 'D': {'jaw': .10, 'lowerDown': .16}, 'K': {'jaw': .20, 'lowerDown': .10},
    'S': {'jaw': .06, 'stretch': .30, 'lowerDown': .36, 'upperUp': .18}, 'Z': {'jaw': .06, 'stretch': .26, 'lowerDown': .30, 'upperUp': .14},
    'F': {'jaw': .10, 'rollLow': .85, 'upperUp': .30}, 'HH': {'jaw': .36}, 'M': {'jaw': .10, 'close': 1, 'press': .3},
}
LINES = {
    # You're late, and you're dusty. Coffee's hot. Sit.
    'larkin-late': [
        (0, 'rest'), (.06, 'Y'), (.17, 'R'), (.24, 'L'), (.34, 'EH'), (.45, 'IY'), (.54, 'T'), (.66, 'AE'), (.77, 'N'), (.86, 'Y'), (.94, 'R'), (1.02, 'D'),
        (1.10, 'AH'), (1.21, 'S'), (1.30, 'T'), (1.42, 'IY'), (1.56, 'IY'), (1.70, 'rest'), (1.92, 'rest'), (2.02, 'K'), (2.12, 'AO'), (2.23, 'F'), (2.31, 'IY'), (2.40, 'Z'),
        (2.48, 'HH'), (2.58, 'AA'), (2.68, 'AA'), (2.76, 'T'), (2.88, 'rest'), (2.98, 'rest'), (3.06, 'S'), (3.13, 'S'), (3.20, 'IH'), (3.29, 'T'), (3.44, 'hold'), (3.7, 'rest')],
}


def main(wav, out, name):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', 'highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=7,apad=pad_dur=0.4',
                    '-ar', '48000', '-ac', '1', '-c:a', 'aac', '-b:a', '96k', '-map_metadata', '-1', f'{out}/{name}.m4a'], check=True)
    keys = LINES[name]
    names = sorted({m for _, s in keys for m in SHAPES[s]})
    json.dump({'moves': names, 'keys': [[t] + [SHAPES[s].get(m, 0) for m in names] for t, s in keys]}, open(f'{out}/{name}.json', 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main(*sys.argv[1:])
