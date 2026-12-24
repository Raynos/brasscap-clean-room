#!/usr/bin/env python3
"""Turn the music model's takes into the game's score: loops cut on bars, in two layers, in files a player can count in.

  score.py look [track ...]              measure every take: loop, tempo, key, faults (nothing written)
  score.py motif <job>/<seed> ...        where the whistle's figure (long, short, short, long) is in a take's tune
  score.py stems [track ...]          split the chosen take into tune and drums (Demucs, MIT; takes the shared lock)
  score.py build <track ...>             public/audio/tune_<track>.mp3, -d.mp3 and their part of src/audio/score.json
                                         (only those named: a track somebody has said yes to is not made again)
  score.py try <name> <job>/<seed> ...   a candidate as docs/v3/build/choices/sound/<name>.mp3, under 400 KB

The choice of take is in picks.json: {"mesa": "mesa_fiddle/31"}; without one, the take that measures best.
"handsup/32@+3" is that take played three semitones faster, as a tape is, tune and beat together: the model does not
heed the key it is asked for, and a fight has to come out of the theme without a jolt. "mesa_iron/31~" is that take with
its level ridden by a slow hand: what falls away is brought up, what leaps out is held, the playing is as it was.

A loop file has no beginning: it is encoded three times over and the middle turn is kept, so the last frame runs into
the first. Constant bit rate, no bit reservoir, 32 kHz: every frame is 1152 samples (36 ms) in the same number of
bytes, and stands alone. src/audio/score.ts cuts four seconds out at a time by counting.

Nobody has heard any of it. Run with ~/ml/music/analysis/.venv/bin/python (librosa, demucs).
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from scipy.interpolate import CubicSpline
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, sosfiltfilt

ROOT = Path(__file__).resolve().parents[2]
RAW, WORK = ROOT / ".shots/audio/raw/music", ROOT / ".shots/audio/score"
OUT, INDEX = ROOT / "public/audio", ROOT / "src/audio/score.json"
CHOICES, PICKS = ROOT / "docs/v3/build/choices/sound", Path(__file__).with_name("picks.json")
JOBS = json.loads(Path(__file__).with_name("jobs-music.json").read_text())["jobs"]
RATE, FRAME = 32000, 1152
KBIT = {"base": 96, "drums": 48}
LUFS = -20.0
# (takes with more flat peaks than a quiet tune can hide)
MEND = {"canyon_iron/2", "ending_iron/2"}
# (a tune on G, C, D and B flat, with hardly a third in it: the scale finder says G major, and it has no B. The four notes are G, B flat, C, D)
# (and the run out sits between F and B flat major; it has more E flat than E)
KEYS = {"ending_iron/2": (5, "G minor"), "run_iron/1": (5, "A# major"), "ending_home/1": (-2, "D# major")}
# (phrases of two bars, where joins after every fourth bar alone are poor)
PHRASE = {"ending_home/1": 2}
# who carries the four notes besides the theme: the canyon, the mine, Boot Hill, the count at the end
KIN = ("sorrow", "hollow", "boothill", "count", "home")
NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def lufs(x, sr):
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        sf.write(t.name, x, sr, subtype="FLOAT")
        text = subprocess.run(["ffmpeg", "-nostats", "-hide_banner", "-i", t.name, "-filter_complex", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    tail = text[text.rfind("Summary:"):]
    val = lambda k: float(tail.split(k)[1].split()[0])
    return val("I:"), val("Peak:"), val("LRA:")


def key_of(m, sr):
    """The key by how well the notes fit each scale (Krumhansl's profiles): (semitones from D, name, how sure)."""
    c = librosa.feature.chroma_cens(y=m, sr=sr).mean(1)
    major = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    minor = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
    fits = sorted(((np.corrcoef(c, np.roll(p, k))[0, 1], k, n) for k in range(12) for p, n in ((major, "major"), (minor, "minor"))), reverse=True)
    r, k, mode = fits[0]
    # (all our calls are in D minor: against a major tune they go in the minor key that shares its notes)
    d = (k - 2 - (3 if mode == "major" else 0)) % 12
    return d - 12 if d > 6 else d, f"{NOTES[k]} {mode}", r - fits[1][0]


def beats_of(m, sr):
    _, b = librosa.beat.beat_track(y=m, sr=sr, units="time", trim=False)
    b = np.asarray(b, float)
    if len(b) > 8 and 60 / np.median(np.diff(b)) > 165:
        b = b[::2]
    return b


def loop_of(x, sr, longest=78.0, shortest=60.0, bars_of=4):
    """Two beats, a whole number of bars apart, with the same music on both sides of each: a minute at least, or it is
    heard as a loop. (The theme's is 53 s, from before that rule: over a minute, the same take joins badly, 0.77 for 0.96.)"""
    m = librosa.resample(x.mean(1), orig_sr=sr, target_sr=22050)
    b = beats_of(m, 22050)
    if len(b) < 40:
        return None
    hop = 512
    C = librosa.feature.chroma_cqt(y=m, sr=22050, hop_length=hop)
    M = librosa.feature.mfcc(y=m, sr=22050, hop_length=hop, n_mfcc=13)[1:]
    R = librosa.amplitude_to_db(librosa.feature.rms(y=m, hop_length=hop)[0] + 1e-6)
    fps, w = 22050 / hop, int(2.2 * 22050 / hop)

    def view(t):
        f = int(t * fps)
        return (C[:, f - w : f + w], M[:, f - w : f + w], R[f - w : f + w]) if f - w >= 0 and f + w < C.shape[1] else None

    views = [view(t) for t in b]
    end = len(m) / 22050 - 4.5
    best = None
    for i in range(len(b)):
        if views[i] is None or b[i] < 2.4 or b[i] > 26:
            continue
        for j in range(i + 32, len(b), 4):
            span = b[j] - b[i]
            if views[j] is None or span < shortest or span > longest or b[j] > end or (j - i) % (4 * bars_of):
                continue
            (c1, m1, r1), (c2, m2, r2) = views[i], views[j]
            chroma = float((c1 * c2).sum() / (np.linalg.norm(c1) * np.linalg.norm(c2) + 1e-9))
            tone = float(np.corrcoef(m1.ravel(), m2.ravel())[0, 1])
            level = float(np.abs(r1.mean() - r2.mean()))
            q = 0.6 * chroma + 0.4 * tone - 0.03 * level + 0.05 * span / longest
            if best is None or q > best[0]:
                best = (q, b[i], b[j], (j - i) // 4, chroma, tone, level)
    if best is None:
        return None
    q, t0, t1, bars, chroma, tone, level = best
    # to the sample: where the two ends agree most
    mm = x.mean(1)
    a, k, n = int(t0 * sr), int(0.06 * sr), int(1.2 * sr)
    ref, e = mm[a : a + n], int(t1 * sr)
    seg = mm[e - k : e + n + k]
    corr = np.correlate(seg, ref, "valid")
    e = e - k + int(np.argmax(corr))
    return {"score": round(q, 3), "a": a, "b": e, "bars": bars, "secs": round((e - a) / sr, 2), "bpm": round(60 * 4 * bars / ((e - a) / sr), 2), "chroma": round(chroma, 2), "tone": round(tone, 2), "level": round(level, 1)}


def faults(x, sr):
    """Holes in it, samples at full scale, and how far its level wanders."""
    b = int(sr * 0.25)
    r = np.sqrt((x[: len(x) // b * b].reshape(-1, b, x.shape[1]) ** 2).mean((1, 2)))[8:-14]
    mid = np.median(r) + 1e-9
    return {"holes": round(float((r < mid * 0.06).mean()), 3), "clipped": int((np.abs(x) > 0.999).sum()), "wander": round(float(np.std(20 * np.log10(r + 1e-6))), 1)}


def even(x, sr, of=None):
    """A slow hand on the level: two seconds heard at a time, no more than 14 dB up or 5 down, never faster than 7 dB a second."""
    of = x if of is None else of
    h, w = sr // 10, 2 * sr
    y = sosfiltfilt(butter(2, 90, "highpass", fs=sr, output="sos"), of.mean(1))
    p = np.concatenate([[0], np.cumsum(np.pad(y, w // 2, mode="reflect") ** 2)])
    e = np.array([10 * np.log10((p[i + w] - p[i]) / w + 1e-9) for i in range(0, len(y), h)])
    g = np.clip(0.9 * (np.percentile(e, 70) - e), -5, 14)
    for r in (range(1, len(g)), range(len(g) - 2, -1, -1)):
        for i in r:
            j = i - 1 if r.step > 0 else i + 1
            g[i] = min(g[i], g[j] + 0.7)
    return x * 10 ** (np.interp(np.arange(len(x)), np.arange(len(g)) * h, g) / 20)[:, None]


def played(x, sr, k, of=None):
    """The sound of a take, or of a stem of it (`of` the whole), at the speed and the evenness its name asks for."""
    x = even(x, sr, of) if k.endswith("~") else x
    semis = k.rstrip("~").partition("@")[2]
    return librosa.resample(x.T, orig_sr=sr * 2 ** (float(semis) / 12), target_sr=sr).T if semis else x


def plain(k):
    return k.rstrip("~").partition("@")[0]


def mended(x):
    """A peak the model ran flat into full scale (half a thousandth of a second at most) is drawn over the top again, by the curve of the six samples on each side of it."""
    x = x.copy()
    for c in x.T:
        d = np.flatnonzero(np.diff(np.concatenate([[0], (np.abs(c) >= 0.999).astype(int), [0]])))
        for a, b in zip(d[::2], d[1::2]):
            if b - a < 2 or a < 6 or b > len(c) - 6:
                continue
            t = np.r_[a - 6 : a, b : b + 6]
            y = CubicSpline(t, c[t])(np.arange(a, b))
            c[a:b] = np.sign(c[a]) * np.clip(np.abs(y), 1, 1.4)
    return x


def read(k):
    x, sr = sf.read(RAW / f"{plain(k)}.wav", always_2d=True)
    x = mended(x) if plain(k) in MEND else x
    return played(x, sr, k), sr


def picked():
    return json.loads(PICKS.read_text()) if PICKS.exists() else {}


def takes():
    out = {}
    for job, j in JOBS.items():
        for f in sorted((RAW / job).glob("*.wav")) if (RAW / job).exists() else []:
            out.setdefault(j["track"], []).append(f"{job}/{f.stem}")
    for track, k in picked().items():
        if k != plain(k):
            out.setdefault(track, []).append(k)
    return out


def look(only):
    WORK.mkdir(parents=True, exist_ok=True)
    cache = WORK / "look.json"
    seen = json.loads(cache.read_text()) if cache.exists() else {}
    for track, fs in takes().items():
        if only and track not in only:
            continue
        for k in fs:
            if k not in seen:
                x, sr = read(k)
                m = librosa.resample(x.mean(1), orig_sr=sr, target_sr=22050)
                i, tp, lra = lufs(x, sr)
                key, name, sure = key_of(m, 22050)
                key, name = KEYS.get(plain(k), (key, name))
                seen[k] = {"track": track, "loop": loop_of(x, sr, bars_of=PHRASE.get(plain(k), 4)), "key": key, "keyname": name, "sure": round(sure, 3), "lufs": i, "peak": tp, "lra": lra, **faults(x, sr)}
                cache.write_text(json.dumps(seen, indent=1))
            s = seen[k]
            lp = s["loop"]
            print(f"{track:13} {k:18} {s['keyname']:9} ({s['sure']:+.2f})  {s['lufs']:6.1f} LUFS LRA {s['lra']:4.1f}  holes {s['holes']:.2f} wander {s['wander']:4.1f}  "
                  + (f"loop {lp['score']:.2f}: {lp['secs']:5.1f} s, {lp['bars']} bars at {lp['bpm']:.0f}; to the theme {fits(s)[0]} fifths, beat x{fits(s)[1]:.2f}" if lp else "NO LOOP"))
    return seen


def fits(s, home=("mesa_fiddle/31", 145.76, -2)):
    """How far a take is from the theme it hands over to: steps round the circle of fifths, and its beat against the
    theme's (once, twice or half of it), as a share. (0, 1.0) is the same key and the same beat."""
    d = (s["key"] - home[2]) % 12
    steps = min(d * 7 % 12, 12 - d * 7 % 12)
    r = min((s["loop"]["bpm"] * k / home[1] for k in (0.5, 1, 2)), key=lambda q: abs(q - 1)) if s["loop"] else 0
    return steps, r


def chosen(seen):
    picks, out = picked(), {}
    for k, s in seen.items():
        if not s["loop"]:
            continue
        steps, beat = fits(s)
        # (a fight is handed over to and from the theme: near its key and on its beat; a place is only walked into)
        away = 0.06 * max(0, steps - 1) + min(0.2, 2 * max(0, abs(beat - 1) - 0.02)) if s["track"] in ("handsup", "train", "queen", "everybodyout") else 0
        worth = s["loop"]["score"] - 4 * s["holes"] - 0.02 * s["wander"] - (0.3 if s["clipped"] > 200 else 0) - away
        if picks.get(s["track"], k) == k and (s["track"] not in out or worth > out[s["track"]][0]):
            out[s["track"]] = (worth, k)
    return {t: k for t, (_, k) in out.items()}


def drums_of(k):
    return WORK / f"{plain(k).replace('/', '-')}-drums.wav"


def stems(only):
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    seen = look([])
    todo = [(t, k) for t, k in chosen(seen).items() if (not only or t in only) and not drums_of(k).exists()]
    if not todo:
        print("QUEUE EMPTY")
        return
    model = get_model("htdemucs", repo=Path.home() / "projects/weights/manual/facebook/demucs").eval()
    for track, k in todo:
        x, sr = read(plain(k))
        y = librosa.resample(x.T, orig_sr=sr, target_sr=model.samplerate)
        y = np.repeat(y, 2, 0) if y.shape[0] == 1 else y
        with torch.no_grad():
            st = apply_model(model, torch.from_numpy(y.astype(np.float32))[None], device="cpu", split=True, overlap=0.25, shifts=1)[0]
        d = librosa.resample(st[model.sources.index("drums")].numpy(), orig_sr=model.samplerate, target_sr=sr).T[: len(x)]
        d = np.pad(d, ((0, len(x) - len(d)), (0, 0)))
        sf.write(drums_of(k), d, sr, subtype="FLOAT")
        share = float((d**2).sum() / (x**2).sum())
        print(f"take {track} {k}: drums are {share:.0%} of its energy", flush=True)


def turn(x, sr, lp, fade=0.9):
    """The loop itself, its end laid over what came before its beginning, a whole number of frames long at 32 kHz."""
    n = int(fade * sr)
    a, b = lp["a"], lp["b"]
    n = min(n, a)
    y = x[a:b].copy()
    k = np.linspace(0, 1, n)[:, None]
    # (the two are the same music: they add as sounds that agree, so the fade is straight in the middle ground)
    y[-n:] = y[-n:] * np.cos(k * np.pi / 2) ** 1.4 + x[a - n : a] * np.sin(k * np.pi / 2) ** 1.4
    frames = round(len(y) / sr * RATE / FRAME)
    want = frames * FRAME
    # (stretched by less than a thousandth to fit)
    t = np.arange(want) * (len(y) / want)
    big = np.concatenate([y[-64:], y, y[:64]])
    z = np.stack([np.interp(t + 64, np.arange(len(big)), c) for c in librosa.resample(big.T, orig_sr=sr, target_sr=sr)], 1) if sr == RATE else None
    if z is None:
        r = librosa.resample(np.concatenate([y[-sr // 2 :], y, y[: sr // 2]]).T, orig_sr=sr, target_sr=RATE * want / (len(y) / sr * RATE)).T
        o = round(0.5 * want / (len(y) / sr))
        z = r[o : o + want]
        z = np.pad(z, ((0, want - len(z)), (0, 0)))
    return z, frames


def encode(z, kbit, dst):
    """Three turns through the coder; the middle one, frame by frame."""
    size = FRAME // 8 * kbit * 1000 // RATE
    with tempfile.TemporaryDirectory() as t:
        sf.write(f"{t}/a.wav", np.tile(z, (3, 1)), RATE, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{t}/a.wav", "-c:a", "libmp3lame", "-b:a", f"{kbit}k", "-reservoir", "0", "-write_xing", "0", "-id3v2_version", "0", "-map_metadata", "-1", f"{t}/a.mp3"], check=True)
        raw = Path(f"{t}/a.mp3").read_bytes()
    frames = len(z) // FRAME
    at = next(i for i in range(len(raw)) if raw[i] == 0xFF and raw[i + 1] & 0xE0 == 0xE0)
    for i in range(3 * frames):
        assert raw[at + i * size] == 0xFF and raw[at + i * size + 1] & 0xE0 == 0xE0, f"frame {i} is not where it should be"
    dst.write_bytes(raw[at + frames * size : at + 2 * frames * size])
    return size


def rounded(x, over, top=0.89):
    """The few strokes that stand `over` times too high for the level, rounded off so that all the rest need not be turned
    down for them: 3 ms ahead, back in 80 ms, by 3 dB at most, and round the seam as if there were none."""
    top = max(top / over, np.abs(x).max() * 0.71)
    peak = np.abs(x).max(1)
    n, need = int(0.003 * RATE), np.minimum(1, top / np.maximum(peak, 1e-9))
    need = minimum_filter1d(need, 2 * n + 1, mode="wrap")
    g, back, v = np.empty_like(need), np.exp(-1 / (0.08 * RATE)), 1.0
    for turn_ in range(2):
        for i, w in enumerate(need):
            v = min(w, 1 - (1 - v) * back)
            g[i] = v
    return x * uniform_filter1d(g, n, mode="wrap")[:, None]


def build(only):
    OUT.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    seen, tracks, total = look(only), json.loads(INDEX.read_text())["tracks"], 0
    for track, k in chosen(seen).items():
        if track not in only:
            continue
        s, lp = seen[k], seen[k]["loop"]
        x, sr = read(k)
        x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x
        df = drums_of(k)
        d = played(sf.read(df, always_2d=True)[0], sr, k, sf.read(RAW / f"{plain(k)}.wav", always_2d=True)[0]) if df.exists() else None
        if d is not None and (d**2).sum() < 0.004 * (x**2).sum():
            d = None
        # (the theme's four notes: nearly alone at its head; in its kin once a turn, where they fit the chords, and not as loud)
        x = with_signal(x, sr, s, True) if track == "mesa" else with_signal(x, sr, s, True, 2, up=0.9, notes=3) if track == "lift" else with_signal(x, sr, s, True, 2 if track == "home" else 1, iron if track == "hollow" else pipe, 0.75) if track in KIN else x
        whole, frames = turn(x, sr, lp)
        i, peak, _ = lufs(whole, RATE)
        over = 10 ** ((LUFS - i) / 20) * 10 ** (peak / 20) / 0.89
        if over > 1 and d is None:
            whole = rounded(whole, 10 ** ((LUFS - i) / 20))
            i, peak, _ = lufs(whole, RATE)
        g = min(10 ** ((LUFS - i) / 20), 0.89 / 10 ** (peak / 20))
        drum = turn(d, sr, lp)[0] if d is not None else None
        base = (whole - drum if drum is not None else whole) * g
        info = {"frames": frames, "bpm": lp["bpm"], "beat": 0, "key": s["key"], "take": k}
        # (the packs of effects are called train and queen too: pack.py)
        name = track if track in ("mesa", "brasscap") else f"tune_{track}"
        info["base"] = {"file": f"{name}.mp3", "size": encode(base, KBIT["base"], OUT / f"{name}.mp3"), "ch": 2}
        if drum is not None:
            info["drums"] = {"file": f"{name}-d.mp3", "size": encode(drum.mean(1, keepdims=True) * g, KBIT["drums"], OUT / f"{name}-d.mp3"), "ch": 1}
        tracks[track] = info
        size = sum((OUT / info[n]["file"]).stat().st_size for n in ("base", "drums") if n in info)
        total += size
        print(f"{track:13} {k:18} {frames * FRAME / RATE:5.1f} s  {size / 1024:5.0f} KB  {s['keyname']}" + ("" if drum is not None else "  one layer"))
    INDEX.write_text(json.dumps({"tracks": tracks}, separators=(",", ":")) + "\n")
    print(f"these: {total / 1e6:.2f} MB")


def tune_of(x, sr):
    """The line on top, as notes: [(start s, seconds, MIDI number)]. A guess: the strongest voice between C4 and D6."""
    m = librosa.effects.harmonic(librosa.resample(x.mean(1), orig_sr=sr, target_sr=22050), margin=2)
    hop, lo = 256, 60
    C = np.abs(librosa.cqt(m, sr=22050, hop_length=hop, fmin=librosa.midi_to_hz(lo), n_bins=12 * 4 * 3, bins_per_octave=36))
    n = 26 * 3
    # a note is as strong as itself and its first two overtones
    s = C[:n] + 0.5 * C[36 : 36 + n] + 0.3 * C[57 : 57 + n]
    p = np.round(s.argmax(0) / 3).astype(int) + lo
    loud_ = s.max(0)
    p = np.array([int(np.median(p[max(0, i - 6) : i + 7])) for i in range(len(p))])
    p[loud_ < np.median(loud_) * 0.35] = 0
    out, i = [], 0
    while i < len(p):
        j = i
        while j < len(p) and p[j] == p[i]:
            j += 1
        if p[i] and (j - i) * hop / 22050 > 0.09:
            t, d, n = i * hop / 22050, (j - i) * hop / 22050, int(p[i])
            # (one note with something quick passing over it is one note)
            if out and out[-1][2] == n and t - out[-1][0] - out[-1][1] < 0.2:
                out[-1] = (out[-1][0], t + d - out[-1][0], n)
            else:
                out.append((t, d, n))
        i = j
    return out


def motif(x, sr):
    """Where the whistle's figure is in the tune: long, short, short, long, each note higher than the last."""
    t = tune_of(x, sr)
    found = []
    for q in zip(t, t[1:], t[2:], t[3:]):
        at, d = [n[0] for n in q], [n[1] for n in q]
        gaps = [at[1] - at[0], at[2] - at[1], at[3] - at[2]]
        up = [n[2] for n in q]
        if gaps[0] > 1.5 * max(gaps[1:]) and max(gaps[1:]) < 1.8 * min(gaps[1:]) and d[3] > 1.4 * max(gaps[1:]) and max(gaps) < 3:
            found.append((round(at[0], 1), " ".join(NOTES[n % 12] for n in up), up[0] < up[1] < up[2] < up[3]))
    return found


def figure(take):
    x, sr = sf.read(take if Path(take).suffix else RAW / f"{take}.wav", always_2d=True)
    f = motif(x, sr)
    print(f"{take}: long short short long {len(f)} times, rising {sum(u for *_, u in f)} times")
    for at, n, up in f:
        print(f"  {at:5.1f} s  {n}{'  rising' if up else ''}")


def pipe(midi, secs, sr, rng):
    """One note of a low wooden whistle: made here, so that it is the notes the story asks for."""
    t = np.arange(int((secs + 0.25) * sr)) / sr
    # it scoops up to its note, and begins to shake once it is held
    bend = -0.6 * np.exp(-t / 0.035) + 0.13 * np.clip((t - 0.32) / 0.3, 0, 1) * np.sin(2 * np.pi * 5.1 * t)
    f = 440 * 2 ** ((midi - 69 + bend) / 12)
    ph = 2 * np.pi * np.cumsum(f) / sr
    x = sum(a * np.sin(k * ph) for k, a in ((1, 1.0), (2, 0.34), (3, 0.17), (4, 0.07), (5, 0.03)))
    air = sosfiltfilt(butter(2, [f[-1] * 0.8, min(f[-1] * 5, sr * 0.45)], "bandpass", fs=sr, output="sos"), rng.standard_normal(len(t)))
    x = x * (0.94 + 0.06 * np.sin(2 * np.pi * 4.3 * t)) + air * (0.22 + 0.9 * np.exp(-t / 0.03))
    return x * np.clip(t / 0.045, 0, 1) * np.clip((secs + 0.12 - t) / 0.12, 0, 1)


def iron(midi, secs, sr, rng):
    """One blow on a pipe down in the rock: a dull stroke, and what a tube rings with, which is no scale's."""
    t = np.arange(int(1.6 * sr)) / sr
    f = 440 * 2 ** ((midi - 12 - 69) / 12)
    x = sum(a * np.sin(2 * np.pi * f * k * t + p) * np.exp(-t / d) for k, a, d, p in ((1, 1, 0.5, 0), (2.76, 0.6, 0.32, 1), (5.4, 0.35, 0.17, 2), (8.93, 0.18, 0.08, 3)))
    thud = sosfiltfilt(butter(2, [120, 900], "bandpass", fs=sr, output="sos"), rng.standard_normal(len(t))) * np.exp(-t / 0.02)
    return (x + 2.5 * thud) * np.clip(t / 0.002, 0, 1)


def signal(key, short, sr, made=None, notes=4):
    """The whistle's figure, in a small canyon: long, short, short, long, rising. `key`: semitones from D of its minor key.
    `notes`: three, and it is broken off before its last.
    `made`: by what (a wooden pipe, or iron: down in the mine it is knocked, all on one note, as the deep crew does)."""
    made = made or pipe
    rng = np.random.default_rng(61)
    out, at = np.zeros(int((8 * short + 2.6) * sr)), 0.0
    for deg, beats in ((0, 2), (3, 1), (5, 1), (7, 4))[:notes]:
        n = made(74 + key + (0 if made is iron else deg), beats * short * (0.94 if beats > 1 else 0.86), sr, rng)
        a = int(at * sr)
        out[a : a + len(n)] += n[: len(out) - a]
        at += beats * short
    t = np.arange(int(2.4 * sr)) / sr
    ear = []
    for _ in range(2):
        ir = sosfiltfilt(butter(2, [250, 5200], "bandpass", fs=sr, output="sos"), rng.standard_normal(len(t))) * np.exp(-t / 0.42)
        ear.append(out + 0.42 * fftconvolve(out, ir / np.sqrt((ir**2).sum()))[: len(out)])
    y = np.stack(ear, 1)
    return y / np.sqrt((y[: int(8 * short * sr)] ** 2).mean())


def pace(lp):
    """The short note, seconds: a beat, or half of one, whichever is nearer the engine's own whistle."""
    beat = 60 / lp["bpm"]
    return min((beat / 2, beat, beat * 2), key=lambda s: abs(s - 0.55))


def room_for(x, sr, lp, key, short, times=2):
    """Where in the loop the figure can be laid: its notes are in the chords there, their neighbours are not."""
    m = librosa.resample(x.mean(1), orig_sr=sr, target_sr=22050)
    C = librosa.feature.chroma_cqt(y=m, sr=22050, hop_length=512)
    fps, bar = 22050 / 512, 4 * 60 / lp["bpm"]
    spots = []
    for k in range(lp["bars"]):
        t = lp["a"] / sr + k * bar
        if t + 8 * short + 1.5 > lp["b"] / sr:
            break
        fit, at = 0.0, t
        for deg, beats in ((0, 2), (3, 1), (5, 1), (7, 4)):
            c = C[:, int(at * fps) : int((at + beats * short) * fps) + 1].mean(1)
            p = (2 + key + deg) % 12
            fit += beats / 8 * (c[p] - 0.8 * max(c[(p + 1) % 12], c[(p - 1) % 12]))
            at += beats * short
        spots.append((float(fit), t))
    got = []
    for fit, t in sorted(spots, reverse=True):
        if len(got) < times and all(abs(t - u) > 14 for _, u in got):
            got.append((fit, t))
    return sorted((t, round(f, 2)) for f, t in got)


def with_signal(x, sr, s, say=False, times=0, made=None, up=1.1, notes=4):
    """The take with the figure laid into its loop: the four notes nearly alone to begin with, as the theme was chosen by; or `times` where it fits best."""
    x, short = x.copy(), pace(s["loop"])
    y = signal(s["key"], short, sr, made, notes)
    first = not times
    for t, fit in [(s["loop"]["a"] / sr, 0)] if first else room_for(x, sr, s["loop"], s["key"], short, times):
        a = int(t * sr)
        n = min(len(y), len(x) - a)
        under = np.sqrt((x[a : a + n] ** 2).mean())
        # (the band steps back for it, and comes back as its last note dies)
        k = np.interp(np.arange(n) / sr, [0, 0.12, 6 * short, 8 * short + 0.6], [1, 0.28, 0.4, 1] if first else [1, 0.55, 0.6, 1])[:, None]
        x[a : a + n] = x[a : a + n] * k + y[:n] * under * up
        if say:
            print(f"  the figure is laid in at {t - s['loop']['a'] / sr:.1f} s of the loop, fit {fit:+.2f}")
    return x


def candidate(name, take):
    x, sr = read(take)
    s = look(["none"])[take]
    whole = with_signal(x, sr, s, True, 2)
    # the figure alone, then the tune from the top of its loop
    short = pace(s["loop"])
    y = signal(s["key"], short, sr) * np.sqrt((x**2).mean()) * 0.8
    lead, a = int(8 * short * sr), s["loop"]["a"]
    n = int(0.25 * sr)
    tune = whole[a - n : a + int(42 * sr)].copy()
    tune[:n] *= np.linspace(0, 1, n)[:, None]
    x = np.zeros((lead + len(tune) - n, 2))
    x[: min(len(y), len(x))] += y[: len(x)]
    x[lead - n :] += tune
    i, peak, _ = lufs(x, sr)
    # (all candidates at one level, low enough that none hits its peak first: the louder of two always sounds better)
    g = min(10 ** ((-18.6 - i) / 20), 0.8 / 10 ** (peak / 20))
    CHOICES.mkdir(parents=True, exist_ok=True)
    x = x[: int(47 * sr)] * g
    n = int(2.5 * sr)
    x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        sf.write(t.name, x, sr, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t.name, "-ar", "32000", "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", str(CHOICES / f"{name}.mp3")], check=True)
    print(f"{name}.mp3 {(CHOICES / f'{name}.mp3').stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    cmd, *rest = sys.argv[1:]
    if cmd == "look":
        look(rest)
        print("chosen:", chosen(look(["none"])))
    elif cmd == "stems":
        stems(rest)
    elif cmd == "build":
        build(rest)
    elif cmd == "motif":
        for t in rest:
            figure(t)
    elif cmd == "try":
        for n, t in zip(rest[::2], rest[1::2]):
            candidate(n, t)
