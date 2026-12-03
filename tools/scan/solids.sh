#!/usr/bin/env bash
# Drawn but not solid: every prop surface between knee and chest height with
# no collider under it, and every collider with nothing drawn on it, over a
# square of the world (tools/scan/solids.js). Default: Brasscap.
#
#   tools/scan/solids.sh [x0 x1 z0 z1]
#
# Needs a no-reload server (tools/vite.nohmr.mjs) at LOOK_BASE (default
# http://127.0.0.1:5201/). Uses its own browser session and closes it.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="${LOOK_BASE:-http://127.0.0.1:5201/}"
export AGENT_BROWSER_SESSION="brasscap-solids"
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
X0="${1:-180}"; X1="${2:-275}"; Z0="${3:-0}"; Z1="${4:-150}"
CX=$(( (X0 + X1) / 2 )); CZ=$(( (Z0 + Z1) / 2 ))
agent-browser open "${BASE}?new&peace&poi=brasscap" >/dev/null
for i in $(seq 1 120); do
  r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
  [ "$r" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
agent-browser eval --stdin < "$ROOT/tools/scan/solids.js" >/dev/null
printf '%s' "const g=__bc.game; g.physics.streamTerrain(new __bc.THREE.Vector3(${CX}, g.terrain.heightAt(${CX},${CZ}), ${CZ}), true, 160, 200); 1" | agent-browser eval --stdin >/dev/null
printf '%s' "JSON.stringify(__solids.run({ x0: ${X0}, x1: ${X1}, z0: ${Z0}, z1: ${Z1} }))" | agent-browser eval --stdin \
  | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>{const r=JSON.parse(JSON.parse(s));
    console.log(`${r.meshes} prop meshes, ${r.tris} triangles laid down`);
    console.log("drawn, not solid (cols of 0.2 m, middle, size, drawn height):");
    for (const b of r.drawn) console.log(`  ${String(b.n).padStart(5)}  ${b.x},${b.z}  ${b.w} x ${b.d} m  ${b.h} m`);
    console.log("solid, not drawn:");
    for (const b of r.hidden) console.log(`  ${String(b.n).padStart(5)}  ${b.x},${b.z}  ${b.w} x ${b.d} m  ${b.h} m`);})'
