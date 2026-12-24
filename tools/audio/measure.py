#!/usr/bin/env python3
"""Listen by measuring. Nobody hears anything here: these are numbers.

  measure.py each                    every effect and loop drawn by `bench.mjs each`
  measure.py mix a.wav b.wav ...     whole minutes: loudness, peaks, bands, what is left on a phone
  measure.py mask all.wav solo.wav   how far one bus stands out of the rest of the same render
  measure.py clicks a.wav ...        the sharpest jumps in it, and holes
  measure.py echo gun-*.wav          how the canyon answers each gun (places.mjs)
  measure.py levels                  each recorded effect against the code-made one it stands in for
  measure.py voices [1_10 ...]       every line in public/voice: length, level, clipping, silence at both ends
  measure.py even [place ...]        every place of even.ts: how loud its music, its world and a voice in it are, and the walk
  measure.py words clean.mp3 a.wav  how many of a line's words a speech recogniser still gets with all the rest going

LUFS and true peak are ffmpeg's ebur128 (ITU BS.1770). "Phone" is a made-up small speaker: both channels summed,
nothing under about 400 Hz, a bump at 3 kHz. It stands in for an iPhone held in the hand; it is not a measurement of one.
Run with ~/ml/music/analysis/.venv/bin/python (numpy, scipy, soundfile).
"""
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, iirpeak, lfilter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[2]
WAV = ROOT / ".shots/audio/wav" / os.environ.get("BENCH_OUT", "")
BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000]


def r128(path):
    cmd = ["ffmpeg", "-nostats", "-hide_banner", "-i", str(path), "-filter_complex", "ebur128=peak=true", "-f", "null", "-"]
    text = subprocess.run(cmd, capture_output=True, text=True).stderr
    mom = [float(v) for v in re.findall(r"M:\s*(-?[\d.]+)", text)]
    short = [float(v) for v in re.findall(r" S:\s*(-?[\d.]+)", text)]
    tail = text[text.rfind("Summary:"):]

    def get(pattern, default):
        m = re.search(pattern, tail)
        return float(m.group(1)) if m else default

    return {
        "I": get(r"I:\s+(-?[\d.]+) LUFS", -70.0),
        "LRA": get(r"LRA:\s+(-?[\d.]+) LU", 0.0),
        "TP": get(r"Peak:\s+(-?[\d.]+) dBFS", -70.0),
        "M": max(mom or [-70.0]),
        "S": max(short or [-70.0]),
        "mom": np.array(mom or [-70.0]),
    }


def mono(x):
    return x.mean(1) if x.ndim == 2 else x


def phone(x, sr):
    y = sosfilt(butter(4, 400, "highpass", fs=sr, output="sos"), mono(x))
    b, a = iirpeak(3000, 1.2, fs=sr)
    return y + 0.4 * lfilter(b, a, y)


def loud(x, sr):
    """Level of a short piece, about K-weighted, no gate. A mono piece counts as if both sides played it."""
    x = x[:, None] if x.ndim == 1 else x
    hp = butter(2, 60, "highpass", fs=sr, output="sos")
    b, a = butter(1, 1700, "highpass", fs=sr)
    e = 0.0
    for c in range(x.shape[1]):
        y = sosfilt(hp, x[:, c])
        y = y + 0.58 * lfilter(b, a, y)
        e += float((y**2).mean())
    if x.shape[1] == 1:
        e *= 2
    return -0.691 + 10 * np.log10(e + 1e-12)


def bands(x, sr):
    m = mono(x)
    s = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    f = np.fft.rfftfreq(len(m), 1 / sr)
    out = []
    for c in BANDS:
        k = (f >= c / 1.414) & (f < c * 1.414)
        out.append(10 * np.log10(s[k].sum() / len(m) ** 2 * 8 + 1e-14))
    return np.array(out)


def mel(x, sr, n=40, hop=480, win=1920):
    """A picture of a sound: how strong each pitch region is, a hundred times a second."""
    x = np.pad(x, (0, win))
    k = (len(x) - win) // hop
    fr = np.lib.stride_tricks.sliding_window_view(x, win)[::hop][:k] * np.hanning(win)
    s = np.abs(np.fft.rfft(fr, axis=1)) ** 2
    f = np.fft.rfftfreq(win, 1 / sr)
    top = 2595 * np.log10(1 + 14000 / 700)
    low = 2595 * np.log10(1 + 60 / 700)
    edge = 700 * (10 ** (np.linspace(low, top, n + 1) / 2595) - 1)
    return np.log10(np.stack([s[:, (f >= a) & (f < b)].sum(1) for a, b in zip(edge, edge[1:])], 1) + 1e-7)


