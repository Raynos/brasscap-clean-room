"""localai's speech generator, kept small and polite: tools/voice/queue.sh runs it, with the generator's own arguments.

  GEN_LIMIT_GB=46    the most the model may hold: its codec is given fewer frames at a time as it comes near, and a batch
                     that is over it all the same is stopped (exit 46)
  GEN_PAUSE=file     while this file is there no take is begun: the batch ends well, with the takes it has
"""
import os, runpy, sys
from pathlib import Path

import mlx.core as mx
from mlx_audio.tts.models.fish_drama3 import drama3

LIMIT, PAUSE = float(os.environ.get("GEN_LIMIT_GB", 46)), os.environ.get("GEN_PAUSE", "")
drama3.DECODE_FRAMES = 16
begun, fresh = 0, mx.reset_peak_memory


def between():
    """The generator asks for a fresh peak before each take: the last one's is looked at first."""
    global begun
    if begun:
        peak = mx.get_peak_memory() / 1e9
        if peak > LIMIT - 0.5 and drama3.DECODE_FRAMES > 4:
            drama3.DECODE_FRAMES //= 2
            print(f"peak {peak:.1f} GB: {drama3.DECODE_FRAMES} frames at a time from here", flush=True)
        elif peak > LIMIT:
            print(f"OVER {LIMIT:.0f} GB: {peak:.1f}", flush=True)
            sys.exit(46)
    if PAUSE and Path(PAUSE).exists():
        print("PAUSED", flush=True)
        sys.exit(0)
    begun += 1
    fresh()


if __name__ == "__main__":
    mx.reset_peak_memory = between
    there = Path.home() / "projects/localai/bin/speech/gen_speech.py"
    sys.argv[0] = str(there)
    runpy.run_path(str(there), run_name="__main__")
