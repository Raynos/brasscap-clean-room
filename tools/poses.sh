#!/bin/bash
# Character pose sheet: a quick harsh look at the people and their weapons.
# usage: tools/poses.sh  ->  .shots/poses.png
set -e
cd "$(dirname "$0")/.."
Q='cam=236,252,60,120,-6&fov=34&dist=4.6&turn=0.7'
tools/look.sh \
  p_idle="$Q&show=drifter,larkin" \
  p_tin="$Q&show=tin_bruiser,tin_cutthroat&weapon=maul&carry=heavy" \
  p_run="$Q&show=drifter,rosa&speed=5&weapon=sabre&carry=blade" \
  p_heavy="$Q&show=jubal,tin_sergeant&anim=heavy_1&at=0.4&carry=heavy&weapon=pick" \
  p_aim="$Q&show=drifter,tin_rifleman&aim=1&carry=rifle&weapon=lever" \
  p_pistol="$Q&show=larkin,boss_deacon&aim=1&carry=pistol&weapon=revolvers&pitch=0.2" | grep -v '^shot' || true
SHEET_W=420 tools/sheet.sh poses p_idle p_tin p_run p_heavy p_aim p_pistol
