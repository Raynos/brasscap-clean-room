#!/usr/bin/env python3
"""The short pieces over the ends and the turns of the seven boss fights, put together from takes of the score.

  stings.py make [name ...]    .shots/audio/stings/<name>.wav, and where every blow came out against where it was wanted
  stings.py page [name ...]    a picture of each: its level and its spectrum, with the times that were asked for
  stings.py pack               all of them into the game: public/audio/boss_<who>.mp3, and their places in src/audio/bank.json

A blow is several strokes out of the recorded takes laid on one instant; a held note is a piece of a take drawn out; a
fall or a rise is that, run slower or faster. Ticks, chains, a fuse, plucked strings and iron pipes are made here. The
raw takes are not in git: .shots/audio/raw/music of this worktree, or wherever BRASS_RAW says.
Run with ~/ml/music/analysis/.venv/bin/python. Nobody has heard any of it.
"""
import json
import os
import subprocess
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

sys.path.insert(0, str(Path(__file__).parent))
from score import iron  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
RAW = Path(os.environ.get("BRASS_RAW", ROOT / ".shots/audio/raw/music"))
OUT = ROOT / ".shots/audio/stings"
SR = 48000
rng = np.random.default_rng(1886)

# strokes worth having: (take, second, semitones its key is from D)
BIG = [("tinplate/31", 49.44, 0), ("train/32", 43.00, 6), ("mesa_fiddle/31", 61.24, -2), ("queen/33", 54.30, 0)]
DEEP = [("tinplate/31", 57.34, 0), ("train/32", 60.22, 6), ("mesa_fiddle/31", 64.54, -2)]
HARD = [("tinplate/31", 63.22, 0), ("handsup/31", 56.00, -5)]
SMALL = [("handsup/31", 57.30, -5)]
WIDE = [("train/32", 53.58, 6), ("queen/33", 56.36, 0), ("brasscap/31", 56.94, -5)]


def decoded(name, ch):
    cmd = ["ffmpeg", "-v", "error", "-i", str(ROOT / "public/audio" / name), "-ar", str(SR), "-ac", str(ch), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)


@lru_cache(None)
def tracks():
    return json.loads((ROOT / "src/audio/score.json").read_text())["tracks"]


@lru_cache(None)
def take(name):
    """A raw take, or (game:mesa) a tune as it ships."""
    if name.startswith("game:"):
        return decoded(tracks()[name[5:]]["base"]["file"], 2).reshape(-1, 2)
    x, sr = sf.read(RAW / f"{name}.wav", always_2d=True)
    x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x
    return librosa.resample(x.T, orig_sr=sr, target_sr=SR).T


@lru_cache(None)
def clip(name, i=0):
    """A clip out of the game's own packs: a coupler."""
    for p in json.loads((ROOT / "src/audio/bank.json").read_text())["packs"].values():
        if name in p["clips"]:
            x = decoded(p["file"], 1)
            tick = np.abs(x[: int(0.18 * SR)]).argmax()
            at, n = p["clips"][name][i]
            return wide(x[tick + int(at * SR) : tick + int((at + n) * SR)])
    raise KeyError(name)


def wide(x):
    return np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x


def db(v):
    return 10 ** (v / 20)


def shift(x, semis):
    return x if not semis else librosa.resample(x.T, orig_sr=SR * 2 ** (semis / 12), target_sr=SR).T


def cut(x, kind, hz):
    return sosfiltfilt(butter(2, hz, kind, fs=SR, output="sos"), x, axis=0)


def shape(x, pts):
    """Level by time: [(s, 0..1)], straight lines between."""
    t = np.arange(len(x)) / SR
    return x * np.interp(t, [p[0] for p in pts], [p[1] for p in pts])[:, None]


def rise_of(x):
    """Where the hardest stroke in it begins, samples: the steepest 5 ms, back to where it left the ground."""
    h = SR // 1000
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    e = np.maximum.reduceat(m, np.arange(0, len(m), h))
    s = np.convolve(e, np.ones(5) / 5, "same")
    d = s[5:] - s[:-5]
    i = top = int(d.argmax()) + 5
    while i > 0 and s[i - 1] < s[i] and s[i] > 0.25 * s[top]:
        i -= 1
    return i * h


def norm(x):
    return x / (np.abs(x).max() + 1e-9)


def stroke(src, key, secs, down=0):
    """One stroke of a take, in `key` (semitones from D), its beginning 3 ms in. `down`: so many semitones deeper as well."""
    name, t, own = src
    s = (key - own + 6) % 12 - 6 - down
    x = take(name)[int((t - 0.12) * SR) : int((t + secs + 0.6) * SR)]
    a = rise_of(x[: int(0.24 * SR)])
    x = shift(x[max(0, a - int(0.003 * SR)) :], s)[: int(secs * SR)]
    return shape(norm(x), [(0, 0), (0.002, 1), (secs * 0.35, 0.8), (secs, 0)])


def boom(secs=1.6, hz=52, to=34):
    t = np.arange(int(secs * SR)) / SR
    f = to + (hz - to) * np.exp(-t / 0.12)
    return wide(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (secs * 0.3)) * np.clip(t / 0.003, 0, 1))


def blow(srcs, key, secs=1.6, down=0, low=0.6):
    """Several strokes on one instant, and the ground under them."""
    n = int(secs * SR)
    x = np.zeros((n, 2))
    for i, s in enumerate(srcs):
        y = stroke(s, key, secs, down)
        x[: len(y)] += y * (1 if i == 0 else 0.7)
    x = norm(x)
    x += low * boom(secs)[:n]
    return norm(x)


