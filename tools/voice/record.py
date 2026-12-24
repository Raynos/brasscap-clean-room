#!/usr/bin/env python3
"""The spoken script, recorded on this Mac: the quests in QUESTS, every line of src/story/script.ts.

  record.py design            a voice for everybody in cast.json who has none yet (job file)
  record.py say               a line of the script in both of the voices made for somebody new, to choose between (job file)
  record.py page              that line as the game has it, and one other take of it, as
                              docs/v3/build/choices/sound/voice-<who>-in.mp3 and -other.mp3
  record.py jobs drama 20     the next part of what has no good take: tools/voice/queue.sh 20 runs them all, in turns
  record.py jobs vox|drama    a job file for every line; `jobs vox 2` only for lines with no good take yet, round 2;
                              `jobs vox 2 rosa wen` only theirs, `jobs vox 2 -rosa` everybody's but hers,
                              `jobs drama 7 51:63` only those numbers
  record.py check vox|drama   listens to every take (Whisper), measures pitch and pace, picks the best
  record.py cut vox           levels the picks into public/voice/<line>.mp3 and writes src/story/voiced.json
  record.py cut drama         the same for those who speak through Fish Audio Drama 3 ("fish" in cast.json: all of
                              somebody's lines or none, so that nobody changes voice on the way)

Each prints the command to run next. The models run through localai's bin/speech/run.sh, which takes the shared
model lock itself. Run check with ~/ml/speech/drama-3/.venv/bin/python (numpy, soundfile).
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = Path.home() / "ml/speech/out/brass-lines"
AUD = Path.home() / "ml/speech/out/brass-auditions/design"
JOBS = Path.home() / "ml/speech/jobs"
WHISPER = Path.home() / ".cache/whisper/ggml-medium.bin"
CAST = json.loads((ROOT / "tools/voice/cast.json").read_text())
RUN = "bin/speech/run.sh"
VOX = "--model ~/projects/weights/store/voxcpm2-mlx"
TAKES = {"vox": 3, "drama": 3}
# the quests whose words are final: only these are listened to, recorded and cut
QUESTS = (*range(1, 15), *range(21, 36), *range(41, 45), *range(51, 58), *range(61, 64), *range(71, 105))
# what is recorded first: the ending's new lines (99); the story, and the new lines of the first minutes (103) with it; then the rooms off Main Street, the Assay Office (97) after the rest, what is said over things bought (100) and along the road (102); then small talk
def turn(n):
    return -1 if n == 99 else 0 if n < 71 or n == 103 else 1 if n in (95, 96, 98) else 2 if n == 97 else 3 if n in (100, 102) else 4 if n == 104 else 9


# those without whom the names at the Halt would be half read: whole, and before anybody else, their main quests first
FIRST = ("larkin", "sam", "sato", "nettie")


# (words that wait for something)
NOT_YET = ()
# said in a shot that is over so many seconds later (src/story/held.test.ts)
ROOM = {"1.10": 3.8, "4.11": 1.6, "5.20": 3.1, "8.10": 2.45, "9.10": 2.5, "12.32": 3.9, "13.05": 1.65, "12.33": 1.6, "52.14": 2.2, "52.15": 2.3,
        # (Amos on the road, and a dead man who gets up)
        "102.01": 4.5, "102.02": 6, "102.04": 4.5, "102.05": 2.8, "102.41": 2.8}
# (the ending: a name and its answer are over before the next name)
ROOM |= {f"99.{n:02}": 0.9 for n in (*range(1, 15), 48)} | {f"99.{n}": 1.7 for n in range(24, 30)} | {f"99.{n}": 1.9 for n in range(40, 48)}
ROOM |= {"99.20": 3.5, "99.21": 3.5, "99.22": 2, "99.23": 3.9, "99.30": 3.2, "99.31": 2.6, "103.02": 3.3}
# (what a model is told instead of the script's own direction, where that took somebody out of their voice or their shot)
HOW = {"5.21": "low, warm, slow, pleased", "9.10": "quick and low, sweet", "9.22": "calm, plain, slow", "12.43": "low, quiet, very slow", "13.05": "plain, a question",
       "13.30": "low, even, slow, reading a name", "13.35": "low, even, slow and clear, reading a name", "13.51": "low, calm, plain, slow", "23.03": "low, flat, a question", "41.01": "dry, slow, very clear", "41.02": "low, dry, unhurried"}
# (a growl the pitch finder reads an octave or two too high: measured again by hand, 83 to 92 Hz, where their others are.
# And who is excited there, though the words have no mark for it: a dust storm, a whole river, a cave of silver)
# ("28.20" is whispered and has no pitch; Wicks is only low and quiet in 21.21 and 30.21)
PITCH_OK = {"24.02", "28.21", "33.02", "31.02", "31.04", "32.20", "34.20", "28.20", "21.21", "30.21"}
# one word heard wrong in every take, by one sound: "set a Mass" for "said a Mass"
# (and "mine the jail" for "mind the jail", where nobody's mouth makes a difference)
NEARLY = {"33.20", "3.04"}
# (asked for again though a take of it is in the game)
AGAIN = {"33.20"}
# (made with a voice that was thought better of)
OTHER_VOICE = {"drama-20/99_11"}
# (how a line is spelled for the model, where it stumbles over the script's own spelling)
SPELL = {"33.20": "He rests. I said, a Mass, for him. Someone should have, the first time."}
# said so much faster in the cut, at the same pitch: every take was a little longer than its shot
TEMPO = {"1.10": 1.06, "8.10": 1.23, "12.10": 1.06, "12.42": 0.97, "12.45": 0.93, "9.10": 1.2, "13.05": 1.08, "99.30": 1.05}
# (Ada reads eight more names just as she reads the others; and a teacher calls six in a coach that hangs in the air)
HOW |= {f"99.{n}": "low, even, slow, reading a name" for n in range(40, 47)} | {"99.47": "low, even, slow, softer, reading a name"}
HOW |= {"99.23": "frightened, holding himself steady for the others, firm"} | {f"99.{n}": "calling out a name, frightened, holding himself steady" for n in range(24, 30)}
HOW |= {"12.42": "easy, warm, unhurried", "12.45": "brisk, warm, every word clear"}
HOW |= {"1.10": "brisk, exact, not unkind", "13.12": "a firm, deep shout", "2.21": "low, slow, quietly amazed", "2.23": "a low hoarse call", "2.28": "low, easy, dry", "1.06": "a hoarse, low roar", "42.01": "low, easy, plain", "42.02": "easy, plain", "42.21": "low, easy, dry", "12.10": "reading numbers off a list, exact, even"}
HOW |= {"1.04": "a deep, gruff call", "1.11": "firm, clear, breathing hard", "1.43": "low, slow, dry", "2.33": "low, quiet, slow", "3.22": "low, slow, plain", "4.23": "firm, dry, clear",
        "7.11": "low, a plain question", "9.22": "deep, gruff, slow", "11.10": "deep, low, slow, counting", "10.31": "deep, low, dry", "12.41": "deep, low, dry", "5.22": "deep, low, slow",
        "13.51": "deep, low, calm", "31.03": "firm, dry, clear", "52.14": "a deep, gruff laugh", "52.15": "a deep, gruff growl", "95.01": "low, dry, plain", "95.02": "dry, slow, plain", "95.05": "dry, slow, very clear",
        "95.10": "warm, slow, very clear", "103.01": "firm, plain, clear"}
LOUD = re.compile(r"\bloud\b|shout|yell|bellow|whoop|brassy|big, flat|urgent")


def every():
    return json.loads(subprocess.run(["npx", "tsx", "tools/story/lines.ts"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def script():
    out = []
    for l in every():
        if int(l["id"].split(".")[0]) not in QUESTS or l["id"] in NOT_YET:
            continue
        for who in ([f"player-{i}" for i in range(3)] if l["who"] == "player" else [l["who"]]):
            out.append({**l, "voice": who, "file": l["id"].replace(".", "_") + (who[6:] if who.startswith("player") else "")})
    return out


def ref(who):
    # (`as`: the same person under another name in the script)
    who = CAST[who].get("as", who)
    c = CAST[who]
    if "ref" in c:
        src = (ROOT / "tools/voice/audition.py").read_text()
        ns = {"__file__": str(ROOT / "tools/voice/audition.py")}
        exec(src[: src.index("def jobs()")], ns)
        return AUD / f"{c['ref']}__t1.wav", ns["CAST"][c["ref"].split("_")[0]]["warm"]
    return OUT / f"design/{who}__t{c.get('take', 1)}.wav", c["warm"]


def write(name, rows, cmd):
    JOBS.mkdir(parents=True, exist_ok=True)
    (JOBS / name).write_text(json.dumps(rows, indent=1))
    print(f"{len(rows)} jobs\ncd ~/projects/localai && {RUN} {cmd} --jobs {JOBS / name}")


def design(auto=None):
    rows = [{"id": w, "text": c["warm"], "instruct": c["voice"]} for w, c in CAST.items() if "ref" not in c and "as" not in c and not (OUT / f"design/{w}__t1.wav").exists()]
    if auto and not rows:
        print("QUEUE EMPTY")
        return
    write("brass-cast.json", rows, f"{VOX} --out {OUT}/design --takes 2 --seed 1")
    if auto:
        print(f"--model {Path.home()}/projects/weights/store/voxcpm2-mlx --jobs {JOBS}/brass-cast.json --out {OUT}/design --takes 2 --seed 1")


# one line each to know them by; `take` in cast.json says which of the two voices it is, 1 (a) or 2 (b)
SAMPLE = {"wicks": "6.04", "jubal": "6.30", "rosa": "7.10", "wen": "10.32", "agnes": "10.23", "tobias": "22.02", "pim": "34.01",
          "judge": "55.10", "ash": "56.02", "lou": "57.02", "hand2": "61.12", "outlaw": "62.01", "outlaw2": "62.12", "flock": "63.01"}


def say():
    text = {l["id"]: l for l in every()}
    rows = [{"id": f"{w}-{v}", "ref": str(OUT / f"design/{w}__t{t}.wav"), "text": text[i]["text"], "instruct": text[i]["mood"].split(";")[0]}
            for w, i in SAMPLE.items() for v, t in (("a", 1), ("b", 2))]
    write("brass-say.json", rows, f"{VOX} --out {OUT}/say --takes 1 --seed 1")


def page():
    """The take that is in, and beside it the best of the other model, or the second best of its own, or the other voice made for them."""
    heard = {k: json.loads((OUT / f"{k}-heard.json").read_text()) for k in ("vox", "drama") if (OUT / f"{k}-heard.json").exists()}
    text = {l["id"]: l["text"] for l in every()}
    for w, i in SAMPLE.items():
        f, kind = i.replace(".", "_"), "drama" if CAST[w].get("fish") else "vox"
        pick = json.loads((OUT / f"{kind}.json").read_text()).get(f) if (OUT / f"{kind}.json").exists() else None
        if not pick or not pick["ok"]:
            print("not recorded yet:", w, i)
            continue
        rest = [(k != kind, k, t) for k, d in heard.items() for t, h in d.items() if f"/{f}__" in t and t != pick["take"] and not errors(norm(text[i]), norm(h["heard"]))]
        other = OUT / max(rest)[2] if rest else OUT / f"say/{w}-b__t1.wav"
        for n, src in (("in", OUT / pick["take"]), ("other", other)):
            finish(src, ends(src) + AF, ROOT / f"docs/v3/build/choices/sound/voice-{w}-{n}.mp3")
        print(f"voice-{w}-in.mp3 {pick['take']}, voice-{w}-other.mp3 {other.relative_to(OUT)}: line {i}")


def old_voices():
    """The lines the game still says in the other model's voice, by who says them (HEAD's cast)."""
    was = json.loads(subprocess.run(["git", "show", "HEAD:tools/voice/cast.json"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    had = json.loads((ROOT / "src/story/voiced.json").read_text())
    return {l["file"]: l["voice"] for l in script() if l["file"] in had and l["voice"] in was and not was[l["voice"]].get("fish")}


def jobs(kind, rnd="1", *who):
    # jobs vox 6 rosa wen: only theirs; jobs vox 5 -rosa -wen: everybody else's
    nums = [range(int(w.split(":")[0]), int(w.split(":")[1]) + 1) for w in who if ":" in w]
    who = [w for w in who if ":" not in w]
    # jobs drama 5: only those who speak through it
    out, only = {w[1:] for w in who if w[0] == "-"}, {w for w in who if w[0] != "-"}
    if not only:
        out |= {w for w, c in CAST.items() if bool(c.get("fish")) != (kind == "drama")}
    picks = OUT / f"{kind}.json"
    good = {k for k, v in json.loads(picks.read_text()).items() if v["ok"]} - {i.replace(".", "_") for i in AGAIN} if picks.exists() and rnd != "1" else set()
    rows, first = [], {}
    # whoever is met first is recorded first, all their lines together; small talk after everything
    at = {}
    for l in script():
        q = int(l["id"].split(".")[0])
        at[l["voice"]] = min(at.get(l["voice"], 99), q)
    met = lambda who: at[who]
    # (before anything new: what still stands between somebody and one voice, whoever needs least first)
    old = {k: v for k, v in old_voices().items() if k not in good}
    left = {v: list(old.values()).count(v) for v in old.values()}
    for l in script():
        if l["file"] in good or l["voice"] in out or (only and l["voice"] not in only) or (nums and not any(int(l["id"].split(".")[0]) in r for r in nums)):
            continue
        wav, warm = ref(l["voice"])
        r = {"id": l["file"], "ref": str(wav)}
        # a direction is how, not what: the business after a semicolon stays off the page
        mood = re.split(r"[;:]", l["mood"])[0].strip()
        n, v = int(l["id"].split(".")[0]), l["voice"]
        first[l["file"]] = (-2, FIRST.index(v), "", not (n < 15 or n > 70)) if v in FIRST else (-1.5, left[v], v, False) if l["file"] in old else (turn(n), met(v), v, False)
        rows.append({**r, "text": l["text"], "instruct": HOW.get(l["id"], mood)} if kind == "vox" else {**r, "text": f"[{HOW.get(l['id'], mood)}] {SPELL.get(l['id'], l['text'])}", "ref_text": warm})
    if kind == "drama":
        # (hours of it: a part at a time, so that others get their turn at the model between)
        return parts(rnd, sorted(rows, key=lambda r: first[r["id"]]))
    write(f"brass-{kind}-{rnd}.json", rows, f"{VOX if kind == 'vox' else ''} --out {OUT}/{kind}-{rnd} --takes {TAKES[kind]} --seed {int(rnd) * 10 + 1}")


PART = 24
first_of = lambda r: f"{Path(r['ref']).stem.split('__')[0]}:{r['id'].split('_')[0]}"


def parts(rnd, rows):
    """The lines that have not all their takes yet, PART at a time: tools/voice/queue.sh runs them till it says there are none."""
    out, seed = OUT / f"drama-{rnd}", int(rnd) * 10 + 1
    # (the ending: four takes; whoever is wanted first: three; the others one, and what fails is said again)
    early = {ref(w)[0].name for w in FIRST}
    takes = lambda r: 4 if r["id"].startswith("99_") else TAKES["drama"] if Path(r["ref"]).name in early else 1
    left = [r for r in rows if not all((out / f"{r['id']}__t{seed + t}.wav").exists() for t in range(takes(r)))]
    if not left:
        print("QUEUE EMPTY")
        return
    n = takes(left[0])
    now = [r for r in left if takes(r) == n][:PART]
    JOBS.mkdir(parents=True, exist_ok=True)
    job = JOBS / f"brass-drama-{rnd}-now.json"
    job.write_text(json.dumps(now, indent=1))
    print(f"{len(left)} lines to go, now {' '.join(dict.fromkeys(first_of(r) for r in now))}\n--jobs {job} --out {out} --takes {n} --seed {seed}")


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split()
# the same sounds, spelled another way by the listener
SAME = {"paw": "pa", "jubil": "jubal", "frye": "fry", "polls": "poles", "keene": "keane", "keen": "keane", "ray": "rey", "hear": "here", "mckay": "mackay", "krantz": "kranz", "soorley": "sorley", "wyrm": "worm", "wyrms": "worms", "spoor": "spore", "reata": "riata", "riatta": "riata", "matteo": "mateo", "wen": "when", "crowe": "crow", "seto": "sato", "alright": "all right", "practicing": "practising", "pharaoh": "faro", "scattergun": "scatter gun", "longrope": "long rope", "lampposts": "lamp posts", "grey": "gray", "ok": "okay",
        "li": "lee", "bored": "board", "past": "pass", "mahob": "ma hobb", "mahab": "ma hobb", "mahop": "ma hobb",
        "crowes": "crows", "patience": "patients", "mourning": "morning", "u": "you", "wens": "when", "breaks": "brakes", "ore": "or", "pym": "pim", "pyms": "pims", "underholt": "underhalt",
        "armour": "armor", "ive": "i", "silvester": "sylvester", "sing": "singh", "kentamori": "kenta mori", "em": "him", "ten": "tin", "wrote": "rode", "jinglebobs": "jingle bobs", "wyrmlings": "wormlings", "hisself": "his self", "ha": "", "pas": "pause", "witch": "which", "woodpile": "wood pile"}


def words(n):
    """A number as it is said: the listener writes 20 and the script says twenty."""
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    k, name = (1000, "thousand") if n >= 1000 else (100, "hundred")
    return f"{words(n // k)} {name}" + (" " + words(n % k) if n % k else "")


def norm(s):
    s = re.sub(r"\[.*?\]", "", s.lower()).replace("’", "'")
    s = re.sub(r"(\d),(\d{3})", r"\1\2", s)
    s = re.sub(r"\$(\d+)", r"\1 dollars", s)
    s = re.sub(r"[-–—:]", " ", s)
    s = re.sub(r"\d+", lambda m: f" {words(int(m.group()))} ", s)
    return " ".join(SAME.get(w, w) for w in re.sub(r"[^a-z0-9 ]", "", s).replace("a round", "around").replace("hand car", "handcar").replace("pete dehaan", "piet de haan").replace("pete dahan", "piet de haan").replace("where its surface is", "where it surfaces").replace("pete de haan", "piet de haan").replace("mags as whiskey", "magss whiskey").split()).split()


def errors(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1):
            c.append(min(p[j] + 1, c[-1] + 1, p[j - 1] + (x != y)))
        p = c
    return p[-1]


def hear(path):
    with tempfile.TemporaryDirectory() as t:
        w = f"{t}/a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ar", "16000", "-ac", "1", w], check=True)
        return subprocess.run(["whisper-cli", "-m", WHISPER, "-l", "en", "-nt", "-np", w], capture_output=True, text=True).stdout.strip()


def pitch(path):
    """Median pitch (Hz) and the seconds between the first sound and the last."""
    import numpy as np
    import soundfile as sf
    x, sr = sf.read(path)
    x = x if x.ndim == 1 else x.mean(1)
    n, h = int(sr * 0.04), int(sr * 0.02)
    if len(x) < n * 3:
        return 0.0, 0.0
    f = np.lib.stride_tricks.sliding_window_view(x, n)[::h] * np.hanning(n)
    r = np.sqrt((f**2).mean(1)) + 1e-9
    v = r > r.max() * 0.1
    ac = np.fft.irfft(np.abs(np.fft.rfft(f, 2 * n)) ** 2)[:, :n]
    lo, hi = int(sr / 600), int(sr / 70)
    pk = ac[:, lo:hi].argmax(1) + lo
    k = v & (ac[np.arange(len(ac)), pk] > 0.4 * ac[:, 0])
    on = np.flatnonzero(v)
    return float(np.median(sr / pk[k])) if k.any() else 0.0, float((on[-1] - on[0]) * 0.02)


def abrupt(path):
    """The take stops in the middle of a sound: its last 60 ms are nearly as loud as anything in it."""
    import numpy as np
    import soundfile as sf
    x, sr = sf.read(path, always_2d=True)
    x, n = x.mean(1), sr // 50
    e = np.sqrt((x[len(x) % n:].reshape(-1, n) ** 2).mean(1))
    return bool(e[-3:].max() > 0.18 * e.max())


def clipped(path):
    """Samples at full scale: the model's own voice gone square."""
    import numpy as np
    import soundfile as sf
    return int((np.abs(sf.read(path)[0]) > 0.998).sum())


