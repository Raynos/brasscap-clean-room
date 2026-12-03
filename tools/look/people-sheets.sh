#!/usr/bin/env bash
# The people lane's turntables and line-ups, as contact sheets in .shots/.
#   tools/look/people-sheets.sh [-r] <sheet> [look] [tag]
#     turn  <look>   front, three-quarter, side, back, full figure      -> pp_turn_<look>
#     bust  <look>   front, three-quarter, profile, close on the head   -> pp_bust_<look>
#     poses <look>   walk, run, aim, swing, crouch, hands on a weapon   -> pp_poses_<look>
#     hands <look>   the hands on a revolver, a rifle and a maul        -> pp_hands_<look>
#     town           every townsperson side by side                      -> pp_town
#     faces          every townsperson's head                            -> pp_faces
#     foes           every outlaw rank and boss                          -> pp_foes
#     far            a fight's worth of outlaws at 30 m, phone size      -> pp_far
#   -r restarts the lane's server first (after an edit). `tag` is appended to
#   the sheet's name, so a before and an after can sit side by side.
set -euo pipefail
cd "$(dirname "$0")/../.."
R=""
if [ "${1:-}" = "-r" ]; then R="-r"; shift; fi
what="${1:-turn}"; who="${2:-drifter}"; tag="${3:-}"
L="tools/look/people.sh"
[ -n "$R" ] && $L -r
q() { grep -v '^shot' || true; }
case "$what" in
  turn)
    C="${PP_PRE:-}cam=236,252,60,120,0&fov=34&dist=3.25&eye=0.98&show=$who"
    $L t_f="$C&turn=0" t_q="$C&turn=0.75" t_s="$C&turn=1.5708" t_b="$C&turn=3.1416" t_r="$C&turn=-0.75" | q
    SHEET_W=320 tools/sheet.sh "pp_turn_$who$tag" t_f t_q t_s t_b t_r ;;
  bust)
    C="${PP_PRE:-}cam=236,252,60,120,0&fov=30&dist=1.15&eye=1.7&show=$who"
    D="${PP_PRE:-}cam=236,252,60,210,0&fov=30&dist=1.15&eye=1.7&show=$who"
    $L b_f="$C&turn=0" b_q="$C&turn=0.6" b_s="$C&turn=-1.45" b_d="$D&turn=0.5" | q
    SHEET_W=400 tools/sheet.sh "pp_bust_$who$tag" b_f b_q b_s b_d ;;
  poses)
    C="${PP_PRE:-}cam=236,252,60,120,-4&fov=34&dist=3.4&eye=1.2&show=$who"
    $L o_walk="$C&turn=0.9&speed=1.6" o_run="$C&turn=1.2&speed=5.5" \
       o_aim="$C&turn=0.8&aim=1&carry=pistol&weapon=revolvers" o_rifle="$C&turn=-0.7&aim=1&carry=rifle&weapon=lever" \
       o_swing="$C&turn=0.5&anim=heavy_1&at=0.4&carry=heavy&weapon=maul" o_roll="$C&turn=1.2&anim=roll&at=0.4" | q
    SHEET_W=300 tools/sheet.sh "pp_poses_$who$tag" o_walk o_run o_aim o_rifle o_swing o_roll ;;
  hands)
    C="${PP_PRE:-}cam=236,252,60,120,0&fov=11&dist=2.4&show=$who"
    $L -d n_idle="$C&turn=0.5&eye=0.88" n_idle2="$C&turn=2.4&eye=0.88" n_pistol="$C&turn=0.9&eye=1.0&weapon=revolvers&carry=pistol" \
       n_maul="$C&turn=0.4&eye=1.1&weapon=maul&carry=heavy" n_aim="$C&turn=-0.9&eye=1.42&aim=1&carry=rifle&weapon=lever&fov=14" \
       n_aimp="$C&turn=0.9&eye=1.42&aim=1&carry=pistol&weapon=revolvers&fov=14" | q
    montage .shots/n_idle.png .shots/n_idle2.png .shots/n_pistol.png .shots/n_maul.png .shots/n_aim.png .shots/n_aimp.png -tile 2x3 -geometry 800x+4+4 -background '#000' ".shots/pp_hands_$who$tag.png"; echo ".shots/pp_hands_$who$tag.png" ;;
  town)
    C="${PP_PRE:-}cam=236,252,60,120,-3&fov=30&dist=6.2&eye=1.25&gap=0.64&turn=0.35"
    $L -d w_a="$C&show=larkin,fitch,odalys,mags,tobias,wicks,doc,pruitt,kessler" \
          w_b="$C&show=june,ignacio,jubal,rosa,sato,wen,agnes,pim,miner" | q
    montage .shots/w_a.png .shots/w_b.png -tile 1x2 -geometry +0+4 -background '#000' ".shots/pp_town$tag.png"; echo ".shots/pp_town$tag.png" ;;
  faces)
    C="${PP_PRE:-}cam=236,252,60,120,0&fov=13&dist=3.6&eye=1.7&gap=0.42&turn=0.3"
    $L -d f_a="$C&show=larkin,fitch,odalys,mags,tobias,wicks" f_b="$C&show=doc,pruitt,kessler,june,ignacio,jubal" \
          f_c="$C&show=rosa,sato,wen,agnes,townsman_a,townswoman_a" | q
    montage .shots/f_a.png .shots/f_b.png .shots/f_c.png -tile 1x3 -geometry +0+4 -background '#000' ".shots/pp_faces$tag.png"; echo ".shots/pp_faces$tag.png" ;;
  foes)
    C="${PP_PRE:-}cam=236,252,60,120,-3&fov=30&dist=6.6&eye=1.3&gap=0.78&turn=0.35"
    $L -d e_a="$C&show=rustler,rustler_gun,grave_robber,acolyte,claim_jumper,blast_sapper,tin_cutthroat,tin_gunhand" \
          e_b="$C&show=tin_rifleman,tin_dynamiter,tin_bruiser,tin_rider,tin_shotgunner,tin_lookout,tinplate_guard,tinplate_marksman" \
          e_c="$C&show=boss_deacon,boss_bess,boss_ma_hobb,boss_crowe,boss_hanged_judge,boss_gentleman_ash,dandy_jim,tin_sergeant" | q
    montage .shots/e_a.png .shots/e_b.png .shots/e_c.png -tile 1x3 -geometry +0+4 -background '#000' ".shots/pp_foes$tag.png"; echo ".shots/pp_foes$tag.png" ;;
  far)
    C="${PP_PRE:-}cam=236,252,60,120,-2&fov=50&dist=30&eye=1.7&gap=2.2&turn=0.4"
    $L a_far="$C&show=tin_cutthroat,tin_gunhand,tin_rifleman,tin_bruiser,tin_rider,tinplate_guard,boss_crowe" | q
    cp .shots/a_far.png ".shots/pp_far$tag.png"; echo ".shots/pp_far$tag.png" ;;
  *) echo "unknown sheet: $what" >&2; exit 1 ;;
esac