def held(src, secs, semis=0, bend=None, grain=0.3):
    """A piece of a take drawn out to any length: (take, from, to). `bend`: [(s, semitones)], a fall or a rise."""
    name, a, b = src
    x = take(name)[int(a * SR) : int(b * SR)]
    pts = [(0, semis)] if bend is None else [(t, semis + v) for t, v in bend]
    t = np.arange(int(secs * SR)) / SR
    rate = 2 ** (np.interp(t, [p[0] for p in pts], [p[1] for p in pts]) / 12)
    need = int(rate.sum()) + SR // 2
    n = int(grain * SR) // 2 * 2
    w = np.hanning(n)[:, None] ** 0.5
    out = np.zeros((need + 2 * n, 2))
    for i in range(0, need + n, n // 4):
        # (slowly through it, every grain with chances of its own, so that no grain is heard to come round again)
        u = i / (need + n) * (len(x) - n) + rng.uniform(-0.02, 0.02) * SR
        f = np.fft.rfft(x[int(np.clip(u, 0, len(x) - n - 1)) :][:n] * w, axis=0)
        f = np.abs(f) * np.exp(1j * rng.uniform(0, 2 * np.pi, (len(f), 1)))
        out[i : i + n] += np.fft.irfft(f, n, axis=0) * w
    pos = n + np.cumsum(rate) - rate[0]
    return norm(np.stack([np.interp(pos, np.arange(len(out)), out[:, c]) for c in (0, 1)], 1))


def pluck(midi, secs=0.8, bright=0.5):
    """A plucked string (Karplus and Strong's), short like a banjo's."""
    n = int(SR / (440 * 2 ** ((midi - 69) / 12)))
    b = rng.uniform(-1, 1, n)
    b = np.convolve(b, np.ones(3) / 3, "same") * (1 - bright) + b * bright
    out = np.empty(int(secs * SR))
    for i in range(0, len(out), n):
        m = min(n, len(out) - i)
        out[i : i + m] = b[:m]
        b = 0.994 * (0.5 * b + 0.5 * np.roll(b, 1))
    return shape(wide(out), [(0, 1), (secs * 0.7, 0.6), (secs, 0)])


def tick(hz=2600):
    t = np.arange(int(0.05 * SR)) / SR
    return wide(np.sin(2 * np.pi * hz * t) * np.exp(-t / 0.006) + 0.4 * rng.standard_normal(len(t)) * np.exp(-t / 0.002))


def chain(secs, per=16):
    n = int(secs * SR)
    x = np.zeros((n + SR, 2))
    t = 0.0
    while t < secs:
        y = iron(rng.uniform(86, 100), 0, SR, rng)[: int(0.14 * SR)]
        y = y * np.exp(-np.arange(len(y)) / SR / 0.035)
        p, i = rng.uniform(0.25, 0.75), int(t * SR)
        x[i : i + len(y)] += np.stack([y * (1 - p), y * p], 1) * rng.uniform(0.4, 1)
        t += rng.exponential(1 / per)
    return norm(cut(x[:n], "highpass", 700))


def fuse(secs):
    n = int(secs * SR)
    x = rng.standard_normal((n, 2)) * 0.25 + (rng.random((n, 2)) > 0.9985) * rng.uniform(1, 4, (n, 2))
    return norm(cut(x, "highpass", 3200))


def creak(secs, a=70, b=190):
    """A rope taking weight: it slips in small jerks, faster the harder it is pulled."""
    n, m = int(secs * SR), int(0.012 * SR)
    x, t = np.zeros(n + SR), 0.0
    while t < secs:
        k, i = t / secs, int(t * SR)
        x[i : i + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / SR / 0.003) * (0.3 + k)
        t += rng.uniform(0.7, 1.3) / (a + (b - a) * k)
    return norm(cut(wide(x[:n]), "bandpass", [350, 2600]))


def crack():
    """The end of a whip."""
    t = np.arange(int(0.12 * SR)) / SR
    return norm(cut(wide(rng.standard_normal(len(t)) * (np.exp(-t / 0.0015) + 0.12 * np.exp(-t / 0.03))), "highpass", 900))


def metal(midi, secs=1.5):
    return norm(wide(iron(midi, 0, SR, rng)[: int(secs * SR)]))


def bell(midi, secs=6.0):
    """A great bell: the hum under the note, the minor third over it, and the strike that is gone at once."""
    t = np.arange(int(secs * SR)) / SR
    f = 440 * 2 ** ((midi - 69) / 12)
    x = np.zeros((len(t), 2))
    for k, a, d in ((0.5, 0.7, 5), (1, 1, 3), (1.19, 0.7, 2.2), (1.5, 0.35, 1.6), (2, 0.8, 1.4), (2.51, 0.3, 0.8), (2.66, 0.25, 0.7), (3.01, 0.3, 0.5), (4.1, 0.25, 0.35), (5.4, 0.2, 0.2), (6.8, 0.15, 0.12)):
        # (no bell is quite round: every tone of it is two, and they beat)
        for c in (0, 1):
            x[:, c] += a * np.exp(-t / d) * (np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) + 0.4 * np.sin(2 * np.pi * (f * k + rng.uniform(0.3, 0.9)) * t))
    return norm(x * np.clip(t / 0.002, 0, 1)[:, None])


