#!/bin/bash
# Everything still to be recorded, one thing at a time, in the order the game needs it. Stop it and start it as you like:
# a take that is there is not made again.
#   tools/audio/queue-all.sh
Q="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/queue.sh"
# 1. the main theme, two takes to choose between
"$Q" music 31 mesa_fiddle,mesa_iron
# 2. the opening: the train and the storm
"$Q" sfx 1 chuff,chuff_fast,wheels,coupler,steam,brakes,bed_storm,thunder,bed_canyon,engine_bell
# 3. the guns
"$Q" sfx 1 rifle,shotgun,buffalo,ricochet,explosion,lever,cylinder
# (the model likes to fire twice at once: more takes of the two guns that had only one clean shot in theirs)
"$Q" sfx 2,3 revolver,shotgun
# the opening's splash, and the new creatures: the wyrm (stones, then the mouth), the crawler, the coyote
"$Q" sfx 1 splash,wyrm_burst,wyrm_roar,crawler,coyote_growl,coyote_howl,rockfall
# 4. the street at sunset
"$Q" music 31 brasscap
"$Q" sfx 1 bed_street,bed_saloon,boot_wood,boot_dirt,hoof_dirt,snort,batwing,door,insects,birds
# 5. a fight
"$Q" music 31 handsup
"$Q" sfx 1 hit_flesh,hit_blunt,hit_blade,hit_wood,hit_rock,hit_tin,bodyfall,pain,death,shout
# 6. the Queen
"$Q" music 31 queen,train
"$Q" sfx 1 queen_roar,queen_plates,queen_bite,wyrm_roar,wyrm_burst
# then the rest
"$Q" sfx 1 bell,boot_rock,boot_metal,hoof_rock,hoof_wood,whinny,saddle,bed_rim,bed_river,bed_mine,bed_mission,rockfall,coyote_howl,coyote_growl,cougar,rattle,raven,vulture,glass,splash,pick,chest,lift,cart,bats,crawler
"$Q" music 31 sorrow,hollow,boothill,flock,tinplate,everybodyout,count
