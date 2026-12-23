#!/bin/bash
# Everything still to be recorded, one thing at a time, in the order the game needs it. Stop it and start it as you like:
# a take that is there is not made again.
#   tools/audio/queue-all.sh
Q="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/queue.sh"
# (done: the theme, Main Street, the opening's train and storm, the guns, boots on dirt and boards, the hoof on dirt,
# three beds, the coyote, the crawler and the wyrm)
# 1. the fight, the train and the Queen, in the theme's key and on its beat
"$Q" music 32 handsup,train,queen
# 2. what a listener meets first and most often: the roofs of the opening, and a blow given or taken
"$Q" sfx 1 boot_metal,boot_rock,hit_flesh,pain,hit_blunt,hit_blade,bodyfall,death,shout,hit_rock,hit_tin,hit_wood
# 3. the voices, quests 5 to 11: tools/voice/record.py says how
# 4. the horse (nothing a synthesizer does worse than an animal), and the bell, alone in a quiet place
"$Q" sfx 1 whinny,hoof_rock,hoof_wood,saddle,bell
"$Q" sfx 2 snort,coyote_howl
# 5. the other seven tracks
"$Q" music 31 sorrow,hollow,boothill,flock,tinplate,everybodyout,count
# 6. the beds, the mine first (the last chapters are all down there), and the doors
"$Q" sfx 1 bed_mine,bed_river,bed_rim,bed_mission,batwing,door
"$Q" sfx 1 queen_roar,queen_plates,queen_bite
# then the rest
"$Q" sfx 1 cougar,rattle,raven,vulture,glass,pick,chest,lift,cart,bats
