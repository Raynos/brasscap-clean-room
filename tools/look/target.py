#!/usr/bin/env python3
"""Remaster targets: paint a media still as the finished remaster with codex.

  tools/look/target.py golden/canyon-d hud/fight-p ...   # ids under docs/media, no .jpg
  tools/look/target.py --all                             # the standing list below
  tools/look/target.py --jobs 4 --force golden/canyon-d

Each frame is sent to the codex CLI's image tool with one shared brief (the
style Jake picked on 2026-12-02: faceted, but rich) and saved as
docs/look/target/<name>.jpg at the size of the still. One image takes about
four minutes. Scratch (the prompt, codex's log) goes under $TMPDIR.

Always look at the result. Reject and re-run a target that moved the camera,
changed the layout or the palette, added text, or went photorealistic.
A target is direction, not a specification: see docs/LOOK.md.
"""
import concurrent.futures as cf
import os
import pathlib
import subprocess
import sys
import tempfile

REPO = pathlib.Path(__file__).resolve().parents[2]
MEDIA = REPO / 'docs' / 'media'
OUT = REPO / 'docs' / 'look' / 'target'

BRIEF = """The attached image golden.png is a screenshot of a stylised third-person Western action game running in a browser. The place is a railroad town on a red-rock mesa above a deep canyon, at the end of a long sunset, with silver mines inside the rock.

Use your image generation tool to create a "shipped PS5 remaster" paint-over of this exact frame and save it as mockup.png in the current directory, in the same aspect ratio and orientation.

Keep exactly: the camera position and lens, the composition, every building, landmark, prop and character in the same place and pose, the light direction and the long shadows, and the frame's own palette (outdoors: hot gold sunlight, red-orange rock with pale strata bands, violet-purple shade, brass and lamp-yellow accents; underground: warm lamplight on grey-brown rock, cold silver-blue in the lode). If the frame shows a HUD, keep every HUD element exactly as it is. Add no new gameplay elements, no new text, no logo and no new HUD.

Raise only the rendering quality:
- light: soft ambient occlusion in every joint and under every object, warm bounce light from the sunlit ground, a dark contact line where things meet the ground, windows and lamps that glow as real light sources with a room visible behind the glass
- air: dust hanging in the low sun, depth haze that sorts the frame into planes, a sunset sky with layered clouds lit gold from below
- ground: packed dirt and sand with wagon ruts, hoof prints, pebbles and drifted edges; dry grass tufts, sagebrush and cactus thinning toward the paths; no bare flat colour
- rock: layered sandstone with ledges, cracks and talus at the foot of every cliff
- buildings: plank siding, trim, shingles, tin and adobe that show their material and their wear; every prop sits in the ground
- people and animals: believable proportions, a face and hands made of clean chiselled planes, layered clothing and gear

Art style: premium low-poly. Forms stay faceted and planar, with visible flat facets on rock and simple strong silhouettes, but done richly: bevelled edges that catch the light, many more small facets and secondary shapes, a subtle gradient and grain inside each facet. No painted brush texture and no smooth organic sculpting. Stay stylised; do not make it photorealistic.

Save the generated image itself as mockup.png. Do not composite, mask or paste any part of golden.png into it, not even to restore the HUD or text: an imperfect HUD in the painting is fine.

After saving, reply with one line stating the file path and its size in pixels. If you have no image generation tool available, say so plainly and do not draw the image with code.
"""

# The standing list: every golden lens on desktop, and the phone frames a player lives in.
ALL = [
    'golden/main-street-d', 'golden/town-from-above-d', 'golden/saloon-d', 'golden/depot-d',
    'golden/long-drop-d', 'golden/needles-d', 'golden/lazy-k-d', 'golden/mission-from-boot-hill-d',
    'golden/mission-d', 'golden/high-rim-d', 'golden/perdition-d', 'golden/canyon-d',
    'golden/widows-needle-d', 'golden/camp-d', 'golden/west-portal-d', 'golden/hollow-d',
    'golden/pump-house-d', 'golden/mother-lode-d', 'golden/storm-d',
    'golden/main-street-p', 'hud/talk-p', 'hud/fight-p', 'hud/exploring-p', 'hud/riding-p',
    'features/train-roof-p', 'combat/tin-hand-p', 'combat/wyrms-p', 'combat/boss-silver-queen-p',
]


def paint(frame: str, scratch: pathlib.Path, force: bool) -> str:
    name = frame.split('/')[-1]
    src = MEDIA / f'{frame}.jpg'
    out = OUT / f'{name}.jpg'
    if not src.exists():
        return f'NO SUCH FRAME {frame}'
    if out.exists() and not force:
        return f'have {out.relative_to(REPO)}'
    d = scratch / name
    d.mkdir(parents=True, exist_ok=True)
    subprocess.run(['magick', str(src), str(d / 'golden.png')], check=True)
    (d / 'prompt.txt').write_text(BRIEF)
    mock = d / 'mockup.png'
    mock.unlink(missing_ok=True)
    with open(d / 'codex.log', 'w') as log:
        subprocess.run(
            ['codex', 'exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', str(d), '-i', str(d / 'golden.png'), '-'],
            input=BRIEF, text=True, stdout=log, stderr=subprocess.STDOUT,
        )
    if not mock.exists():
        return f'FAILED {frame} (see {d / "codex.log"})'
    # codex sometimes "restores the HUD" by pasting the original frame back over its own painting, and
    # hands back the screenshot it was given; a target that close to its source is not a target
    diff = subprocess.run(['magick', 'compare', '-metric', 'RMSE', str(d / 'golden.png'), str(mock), 'null:'], capture_output=True, text=True).stderr
    try:
        same = float(diff.strip().split('(')[-1].rstrip(')')) < 0.03
    except ValueError:
        same = False
    if same:
        return f'FAILED {frame}: the result is the source frame unchanged (see {d / "codex.log"})'
    size = subprocess.run(['magick', 'identify', '-format', '%wx%h', str(src)], capture_output=True, text=True).stdout
    w, h = (int(v) for v in size.split('x'))
    # portrait stills are stored at 402x874: keep the target at twice that so it can be read
    if w < 600:
        w, h = w * 2, h * 2
    # the model paints at its own size: scale to cover, then crop the overflow evenly
    subprocess.run(['magick', str(mock), '-resize', f'{w}x{h}^', '-gravity', 'center', '-extent', f'{w}x{h}', '-quality', '84', str(out)], check=True)
    return f'ok {out.relative_to(REPO)}'


def main() -> int:
    args = sys.argv[1:]
    force = '--force' in args
    jobs = 4
    if '--jobs' in args:
        jobs = int(args[args.index('--jobs') + 1])
        del args[args.index('--jobs'):args.index('--jobs') + 2]
    frames = ALL if '--all' in args else [a for a in args if not a.startswith('--')]
    if not frames:
        print(__doc__)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    scratch = pathlib.Path(os.environ.get('LOOK_SCRATCH') or tempfile.mkdtemp(prefix='brasscap-target-'))
    fail = 0
    with cf.ThreadPoolExecutor(jobs) as ex:
        for r in ex.map(lambda f: paint(f, scratch, force), frames):
            print(r, flush=True)
            fail |= r.startswith(('FAILED', 'NO SUCH'))
    return fail


if __name__ == '__main__':
    sys.exit(main())