def onset(m, lo=0.05):
    e = np.abs(m)
    return int(np.argmax(e > e.max() * lo)) if e.max() > 1e-5 else 0


def alike_wave(a, b):
    """1 when two plays are the same recording, whatever their level and start."""
    n = len(a)
    cross = np.fft.irfft(np.fft.rfft(a, 2 * n) * np.conj(np.fft.rfft(b, 2 * n)))
    return float(np.abs(cross).max() / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-12))


def one(path):
    """Six plays of one effect, six seconds apart."""
    x, sr = sf.read(path, always_2d=True)
    m = mono(x)
    seg = 6 * sr
    takes = [m[i * seg:(i + 1) * seg] for i in range(6)]
    start = [onset(t) for t in takes]
    env = np.sqrt(np.convolve(m[:seg] ** 2, np.ones(960) / 960, "same"))
    on = np.where(env > env.max() * 0.01)[0]
    secs = (on[-1] - on[0]) / sr if len(on) else 0.0
    n = int(min(max(secs, 0.1), 2.5) * sr)
    cut = [np.pad(t[s:s + n], (0, max(0, n - len(t[s:s + n])))) for t, s in zip(takes, start)]
    pics = [mel(c, sr) for c in cut]
    pairs = [(i, j) for i in range(6) for j in range(i)]
    shape = np.mean([np.corrcoef(pics[i].ravel(), pics[j].ravel())[0, 1] for i, j in pairs])
    head = [c[: int(0.1 * sr)] for c in cut]
    wave = np.mean([alike_wave(head[i], head[j]) for i, j in pairs])
    piece = x[start[0]: start[0] + int(max(secs, 0.2) * sr)]
    s = np.abs(np.fft.rfft(mono(piece))) ** 2
    f = np.fft.rfftfreq(len(piece), 1 / sr)
    level = loud(piece, sr)
    return {
        "name": path.stem[4:], "secs": secs, "peak": 20 * np.log10(np.abs(x).max() + 1e-9), "lufs": level,
        "phone": loud(phone(piece, sr), sr) - level, "centre": float((s * f).sum() / (s.sum() + 1e-12)),
        "shape": shape, "wave": wave, "band": BANDS[int(bands(piece, sr).argmax())],
    }


def each():
    print(f"{'effect':17}{'secs':>6}{'peak':>7}{'LUFS':>7}{'phone':>7}{'centre':>8}{'shape':>7}{'wave':>6}  loudest band")
    for p in sorted(WAV.glob("sfx-*.wav")):
        r = one(p)
        print(f"{r['name']:17}{r['secs']:6.2f}{r['peak']:7.1f}{r['lufs']:7.1f}{r['phone']:+7.1f}{r['centre']:8.0f}"
              f"{r['shape']:7.2f}{r['wave']:6.2f}  {r['band']}")
    print("\nshape and wave: how alike six plays are, 1 = the same (its picture; its actual wave in the first 0.1 s)")
    for p in sorted(WAV.glob("loop-*.wav")):
        x, sr = sf.read(p, always_2d=True)
        y = x[2 * sr:]
        r = r128(p)
        b = bands(y, sr)
        lost = loud(phone(y, sr), sr) - loud(y, sr)
        print(f"loop {p.stem[5:]:14} I {r['I']:6.1f}  TP {r['TP']:6.1f}  phone {lost:+5.1f}  " + " ".join(f"{v - b.max():4.0f}" for v in b))


def clicks(files):
    """Clicks: a jump in the wave far beyond what is going on round it, over in a few samples."""
    for f in files:
        x, sr = sf.read(f, always_2d=True)
        d = np.abs(np.diff(mono(x), n=3))
        w = int(0.002 * sr)
        k = len(d) // w
        top = d[: k * w].reshape(k, w).max(1)
        near = np.array([np.median(top[max(0, i - 25) : i + 26]) for i in range(k)])
        rise = 20 * np.log10((top + 1e-7) / (near + 1e-6))
        at = np.argsort(-rise)[:6]
        gaps = env_gaps(x, sr)
        print(f"{Path(f).stem[:26]:26} sharpest: " + ", ".join(f"{i * w / sr:.2f} s +{rise[i]:.0f} dB" for i in sorted(at)) + f"   holes of 20 ms: {gaps}")


