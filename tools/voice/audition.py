#!/usr/bin/env python3
"""Auditions: three voices each for Ada, Amos and Sam, reading one line of the script.

  python3 tools/voice/audition.py jobs    writes the two job files and prints the two commands to run
  python3 tools/voice/audition.py cut     levels the takes and writes the small MP3s and lines.md

Step 1 makes a voice from a written description (VoxCPM2). Step 2 has Fish Audio Drama 3 act the line in that
voice. Both run on this Mac through localai's bin/speech/run.sh, which takes the shared model lock itself.
"""
import json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = Path.home() / "ml/speech/out/brass-auditions"
JOBS = Path.home() / "ml/speech/jobs"
SHIP = ROOT / "docs/v3/build/choices/story"
CAST = {
    "ada": {
        "name": "Ada Larkin", "ref_num": "1.42",
        "warm": "The stage was late again and the stove is out. Sit down if you're going to. I have been at this desk since four, and I would like one thing today to be simple.",
        "act": "[low, level, tired of knowing it] He always says how many. But they all signed, and a judge says paper's paper. [quietly] Bring me something better than paper.",
        "line": "He always says how many. But they all signed, and a judge says paper's paper. Bring me something better than paper.",
        "voices": {
            "a": "A woman of forty six, low steady alto, dry and level, slow, plain American speech, tired but in charge",
            "b": "A woman in her late forties, slightly husky low voice, calm and exact, quiet authority, plain American speech, unhurried",
            "c": "A woman of forty five, warm dark contralto, clipped and matter of fact, plain American speech, a smile kept well hidden",
        },
    },
    "amos": {
        "name": "Amos Clay", "ref_num": "1.21",
        "warm": "Now I'm not saying it's good coffee. I'm saying it's hot, and there's a deal of it. You sit there by the stove and tell me when you can feel your feet.",
        "act": "[warm, chatty, pleased with himself] Amos Clay. Deputy, eleven days. Thirty years a camp cook before that, so I've been shot at more than you'd think.",
        "line": "Amos Clay. Deputy, eleven days. Thirty years a camp cook before that, so I've been shot at more than you'd think.",
        "voices": {
            "a": "A man of fifty six, warm rounded baritone, talkative and eager, friendly, plain American speech, a chuckle close by",
            "b": "A man in his late fifties, soft slightly raspy tenor, kind and cheerful, quick, plain American speech, never sad",
            "c": "A big man of fifty five, deep gentle easygoing voice, amused, plain American speech, takes his time over a story",
        },
    },
    "sam": {
        "name": "Sam Reddick", "ref_num": "1.05 and quest 12",
        "warm": "I had the whole of it worked out. Which rail was loose, which guard slept, how long the lamp would last. And then you go and use the front door.",
        "act": "[hoarse, amused, not surprised] You're late. [warm, teasing, out of breath] You'd have been dead in a week, down here. You never could keep time.",
        "line": "You're late. You'd have been dead in a week, down here. You never could keep time.",
        "voices": {
            "a": "A man of thirty three, warm voice made hoarse by coal dust, teasing, quick, plain American speech, worn out but smiling",
            "b": "A man in his early thirties, light husky tenor, wry and fond, plain American speech, a dry throat",
            "c": "A man of thirty four, low rough warm baritone, quiet humour, plain American speech, tired, sure of himself",
        },
    },
}


def jobs() -> None:
    JOBS.mkdir(parents=True, exist_ok=True)
    design, act = [], []
    for who, c in CAST.items():
        for v, words in c["voices"].items():
            design.append({"id": f"{who}_{v}", "text": c["warm"], "instruct": words})
            act.append({"id": f"{who}_{v}", "text": c["act"], "ref": str(OUT / f"design/{who}_{v}__t1.wav"), "ref_text": c["warm"]})
    (JOBS / "brass-design.json").write_text(json.dumps(design, indent=1))
    (JOBS / "brass-act.json").write_text(json.dumps(act, indent=1))
    print("cd ~/projects/localai")
    print(f"bin/speech/run.sh --model ~/projects/weights/store/voxcpm2-mlx --jobs {JOBS}/brass-design.json --out {OUT}/design")
    print(f"bin/speech/run.sh --jobs {JOBS}/brass-act.json --out {OUT}/act --takes 2 --seed 1")


def cut() -> None:
    SHIP.mkdir(parents=True, exist_ok=True)
    pick = json.loads((ROOT / "tools/voice/auditions.json").read_text()) if (ROOT / "tools/voice/auditions.json").exists() else {}
    out = ["# Auditions: Ada, Amos, Sam", "", "Pick one letter for each. All made on this Mac: a voice designed from words (VoxCPM2),",
           "then acted by Fish Audio Drama 3 (Built with Fish Audio). Nobody real is copied.", ""]
    for who, c in CAST.items():
        out += [f"## {c['name']} (line {c['ref_num']})", "", f"> {c['line']}", ""]
        for v, words in c["voices"].items():
            take = pick.get(f"{who}_{v}", 1)
            src = OUT / f"act/{who}_{v}__t{take}.wav"
            dst = SHIP / f"voice-{who}-{v}.mp3"
            # trim the ends, one loudness for all, mono 96k
            af = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.2,areverse,dynaudnorm=f=400:g=9:m=30,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-17:TP=-1.5:LRA=7"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-af", af, "-ar", "44100", "-ac", "1", "-b:a", "96k", dst], check=True)
            out.append(f"- `{dst.name}`: {words}.")
        out.append("")
    (SHIP / "voices.md").write_text("\n".join(out))


{"jobs": jobs, "cut": cut}[sys.argv[1]]()
