"""Render jobs-music.json with MiniMax Music 3 (its Community License: docs/v3/build/licences.md) on this Mac. Costs nothing.

  tools/audio/queue.sh music          (takes the shared model lock, in batches)

Runs in ~/ml/music/minimax-music3/.venv. The published index names the web repo for every part, so the model is loaded
through the folder of links beside it, whose index names this disk.
"""
import argparse, json, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
VIEW = Path.home() / "ml/music/minimax-music3/model-view"
ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--seeds", default="31")
ap.add_argument("--only", default="")
# (a take is 12 minutes on a busy Mac, and a batch is stopped at 30: none is started that could not be finished)
ap.add_argument("--minutes", type=float, default=14)
a = ap.parse_args()

jf = json.loads((HERE / "jobs-music.json").read_text())
only = [k for k in a.only.split(",") if k]
todo = [(k, int(s)) for s in a.seeds.split(",") for k in (only or jf["jobs"])]
todo = [(k, s) for k, s in todo if not (Path(a.out) / k / f"{s}.wav").exists()]
if not todo:
    print("QUEUE EMPTY"); sys.exit(0)

import numpy as np
import soundfile as sf
import torch
from diffusers import ModularPipeline

t0 = time.time()
pipe = ModularPipeline.from_pretrained(str(VIEW)); pipe.load_components(dtype=torch.bfloat16); pipe.to("mps")
print(f"loaded in {time.time() - t0:.0f}s, {len(todo)} takes to go", flush=True)
for k, seed in todo:
    if time.time() - t0 > a.minutes * 60: break
    j, t1 = jf["jobs"][k], time.time()
    dest = Path(a.out) / k / f"{seed}.wav"; dest.parent.mkdir(parents=True, exist_ok=True)
    x = pipe(prompt=j["prompt"], lyrics=jf["lyrics"][j["lyrics"]], audio_duration=j["secs"], num_inference_steps=30,
             generator=torch.Generator("cpu").manual_seed(seed), output="audios")[0]
    w = np.asarray(x.float().cpu().numpy() if hasattr(x, "cpu") else x, dtype=np.float32)
    w = w.T if w.ndim == 2 and w.shape[0] in (1, 2) else w
    sf.write(str(dest), w, pipe.sampling_rate)
    print(f"take {k} {seed} {time.time() - t1:.0f}s, {len(w) / pipe.sampling_rate:.0f}s of music", flush=True)
