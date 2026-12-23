# Beasts: animals, foes and the boss fights

Every phone number here is from a simulated phone (402 x 874). "Person's
hands" is the bot in `tools/bots/fight.js`: by touch, late to see a turn,
about three shots in five on the body, slow to read a new line on the glass.

## Boss lengths

Test gear for the level, no gun fits, person's hands.

| Boss         | Level | Target    | Length | Health lost | Tonics |
|--------------|------:|-----------|-------:|------------:|-------:|
| The Deacon   |     7 | 90-120 s  |  to do |             |        |
| Lariat Lou   |    13 | 2-3 min   |  95 s  |   116 / 365 |      0 |
| Boiler Bess  |    11 | 2-3 min   | 205 s  |   421 / 295 |      6 |
| Ma Hobb      |    12 | 2-3 min   |  to do |             |        |
| Crowe        |    18 | 3-4 min   |  to do |             |        |
| Old Thunder  |    20 | 2-3 min   |  to do |             |        |
| Silver Queen |    18 | 3-4 min   |  to do |             |        |

One run each. Lou was played before Tully rode in; Bess is left at 205 s.

## What each fight asks

- **The Deacon.** Three bells on the nave's walls call his flock till they
  are shot. At a quarter of his health the great bell comes out of its tower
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
  (`crowe-room.ts`).
- **The Queen.** Six moves, each known by its outline (`queen.ts`).

## Rules that hold for all

- A full second's notice of every blow, one blow at a time, and none begun
  from outside the picture without time to turn (`mobs/fair-logic.ts`).
- A boss mends only if the player is dead or has left (40 m). A wall between
  them mends nobody.
- Foes find the foot of a stair, and nobody stands under what is lower than
  they are (`mobs/way-round.ts`).
- Four foes at most on the roads of the first four quests.

## Still wrong, or not seen

- Not yet seen in a browser: the Deacon's end in the Cistern, Tully, the
  jump button as it changes, the flash in slow time, Crowe's fallen lamp,
  the roof foe coming down, the siege yard, Jim's body after the duel.
- A foe in the middle of a blow on a stair can be pushed over the rail. It
  walks round again.
- The mare snagged on 14 of 240 tries, last measured before the eleventh.

## Next

1. The Deacon's length with the walk down in it, 90 to 120 s.
2. The other four lengths, then Mule-Kick Malone (long and harmless) and
   Sawbones McCready (unknown).
3. The raid again with the mended bot; 75 to 105 s is the mark.
