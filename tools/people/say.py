"""A line of speech as a sound for the browser and a track of mouth shapes.

    python say.py take.wav out-folder larkin-late

The times of the sounds were read off the take's spectrogram by hand; `SHAPES` says what a mouth does for each.
"""
import json
import subprocess
import sys

# how the mouth stands for each sound: moves of the face, 0 to 1
SHAPES = {
    'rest': {}, 'hold': {'press': .25},
    'Y': {'jaw': .22, 'pucker': .60, 'funnel': .25}, 'R': {'jaw': .32, 'pucker': .60, 'funnel': .45}, 'L': {'jaw': .42, 'upperUp': .20, 'lowerDown': .30},
    'EH': {'jaw': .78, 'stretch': .15, 'lowerDown': .45, 'upperUp': .20}, 'IH': {'jaw': .52, 'stretch': .22, 'lowerDown': .40, 'upperUp': .10}, 'IY': {'jaw': .30, 'stretch': .50, 'lowerDown': .45, 'upperUp': .20},
    'AE': {'jaw': .80, 'stretch': .12, 'lowerDown': .45, 'upperUp': .12}, 'AH': {'jaw': .85, 'lowerDown': .40, 'upperUp': .15}, 'AO': {'jaw': .92, 'funnel': .70, 'lowerDown': .25}, 'AA': {'jaw': 1.05, 'lowerDown': .45, 'upperUp': .15},
    'T': {'jaw': .16, 'stretch': .08, 'lowerDown': .30}, 'N': {'jaw': .22, 'lowerDown': .28}, 'D': {'jaw': .18, 'lowerDown': .30}, 'K': {'jaw': .38, 'lowerDown': .22},
    'S': {'jaw': .08, 'stretch': .34, 'lowerDown': .50, 'upperUp': .28}, 'Z': {'jaw': .08, 'stretch': .30, 'lowerDown': .44, 'upperUp': .24},
    'F': {'jaw': .14, 'rollLow': 1, 'upperUp': .40}, 'HH': {'jaw': .62, 'lowerDown': .2}, 'M': {'jaw': .10, 'close': 1, 'press': .3},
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