def check(kind, heard=None):
    # check vox heard: choose among the takes listened to already, and wake no model
    # (whoever has a good take in the game already keeps it: only what is new, or was changed, is chosen again)
    home, picks, seen = {}, {}, {}
    had = json.loads((OUT / f"{kind}.json").read_text()) if (OUT / f"{kind}.json").exists() else {}
    cache = OUT / f"{kind}-heard.json"
    if cache.exists():
        seen = json.loads(cache.read_text())
    for l in script():
        # (nobody has made them a voice yet)
        if not ref(l["voice"])[0].exists():
            continue
        if l["voice"] not in home:
            home[l["voice"]] = pitch(ref(l["voice"])[0])[0]
        was = had.get(l["file"])
        if was and was["ok"] and not was["wrong"] and was["text"] == l["text"] and (OUT / was["take"]).exists():
            picks[l["file"]] = was
            continue
        base, want, best = home[l["voice"]], norm(l["text"]), None
        # (measured first and listened to after, the likeliest first, until one is as good as they come: hours of listening saved)
        rows = []
        for wav in sorted(OUT.glob(f"{kind}-*/{l['file']}__t*.wav")):
            key = f"{wav.parent.name}/{wav.name}"
            if key.partition("__")[0] in OTHER_VOICE:
                continue
            s = seen.get(key, {})
            if "f0" not in s:
                if heard:
                    continue
                f0, secs = pitch(wav)
                s |= {"f0": round(f0), "secs": round(secs, 2)}
            if "clip" not in s:
                s["clip"] = clipped(wav)
            ratio = s["f0"] / base if base else 0
            # (as it is cut: a tempo of its own counts)
            pace = len(want) / max(0.1, s["secs"]) * TEMPO.get(l["id"], 1)
            hi = 2.3 if LOUD.search(l["mood"]) or "!" in l["text"] else 1.4
            # (what is called out in a fight, 51 to 63, is far over somebody's talking voice, or a growl under it)
            lo, hi = (0.62, 3) if 50 < int(l["id"].split(".")[0]) < 70 else (0.7, hi)
            fits = (lo <= ratio <= hi or l["id"] in PITCH_OK or CALLED.match(l["id"]) and not s["f0"]) and s["secs"] >= 0.2 and (len(want) < 4 or 1.3 <= pace <= (5 if l["id"] in ROOM else 4.6)) and s["secs"] / TEMPO.get(l["id"], 1) <= ROOM.get(l["id"], 99) and not abrupt(wav) and s["clip"] < 40
            rows.append((not fits, abs(ratio - (1.3 if hi > 2 else 1)) + abs(pace - 2.7) * 0.1 + min(s["clip"], 40) * 0.01, key, wav, s, ratio, pace))
        for unfit, off, key, wav, s, ratio, pace in sorted(rows, key=lambda r: r[:3]):
            if "heard" not in s:
                if heard:
                    continue
                s["heard"] = hear(wav)
            seen[key] = s
            wrong = errors(want, norm(s["heard"]))
            ok = not unfit and (wrong == 0 or wrong == 1 and l["id"] in NEARLY)
            score = (not ok, wrong, off)
            if best is None or score < best[0]:
                best = (score, {"take": key, "ok": ok, "wrong": wrong, "ratio": round(ratio, 2), "pace": round(pace, 1), "secs": s["secs"], "heard": s["heard"]})
            if ok and not wrong or unfit and best and best[1]["ok"]:
                break
        if best:
            picks[l["file"]] = {**best[1], "voice": l["voice"], "text": l["text"]}
        cache.write_text(json.dumps(seen, indent=1))
    (OUT / f"{kind}.json").write_text(json.dumps(picks, indent=1))
    bad = {k: v for k, v in picks.items() if not v["ok"]}
    print(f"{kind}: {len(seen)} takes, {len(picks)} lines, {len(bad)} with no good take")
    for k, v in bad.items():
        print(f"  {k} {v['voice']} words wrong {v['wrong']} pitch x{v['ratio']} pace {v['pace']} | {v['text']} | {v['heard']}")


