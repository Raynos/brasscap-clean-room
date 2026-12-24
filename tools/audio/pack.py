#!/usr/bin/env python3
"""Cut the rendered takes into single sounds, choose among them by measurement, and pack them for the game.

  pack.py cut [family ...]     .shots/audio/raw/sfx/<family>/<seed>.wav -> .shots/audio/cuts/<family>.json + wavs
  pack.py look [clip ...]      the cuts in numbers
  pack.py build                cuts -> public/audio/<pack>.mp3 and src/audio/bank.json

A pack is one short mono file: a tick, then the clips with a breath of nothing between them. The tick is how the game
finds out how much silence a browser's decoder puts in front. Nobody has heard any of it: a clip is chosen for standing
clear of the noise around it, for being about as loud as its fellows, and for not being like them.

Run with ~/ml/music/analysis/.venv/bin/python (numpy, scipy, soundfile). Needs ffmpeg.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt

ROOT = Path(__file__).resolve().parents[2]
RAW, CUTS = ROOT / ".shots/audio/raw/sfx", ROOT / ".shots/audio/cuts"
OUT, INDEX = ROOT / "public/audio", ROOT / "src/audio/bank.json"
SR = 48000
TICK = 0.05

# pack: rate, kbit/s, and its clips: name -> (family, how many, longest s, shortest s, high-pass Hz)
PACKS = {
    "guns": (32000, 80, {
        "revolver": ("revolver", 4, 1.1, 0.15, 60), "rifle": ("rifle", 4, 1.2, 0.15, 60), "shotgun": ("shotgun", 3, 1.5, 0.2, 40),
        "buffalo": ("buffalo", 2, 2.2, 0.3, 30), "lever": ("lever", 3, 0.7, 0.12, 150), "cartridge": ("cylinder", 4, 0.35, 0.03, 300),
        "dry_fire": ("cylinder", 2, 0.12, 0.02, 300), "ricochet": ("ricochet", 4, 0.9, 0.15, 200)}),
    "blast": (24000, 56, {"explosion": ("explosion", 2, 4.0, 0.8, 25), "thunder": ("thunder", 3, 6.0, 1.5, 25)}),
    "steps": (24000, 64, {
        "boot_dirt": ("boot_dirt", 7, 0.32, 0.05, 70), "boot_wood": ("boot_wood", 7, 0.36, 0.05, 60), "boot_rock": ("boot_rock", 7, 0.3, 0.05, 90),
        "boot_metal": ("boot_metal", 6, 0.45, 0.05, 70), "hoof_dirt": ("hoof_dirt", 7, 0.3, 0.05, 60), "hoof_rock": ("hoof_rock", 6, 0.3, 0.05, 100),
        "hoof_wood": ("hoof_wood", 5, 0.4, 0.05, 60)}),
    "hits": (24000, 64, {
        "hit_flesh": ("hit_flesh", 4, 0.4, 0.05, 60), "hit_blunt": ("hit_blunt", 4, 0.5, 0.06, 45), "hit_blade": ("hit_blade", 4, 0.45, 0.05, 80),
        "hit_wood": ("hit_wood", 3, 0.5, 0.05, 80), "hit_rock": ("hit_rock", 4, 0.6, 0.05, 100), "hit_tin": ("hit_tin", 4, 0.9, 0.08, 80),
        "bodyfall": ("bodyfall", 3, 0.8, 0.1, 45), "glass": ("glass", 3, 1.1, 0.15, 150)}),
    "train": (24000, 64, {
        "chuff": ("chuff", 6, 0.7, 0.12, 60), "chuff_fast": ("chuff_fast", 5, 0.3, 0.06, 80), "clack": ("wheels", 6, 0.22, 0.04, 70),
        "coupler": ("coupler", 3, 1.2, 0.15, 40), "steam": ("steam", 3, 2.2, 0.4, 200), "brakes": ("brakes", 1, 3.2, 1.0, 150),
        "engine_bell": ("engine_bell", 2, 1.8, 0.4, 200)}),
    "queen": (24000, 64, {"queen_roar": ("queen_roar", 2, 4.5, 1.0, 30), "queen_plates": ("queen_plates", 3, 2.5, 0.4, 80), "queen_bite": ("queen_bite", 2, 2.0, 0.3, 40)}),
    "wyrm": (24000, 56, {"wyrm_roar": ("wyrm_roar", 2, 2.6, 0.6, 35)}),
    "beasts": (24000, 56, {
        "growl": ("coyote_growl", 4, 1.4, 0.2, 80), "coyote_howl": ("coyote_howl", 2, 3.5, 1.0, 200), "cougar": ("cougar", 3, 1.6, 0.3, 100),
        "rattle": ("rattle", 2, 1.7, 0.4, 500), "vulture": ("vulture", 2, 1.6, 0.3, 400), "bats": ("bats", 3, 0.8, 0.1, 800),
        "crawler": ("crawler", 3, 0.9, 0.15, 400), "raven": ("raven", 4, 1.2, 0.2, 250)}),
    "horse": (24000, 56, {"whinny": ("whinny", 2, 2.4, 0.6, 150), "snort": ("snort", 4, 0.9, 0.12, 100), "saddle": ("saddle", 2, 0.9, 0.15, 150)}),
    "people": (24000, 56, {"pain": ("pain", 5, 0.6, 0.08, 90), "death": ("death", 4, 1.3, 0.15, 80), "shout": ("shout", 5, 0.8, 0.12, 100)}),
    "world": (24000, 56, {
        "bell": ("bell", 1, 7.5, 3.0, 60), "door": ("door", 2, 1.6, 0.3, 70), "batwing": ("batwing", 2, 1.8, 0.4, 90), "chest": ("chest", 1, 1.4, 0.3, 80),
        "splash": ("splash", 2, 1.4, 0.3, 60), "rockfall": ("rockfall", 2, 2.8, 0.6, 60), "pick": ("pick", 4, 0.7, 0.08, 200), "birds": ("birds", 8, 1.6, 0.12, 900)}),
}
# beds: one loop each, at the rate its sound needs
BEDS = {
    "bed_rim": ("bed_rim", 16000, 40, 16), "bed_canyon": ("bed_canyon", 16000, 40, 16), "bed_river": ("bed_river", 24000, 56, 14),
    "bed_street": ("bed_street", 24000, 56, 18), "bed_saloon": ("bed_saloon", 16000, 40, 14), "bed_mine": ("bed_mine", 16000, 40, 16), "bed_mission": ("bed_mission", 16000, 40, 16),
    "bed_storm": ("bed_storm", 24000, 56, 14), "insects": ("insects", 24000, 48, 10), "lift": ("lift", 24000, 56, 10), "cart": ("cart", 24000, 56, 9),
}


def load(path):
    x, sr = sf.read(path, always_2d=True)
    x = x.mean(1)
    return resample_poly(x, SR, sr) if sr != SR else x


def env_db(x, ms=5):
    n = int(SR * ms / 1000)
    k = len(x) // n
    return 10 * np.log10((x[: k * n].reshape(k, n) ** 2).mean(1) + 1e-12), n


def shape(x):
    """A small picture of a clip, to tell how unlike another it is."""
    n = 1024
    x = np.pad(x[: int(0.4 * SR)], (0, max(0, int(0.4 * SR) - len(x))))
    f = np.lib.stride_tricks.sliding_window_view(x, n)[:: n // 2] * np.hanning(n)
    s = np.abs(np.fft.rfft(f, axis=1)) ** 2
    e = np.unique(np.geomspace(2, n // 2, 25).astype(int))
    return np.log10(np.stack([s[:, a:b].sum(1) for a, b in zip(e, e[1:])], 1) + 1e-7).ravel()


def events(x, longest, shortest, hp):
    """Every separate sound in a take: where it starts and ends, and how far it stands out."""
    y = sosfiltfilt(butter(2, hp, "highpass", fs=SR, output="sos"), x)
    e, n = env_db(y)
    floor = np.percentile(e, 12)
    top = e.max()
    if top < -50:
        return y, []
    on = max(floor + 10, top - 26)
    out, i = [], 0
    while i < len(e):
        if e[i] < on or (i and e[i - 1] >= on):
            i += 1
            continue
        # back to where it begins to rise
        a = i
        while a > 0 and i - a < 8 and e[a - 1] < e[a] and e[a - 1] > floor + 3:
            a -= 1
        pk, b = e[i], i
        while b < len(e) and (b - a) * n < longest * SR:
            pk = max(pk, e[b])
            # gone, or something new has begun
            if (b - a) * n > shortest * SR and (e[b : b + 8].max() < max(floor + 4, pk - 38) or (b - a > 10 and e[b] > e[max(a, b - 6) : b].max() + 14 and e[b] > on)):
                break
            b += 1
        before = e[max(0, a - 12) : max(1, a - 1)].mean() if a > 1 else floor
        if (b - a) * n >= shortest * SR and b < len(e) - 2:
            out.append({"a": max(0, a * n - int(0.002 * SR)), "b": b * n, "peak": float(pk), "clear": float(pk - before)})
        i = max(b, i + 1)
    return y, out


# what is over in a moment and must be heard the moment it is asked for: cut at the strike, not at the murmur before it
STRUCK = {"revolver", "rifle", "shotgun", "buffalo", "lever", "cartridge", "dry_fire", "ricochet", "explosion", "boot_dirt", "boot_wood",
          "boot_rock", "boot_metal", "hoof_dirt", "hoof_rock", "hoof_wood", "hit_flesh", "hit_blunt", "hit_blade", "hit_wood", "hit_rock",
          "hit_tin", "bodyfall", "glass", "chuff", "chuff_fast", "clack", "coupler", "engine_bell", "queen_bite", "bell", "pick", "splash", "wyrm_burst"}


def strikes(x, longest, shortest, hp):
    """Every blow in a take, from 3 ms before it lands to where it has died or the next begins."""
    y = sosfiltfilt(butter(2, hp, "highpass", fs=SR, output="sos"), x)
    e, n = env_db(y, 2)
    top = e.max()
    if top < -50:
        return y, []
    before = np.array([e[max(0, i - 20) : max(1, i - 2)].mean() for i in range(len(e))])
    rise = e - before
    hits, i = [], 1
    while i < len(e) - 1:
        if rise[i] > 8 and e[i] > top - 20:
            # up to its top (30 ms at most), then back down its face to where it began
            pk = i + int(np.argmax(e[i : i + 15]))
            a = pk
            while a > 0 and pk - a < 15 and e[a - 1] > e[pk] - 14:
                a -= 1
            hits.append((a, pk, float(e[pk]), float(e[pk] - before[a])))
            i = pk + int(shortest * SR / n)
        else:
            i += 1
    out = []
    for k, (a, pk, peak, clear) in enumerate(hits):
        end = min(a + int(longest * SR / n), len(e) - 1, hits[k + 1][0] - 4 if k + 1 < len(hits) else len(e))
        b = pk + 5
        while b < end and e[b : b + 15].max() > peak - 42:
            b += 1
        # something bigger later on in it: that is the blow, and this was only the way up to it
        top_at = a + int(np.argmax(e[a:b]))
        if (top_at - a) * n > 0.045 * SR:
            a = top_at
            while top_at - a < 15 and e[a - 1] > e[top_at] - 14:
                a -= 1
            peak = float(e[top_at])
        if (b - a) * n >= shortest * SR and not any(abs(o["b"] - b * n) < 0.03 * SR for o in out):
            out.append({"a": max(0, a * n - int(0.003 * SR)), "b": b * n, "peak": peak, "clear": clear})
    return y, out


GUNS = {"revolver", "rifle", "shotgun", "buffalo"}


def once(x):
    """One bang, and from there only down: the model likes to fire twice in a quarter of a second."""
    n = int(0.03 * SR)
    e = [20 * np.log10(np.sqrt((x[i : i + n] ** 2).mean()) + 1e-9) for i in range(0, len(x) - n, n)]
    top, low = max(e), e[0]
    for i, v in enumerate(e):
        low = min(low, v)
        if (i >= 2 and v > low + 3 and v > top - 12) or (i >= 7 and v > top - 3.5):
            return False
    return e[-1] < top - 18


def cut(only):
    for pack, (_, _, clips) in PACKS.items():
        for name, (fam, want, longest, shortest, hp) in clips.items():
            if only and fam not in only and name not in only:
                continue
            got = []
            for take in sorted((RAW / fam).glob("*.wav")):
                y, ev = (strikes if name in STRUCK else events)(load(take), longest, shortest, hp)
                for v in ev:
                    c = y[v["a"] : v["b"]].copy()
                    if name == "dry_fire" and len(c) > 0.2 * SR:
                        c = c[: int(0.1 * SR)]
                    # loudest where it ends: cut off in the middle of itself
                    if np.argmax(np.abs(c)) > 0.93 * len(c):
                        continue
                    if name in GUNS:
                        if not once(c):
                            continue
                        # (the bang before it is not in the clip, so how far it stands out of that does not matter)
                        v = {**v, "clear": max(v["clear"], 20)}
                    got.append({**v, "take": take.stem, "x": c, "shape": shape(c)})
            # one good shot, over and over, is worse than the code-made gun, which is never twice the same
            if not got or (name in GUNS | {"coyote_howl"} and len(got) < 2):
                for f in (CUTS / name).glob("*.wav"):
                    f.unlink()
                print(f"{name:14} {len(got)} good in {fam}: left to the code")
                continue
            mid = np.median([g["peak"] for g in got])
            pool = [g for g in got if g["peak"] > mid - 9 and g["clear"] > 9] or got
            pool.sort(key=lambda g: -(min(g["clear"], 40) + 0.5 * min(0, g["peak"] - mid)))
            pick = [pool.pop(0)]
            while pool and len(pick) < want:
                # clear of the noise, and not like the ones there are
                def worth(g):
                    like = max(np.corrcoef(g["shape"], p["shape"])[0, 1] for p in pick)
                    return min(g["clear"], 36) / 36 + 1.2 * (1 - like)
                k = max(range(len(pool)), key=lambda i: worth(pool[i]))
                pick.append(pool.pop(k))
            d = CUTS / name
            d.mkdir(parents=True, exist_ok=True)
            for f in d.glob("*.wav"):
                f.unlink()
            for i, g in enumerate(pick):
                sf.write(d / f"{i}.wav", g["x"], SR)
            alike = [np.corrcoef(p["shape"], q["shape"])[0, 1] for i, p in enumerate(pick) for q in pick[:i]]
            print(f"{name:14} {len(got):3} found, {len(pick)} kept  clear {np.mean([g['clear'] for g in pick]):4.0f} dB  "
                  f"secs {np.mean([len(g['x']) for g in pick]) / SR:4.2f}  alike {np.mean(alike) if alike else 0:4.2f}")
    for name, (fam, rate, _, secs) in BEDS.items():
        if only and fam not in only:
            continue
        best = None
        for take in sorted((RAW / fam).glob("*.wav")):
            x = load(take)
            fade, n = int(1.6 * SR), int(secs * SR)
            e, h = env_db(x, 100)
            # the steadiest stretch: no single event a player would come to know
            for s in range(0, len(x) - n - fade, SR // 2):
                w = e[s // h : (s + n + fade) // h]
                if w.min() < -65:
                    continue
                score = w.std() + 0.6 * (w.max() - np.median(w)) + 1.5 * abs(w[:8].mean() - w[-8:].mean())
                if best is None or score < best[0]:
                    best = (score, x[s : s + n + fade], take.stem, s / SR)
        if best is None:
            print(f"{name:14} no stretch long enough in {fam}")
            continue
        if best[0] > 15:
            # something in it stands out so far that a player would hear the bed come round
            for f in (CUTS / name).glob("*.wav"):
                f.unlink()
            print(f"{name:14} unevenness {best[0]:.1f}: left to the code")
            continue
        _, x, take, s = best
        k = np.linspace(0, 1, fade)
        # its end is laid over its beginning, so that it has neither
        y = x[:n].copy()
        y[:fade] = x[:fade] * np.sin(k * np.pi / 2) + x[n : n + fade] * np.cos(k * np.pi / 2)
        d = CUTS / name
        d.mkdir(parents=True, exist_ok=True)
        sf.write(d / "0.wav", y, SR)
        print(f"{name:14} take {take} from {s:.1f} s, unevenness {best[0]:.1f}")


def level(x, bed):
    if bed:
        return x * (10 ** (-23 / 20) / (np.sqrt((x**2).mean()) + 1e-9))
    e, _ = env_db(x, 30) if len(x) > 0.06 * SR else env_db(x, 5)
    y = x * 10 ** ((-13 - e.max()) / 20)
    # a peak that would go over is bent, not cut
    a = np.abs(y)
    k = 0.6
    return np.where(a > k, np.sign(y) * (k + (0.92 - k) * np.tanh((a - k) / (0.92 - k))), y)


def ease(x, bed):
    if bed:
        return x
    x = x.copy()
    i, o = int(0.001 * SR), min(int(0.05 * SR), len(x) // 3)
    x[:i] *= np.linspace(0, 1, i)
    x[-o:] *= np.linspace(1, 0, o) ** 1.5
    return x


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    # (the bosses' pieces are stings.py's: they stay as they are)
    packs, bytes_, held = {k: v for k, v in json.loads(INDEX.read_text())["packs"].items() if k.startswith("boss_")} if INDEX.exists() else {}, 0, 0
    jobs = {p: (r, k, list(c)) for p, (r, k, c) in PACKS.items()} | {b: (r, k, [b]) for b, (_, r, k, _) in BEDS.items()}
    for pack, (rate, kbit, clips) in jobs.items():
        bed = pack in BEDS
        parts, at, index = [np.zeros(int(TICK * SR)), np.array([0.9, -0.9]), np.zeros(int(0.2 * SR))], 0.0, {}
        at = sum(map(len, parts)) / SR
        for name in clips:
            for f in sorted((CUTS / name).glob("*.wav"), key=lambda p: int(p.stem)) if (CUTS / name).exists() else []:
                x = ease(level(load(f), bed), bed)
                if bed:
                    # (a little more of it after the end, so that the coder does not fade the seam)
                    x = np.concatenate([x[-int(0.1 * SR):], x, x[: int(0.1 * SR)]])
                index.setdefault(name, []).append([round(at - TICK + (0.1 if bed else 0), 4), round(len(x) / SR - (0.2 if bed else 0), 4)])
                gap = np.zeros(int(0.06 * SR))
                parts += [x, gap]
                at += (len(x) + len(gap)) / SR
        if not index:
            continue
        x = np.concatenate(parts)
        with tempfile.NamedTemporaryFile(suffix=".wav") as t:
            sf.write(t.name, x, SR, subtype="FLOAT")
            dst = OUT / f"{pack}.mp3"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t.name, "-ar", str(rate), "-ac", "1", "-c:a", "libmp3lame", "-b:a", f"{kbit}k", "-map_metadata", "-1", "-id3v2_version", "0", str(dst)], check=True)
        packs[pack] = {"file": dst.name, "rate": rate, "ch": 1, "secs": round(len(x) / SR, 2), "clips": index}
        bytes_ += dst.stat().st_size
        held += len(x) / SR * rate * 4
        print(f"{pack:12} {len(x) / SR:6.1f} s  {dst.stat().st_size / 1024:6.0f} KB  {len(x) / SR * rate * 4 / 1e6:5.2f} MB decoded  {sum(map(len, index.values()))} clips")
    INDEX.write_text(json.dumps({"packs": packs}, separators=(",", ":")) + "\n")
    print(f"all: {bytes_ / 1e6:.2f} MB to fetch, {held / 1e6:.1f} MB if every one were held at once")


def look(only):
    """Each clip in numbers: how soon it hits, where its weight is, how much of it a phone cannot play."""
    for f in sorted(CUTS.glob("*/*.wav")):
        if only and f.parent.name not in only:
            continue
        x, sr = sf.read(f)
        s, fr = np.abs(np.fft.rfft(x)) ** 2, np.fft.rfftfreq(len(x), 1 / sr)
        print(f"{f.parent.name + ' ' + f.stem:16} {len(x) / sr:5.2f} s  loudest at {np.argmax(np.abs(x)) / sr:5.3f} s  "
              f"centre {(s * fr).sum() / s.sum():5.0f} Hz  under 400 Hz {s[fr < 400].sum() / s.sum():4.0%}")


if __name__ == "__main__":
    {"cut": lambda: cut(sys.argv[2:]), "build": build, "look": lambda: look(sys.argv[2:])}[sys.argv[1]]()
