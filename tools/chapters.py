#!/usr/bin/env python3
"""Makes public/chapters/*.json: real saves a bot left at each quest, for the page that opens a chapter.

  python3 -I tools/chapters.py <folder with player.mqNN.S.json> <world stamp of the running game>

The stamp (`__bc.game.worldStamp`) lets the drifter wake where the save was made. With an old one the game
still loads the save, and he wakes at the nearest hitching post.
"""
import json
import pathlib
import sys

SRC, STAMP = pathlib.Path(sys.argv[1]), sys.argv[2]
OUT = pathlib.Path(__file__).resolve().parent.parent / 'public/chapters'
PICK = {
    '02': 'player.mq02.0', '03': 'player.mq03.0', '04': 'player.mq04.0', '05': 'player.mq05.0', 'deacon': 'player.mq05.5',
    '06': 'player.mq06.0', '07': 'player.mq07.0', '08': 'player.mq08.0', 'bess': 'player.mq08.3', '09': 'player.mq09.0',
    'hobb': 'player.mq09.3', '10': 'player.mq10.0', '11': 'player.mq11.0', '12': 'player.mq12.0', 'crowe': 'start.crowe16',
    '13': 'player.mq13.1', 'queen': 'player.mq13.3',
}
# (the bot stood in the river when she was next: he starts where he stood after her, on the wharf)
AT = {'hobb': 'player.mq09.ready'}
# (a fight opened by itself starts with a few tonics: the bot had drunk his on the way)
FIGHTS = ('deacon', 'bess', 'hobb', 'crowe', 'queen')
OUT.mkdir(parents=True, exist_ok=True)
for name, src in PICK.items():
    d = json.loads((SRC / f'{src}.json').read_text())
    if name in AT:
        d['pos'] = json.loads((SRC / f'{AT[name]}.json').read_text())['pos']
    if name in FIGHTS:
        t = next(b for b in d['bags'] if b and b['id'] == 'tonic_small')
        t['count'] = max(6, t['count'])
    d['world'] = STAMP
    d['hp'] = 9999  # (the game brings it down to his most)
    (OUT / f'{name}.json').write_text(json.dumps(d, separators=(',', ':')))
print(len(PICK), 'chapters')