def echo(files):
    """places.mjs's guns: how loud each comes back, against itself, and for how long it can be heard."""
    print(f"{'place':12}" + "".join(f"{g:>34}" for g in ("revolver", "lever rifle", "coach gun", "buffalo rifle")))
    print(f"{'':12}" + f"{'shot   back  at s  gone  phone':>34}" * 4)
    for f in files:
        x, sr = sf.read(f, always_2d=True)
        row = f"{Path(f).stem[4:]:12}"
        for i in range(4):
            seg = x[int((2 + 8 * i) * sr) : int((9.8 + 8 * i) * sr)]
            w = int(0.05 * sr)
            level = lambda v: np.array([loud(v[a : a + w], sr) for a in range(0, len(v) - w, w)])
            e, p = level(seg), level(phone(seg, sr))
            # the shot itself is over in a quarter of a second; what is louder than its own fading after that is the answer
            late = 5 + int(np.argmax(e[5:]))
            gone = np.where(e > -50)[0]
            row += f"{e[:5].max():9.1f}{e[late] - e[:5].max():7.1f}{late * 0.05:6.2f}{(gone[-1] + 1) * 0.05 if len(gone) else 0:6.1f}{p[5:].max() - p[:5].max():6.1f}"
        print(row)


def env_gaps(x, sr):
    w = int(0.02 * sr)
    m = mono(x)
    e = 10 * np.log10((m[: len(m) // w * w].reshape(-1, w) ** 2).mean(1) + 1e-12)
    mid = np.array([np.median(e[max(0, i - 25) : i + 26]) for i in range(len(e))])
    return [round(float(i * w / sr), 2) for i in np.where((e < mid - 24) & (mid > -50))[0]][:8]


def levels():
    """Each effect with its recording, against what is written in code alone (`BENCH_BARE=1 BENCH_OUT=bare/ bench.mjs each`)."""
    print(f"{'effect':17}{'code':>7}{'taken':>7}{'louder':>8}   phone{'code':>7}{'taken':>7}{'louder':>8}")
    for p in sorted((WAV / "bare").glob("sfx-*.wav")):
        q = WAV / p.name
        if not q.exists():
            continue
        out = []
        for f in (p, q):
            x, sr = sf.read(f, always_2d=True)
            for v in (x, phone(x, sr)):
                # the loudest tenth of a second of each of the six plays (the first is not counted: the pack was not here yet)
                w = int(0.1 * sr)
                tops = []
                for i in range(1, 6):
                    y = v[i * 6 * sr : (i + 1) * 6 * sr]
                    at = max(range(0, 3 * sr, w // 2), key=lambda a: float((y[a : a + w] ** 2).sum()))
                    tops.append(loud(y[at : at + w], sr))
                out.append(np.mean(tops))
        a, ap, b, bp = out
        print(f"{p.stem[4:]:17}{a:7.1f}{b:7.1f}{b - a:+8.1f}        {ap:7.1f}{bp:7.1f}{bp - ap:+8.1f}")


def mix(files):
    print(f"{'file':26}{'I':>7}{'LRA':>6}{'M max':>7}{'S max':>7}{'TP':>6}{'phone':>7}  {BANDS} dB under the loudest")
    for f in files:
        x, sr = sf.read(f, always_2d=True)
        r = r128(f)
        b = bands(x, sr)
        lost = loud(phone(x, sr), sr) - loud(x, sr)
        full = int((np.abs(x) > 0.999).sum())
        print(f"{Path(f).stem[:25]:26}{r['I']:7.1f}{r['LRA']:6.1f}{r['M']:7.1f}{r['S']:7.1f}{r['TP']:6.1f}{lost:+7.1f}  "
              + " ".join(f"{v - b.max():4.0f}" for v in b)
              + f"   under -45 LUFS {np.mean(r['mom'] < -45):.0%} of the time, {full} samples at full scale")


def mask(whole, solo):
    x, sr = sf.read(whole, always_2d=True)
    y, _ = sf.read(solo, always_2d=True)
    n = min(len(x), len(y))
    x, y = x[:n], y[:n]
    rest = x - y
    h = sr // 2
    for name, view in (("full range", mono), ("phone", lambda v: phone(v, sr))):
        a, b = view(y), view(rest)
        out = []
        for i in range(0, n - h, h):
            sa, sb = bands(a[i:i + h], sr), bands(b[i:i + h], sr)
            if sa.max() > -65:
                out.append(sa - sb)
        o = np.array(out)
        clear = (o[:, 3:7] > 0).mean()
        print(f"{name:11} " + " ".join(f"{c}:{v:+.0f}" for c, v in zip(BANDS, np.median(o, 0))) + f"   above the rest in 500-4000 Hz {clear:.0%} of the time")


def even(names):
    """Speech over music over world, place by place; and no jump on the way from one to the next."""
    names = names or sorted(f.stem[5:] for f in WAV.glob("even-*.wav") if f.stem.count("-") == 1 and f.stem != "even-walk")
    print(f"{'place':8}{'whole':>8}{'peak':>7}{'music':>8}{'world':>8}{'under a voice: voice':>22}{'music':>7}{'world':>7}{'voice over the rest, 500 to 4000 Hz':>38}")
    for n in names:
        part = {}
        for k in ("", "-music", "-amb", "-voice"):
            x, sr = sf.read(WAV / f"even-{n}{k}.wav", always_2d=True)
            part[k] = x
        cut = lambda k, a, b: part[k][int(a * sr) : int(b * sr)]
        # (8 to 20 s nobody speaks; from 20 on there is a line every eight seconds: only where it sounds is counted)
        v = part["-voice"]
        h = sr // 10
        on = [i for i in range(20 * sr, len(v) - h, h) if loud(v[i : i + h], sr) > -40]
        said = lambda k: loud(np.concatenate([part[k][i : i + h] for i in on]), sr)
        over = [np.median((bands(mono(v[i : i + h]), sr) - bands(mono(part["-music"][i : i + h] + part["-amb"][i : i + h]), sr))[3:7]) for i in on]
        peak = 20 * np.log10(np.abs(part[""]).max() + 1e-9)
        print(f"{n:8}{loud(cut('', 8, 20), sr):8.1f}{peak:7.1f}{loud(cut('-music', 8, 20), sr):8.1f}{loud(cut('-amb', 8, 20), sr):8.1f}{said('-voice'):22.1f}{said('-music'):7.1f}{said('-amb'):7.1f}{np.median(over):+30.0f} dB, {np.mean(np.array(over) > 0):.0%} of it")
    walk = WAV / "even-walk.wav"
    if walk.exists():
        x, sr = sf.read(walk, always_2d=True)
        s = [loud(x[i * sr : (i + 3) * sr], sr) for i in range(3, len(x) // sr - 3)]
        jump = [abs(b - a) for a, b in zip(s, s[3:])]
        print(f"the walk: {min(s):.1f} to {max(s):.1f} in any three seconds; the greatest step from three seconds to the next three {max(jump):.1f} dB, at {3 + int(np.argmax(jump))} s; peak {20 * np.log10(np.abs(x).max()):.1f} dB")


def heard(x, sr):
    """What a speech recogniser makes of it (whisper.cpp, medium, on this Mac)."""
    with tempfile.TemporaryDirectory() as t:
        w = f"{t}/a.wav"
        sf.write(w, resample_poly(x, 16000, sr) * 0.7 / (np.abs(x).max() + 1e-9), 16000)
        text = subprocess.run(["whisper-cli", "-m", str(Path.home() / ".cache/whisper/ggml-medium.en.bin"), "-l", "en", "-nt", "-np", w],
                              capture_output=True, text=True).stdout
    # (figures are dropped: it writes "11" one time and "eleven" the next)
    return re.sub(r"[^a-z ]", " ", re.sub(r"\[.*?\]|\(.*?\)", " ", text.lower()).replace("'", "")).split()


def wrong(ref, got):
    """Words wrong, missing or added, as a share of the words said."""
    d = np.arange(len(got) + 1)
    for i, a in enumerate(ref, 1):
        p, d = d, np.empty_like(d)
        d[0] = i
        for j, b in enumerate(got, 1):
            d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (a != b))
    return d[-1] / max(1, len(ref))


def words(clean, files):
    # (line.mp3*2: it is said twice in there, and both must be heard)
    clean, _, times = clean.partition("*")
    x, sr = sf.read(clean, always_2d=True)
    ref = heard(mono(x), sr) * int(times or 1)
    print("said: " + " ".join(ref))
    for f in files:
        x, sr = sf.read(f, always_2d=True)
        for name, y in (("full range", mono(x)), ("phone", phone(x, sr))):
            got = heard(y, sr)
            print(f"{Path(f).stem[:30]:30} {name:11} {wrong(ref, got):4.0%} of words wrong" + ("" if got == ref else "   " + " ".join(got)[:150]))


def frames(x, sr):
    """How loud each hundredth of a second is, dB under the loudest one."""
    n = sr // 100
    y = np.concatenate([x, np.zeros(-len(x) % n)]).reshape(-1, n)
    db = 20 * np.log10(np.sqrt((y**2).mean(1)) + 1e-9)
    return db - db.max()


def flat(x):
    """Places where the top of the wave has been cut off: four samples in a row at the very peak."""
    top = np.abs(x) >= np.abs(x).max() * 0.999
    n = run = 0
    for t in top:
        run = run + 1 if t else 0
        n += run == 4
    return n


def voices(names):
    """Every line in public/voice as it ships, and the take it was cut from: length, level, clipping, silence at both ends."""
    said = json.loads((ROOT / "src/story/voiced.json").read_text())
    takes = Path.home() / "ml/speech/out/brass-lines"
    picks = {**json.loads((takes / "vox.json").read_text()), **json.loads((takes / "drama.json").read_text())}
    rows, bad = [], []
    for k in sorted(names or said):
        f = ROOT / "public/voice" / f"{k}.mp3"
        x, sr = sf.read(f, always_2d=True)
        x, m = mono(x), r128(f)
        d = frames(x, sr)
        on = np.flatnonzero(d > -40)
        lead, tail = on[0] / 100, (len(d) - 1 - on[-1]) / 100
        hole = max([0, *(np.diff(on) - 1)]) / 100
        # (a word that is cut off is still loud where the file stops; and one that begins at full voice ticks: its first 2 ms)
        ends = d[-3:-1].max()
        tick = 20 * np.log10((np.abs(x[: sr // 500]).max() + 1e-9) / np.abs(x).max())
        src, _ = sf.read(takes / picks[k]["take"], always_2d=True) if k in picks else (np.zeros((1, 1)), 0)
        r = {"secs": len(x) / sr, "I": m["I"], "TP": m["TP"], "phone": loud(phone(x, sr), sr), "over": int((np.abs(x) > 0.999).sum()), "flat": flat(mono(src)) if len(src) > 9 else -1, "lead": lead, "tail": tail, "hole": hole, "ends": ends}
        rows.append(r)
        why = [w for w, on_ in (
            ("length is not the one the game has", abs(r["secs"] - said[k]["secs"]) > 0.05),
            ("level", not -20 <= m["I"] <= -14.5), ("peak", m["TP"] > -0.8), ("clipped", r["over"] > 0), ("the take was clipped", r["flat"] > 2),
            ("late to begin", lead > 0.2), ("long silence at the end", tail > 0.45), ("a hole in it", hole > 0.9), ("cut off at the end", ends > -22), ("a tick at the start", tick > -14)) if on_]
        if why:
            bad.append(k)
        if why or names:
            print(f"{k:9} {r['secs']:5.2f} s  {r['I']:6.1f} LUFS  peak {r['TP']:5.1f}  silence {lead:.2f} before {tail:.2f} after  hole {hole:.2f}  first {tick:4.0f} last {ends:4.0f} dB  flat {r['flat']}  {'; '.join(why) or 'ok'}")
    col = lambda c: np.array([r[c] for r in rows])
    size = sum((ROOT / "public/voice" / f"{k}.mp3").stat().st_size for k in (names or said))
    print(f"{len(rows)} lines, {col('secs').sum():.0f} s, {size / 1000:.0f} kB; {len(bad)} to look at")
    for c, unit in (("secs", "s"), ("I", "LUFS"), ("TP", "dB peak"), ("lead", "s before"), ("tail", "s after"), ("hole", "s hole")):
        print(f"  {unit:9} {col(c).min():6.2f} to {col(c).max():6.2f}, middle {np.median(col(c)):6.2f}")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[0] == "each":
        each()
    elif args[0] == "mix":
        mix(args[1:])
    elif args[0] == "mask":
        mask(args[1], args[2])
    elif args[0] == "echo":
        echo(args[1:])
    elif args[0] == "clicks":
        clicks(args[1:])
    elif args[0] == "voices":
        voices(args[1:])
    elif args[0] == "levels":
        levels()
    elif args[0] == "even":
        even(args[1:])
    elif args[0] == "words":
        words(args[1], args[2:])