def sharp(x):
    """Begun where its stroke is, 3 ms in: a filter smears what is before it."""
    a = rise_of(x[: SR // 3])
    return shape(x[max(0, a - int(0.003 * SR)) :], [(0, 0), (0.002, 1)])


def thud():
    return norm(sosfilt(butter(2, 300, "lowpass", fs=SR, output="sos"), stroke(DEEP[0], 0, 0.6, 5), axis=0))


def hall(x, secs=2.2, wet=0.25, dark=2600):
    """The room round it: rock, a long way off."""
    n = int(secs * SR)
    t = np.arange(n) / SR
    ir = cut(rng.standard_normal((n, 2)) * np.exp(-t * 6.9 / secs)[:, None], "lowpass", dark)
    ir[: int(0.018 * SR)] = 0
    ir /= np.sqrt((ir**2).sum(0))
    return x + wet * np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1)


class Piece:
    def __init__(self, secs):
        self.secs, self.x, self.hits = secs, np.zeros((int(secs * SR), 2)), []

    def lay(self, t, y, gain=0.0, hit=None):
        """`y` from second t, `gain` dB. `hit`: this is a blow that the picture is cut to."""
        if hit:
            self.hits.append((t, hit))
        i = max(0, int((t - (0.003 if hit else 0)) * SR))
        y = y[: len(self.x) - i]
        self.x[i : i + len(y)] += y * db(gain)

    def under(self, t, hz):
        """From t on what has been laid is heard through water."""
        y = sosfilt(butter(4, hz, "lowpass", fs=SR, output="sos"), self.x, axis=0)
        k = np.interp(np.arange(len(self.x)) / SR, [t, t + 0.08], [0, 1])[:, None]
        self.x = self.x * (1 - k) + y * k

    def hush(self, a, b, to=0.0):
        """Nearly nothing between two moments."""
        self.x *= np.interp(np.arange(len(self.x)) / SR, [a, a + 0.05, b - 0.004, b], [1, to, to, 1])[:, None]

    def end(self, wet=0.2, room=2.0, out=0.5, dark=2600, still=()):
        """`still`: [(from, to, how much is left)], quiet in the room as well."""
        x = shape(hall(self.x, room, wet, dark), [(0, 1), (self.secs - out, 1), (self.secs, 0)])
        # (everybody draws breath before a blow, a tenth of a second, or it is lost in what goes before)
        for t, _ in self.hits:
            if t > 0.45:
                x = shape(x, [(0, 1), (t - 0.11, 1), (t - 0.05, 0.3), (t - 0.004, 0.3), (t - 0.002, 1), (self.secs, 1)])
        for a, b, k in still:
            x = shape(x, [(0, 1), (a, 1), (a + 0.12, k), (b - 0.006, k), (b - 0.003, 1), (self.secs, 1)])
        # (it is loud where its blows are: rounded off over the top, not turned down for them)
        x = x / (np.sort(np.abs(x).max(1))[-int(0.004 * SR)] + 1e-9) * 1.05
        self.x = norm(np.tanh(x * 1.1)) * db(-2)
        return self


# held notes: low C of the raiders' fight, the fiddle's D over Crowe's hammers, the flock's organ, the Queen's strings
LOWC, FIDDLE = ("game:handsup", 32.7, 34.2), ("game:tinplate", 23.9, 25.4)
ORGAN, STRINGS = ("game:flock", 1.4, 2.9), ("game:queen", 14.3, 16.8)
SOLO = ("game:mesa", 51.3)
C, D, G = -2, 0, 5
MINOR = (0, 3, 5, 7, 10)
# the beat of the code-made fight
Q = 60 / 138


def thunder_finish():
    p = Piece(5.5)
    p.lay(0.15, blow(HARD, D, 0.6, 0, 0.5), -5, "the shot")
    p.lay(0.8, shape(held(LOWC, 1.8, 2, [(0, 0), (1.8, -14)]), [(0, 0), (0.25, 0.5), (1.6, 1), (1.78, 0.2), (1.8, 0)]), -9)
    p.lay(0.8, shape(held(STRINGS, 1.8, -2, [(0, 0), (1.8, -12)]), [(0, 0), (0.3, 1), (1.6, 0.7), (1.8, 0)]), -15)
    p.lay(2.6, blow(BIG + DEEP[:1], D, 2.6, 3, 1.0), 0, "he lands")
    p.lay(2.75, shape(held(LOWC, 2.7, -10), [(0, 0), (0.4, 1), (1.4, 0.7), (2.7, 0)]), -12)
    return p.end(0.35, 3.0, 1.2, still=[(0.4, 0.8, 0.08)])


def hobb_finish():
    p = Piece(6)
    p.lay(0.3, thud(), -8, "her boot")
    p.lay(0.45, shape(held(FIDDLE, 1.25, 0), [(0, 0), (0.3, 0.6), (1.15, 1), (1.24, 0.9), (1.25, 0)]), -16)
    for i, t in enumerate(np.arange(0.5, 1.68, 0.1475)):
        p.lay(t, tick(2300 if i % 2 else 2900), -14 + i)
    p.lay(1.7, blow(BIG + WIDE[2:], D, 2.2, 0, 1.0), 0, "the powder")
    for t in np.sort(1.95 + 2.4 * rng.random(26) ** 1.4):
        p.lay(t, pluck(74 + rng.choice(MINOR) + 12 * rng.integers(0, 2), 0.6), -7 - 3 * (t - 1.9))
    p.lay(1.8, shape(held(LOWC, 3.3, -10), [(0, 0), (0.3, 1), (2.2, 0.6), (3.2, 0)]), -11)
    return p.end(0.25, 2.2, 0.8)


def lou_finish():
    p = Piece(3.5)
    p.lay(0, shape(held(STRINGS, 0.5, -2, [(0, 0), (0.5, 9)], 0.12), [(0, 0.3), (0.45, 1), (0.5, 0)]), -9)
    p.lay(0, shape(creak(0.5), [(0, 0.3), (0.5, 1)]), -12)
    p.lay(0.5, blow(HARD + SMALL, D, 0.9, 0, 0.5), -1, "out of the saddle")
    # (up and over, and down: a string has the joke)
    p.lay(0.6, shape(held(FIDDLE, 0.78, 0, [(0, 0), (0.25, 4), (0.78, -12)], 0.1), [(0, 0), (0.05, 1), (0.6, 0.6), (0.78, 0)]), -15)
    p.lay(1.4, blow(DEEP[:1], D, 0.8, 7, 0.9), -4, "the ground")
    for t, m in ((1.95, 57), (2.15, 53), (2.35, 50)):
        p.lay(t, pluck(m, 0.9, 0.35), -10)
    return p.end(0.1, 1.0, 0.6)


def bess_finish():
    p = Piece(6.5)
    p.lay(0.5, metal(62), -4, "the pin")
    p.lay(0.52, clip("coupler"), -8)
    # (the train tune's own chug, thinner and further off)
    p.lay(0.6, shape(cut(take("game:train")[int(6.5 * SR) : int(8.9 * SR)], "highpass", 500), [(0, 0.8), (2.35, 0.08), (2.4, 0)]), -4)
    b = blow(BIG + WIDE, G, 2.4, 0, 1.0)
    p.lay(3.0, sharp(norm(0.7 * cut(b, "lowpass", 1500) + 0.3 * b)), 0, "her boiler, far off")
    p.lay(3.2, shape(held(("game:mesa", 4.7, 7.2), 3.2, -5), [(0, 0), (0.7, 1), (2, 0.7), (3.2, 0)]), -13)
    p.lay(3.1, shape(held(LOWC, 3.3, -5), [(0, 0), (0.5, 1), (3.2, 0)]), -14)
    return p.end(0.6, 3.4, 1.2, 1800)


def deacon_finish():
    p = Piece(7)
    p.lay(0, shape(held(ORGAN, 1.6, -3), [(0, 0), (0.5, 0.5), (1.55, 1), (1.6, 0)]), -16)
    p.lay(0.6, shape(chain(1.0, 26), [(0, 0.4), (1, 1)]), -9)
    p.lay(1.6, blow(BIG[:3] + DEEP[1:2], C, 1.6, 2, 1.0), 0, "it takes him")
    p.lay(1.7, shape(held(ORGAN, 2.0, -15), [(0, 0), (0.1, 1), (2, 0)]), -9)
    p.under(2.4, 320)
    b = cut(bell(48), "lowpass", 900)
    p.lay(4.2, shape(norm(b), [(0, 1), (1.6, 0.6), (2.8, 0)]), -5, "one bell")
    return p.end(0.35, 3.2, 1.4, 1400, still=[(3.6, 4.2, 0.05)])


def crowe_finish():
    p = Piece(6.4)
    p.lay(0.003, norm(metal(58) + 0.5 * creak(1.5, 60, 20)[: len(metal(58))]), -5, "the wrench")
    p.lay(0.25, shape(held(LOWC, 0.75, -12, [(0, 0), (0.75, 5)], 0.15), [(0, 0), (0.7, 1), (0.75, 0)]), -10)
    p.lay(1.0, blow(BIG + HARD[:1], C, 1.6, 1, 1.0), 0, "his boiler")
    for i, t in enumerate(np.cumsum(np.linspace(0.08, 0.3, 8)) + 1.12):
        p.lay(t, metal(79 - 2.6 * i + rng.uniform(-1, 1), 0.9), -10 - i)
    s = take(SOLO[0])[int(SOLO[1] * SR) :][: 3 * SR]
    p.lay(3.4, shape(norm(s), [(0, 0), (0.05, 1), (2.3, 1), (3, 0)]), -8)
    return p.end(0.12, 1.6, 0.6, still=[(2.75, 3.4, 0.03)])


def queen_finish():
    p = Piece(6)
    p.lay(0.003, blow(BIG[1:] + HARD[:1], D, 0.75, 0, 1.0), 0, "the shot")
    p.lay(1.0, shape(held(STRINGS, 5, 10, [(0, 0), (1, 0), (5, -12)]), [(0, 0), (0.5, 1), (3, 0.8), (5, 0)]), -8)
    p.lay(1.0, shape(held(FIDDLE, 5, 12, [(0, 0), (1.2, 0), (5, -12)]), [(0, 0), (0.8, 1), (5, 0)]), -14)
    return p.end(0.3, 3.0, 1.0, 5000, still=[(0.45, 1.0, 0.0)])


def drums(p, a, b, step, key, first=-12, last=-5):
    """A roll of strokes from a to b, growing."""
    srcs = SMALL + HARD[:1]
    ts = np.arange(a, b - step * 0.5, step)
    for i, t in enumerate(ts):
        p.lay(t, stroke(srcs[i % 2], key, 0.35, 5), first + (last - first) * i / max(1, len(ts) - 1) - (4 if i % 2 else 0))


def thunder_turn():
    p = Piece(5)
    p.lay(0.003, blow(DEEP, D, 1.4, 7, 1.0), -3, "the ground cracks")
    drums(p, 0.5, 1.6, Q / 2, D)
    p.lay(1.6, blow(BIG, D, 1.5, 2, 0.9), -1, "stone")
    drums(p, 2.0, 3.0, Q / 2, D, -10, -5)
    p.lay(3.0, blow(BIG + DEEP[:1], D, 2.0, 4, 1.0), 0, "more stone")
    p.lay(3.1, shape(held(LOWC, 1.9, -10), [(0, 0), (0.2, 1), (1.9, 0)]), -10)
    return p.end(0.25, 2.2, 0.7)


def hobb_turn():
    p = Piece(4)
    p.lay(0, shape(fuse(1.5), [(0, 0.3), (1.48, 1), (1.5, 0)]), -17)
    for i, t in enumerate(np.arange(0.05, 1.45, Q / 4)):
        p.lay(t, pluck(62 + (0, 3, 7, 10, 12, 10, 7, 3, 5, 8, 12, 15, 17)[i % 13], 0.3, 0.7), -9 + 0.25 * i)
    p.lay(1.5, blow(BIG + WIDE[2:], D, 1.8, 0, 1.0), 0, "the wharf")
    drums(p, 1.5 + Q, 3.7, Q / 2, D, -8, -13)
    return p.end(0.18, 1.8, 0.7)


def gallop(p, a, b, first, step):
    for i, t in enumerate(np.arange(a, b, Q / 3)):
        if i % 3 != 1:
            p.lay(t, stroke(SMALL[0], D, 0.25, 3), first + step * i)


def lou_turn():
    p = Piece(4)
    p.lay(0.2, crack(), -2, "the rope")
    gallop(p, 0.35, 1.45, -10, 0.6)
    p.lay(1.5, blow(BIG[:3], D, 1.6, 0, 0.9), 0, "a ring of fire")
    p.lay(1.55, shape(held(STRINGS, 1.6, -2, [(0, 0), (0.5, 7), (1.6, 7)], 0.15), [(0, 0), (0.1, 1), (1.6, 0)]), -14)
    gallop(p, 1.5 + Q, 3.7, -8, -0.5)
    return p.end(0.15, 1.5, 0.7)


def bess_turn():
    p = Piece(4)
    beat = 30 / tracks()["train"]["bpm"]
    p.lay(0.4, metal(62), -5, "clank")
    p.lay(0.42, clip("coupler"), -9)
    p.lay(1.0, blow(BIG + WIDE[:1], G, 1.6, 0, 0.9), 0, "cars torn loose")
    p.lay(1.0 + beat, shape(take("game:train")[int(6.5 * SR) : int(9.4 * SR)], [(0, 0), (0.05, 1), (1.4, 0.9), (2.6, 0)]), -8)
    for i in range(4):
        p.lay(1.0 + beat * (i + 1), metal(67, 0.5), -13 - 2 * i)
    return p.end(0.15, 1.6, 0.7)


def deacon_turn():
    p = Piece(6)
    b = bell(55)
    p.lay(0, shape(held(ORGAN, 1.9, -3, [(0, 0), (1.9, -5)]), [(0, 0.2), (1.85, 1), (1.9, 0)]), -13)
    p.lay(0, shape(b[: 2 * SR], [(0, 0.8), (1.88, 0.2), (1.9, 0)]), -14)
    p.lay(1.9, blow(BIG, C, 1.8, 0, 1.0), -1, "the great bell")
    p.lay(1.9, bell(43), -7)
    drums(p, 2.4, 4.6, 30 / tracks()["flock"]["bpm"], C, -14, -5)
    p.lay(4.6, blow(HARD + BIG[1:2], C, 1.2, 0, 0.7), -2, "into the well")
    p.lay(5.7, norm(cut(blow(DEEP, C, 0.3, 9, 1.0), "lowpass", 700)), 0, "the bottom")
    return p.end(0.3, 2.4, 0.12)


def crowe_turn():
    p = Piece(3.5)
    p.lay(0.003, blow(BIG[:1] + HARD, C, 1.2, 0, 0.8), 0, "iron slams shut")
    p.lay(0.003, metal(50, 1.2), -6)
    p.lay(0.1, shape(held(STRINGS, 0.9, -4, [(0, 0), (0.9, -17)], 0.15), [(0, 0), (0.05, 1), (0.9, 0.2)]), -12)
    p.lay(1.0, shape(held(LOWC, 2.5, -12), [(0, 0), (0.12, 1), (1.6, 0.8), (2.5, 0)]), -6)
    p.lay(1.0, shape(held(LOWC, 2.5, -24), [(0, 0), (0.12, 1), (2.5, 0)]), -6)
    return p.end(0.2, 2.4, 0.7, 1500)


def queen_turn():
    p = Piece(4)
    p.lay(0, shape(held(LOWC, 0.6, 2, [(0, -7), (0.6, 0)], 0.15), [(0, 0.2), (0.58, 1), (0.6, 0)]), -10)
    p.lay(0.6, blow(HARD + BIG[:1], D, 1.1, 0, 0.8), -1, "teeth")
    p.lay(0.75, shape(held(STRINGS, 1.45, 10, [(0, 0), (1.45, 6)], 0.06), [(0, 0), (0.1, 0.6), (1.4, 1), (1.45, 0)]), -11)
    p.lay(0.75, shape(creak(1.45, 90, 400), [(0, 0.3), (1.45, 1)]), -12)
    p.lay(2.2, blow(BIG + DEEP[:1], D, 1.8, 2, 1.0), 0, "it is gone")
    return p.end(0.22, 2.2, 0.7)


def hold():
    """Six seconds that go round: a string that trembles, a slow heart."""
    n, lap = 6 * SR, SR
    s = cut(held(STRINGS, 7.2, -2), "highpass", 300)
    k = np.linspace(0, 1, lap)[:, None]
    x = s[:n].copy()
    x[:lap] = x[:lap] * np.sqrt(k) + s[n : n + lap] * np.sqrt(1 - k)
    x *= (0.62 + 0.38 * np.sin(2 * np.pi * 7 * np.arange(n) / SR))[:, None] * db(-13)
    for i in range(4):
        for d, g in ((0.1, -4), (0.4, -8)):
            a, y = int((i * 1.5 + d) * SR), norm(shape(cut(boom(0.7, 70, 44), "lowpass", 160), [(0, 1), (0.3, 0.7), (0.7, 0)])) * db(g)
            x[a : a + len(y)] += y
    p = Piece(6)
    p.x = x / np.abs(x).max() * db(-3)
    p.hits = [(0.1, "heart")]
    return p


# the last quest: notes of the theme's own solo that ring alone (second, seconds, which note)
SUNG = {72: (52.16, 1.10), 75: (13.80, 0.70), 77: (12.16, 0.55), 79: (12.16, 0.55), 67: (21.22, 0.74)}
FIGURE = ((72, 2), (75, 1), (77, 1), (79, 4))


def sung(midi, secs):
    """One note of the theme's solo, as long as it is wanted: its beginning as it was played, the rest drawn out."""
    at, n = SUNG[midi]
    x = take("game:mesa")[int((at + 0.01) * SR) :][: int(n * SR)]
    x = shift(x, 2) if midi == 79 else x
    n = len(x) / SR
    if secs > n:
        a = int(0.18 * SR)
        x = np.concatenate([x[:a], np.stack([librosa.effects.time_stretch(x[a:, c].copy(), rate=(n - 0.18) / (secs - 0.18)) for c in (0, 1)], 1)])
    x = x[: int(secs * SR)]
    # (held by a breath that does not run out: the piece it is from lets the note go sooner)
    w = np.hanning(int(0.16 * SR))
    e = np.sqrt(fftconvolve((x**2).mean(1), w / w.sum(), "same").clip(0) + 1e-9)
    x = x * np.minimum(0.8 * e.max() / e, 12)[:, None]
    return norm(cut(shape(x, [(0, 0), (0.05, 1), (max(0.1, secs - 0.22), 0.8), (secs, 0)]), "highpass", 180))


def figure(p, t, short, gain, notes=4, down=0, tuned=False):
    for m, beats in FIGURE[:notes]:
        y = sung(m, beats * short * 0.97)
        # (alone, its first note would be heard to be a little sharp, as it was played)
        by = -down - (0.2 if tuned and m == 72 else 0)
        p.lay(t, shift(y, by)[: int(beats * short * SR)] if by else y, gain - (3 if m == 79 else 0))
        t += beats * short


def ending_sight():
    """She comes up beside the train, and goes on and on; then all of her."""
    p = Piece(14)
    p.lay(0, shape(held(LOWC, 10, -10, grain=0.4), [(0, 0), (0.6, 0.45), (4, 0.5), (9.9, 1), (10, 0)]), -10)
    p.lay(4, shape(held(LOWC, 6, 2, [(0, -12), (5.95, 0)], 0.3), [(0, 0), (5.9, 1), (6, 0)]), -9)
    p.lay(4, shape(held(STRINGS, 6, -2, [(0, -12), (3, -5), (5.95, 0)], 0.25), [(0, 0), (2, 0.25), (5.9, 1), (6, 0)]), -9)
    p.lay(6, shape(held(STRINGS, 4, 10, [(0, -12), (3.95, 0)], 0.15), [(0, 0), (3.9, 1), (4, 0)]), -14)
    ts = 10 - np.cumsum(np.linspace(0.11, 0.42, 22))[::-1]
    for i, t in enumerate(ts):
        p.lay(t, stroke(SMALL[0], D, 0.4, 7), -26 + 17 * (i / len(ts)) ** 1.5)
    p.lay(10, blow(BIG + DEEP + WIDE[:2], D, 4, 3, 1.0), 0, "all of her")
    p.lay(10.05, shape(held(LOWC, 3.9, -10), [(0, 0), (0.15, 1), (3.9, 0)]), -8)
    p.lay(10.05, shape(held(STRINGS, 3.9, -2), [(0, 0), (0.1, 1), (3.9, 0)]), -11)
    return p.end(0.4, 4.0, 2.2)


def ring(secs, body, drone=None):
    """A piece that goes round: what still sounds at its end is heard over its beginning."""
    p = Piece(secs + 6)
    body(p)
    x = hall(p.x, 3.5, 0.45, 1800)
    n = int(secs * SR)
    y = x[:n].copy()
    y[: len(x) - n] += x[n:]
    if drone is not None:
        d, lap = drone, 2 * SR
        k = np.linspace(0, 1, lap)[:, None]
        z = d[:n].copy()
        z[:lap] = z[:lap] * np.sqrt(k) + d[n : n + lap] * np.sqrt(1 - k)
        y += z
    q = Piece(secs)
    q.x = norm(y) * db(-6)
    return q


def ending_hum():
    """The quiet before the worst. Somebody has the four notes on a harmonica, and somebody lower down has them after."""
    def body(p):
        figure(p, 0.6, 0.62, -4)
        figure(p, 8.6, 0.66, -9, 3)
        figure(p, 14.6, 0.66, -5)
    return ring(23, body)


def ending_four(down=0):
    """The four notes and nothing else, on the instrument that has them in the theme, with no room round it: C minor."""
    p = Piece(5.6)
    figure(p, 0.05, 0.62, 0, down=down, tuned=True)
    return p.end(0, out=0.3)


def ending_four_g():
    """The same a fourth lower, in G minor: the key of the count."""
    return ending_four(5)


def ending_dark():
    """The tunnel. A long way down something holds one note; now and then a plate is struck by nobody."""
    def body(p):
        for t, m, g in ((3.1, 49, -5), (10.4, 44, -8), (16.9, 51, -11), (22.6, 42, -6)):
            p.lay(t, cut(metal(m), "lowpass", 2600), g)
    d = held(LOWC, 31, -24, grain=0.6) * db(-13) + cut(held(ORGAN, 31, -27, grain=0.6), "lowpass", 300) * db(-20)
    return ring(28, body, d)


def ending_knock():
    """Twenty people, on whatever is by them, planks and iron: long, short, short, long."""
    p = Piece(3.4)
    for who in range(20):
        late, wood, pan = rng.normal(0, 0.022), rng.random() < 0.6, rng.uniform(0.15, 0.85)
        f, k = rng.uniform(170, 520), rng.uniform(0.35, 1)
        for beat in (0, 2, 3, 4):
            t = np.arange(int(0.35 * SR)) / SR
            if wood:
                y = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / d) for m, a, d in ((1, 1, 0.045), (2.4, 0.5, 0.02), (4.1, 0.25, 0.01))) + 0.5 * rng.standard_normal(len(t)) * np.exp(-t / 0.004)
            else:
                y = 0.6 * iron(48 + 24 * (f - 170) / 350, 0, SR, rng)[: len(t)] * np.exp(-t / 0.09)
            y = y * np.clip(t / 0.001, 0, 1) * k * rng.uniform(0.8, 1.1) * (1.15 if beat in (0, 4) else 0.9)
            p.lay(max(0, 0.06 + beat * 0.36 + late + rng.normal(0, 0.008)), np.stack([y * (1 - pan), y * pan], 1))
    p.hits = [(0.06, "the first of four"), (1.5, "the last")]
    return p.end(0.3, 1.4, 0.5, 3000)