# (the model leaves a rumble under 80 Hz, at 12 to 50 Hz, below nearly every voice: first of all that goes, or no line has an end)
# (the model is often in the middle of a sound at its very first sample: a fade too short to hear, so that it does not tick)
# (where it begins and ends goes by its own loudness: ends(). A fixed threshold ate the soft last sound of a quiet take, and "coach guns" was "coach gun")
LOWS = "highpass=f=75:p=2,highpass=f=75:p=2"
# (b=1: or the leveller lets go at both ends, and the first and last quarter of a second are 10 dB too soft)
AF = "dynaudnorm=f=400:g=9:m=30:b=1,acompressor=threshold=-20dB:ratio=3:attack=5:release=120"
LUFS = -17
# the fourteen who each say "Here.", with nothing under them: the quiet round the word stays, no breath is pumped up, and they are not as loud as talk
CALLED = re.compile(r"99[._](0\d|1[0-4]|48)$")
AF_CALLED = "anull"


def ends(take, called=False):
    """The filter that takes the quiet off both ends of a take: from just before its first sound to just after its last, an s at the end included."""
    import numpy as np

    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(take), "-af", LOWS, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    n = 160
    e = 20 * np.log10(np.sqrt((x[: len(x) // n * n].reshape(-1, n).astype(float) ** 2).mean(1)) + 1e-7)
    e -= e.max()
    on, sure = np.where(e > -46)[0], np.where(e > -32)[0]
    # (a take with a breath or a hiss after it: no more than a third of a second beyond its last sure sound)
    a, b = max(on[0], sure[0] - 25) / 100, min(on[-1] + 1, sure[-1] + 36) / 100
    before, after, up, down = (0.15, 0.3, 0.08, 0.18) if called else (0.03, 0.12, 0.008, 0.05)
    a, b = max(0, a - before), min(len(x) / 16000, b + after)
    return f"{LOWS},atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d={up},afade=t=out:st={b - a - down:.3f}:d={down},"


def level(path):
    text = subprocess.run(["ffmpeg", "-nostats", "-hide_banner", "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", text)[-1])


def finish(take, af, dst, lufs=LUFS):
    """Trimmed and evened out, then brought to one loudness: measured, moved, held under the peak, and once more for what the holding took."""
    with tempfile.TemporaryDirectory() as t:
        w = f"{t}/a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", take, "-af", af, "-c:a", "pcm_f32le", w], check=True)
        gain = lufs - level(w)
        for _ in range(2):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", w, "-af", f"volume={gain:.2f}dB,alimiter=limit=0.68:attack=2:release=60:level=0", "-ar", "32000", "-ac", "1", "-b:a", "56k", dst], check=True)
            gain += min(4, lufs - level(dst))


# said down a pipe: no chest and no air in it, two notes that the pipe has, and the far end of it a moment later
PIPE = re.compile(r"through a pipe|speaking tube")
PIPED = "highpass=f=330:p=2,lowpass=f=3300:p=2,equalizer=f=870:t=q:w=4:g=6,equalizer=f=1740:t=q:w=5:g=5,aecho=0.9:0.8:13|26:0.32|0.16,"

RATE = 20
# (a reading is one letter, as in src/story/voices.ts LOUD_STEPS: a list of numbers was 170 kB of the game's first download)
STEPS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_"


def loudness(mp3):
    """How loud the finished file is, RATE times a second: what a mouth and a hand can follow. And its length (s)."""
    import numpy as np
    sr = 16000
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ar", str(sr), "-ac", "1", "-f", "f32le", "-"], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    n = sr // RATE
    pad = np.concatenate([x, np.zeros(-len(x) % n, np.float32)]).reshape(-1, n)
    db = 20 * np.log10(np.sqrt((pad**2).mean(1)) + 1e-9)
    # the loudest syllable is 1, and 36 dB under it is a shut mouth
    v = np.clip((db - db.max() + 36) / 36, 0, 1)
    return "".join(STEPS[round(float(a) * 63)] for a in v), round(len(x) / sr, 2)


def whole():
    """Who can be cut for the game: every line the game says in their old voice has a good take, or they had no other voice there.
    Nobody speaks with two voices; a line nobody has recorded yet stays words. And who is not there yet, with how many lines to go."""
    picks, left, old = json.loads((OUT / "drama.json").read_text()), {}, old_voices()
    for l in script():
        k = picks.get(l["file"])
        left[l["voice"]] = left.get(l["voice"], 0) + (1 if l["file"] in old and not (k and k["ok"] and k["text"] == l["text"]) else 0)
    ok = {w for w, n in left.items() if not n}
    return ok, {w: n for w, n in left.items() if n}


def cut(kind, to=None, *only):
    # cut vox - 3_10 5_20: these alone, and the rest of voiced.json as it is
    to = None if to == "-" else to
    ship = Path(to).resolve() if to else ROOT / "public/voice"
    ship.mkdir(parents=True, exist_ok=True)
    takes = json.loads((ROOT / "src/story/voiced.json").read_text()) if not to else {}
    piped = {l["file"] for l in script() if PIPE.search(l["mood"])}
    ready = whole()[0] if kind == "drama" and not to else None
    for k, v in json.loads((OUT / f"{kind}.json").read_text()).items():
        if ready is not None and v["voice"] not in ready:
            continue
        if (only and k not in only) or (not to and bool(CAST[v["voice"]].get("fish")) != (kind == "drama")):
            continue
        if v["wrong"] and not v["ok"] or (kind == "drama" and not v["ok"]):
            print("left out, no good take:", k, v["text"], "|", v["heard"])
            continue
        dst = ship / f"{k}.mp3"
        finish(OUT / v["take"], ends(OUT / v["take"], called := bool(CALLED.match(k))) + (PIPED if k in piped else "") + (AF_CALLED if called else AF) + (f",atempo={TEMPO[number]}" if (number := k.partition("-")[0].replace("_", ".")) in TEMPO else ""), dst, LUFS - 4 if called else LUFS)
        loud, secs = loudness(dst)
        # (with the words it says: a line rewritten after this fails voices.test.ts, and the game leaves the file alone)
        takes[k] = {"secs": secs, "text": v["text"], "loud": loud}
    (ship / "voiced.json" if to else ROOT / "src/story/voiced.json").write_text("{\n" + ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(chr(44), chr(58)))}" for k, v in sorted(takes.items())) + "\n}\n")
    print(len(takes), "files,", round(sum(f.stat().st_size for f in ship.glob("*.mp3")) / 1e6, 2), "MB")


