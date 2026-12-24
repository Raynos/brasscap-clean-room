#!/usr/bin/env python3
"""What is in the game's own output (listen.mjs wrote it down): numbers, no ears.

  listen.py [stop ...]     one row a stop; RED for whatever is wrong; leaves 1 if anything is

Every tune and every line is looked for in what came out, by laying the file itself over it: "heard" means that the
very recording was there, not that the game asked for it. Levels are dBFS over the whole stop.
  lines  heard to their end, of those begun      least  the line that stands least over all else, dB (400 to 4000 Hz)
  tune   which tunes, and how much of the time   two    the longest time two of them sounded at once, seconds
  silent the longest time under -60 dBFS         four   when the four notes went by (in which tune, how alike: 1 is alone)
RED: nothing recorded, the title still up, the sound off or the mix mute; a place or a fight with no tune; a tune asked
for that never came or stops dead; two tunes at once over 6 s; a line that is not there, is cut, or is less than 6 dB
over all else; a hole of over 4 s where the game does not ask for one; a clipped peak; a game too slow to be judged.
"""
import json
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.fft import irfft, next_fast_len, rfft
from scipy.signal import butter, resample_poly, sosfiltfilt

ROOT = Path(__file__).resolve().parents[2]
IN = ROOT / ".shots/audio/listen"
SR = 12000
TEN = SR // 10
TUNES = json.loads((ROOT / "src/audio/score.json").read_text())["tracks"]
FOUR = json.loads((ROOT / "tools/audio/four.json").read_text())
VOICED = json.loads((ROOT / "src/story/voiced.json").read_text())
# (what plays on each occasion, read from the game's own table)
CUE = dict(re.findall(r"^  (\w+): \{ track: '(\w+)'", (ROOT / "src/audio/score.ts").read_text(), re.M))
# (the game wants it still there: foley.ts, and the end)
STILL = {"count": 8, "falls": 5, "cord": 6, "daylight": 5}


