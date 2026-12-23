#!/usr/bin/env python3
"""Read the script aloud against a clock: every line through macOS `say` at 165 words a minute, plus 0.35 s of breath.

  python3 tools/story/clock.py            times what is new or changed, writes src/story/secs.json, prints what drags
"""
import hashlib, json, subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "src/story/secs.json"
CACHE = Path(tempfile.gettempdir()) / "brasscap-clock"
CACHE.mkdir(exist_ok=True)
lines = json.loads(subprocess.run(["npx", "tsx", "tools/story/lines.ts"], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
secs, by = {}, {}
for l in lines:
    f = CACHE / (hashlib.sha1(l["text"].encode()).hexdigest() + ".aiff")
    if not f.exists():
        subprocess.run(["say", "-r", "165", "-o", str(f), l["text"]], check=True)
    info = subprocess.run(["afinfo", "-r", str(f)], capture_output=True, text=True).stdout
    dur = float(next(x for x in info.splitlines() if "estimated duration" in x).split(":")[1].split()[0])
    secs[l["id"]] = round(dur + 0.35, 2)
    by.setdefault(l["id"].split(".")[0], []).append((l["id"], secs[l["id"]], l["who"], l["text"]))
OUT.write_text(json.dumps(secs, indent=0) + "\n")
for q, ls in by.items():
    print(f"quest {q}: {len(ls)} lines, {sum(len(x[3].split()) for x in ls)} words, {sum(x[1] for x in ls):.0f} s")
print("over 7 s:")
for ls in by.values():
    for i, s, who, text in ls:
        if s > 7:
            print(f"  {i} {who} {s:.1f} s  {text}")
