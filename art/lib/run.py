# Builds the pieces of a pack, or some of them:
#   blender -b --factory-startup -P art/lib/run.py -- street [crate barrel ...] [--look]
# writes art/<pack>/glb/<piece>.glb (not in git: `node tools/packs/make.mjs` packs them for the game).
# --sheet puts them all in one picture, .shots/art/<pack>.png; --keep pictures what is there already.
# --look also renders each level of each piece side by side to .shots/art/<piece>.png, for judging
# shapes; how a piece looks is judged in the game.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path[:0] = [HERE]
args = sys.argv[sys.argv.index('--') + 1 :]
look = '--look' in args
sheet = '--sheet' in args
keep = '--keep' in args
args = [a for a in args if not a.startswith('--')]
pack, only = args[0], args[1:]
sys.path.insert(0, os.path.join(ROOT, 'art', pack))
import kit  # noqa: E402

__import__('pieces')
out = os.path.join(ROOT, 'art', pack, 'glb')
names = [n for n, (_, o) in kit.PIECES.items() if (n in only or not only) and o.get('pack', pack) == pack]
for n in only:
    if n not in kit.PIECES:
        raise SystemExit(f'no piece {n} in {pack}: ' + ' '.join(kit.PIECES))
if not keep:
    for n in names:
        kit.build(n, out)
if look:
    import look as L

    os.makedirs(os.path.join(ROOT, '.shots', 'art'), exist_ok=True)
    for n in names:
        L.render(os.path.join(out, n + '.glb'), os.path.join(ROOT, '.shots', 'art', n + '.png'))
if sheet:
    import look as L

    os.makedirs(os.path.join(ROOT, '.shots', 'art'), exist_ok=True)
    for lod in (0, 1):
        L.sheet([os.path.join(out, n + '.glb') for n in names], os.path.join(ROOT, '.shots', 'art', f'{pack}{lod or ""}.png'), lod=lod)