WANT = {f.__name__: f for f in (ending_sight, ending_four, ending_four_g, ending_hum, ending_dark, ending_knock, thunder_finish, hobb_finish, lou_finish, bess_finish, deacon_finish, crowe_finish, queen_finish,
                                thunder_turn, hobb_turn, lou_turn, bess_turn, deacon_turn, crowe_turn, queen_turn, hold)}


def came(x, t):
    """When the blow wanted at t is heard: the first moment within a tenth of a second when it is half as loud as it gets."""
    n, h = SR // 10, SR // 1000
    y = np.abs(np.pad(x, ((n, 0), (0, 0)))[int(t * SR) :][: 2 * n]).max(1)
    e = y[: len(y) // h * h].reshape(-1, h).max(1)
    e = np.convolve(e, np.ones(3) / 3, "same")
    before, top = np.median(e[20:90]), e[95:150].max()
    return t + int(np.argmax(e[60:] > (before + top) / 2) + 60) / 1000 - 0.1


def level_at(x, a, b):
    y = x[max(0, int(a * SR)) : max(0, int(b * SR))]
    return 10 * np.log10((y**2).mean() + 1e-9) if len(y) else -90


def make(names):
    global rng
    OUT.mkdir(parents=True, exist_ok=True)
    for k in names or WANT:
        rng = np.random.default_rng(sum(map(ord, k)))
        p = WANT[k]()
        sf.write(OUT / f"{k}.wav", p.x, SR, subtype="FLOAT")
        got = [(t, round(came(p.x, t), 3), w, round(level_at(p.x, t, t + 0.12) - level_at(p.x, t - 0.12, t - 0.01))) for t, w in p.hits]
        (OUT / f"{k}.json").write_text(json.dumps({"secs": p.secs, "hits": got}))
        print(f"{k:15} {len(p.x) / SR:.2f} s  peak {20 * np.log10(np.abs(p.x).max()):.1f}  | " + "; ".join(f"{w} {t:.2f}: {g:.3f} ({u:+d} dB)" for t, g, w, u in got))


def page(names):
    """Level over spectrum, a strip for each, 100 columns to the second (fewer for a long one); red where a blow was wanted."""
    import struct
    import zlib
    strips = []
    for k in names or list(WANT):
        x, _ = sf.read(OUT / f"{k}.wav", always_2d=True)
        j = json.loads((OUT / f"{k}.json").read_text())
        w = 720
        h = SR // 100 if j["secs"] <= 7.2 else int(np.ceil(len(x) / w))
        im = np.full((190, w, 3), 24, np.uint8)
        e = 20 * np.log10(np.sqrt((x[: len(x) // h * h].reshape(-1, h * 2) ** 2).mean(1)) + 1e-5)
        for i, v in enumerate(e[:w]):
            im[60 - int(np.clip(v + 60, 0, 59)) : 60, i] = (120, 190, 255)
        z = 20 * np.log10(np.abs(librosa.stft(x.mean(1), n_fft=4096, hop_length=h)) / 1000 + 1e-6)
        f = np.geomspace(30, 12000, 125)
        z = np.clip((z[np.round(f / SR * 4096).astype(int)][::-1] + 90) / 95, 0, 1)[:, :w]
        im[63:188, : z.shape[1]] = (np.stack([z**0.8, z**1.6, 0.5 * z + 0.1], 2) * 255).astype(np.uint8)
        for t, *_ in j["hits"]:
            im[::2, int(t * SR / h)] = (255, 40, 40)
        strips.append(im)
    strips += [np.zeros_like(strips[0])] * (len(strips) % 2)
    a = np.concatenate([np.concatenate(strips[i : i + 2], 1) for i in range(0, len(strips), 2)], 0)
    raw = b"".join(b"\0" + r.tobytes() for r in a)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    (OUT / "page.png").write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", a.shape[1], a.shape[0], 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
    print(OUT / "page.png")


def loops():
    """The two quiet pieces of the ending that go round are tunes to the game, and are written as score.py writes those."""
    import score

    tracks = json.loads(score.INDEX.read_text())["tracks"]
    for k, track in (("ending_hum", "hum"), ("ending_dark", "dark")):
        x, _ = sf.read(OUT / f"{k}.wav", always_2d=True)
        frames = round(len(x) / SR * score.RATE / score.FRAME)
        want, lap = frames * score.FRAME, SR // 2
        to = score.RATE * want / (len(x) / SR * score.RATE)
        r = librosa.resample(np.concatenate([x[-lap:], x, x[:lap]]).T, orig_sr=SR, target_sr=to).T
        a = round(lap / SR * to)
        x = r[a : a + want]
        i, peak, _ = score.lufs(x, score.RATE)
        x = x * min(10 ** ((score.LUFS - i) / 20), 0.8 / 10 ** (peak / 20))
        f = score.OUT / f"tune_{track}.mp3"
        tracks[track] = {"frames": frames, "bpm": 60, "beat": 0, "key": -2, "take": k, "base": {"file": f.name, "size": score.encode(x, score.KBIT["base"], f), "ch": 2}}
        print(f"{track:6} {want / score.RATE:.1f} s  {f.stat().st_size / 1024:.0f} KB  {score.lufs(x, score.RATE)[:2]}")
    score.INDEX.write_text(json.dumps({"tracks": tracks}, separators=(",", ":")) + "\n")


def pack():
    """One small stereo file for each boss, laid out as pack.py's are: a tick, then the pieces."""
    index = ROOT / "src/audio/bank.json"
    j = json.loads(index.read_text())
    sent = 0
    for who in ("thunder", "hobb", "lou", "bess", "deacon", "crowe", "queen", "hold", "ending"):
        parts, clips = [np.zeros((int(0.05 * SR), 2)), np.array([[0.9, 0.9], [-0.9, -0.9]]), np.zeros((int(0.2 * SR), 2))], {}
        for k in (["hold"] if who == "hold" else ["ending_sight", "ending_knock", "ending_four", "ending_four_g"] if who == "ending" else [f"{who}_turn", f"{who}_finish"]):
            x, _ = sf.read(OUT / f"{k}.wav", always_2d=True)
            n = len(x) / SR
            if who == "hold":
                # (a little more than once round, so that one bar can lap over the next)
                x = np.concatenate([x, x[: int(0.1 * SR)]])
                n += 0.04
            clips[k] = [[round(sum(map(len, parts)) / SR - 0.05, 4), round(n, 4)]]
            parts += [x, np.zeros((int(0.1 * SR), 2))]
        x = np.concatenate(parts)
        name = who if who == "ending" else f"boss_{who}"
        dst = ROOT / f"public/audio/{name}.mp3"
        with tempfile.NamedTemporaryFile(suffix=".wav") as t:
            sf.write(t.name, x, SR, subtype="FLOAT")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t.name, "-ar", "32000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "80k", "-map_metadata", "-1", "-id3v2_version", "0", str(dst)], check=True)
        j["packs"][name] = {"file": dst.name, "rate": 32000, "ch": 2, "secs": round(len(x) / SR, 2), "clips": clips}
        y = decoded(dst.name, 2).reshape(-1, 2)
        sent += dst.stat().st_size
        print(f"{name:13} {len(x) / SR:5.1f} s  {dst.stat().st_size / 1024:4.0f} KB  {len(x) / SR * 32000 * 8 / 1e6:.1f} MB decoded  peak as it ships {20 * np.log10(np.abs(y[int(0.2 * SR) :]).max()):.1f} dB")
    index.write_text(json.dumps(j, separators=(",", ":")) + "\n")
    print(f"{sent / 1024:.0f} KB in all")


if __name__ == "__main__":
    {"make": make, "page": page, "pack": lambda _: pack(), "loops": lambda _: loops()}[sys.argv[1]](sys.argv[2:])
