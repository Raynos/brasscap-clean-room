"""Render jobs-sfx.json with MOSS-SoundEffect v2 (OpenMOSS, Apache 2.0) on this Mac. Costs nothing: no account, no network.

  tools/audio/queue.sh sfx            (takes the shared model lock, in batches)

Runs in the MOSS checkout's own venv. Three things of the model do not run on Apple's chip as published: a time
embedding in float64, rotary tables in complex128, and a compiled CUDA graph. The first two are computed on the
processor instead; the third is switched off with TORCHDYNAMO_DISABLE=1.
"""
import argparse, json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
W = Path.home() / "projects/weights/manual/OpenMOSS-Team/MOSS-SoundEffect-v2.0"
ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--seeds", default="1")
ap.add_argument("--only", default="")
ap.add_argument("--minutes", type=float, default=24, help="stop starting new takes after this long: others want the lock")
ap.add_argument("--steps", type=int, default=50, help="the model's own default is 100: twice as long")
a = ap.parse_args()

fams = json.loads((HERE / "jobs-sfx.json").read_text())["families"]
only = [k for k in a.only.split(",") if k]
todo = [(k, int(s)) for s in a.seeds.split(",") for k in (only or fams)]
todo = [(k, s) for k, s in todo if not (Path(a.out) / k / f"{s}.wav").exists()]
if not todo:
    print("QUEUE EMPTY"); sys.exit(0)

import soundfile as sf
import torch
from moss_soundeffect_v2 import MossSoundEffectPipeline
from moss_soundeffect_v2.diffsynth.models import wan_audio_dit, wan_video_dit
from moss_soundeffect_v2.diffsynth.pipelines import wan_audio

def embed(dim, position):
    p = position.detach().cpu().to(torch.float64)
    s = torch.outer(p, torch.pow(10000, -torch.arange(dim // 2, dtype=torch.float64).div(dim // 2)))
    return torch.cat([torch.cos(s), torch.sin(s)], dim=1).to(device=position.device, dtype=position.dtype)

for m in (wan_video_dit, wan_audio_dit, wan_audio): m.sinusoidal_embedding_1d = embed
freqs = wan_audio_dit.precompute_freqs_cis
def freqs64(*x, **k): return freqs(*x, **k).to(torch.complex64)
wan_audio_dit.precompute_freqs_cis = wan_video_dit.precompute_freqs_cis = freqs64

t0 = time.time()
pipe = MossSoundEffectPipeline.from_pretrained(str(W), torch_dtype=torch.bfloat16, device="mps")
print(f"loaded in {time.time() - t0:.0f}s, {len(todo)} takes to go", flush=True)
for k, seed in todo:
    if time.time() - t0 > a.minutes * 60: break
    j, t1 = fams[k], time.time()
    dest = Path(a.out) / k / f"{seed}.wav"; dest.parent.mkdir(parents=True, exist_ok=True)
    x = pipe(prompt=j["prompt"], seconds=float(j["secs"]), num_inference_steps=a.steps, cfg_scale=4.0, seed=seed, progress_bar_cmd=lambda v: v)
    sf.write(str(dest), x[0].float().cpu().numpy().T, pipe.sample_rate)
    print(f"take {k} {seed} {time.time() - t1:.0f}s", flush=True)
