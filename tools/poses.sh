#!/bin/bash
# Character pose sheet: a quick harsh look at the people and their weapons.
# usage: tools/poses.sh         ->  .shots/poses.png
#        tools/poses.sh horse   ->  .shots/hs_poses.png   the mare under the drifter, gait by gait
#        tools/poses.sh fliers  ->  .shots/hs_fliers.png  vulture and bat, level and from below
set -e
cd "$(dirname "$0")/.."
if [ "$1" = "horse" ]; then
  # side on at the height of a man, then from behind and above, where the gameplay camera sits
  S='cam=236,252,60,120,-6&fov=34&dist=10.5&eye=1.5&crit=horse_bay&ride=drifter&stow=lever&turn=1.57'
  G='cam=236,252,60,120,-14&fov=40&dist=7&eye=3.4&crit=horse_bay&ride=drifter&stow=lever&turn=3.14'
  tools/look.sh \
    hs_p_stand="$S" \
    hs_p_walk="$S&cspeed=1.9&cphase=0.1" \
    hs_p_trot="$S&cspeed=4.6&cphase=0.3" \
    hs_p_gallop="$S&cspeed=13&cphase=0.62" \
    hs_p_air="$S&cspeed=13&cphase=0.95" \
    hs_p_slide="$S&cspeed=7&cbrake=1&cphase=0.4" \
    hs_p_rear="$S&cact=rear&cat=0.5" \
    hs_p_back="$G&cspeed=13&cphase=0.3&cturn=0.9" | grep -v '^shot' || true
  SHEET_W=280 tools/sheet.sh hs_poses hs_p_stand hs_p_walk hs_p_trot hs_p_gallop hs_p_air hs_p_slide hs_p_rear hs_p_back
  exit 0
fi
if [ "$1" = "fliers" ]; then
  # a phone is tall and narrow: the birds are stacked up the frame, not side by side
  L='cam=236,252,60,120,0&fov=34&eye=2.2&gap=0&dist=9'
  U='cam=236,252,60,120,62&fov=40&eye=1&gap=0&turn=2.6'
  tools/look.sh \
    hs_f_vulture="$L&crit=vulture,vulture&alt=0.9,3.3&cspeed=9,3&turn=0.9,2.4" \
    hs_f_bat="$L&crit=cave_bat,cave_bat&alt=1.2,3.2&cspeed=5,5&turn=0.9,2.4&dist=5" \
    hs_f_below="$U&dist=4&crit=cave_bat,vulture&alt=6.5,11&cspeed=5,9" \
    hs_f_far="$U&dist=11&crit=cave_bat,vulture,vulture&alt=14,22,30&cspeed=5,9,3" | grep -v '^shot' || true
  SHEET_W=400 tools/sheet.sh hs_fliers hs_f_vulture hs_f_bat hs_f_below hs_f_far
  exit 0
fi
Q='cam=236,252,60,120,-6&fov=34&dist=4.6&turn=0.7'
tools/look.sh \
  p_idle="$Q&show=drifter,larkin" \
  p_tin="$Q&show=tin_bruiser,tin_cutthroat&weapon=maul&carry=heavy" \
  p_run="$Q&show=drifter,rosa&speed=5&weapon=sabre&carry=blade" \
  p_heavy="$Q&show=jubal,tin_sergeant&anim=heavy_1&at=0.4&carry=heavy&weapon=pick" \
  p_aim="$Q&show=drifter,tin_rifleman&aim=1&carry=rifle&weapon=lever" \
  p_pistol="$Q&show=larkin,boss_deacon&aim=1&carry=pistol&weapon=revolvers&pitch=0.2" | grep -v '^shot' || true
SHEET_W=420 tools/sheet.sh poses p_idle p_tin p_run p_heavy p_aim p_pistol
