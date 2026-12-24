#!/usr/bin/env python3
"""Who is using this Mac's graphics chip: each process's share over a few seconds.
  python3 -I chip.py [seconds]"""
import re, subprocess, sys, time


def used():
    out = subprocess.run(['ioreg', '-r', '-c', 'IOAccelerator', '-l', '-w', '0'], capture_output=True, text=True).stdout
    by, who = {}, None
    for line in out.split('\n'):
        t = re.search(r'"accumulatedGPUTime"=(\d+)', line)
        w = re.search(r'"IOUserClientCreator" = "pid (\d+), ([^"]*)"', line)
        if w:
            who = (int(w[1]), w[2])
        if '"AppUsage"' in line:
            pend = sum(int(v) for v in re.findall(r'"accumulatedGPUTime"=(\d+)', line))
            used.pend = pend
        if '+-o' in line:
            who, used.pend = None, None
        if who and getattr(used, 'pend', None) is not None:
            by[who] = by.get(who, 0) + used.pend
            used.pend = None
    return by


secs = float(sys.argv[1]) if len(sys.argv) > 1 else 4
a, t = used(), time.time()
time.sleep(secs)
b, dt = used(), time.time() - t
rows = sorted(((b[k] - a.get(k, 0)) / 1e9 / dt * 100, k) for k in b if b[k] > a.get(k, 0))[::-1]
for pct, (pid, name) in rows[:10]:
    args = subprocess.run(['ps', '-o', 'args=', '-p', str(pid)], capture_output=True, text=True).stdout.strip()
    print(f'{pct:5.0f}%  {pid:>6} {name:<18} {args[:110]}')
print(f'{sum(r[0] for r in rows):5.0f}%  in all')
