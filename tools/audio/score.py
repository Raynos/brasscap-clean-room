#!/usr/bin/env python3
"""Turn the music model's takes into the game's score: loops cut on bars, in two layers, in files a player can count in.

  score.py look [track ...]              measure every take: loop, tempo, key, faults (nothing written)
  score.py motif <job>/<seed> ...        where the whistle's figure (long, short, short, long) is in a take's tune
  score.py stems [track ...]          split the chosen take into tune and drums (Demucs, MIT; takes the shared lock)
  score.py build                         public/audio/<track>.mp3, <track>-d.mp3 and src/audio/score.json
  score.py try <name> <job>/<seed> ...   a candidate as docs/v3/build/choices/sound/<name>.mp3, under 400 KB

The choice of take is in picks.json: {"mesa": "mesa_fiddle/31"}; without one, the take that measures best.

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

ROOT = Path(__file__).resolve().parents[2]
RAW, WORK = ROOT / ".shots/audio/raw/music", ROOT / ".shots/audio/score"
OUT, INDEX = ROOT / "public/audio", ROOT / "src/audio/score.json"
CHOICES, PICKS = ROOT / "docs/v3/build/choices/sound", Path(__file__).with_name("picks.json")
JOBS = json.loads(Path(__file__).with_name("jobs-music.json").read_text())["jobs"]
RATE, FRAME = 32000, 1152
KBIT = {"base": 96, "drums": 48}
LUFS = -20.0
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
    d = (k - 2) % 12
    return d - 12 if d > 6 else d, f"{NOTES[k]} {mode}", r - fits[1][0]


def beats_of(m, sr):
    _, b = librosa.beat.beat_track(y=m, sr=sr, units="time", trim=False)
    b = np.asarray(b, float)
    if len(b) > 8 and 60 / np.median(np.diff(b)) > 165:
        b = b[::2]
    return b


def loop_of(x, sr, longest=74.0, shortest=38.0):
    """Two beats, a whole number of bars apart, with the same music on both sides of each."""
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
            if views[j] is None or span < shortest or span > longest or b[j] > end or (j - i) % 16:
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


def takes():
    out = {}
    for job, j in JOBS.items():
        for f in sorted((RAW / job).glob("*.wav")) if (RAW / job).exists() else []:
            out.setdefault(j["track"], []).append((job, f))
    return out


def look(only):
    WORK.mkdir(parents=True, exist_ok=True)
    cache = WORK / "look.json"
    seen = json.loads(cache.read_text()) if cache.exists() else {}
    for track, fs in takes().items():
        if only and track not in only:
            continue
        for job, f in fs:
            k = f"{job}/{f.stem}"
            if k not in seen:
                x, sr = sf.read(f, always_2d=True)
                m = librosa.resample(x.mean(1), orig_sr=sr, target_sr=22050)
                i, tp, lra = lufs(x, sr)
                key, name, sure = key_of(m, 22050)
                seen[k] = {"track": track, "loop": loop_of(x, sr), "key": key, "keyname": name, "sure": round(sure, 3), "lufs": i, "peak": tp, "lra": lra, **faults(x, sr)}
                cache.write_text(json.dumps(seen, indent=1))
            s = seen[k]
            lp = s["loop"]
            print(f"{track:13} {k:18} {s['keyname']:9} ({s['sure']:+.2f})  {s['lufs']:6.1f} LUFS LRA {s['lra']:4.1f}  holes {s['holes']:.2f} wander {s['wander']:4.1f}  "
                  + (f"loop {lp['score']:.2f}: {lp['secs']:5.1f} s, {lp['bars']} bars at {lp['bpm']:.0f}" if lp else "NO LOOP"))
    return seen


def chosen(seen):
    picks = json.loads(PICKS.read_text()) if PICKS.exists() else {}
    out = {}
    for k, s in seen.items():
        if not s["loop"]:
            continue
        worth = s["loop"]["score"] - 4 * s["holes"] - 0.02 * s["wander"] - (0.3 if s["clipped"] > 200 else 0)
        if picks.get(s["track"], k) == k and (s["track"] not in out or worth > out[s["track"]][0]):
            out[s["track"]] = (worth, k)
    return {t: k for t, (_, k) in out.items()}


def stems(only):
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    seen = look([])
    todo = [(t, k) for t, k in chosen(seen).items() if (not only or t in only) and not (WORK / f"{k.replace('/', '-')}-drums.wav").exists()]
    if not todo:
        print("QUEUE EMPTY")
        return
    model = get_model("htdemucs", repo=Path.home() / "projects/weights/manual/facebook/demucs").eval()
    for track, k in todo:
        x, sr = sf.read(RAW / f"{k}.wav", always_2d=True)
        y = librosa.resample(x.T, orig_sr=sr, target_sr=model.samplerate)
        y = np.repeat(y, 2, 0) if y.shape[0] == 1 else y
        with torch.no_grad():
            st = apply_model(model, torch.from_numpy(y.astype(np.float32))[None], device="cpu", split=True, overlap=0.25, shifts=1)[0]
        d = librosa.resample(st[model.sources.index("drums")].numpy(), orig_sr=model.samplerate, target_sr=sr).T[: len(x)]
        d = np.pad(d, ((0, len(x) - len(d)), (0, 0)))
        sf.write(WORK / f"{k.replace('/', '-')}-drums.wav", d, sr, subtype="FLOAT")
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


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    seen, tracks, total = look([]), {}, 0
    for track, k in chosen(seen).items():
        s, lp = seen[k], seen[k]["loop"]
        x, sr = sf.read(RAW / f"{k}.wav", always_2d=True)
        x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x
        df = WORK / f"{k.replace('/', '-')}-drums.wav"
        d = sf.read(df, always_2d=True)[0] if df.exists() else None
        if d is not None and (d**2).sum() < 0.004 * (x**2).sum():
            d = None
        whole, frames = turn(x, sr, lp)
        i, peak, _ = lufs(whole, RATE)
        g = min(10 ** ((LUFS - i) / 20), 0.89 / 10 ** (peak / 20))
        drum = turn(d, sr, lp)[0] if d is not None else None
        base = (whole - drum if drum is not None else whole) * g
        info = {"frames": frames, "bpm": lp["bpm"], "beat": 0, "key": s["key"], "take": k}
        info["base"] = {"file": f"{track}.mp3", "size": encode(base, KBIT["base"], OUT / f"{track}.mp3"), "ch": 2}
        if drum is not None:
            info["drums"] = {"file": f"{track}-d.mp3", "size": encode(drum.mean(1, keepdims=True) * g, KBIT["drums"], OUT / f"{track}-d.mp3"), "ch": 1}
        tracks[track] = info
        size = sum((OUT / info[n]["file"]).stat().st_size for n in ("base", "drums") if n in info)
        total += size
        print(f"{track:13} {k:18} {frames * FRAME / RATE:5.1f} s  {size / 1024:5.0f} KB  {s['keyname']}" + ("" if drum is not None else "  one layer"))
    INDEX.write_text(json.dumps({"tracks": tracks}, separators=(",", ":")) + "\n")
    print(f"all: {total / 1e6:.2f} MB")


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
            out.append((i * hop / 22050, (j - i) * hop / 22050, int(p[i])))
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
    x, sr = sf.read(RAW / f"{take}.wav", always_2d=True)
    f = motif(x, sr)
    print(f"{take}: long short short long {len(f)} times, rising {sum(u for *_, u in f)} times")
    for at, n, up in f:
        print(f"  {at:5.1f} s  {n}{'  rising' if up else ''}")


def candidate(name, take):
    x, sr = sf.read(RAW / f"{take}.wav", always_2d=True)
    i, peak, _ = lufs(x, sr)
    g = min(10 ** ((-16 - i) / 20), 0.89 / 10 ** (peak / 20))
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
        build()
    elif cmd == "motif":
        for t in rest:
            figure(t)
    elif cmd == "try":
        for n, t in zip(rest[::2], rest[1::2]):
            candidate(n, t)