def sound(path, af="anull"):
    import numpy as np

    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-af", f"{LOWS},{af}", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def last_sound(take, file, tempo=1.0):
    """How much quieter the last 80 ms of the take's sound are in the finished file, dB, each against the half second before
    them; and the same for the first 40 ms. The ear guesses a missing s from the sense: this does not."""
    import numpy as np

    x, y = sound(take, f"atempo={tempo}" if tempo != 1 else "anull"), sound(file)
    n = 1 << int(np.ceil(np.log2(len(x) + len(y))))
    c = np.fft.irfft(np.fft.rfft(x, n) * np.conj(np.fft.rfft(y, n)), n)
    at = int(np.abs(c).argmax())
    at = at - n if at > len(x) else at
    e = 20 * np.log10(np.sqrt((x[: len(x) // 160 * 160].reshape(-1, 160) ** 2).mean(1)) + 1e-7)
    e -= e.max()
    sure = np.where(e > -32)[0]
    on = [i for i in np.where(e > -42)[0] if sure[0] - 25 <= i <= sure[-1] + 30]
    def db(v, a, b):
        # (nothing is as good as very quiet: a file that is over has no sound there)
        w = np.pad(v, 24000)[max(0, a + 24000) : max(1, b + 24000)]
        return 10 * np.log10((w**2).mean() + 1e-9) if len(w) else -90.0

    a, b = on[0] * 160, (on[-1] + 1) * 160
    # (the file is evened out, which lifts what is soft: only what it lacks counts)
    end = (db(x, b - 1280, b) - db(x, b - 9280, b - 1280)) - (db(y, b - 1280 - at, b - at) - db(y, b - 9280 - at, b - 1280 - at))
    start = (db(x, a, a + 640) - db(x, a + 640, a + 8640)) - (db(y, a - at, a + 640 - at) - db(y, a + 640 - at, a + 8640 - at))
    # (and against the loudest of all: what comes no softer in the file than in the take is not lost, whatever stood before it)
    top = lambda v: 20 * np.log10(np.sqrt((v[: len(v) // 160 * 160].reshape(-1, 160) ** 2).mean(1)).max() + 1e-7)
    whole_end = (db(x, b - 1280, b) - top(x)) - (db(y, b - 1280 - at, b - at) - top(y))
    whole_start = (db(x, a, a + 640) - top(x)) - (db(y, a - at, a + 640 - at) - top(y))
    return round(min(end, whole_end), 1), round(min(start, whole_start), 1)


def alike(take, file, tempo=1.0):
    """Is the file this take at all? How alike their waves are at best, and their loudness curves (0 to 1). Another take of the
    same words: 0.12 and 0.6 at most; the right one, cut, levelled and put into mp3: 0.18 and 0.65 at least (545 files)."""
    import numpy as np

    x, y = sound(take, f"atempo={tempo}" if tempo != 1 else "anull"), sound(file)

    def curve(v):
        e = 20 * np.log10(np.sqrt((v[: len(v) // 160 * 160].reshape(-1, 160) ** 2).mean(1)) + 1e-5)
        e = np.maximum(e - e.max(), -40)
        return e - e.mean()

    def best(a, b, size):
        n = 1 << int(np.ceil(np.log2(len(a) + len(b))))
        return float(size(np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(b, n)), n)).max() / np.sqrt((a**2).sum() * (b**2).sum() + 1e-9))

    return best(x, y, np.abs), best(curve(x), curve(y), lambda c: c)


def files(*args):
    """Everything that ships, as it ships: its words, its beginning and its last sound, its peak, and its length in the game's own table.
    files [ends] [--in=folder] [line ...]     `ends`: without the listening, which takes a second a line. Leaves 1 if anything is red."""
    where = Path(next((a[5:] for a in args if a.startswith("--in=")), ROOT / "public/voice"))
    only, quick = {a for a in args if not a.startswith("--") and a != "ends"}, "ends" in args
    # (whoever is still said by the other model has no take to be held against)
    ready = whole()[0]
    table, picks, red, n = json.loads((ROOT / "src/story/voiced.json").read_text()), json.loads((OUT / "drama.json").read_text()) if (OUT / "drama.json").exists() else {}, 0, 0
    for l in script():
        k, f = l["file"], where / f"{l['file']}.mp3"
        if k not in table or (only and k not in only) or not f.exists() or l["voice"] not in ready or not CAST[l["voice"]].get("fish"):
            continue
        n += 1
        bad, v = [], picks.get(k)
        secs = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)], capture_output=True, text=True).stdout)
        if abs(secs - table[k]["secs"]) > 0.12:
            bad.append(f"is {secs:.2f} s, and {table[k]['secs']} in the game's table")
        if not v or not v["ok"] or v["text"] != l["text"]:
            bad.append("there is no good take of these words")
        elif (OUT / v["take"]).exists():
            wave, curve = alike(OUT / v["take"], f, TEMPO.get(l["id"], 1))
            if wave < 0.15 or curve < 0.62:
                bad.append(f"is not the take that was chosen ({wave:.2f}, {curve:.2f})")
            end, start = last_sound(OUT / v["take"], f, TEMPO.get(l["id"], 1))
            if end > 3:
                bad.append(f"its last sound is {end:.0f} dB down")
            if start > 9:
                bad.append(f"its first sound is {start:.0f} dB down")
        if not quick:
            got = hear(f)
            if errors(norm(l["text"]), norm(got)) > (l["id"] in NEARLY):
                bad.append(f"heard as: {got}")
        if bad:
            red += 1
            print(f"RED {k} {l['voice']} | {l['text']} | " + "; ".join(bad), flush=True)
    print(f"{n} files, {red} red")
    sys.exit(1 if red or not n else 0)


{"design": design, "say": say, "page": page, "jobs": jobs, "check": check, "cut": cut, "files": files, "whole": lambda: print(*whole(), sep="\n")}[sys.argv[1]](*sys.argv[2:])
