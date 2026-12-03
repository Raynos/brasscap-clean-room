# Builds the before-and-after board: .shots/board/index.html plus resized
# pictures, every golden lens as before, now and its painting.
#
#   python3 tools/look/board.py   (from the repo root)
#
# Reads board-notes.json beside this file (the words and the critic's scores:
# bring them up to date first), "now" from docs/media/golden, the paintings
# from docs/look/target, and "before" from .shots/board-before, which is the
# golden folder as it was on 1 December:
#
#   mkdir -p .shots/board-before
#   git archive 68fa9c3 docs/media/golden | tar -x --strip-components 3 \
#     -C .shots/board-before
#
# The page is published by hand as the artifact NEXT.md links.
import json, os, subprocess, html

ROOT = os.getcwd()
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '.shots/board')
BEFORE = os.path.join(ROOT, '.shots/board-before')
AFTER = os.path.join(ROOT, 'docs/media/golden')
TARGET = os.path.join(ROOT, 'docs/look/target')
os.makedirs(OUT, exist_ok=True)
notes = json.load(open(os.path.join(HERE, 'board-notes.json')))

LENSES = [
    ('main-street', 'Main Street'), ('saloon', 'The Brass Bell'), ('town-from-above', 'Brasscap from above'),
    ('depot', 'The depot'), ('lazy-k', 'The Lazy K'), ('long-drop', 'The Long Drop'),
    ('high-rim', 'The high rim'), ('needles', 'The Needles'), ('mission', 'The mission'),
    ('mission-from-boot-hill', 'The mission from Boot Hill'), ('perdition', 'Perdition'),
    ('canyon', 'The canyon'), ('camp', 'The stockade camp'), ('west-portal', 'The west portal'),
    ('widows-needle', "The Widow's Needle"), ('storm', 'The dust storm'),
    ('hollow', 'The Hollow'), ('pump-house', 'The pump house'), ('mother-lode', 'The Mother Lode'),
]
PHONE = ['main-street', 'saloon', 'canyon', 'hollow', 'mother-lode', 'perdition']


def pic(src, name, width):
    dst = os.path.join(OUT, name)
    subprocess.run(['magick', src, '-resize', f'{width}x', '-quality', '80', dst], check=True)
    return name


rows = []
for lens, title in LENSES:
    b = pic(os.path.join(BEFORE, f'{lens}-d.jpg'), f'{lens}-before.jpg', 1100)
    a = pic(os.path.join(AFTER, f'{lens}-d.jpg'), f'{lens}-after.jpg', 1100)
    t = pic(os.path.join(TARGET, f'{lens}-d.jpg'), f'{lens}-target.jpg', 1100)
    score = notes['scores'].get(lens)
    tag = f'<span class="score">critic: {score} of 10</span>' if score else ''
    rows.append(f'''
  <section class="lens" id="{lens}">
    <h2>{html.escape(title)} {tag}</h2>
    <div class="three">
      <figure><img src="{b}" alt="{html.escape(title)}, 1 December" loading="lazy"><figcaption>Before, 1 December</figcaption></figure>
      <figure><img src="{a}" alt="{html.escape(title)}, now" loading="lazy"><figcaption class="new">Now</figcaption></figure>
      <figure><img src="{t}" alt="{html.escape(title)}, target painting" loading="lazy"><figcaption>Target painting</figcaption></figure>
    </div>
  </section>''')

phone = []
for lens in PHONE:
    b = pic(os.path.join(BEFORE, f'{lens}-p.jpg'), f'{lens}-p-before.jpg', 402)
    a = pic(os.path.join(AFTER, f'{lens}-p.jpg'), f'{lens}-p-after.jpg', 402)
    phone.append(f'<figure><img src="{b}" alt="{lens} on the phone, 1 December" loading="lazy"><figcaption>Before</figcaption></figure>'
                 f'<figure><img src="{a}" alt="{lens} on the phone, now" loading="lazy"><figcaption class="new">Now</figcaption></figure>')

li = lambda xs: '\n'.join(f'      <li>{x}</li>' for x in xs)
page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brasscap remaster: before and after</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@500;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* Layout: where it stands first, then every golden lens as before, now and the painting it aims at. */
:root {{
  color-scheme: dark;
  --ground: #17131a; --panel: #221c26; --line: #3a3140; --ink: #efe6da; --dim: #a99c96;
  --brass: #e2a544; --good: #7fd1b9; --bad: #f08a6b;
  --display: "Zilla Slab", Rockwell, Georgia, serif;
  --body: "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif;
}}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; background: var(--ground); color: var(--ink); font-family: var(--body); font-size: 16px; line-height: 1.5; }}
main {{ max-width: 1800px; margin: 0 auto; padding: 28px 20px 64px; display: flex; flex-direction: column; gap: 34px; }}
h1 {{ font-family: var(--display); font-size: 34px; line-height: 1.1; margin: 0 0 10px; text-wrap: balance; }}
h2 {{ font-family: var(--display); font-size: 22px; margin: 0 0 10px; text-wrap: balance; display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; }}
h3 {{ font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); margin: 0 0 6px; }}
p {{ margin: 0; max-width: 72ch; }}
.dim {{ color: var(--dim); }}
.score {{ font-family: var(--body); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--dim); }}
.state {{ background: var(--panel); border: 1px solid var(--brass); border-radius: 6px; padding: 18px 20px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; }}
.state > div {{ min-width: 0; }}
.state ul {{ margin: 0; padding-left: 18px; }}
li + li {{ margin-top: 6px; }}
.three {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }}
.phones {{ display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }}
figure {{ margin: 0; display: flex; flex-direction: column; gap: 6px; min-width: 0; }}
figure img {{ width: 100%; height: auto; display: block; border-radius: 4px; border: 1px solid var(--line); }}
figcaption {{ font-size: 13px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--dim); }}
figcaption.new {{ color: var(--brass); }}
@media (max-width: 1000px) {{ .state {{ grid-template-columns: 1fr; }} .three {{ grid-template-columns: 1fr; }} .phones {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }} h1 {{ font-size: 27px; }} }}
</style>
</head>
<body>
<main>
  <header>
    <h1>Brasscap remaster: before and after</h1>
    <p class="dim">{notes['lede']}</p>
  </header>

  <section class="state">
    <div>
      <h3>Where it stands</h3>
      <ul>
{li(notes['stands'])}
      </ul>
    </div>
    <div>
      <h3>What changed</h3>
      <ul>
{li(notes['changed'])}
      </ul>
    </div>
    <div>
      <h3>Still open</h3>
      <ul>
{li(notes['open'])}
      </ul>
    </div>
  </section>
{''.join(rows)}

  <section>
    <h2>On the phone</h2>
    <div class="phones">
      {''.join(phone)}
    </div>
  </section>
</main>
</body>
</html>
'''
open(os.path.join(OUT, 'index.html'), 'w').write(page)
size = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
print(len(os.listdir(OUT)), 'files', round(size / 1e6, 1), 'MB')
