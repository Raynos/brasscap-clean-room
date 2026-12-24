# Beasts: animals, foes and the boss fights

Every phone number here is from a simulated phone (402 x 874). "Person's
hands" is the bot in `tools/bots/fight.js`: by touch, late to see a turn,
about three shots in five on the body, slow to read a new line on the glass.

## Boss lengths

Test gear for the level, no gun fits, person's hands. "Figures" is worked
out in `balance.test.ts` from what was played; "played" is one bot run.

| Boss         | Level | Target    | Figures | Played                  |
|--------------|------:|-----------|--------:|-------------------------|
| The Deacon   |     7 | 90-120 s  |   119 s | 80 + 47 s, 1 tonic (*)  |
| Lariat Lou   |    13 | 2-3 min   |       - | 135 s, 139 of 365 lost  |
| Boiler Bess  |    11 | 2-3 min   |   206 s | 205 s, 6 tonics         |
| Ma Hobb      |    12 | 2-3 min   |   125 s | 125 s, 3 tonics         |
| Crowe        |    16 | 3-4 min   |   182 s | 182 s, 5 tonics         |
| Silver Queen |    18 | 3-4 min   |   211 s | 211 s, 2 tonics         |
| Old Thunder  |    20 | 2-3 min   |   151 s | not since the change    |

(*) In two halves, at a tenth more health than he has now.
Tonics are those of the level (130 health at 7, 280 at 11 and up). The
`?gear` cheat hands out the 50 kind, which is no test of a late boss.

Crowe turns on the gear: a drifter of 17 or 18 has guns that halve him.
Ma Hobb was timed with the bot put back on her deck when it fell (once):
left to itself it rolled off and shot at her through the planks.

## What each fight asks

- **The Deacon.** Three bells on the nave's walls call his flock till they
  are shot. At a third of his health the great bell comes out of its tower
  and goes down the padres' well; he goes after it, and it ends in the
  Cistern. The bell in the pool still stops him when it is hit
  (`deacon-bells.ts`, `deacon-fall.ts`).
- **Lou.** Thrown loops that drag, twice out of the saddle, and one hand,
  Tully, with a second rope. Whoever one has caught, the other rides down
  (`lou.ts`).
- **Bess.** She falls back along her own train and rolls barrels down the
  boxcar roof: jump, step round, or shoot. The one button is a jump while
  one is near (`bess-barrels.ts`).
- **Crowe.** Behind his plate until a post is brought down on him
  (`crowe-room.ts`), or for 14 and 22 seconds at most. At a fifth of his
  health his boiler splits: three runs on end, then he is spent and open for
  four and a half seconds.
- **The Queen.** Six moves, each known by its outline (`queen.ts`). With a
  seventh of her health left she goes round and round the train: up on the
  other side, her teeth left in the roof, one blow more, and under again.
- **Mule-Kick Malone.** Rounds of three: sticks thrown wide, a train of
  powder that runs to the drifter and past, one stick cut short, and then
  five seconds with nothing in his hands.

## Rules that hold for all

- A full second's notice of every blow, one blow at a time, and none begun
  from outside the picture without time to turn (`mobs/fair-logic.ts`).
- A boss mends only if the player is dead or has left (40 m). A wall between
  them mends nobody.
- Foes find the foot of a stair, and nobody stands under what is lower than
  they are (`mobs/way-round.ts`).
- Four foes at most on the roads of the first four quests.

## Still wrong, or not seen

- Not yet seen in a browser: Crowe's fallen lamp, the roof foe coming down,
  the siege yard, Jim's body after the duel.
- A foe in the middle of a blow on a stair can be pushed over the rail. It
  walks round again.
- The mare snagged on 14 of 240 tries, last measured before the eleventh.

## Next

1. Play Old Thunder through; correct `PLAYED` in `balance.test.ts`.
2. Mule-Kick Malone and Sawbones McCready: not played.
3. The raid again with the mended bot; 75 to 105 s is the mark.

## Release 4: what the bosses still owe (24 December)

Measured by a bot with a person's hands, on GitHub, at the right gear. The
mark is 180 to 240 s, by more that happens and not by more health.

| boss         | now         | what it needs                           |
|--------------|-------------|-----------------------------------------|
| Bess         | 112 s *     | a third trick                           |
| The Deacon   | 135 s       | something the drifter does with the bell |
| Old Thunder  | 135 s       | a beat before the ride; see below       |
| Ma Hobb      | 221 s       | the strong gun: 101 to 162 s            |

\* Not a whole fight: health kept full, the shooter put on her roof. With a
weak gun 158 s, with a strong one 82 s.

- **Old Thunder, weak gun:** lost twice, three deaths in 285 s each time. A
  late fall costs too much: had down to 0.37 of his health, he stands at 0.64
  for the next try. Ma Hobb had the same fault (0.07 to 0.48; now 0.26).
- **The bottle after the third fall** lies in the bag. It would be nicer on
  the ground beside them, to be picked up.
- **All seven in a row:** the same ring on the ground, the same "Get clear",
  the same pause before "Open". What repeats is to be changed.
- **Ma Hobb's last explosion** was made taller on the last morning; how fast
  it draws at its wildest is not measured since.
- **The keg on her chain:** a bot with a person's hands did not reach the rain
  butt in one fight of three. Watch a person do it.
- **Crowe and the rest** are switched in `src/game/boss-on.ts`; `?bosses=all`
  shows those that are off.