@lru_cache(None)
def file(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def lay(part, ref):
    """How alike `part` is to the likeliest stretch of `ref`, and where that begins (samples)."""
    if len(ref) < len(part):
        return 0.0, 0
    n = 1 << int(np.ceil(np.log2(len(ref) + len(part))))
    c = irfft(rfft(ref, n) * np.conj(rfft(part, n)), n)[: len(ref) - len(part) + 1]
    e = np.concatenate([[0], np.cumsum(ref**2)])
    under = np.sqrt((e[len(part) :] - e[: len(e) - len(part)]).clip(1e-9) * ((part**2).sum() + 1e-9))
    i = int(np.abs(c / under).argmax())
    return float(abs(c[i]) / under[i]), i


def level(x):
    return 20 * np.log10(np.sqrt((x**2).mean()) + 1e-6) if len(x) else -120.0


def mean(v):
    return 10 * np.log10(np.mean([10 ** (q / 10) for q in v]) + 1e-12)


def longest(mask, step):
    best = run = at = 0
    for i, m in enumerate(mask):
        run = run + 1 if m else 0
        if run > best:
            best, at = run, i - run + 1
    return best * step, at * step


@lru_cache(None)
def shape(t):
    """A tune at 4 kHz, round again for two seconds, ready to have a piece laid over it: its spectrum, and the strength of each stretch."""
    ref = resample_poly(file(ROOT / "public/audio" / TUNES[t]["base"]["file"]), 1, 3).astype(np.float32)
    ref = np.concatenate([ref, ref[:LOW]])
    e = np.concatenate([[0], np.cumsum(ref.astype(np.float64) ** 2)])
    n = next_fast_len(len(ref) + LOW, real=True)
    return rfft(ref, n), np.sqrt((e[LOW:] - e[:-LOW]).clip(1e-9)), n


LOW = 2 * SR // 3


def tunes(music, a):
    """For each second: the tunes that are in it, how alike, and where in the tune that is."""
    out = []
    for i in range(int(a) * SR, len(music) - 2 * SR, SR):
        part, fits = music[i : i + 2 * SR], {}
        if level(part) > -58:
            low = resample_poly(part, 1, 3).astype(np.float32)[:LOW]
            own = np.sqrt((low.astype(np.float64) ** 2).sum()) + 1e-9
            for t in TUNES:
                f, under, n = shape(t)
                c = np.abs(irfft(f * np.conj(rfft(low, n)), n)[: len(under)]) / under / own
                at = int(c.argmax())
                if c[at] > 0.3:
                    fits[t] = (float(c[at]), at * 3 / SR)
        out.append(fits)
    # (two tunes in one key are alike for a moment: it is only there if its place in the file goes on with the clock)
    def goes_on(i, t):
        n = TUNES[t]["frames"] * 1152 / 32000
        return any(0 <= j < len(out) and t in out[j] and abs((out[j][t][1] - out[i][t][1] - (j - i) + n / 2) % n - n / 2) < 0.05 for j in (i - 1, i + 1))
    return [{t: v for t, v in f.items() if goes_on(i, t)} for i, f in enumerate(out)]


def four_notes(heard, whole, a):
    got = []
    for t, f in FOUR.items():
        tune = file(ROOT / "public/audio" / TUNES[t]["base"]["file"])
        for at in f["at"]:
            for i, h in enumerate(heard):
                if t in h and h[t][1] <= at < h[t][1] + 1:
                    b = int((int(a) + i + at - h[t][1]) * SR)
                    n = int(sum((2, 1, 1, 4)[: f["notes"]]) * f["short"] * SR)
                    s, ref = whole[b : b + n], tune[int(at * SR) :][:n]
                    if len(s) >= 0.8 * n:
                        got.append(f"{b / SR:.0f} s ({t}, {lay(s[: len(ref)], np.pad(ref, 600))[0]:.2f})")
    return got


def spoken(said, ends, voice, rest, red):
    band = butter(2, [400, 4000], "bandpass", fs=SR, output="sos")
    v4, r4 = sosfiltfilt(band, voice), sosfiltfilt(band, rest)
    whole, over = 0, []
    for t, w in said:
        p = ROOT / "public/voice" / f"{w}.mp3"
        if not p.exists():
            red.append(f"{w}: there is no such file")
            continue
        ref = file(p)
        on = np.where(np.abs(ref) > np.abs(ref).max() * 0.03)[0]
        ref = ref[on[0] : on[-1] + 1]
        head, tail = ref[: int(0.7 * SR)], ref[-int(0.5 * SR) :]
        a = max(0, int((t - 0.1) * SR))
        near = voice[a : a + int(1.3 * SR) + len(head)]
        r, at = lay(head, near)
        b = a + at
        if r < 0.3 or level(voice[b : b + len(head)]) < -60:
            red.append(f"{w} is not heard")
            continue
        end = b + len(ref)
        if end + 600 < len(voice) and lay(tail, voice[max(0, end - len(tail) - 600) : end + 600])[0] < 0.3:
            by = next((e for e in ends if t + 0.05 < e < end / SR), None)
            red.append(f"{w} is cut off" + (f" {by - b / SR:.1f} s into its {len(ref) / SR:.1f}" if by else " before its end"))
            continue
        whole += 1
        k = [(level(v4[i : i + TEN]), level(r4[i : i + TEN])) for i in range(b, end - TEN // 2, TEN)]
        top = max(v for v, _ in k)
        k = [q for q in k if q[0] > top - 18]
        over.append(mean([v for v, _ in k]) - mean([e for _, e in k]))
        if over[-1] < 6:
            red.append(f"{w} stands only {over[-1]:.0f} dB over the rest")
    return whole, over


def stop(name):
    red = []
    got = json.loads((IN / f"{name}.json").read_text())
    x = sf.read(IN / f"{name}.wav", always_2d=True)[0]
    if got["title"]:
        return ["the title is still up: this is not the game"], None
    if got["sounding"] != "running" or len(x) < SR:
        return [f"no sound is running ({got['sounding']})"], None
    whole, voice, music, world = x.T
    db = np.array([level(whole[i : i + TEN]) for i in range(0, len(whole) - TEN, TEN)])
    if db.max() < -60:
        return [f"the mix is mute: {db.max():.0f} dBFS at its loudest"], None
    t0, rows, ev, kind = got["t0"], got["rows"], got["ev"], got["kind"]
    a = max(0.0, next((r[0] - t0 for r in rows if kind in ("place", "lines") or r[2]), 0) + (2 if kind == "place" else 0))
    clock = [r for r in rows if r[0] - t0 >= a]
    pace = (clock[-1][1] - clock[0][1]) / max(0.1, clock[-1][0] - clock[0][0]) if len(clock) > 2 else 0

    heard = tunes(music, a)
    share = {}
    for f in heard:
        for t in f:
            share[t] = share.get(t, 0) + 1
    two = longest([len(f) > 1 for f in heard], 1)[0]
    end = len(whole) / SR
    asked = [(t - t0, what) for t, k, what in ev if k == "music"]
    for (t, what), nxt in zip(asked, [*asked[1:], (end, "")]):
        tune = CUE.get(what)
        if tune and nxt[0] - max(t, a) > 7 and tune not in share:
            red.append(f"{tune} was asked for at {t:.0f} s and is never heard")
    if kind in ("place", "fight") and not share:
        red.append("no tune is heard")
    if two > 6:
        red.append(f"two tunes at once for {two:.0f} s")
    step = SR // 50
    m = np.array([level(music[i : i + step]) for i in range(int(a * SR), len(music) - step, step)])
    dead = next((i for i in range(10, len(m) - 30) if m[i - 10 : i].mean() > -45 and m[i + 2 : i + 27].max() < -75), None)
    if dead is not None:
        red.append(f"the music stops dead at {a + dead / 50:.1f} s")

    said = [(t - t0, w) for t, k, w in ev if k == "speak" and w]
    ends = [t - t0 for t, k, w in ev if k == "speak"]
    n, over = spoken(said, ends, voice, music + world, red)
    lines = {w.split("-")[0] for _, w in said}
    shown = {r[4].replace(".", "_") for r in rows if r[4]}
    mute = sorted(s for s in shown if (s in VOICED or f"{s}-0" in VOICED) and s not in lines)
    if mute and kind in ("scene", "fight"):
        red.append("shown and never said: " + " ".join(mute))

    hush, at = longest(db[int(a * 10) :] < -60, 0.1)
    if hush > STILL.get(name, 4):
        red.append(f"silent for {hush:.1f} s from {a + at:.0f} s")
    if pace < 0.85 and kind != "lines":
        red.append(f"the game ran at {pace:.2f} of its speed: its times are not to be trusted")
    if got["top"] > 0.999:
        red.append("a peak is clipped")
    s = slice(int(a * SR), None)
    return red, [name, f"{end - a:.0f}", f"{level(whole[s]):.0f}", f"{20 * np.log10(got['top'] + 1e-6):.1f}", f"{level(music[s]):.0f}", f"{level(world[s]):.0f}",
                 f"{n}/{len(said)}" if said else "-", f"{min(over):.0f}" if over else "-",
                 " ".join(f"{t} {100 * k // max(1, len(heard))}%" for t, k in sorted(share.items(), key=lambda q: -q[1])) or "none",
                 f"{two:.0f}", f"{hush:.1f}", ", ".join(four_notes(heard, whole, a)) or "-"]


def main():
    names = [n.replace(":", "-") for n in sys.argv[1:]] or sorted(p.stem for p in IN.glob("*.wav"))
    head = ["stop", "secs", "all", "peak", "music", "world", "lines", "least", "tune", "two", "silent", "four"]
    wide = [14, 5, 5, 6, 6, 6, 6, 6, 24, 4, 7, 20]
    print("".join(h.ljust(w) for h, w in zip(head, wide)))
    bad = 0
    for n in names:
        if (IN / f"{n}.wav").exists():
            red, row = stop(n)
        else:
            red, row = ["it was not recorded"], None
        print("".join(c.ljust(w) for c, w in zip(row, wide)) if row else n)
        for r in red:
            print(f"   RED {r}")
        bad += len(red)
    print(f"RED: {bad}" if bad else "GREEN")
    sys.exit(1 if bad or not names else 0)


if __name__ == "__main__":
    main()
