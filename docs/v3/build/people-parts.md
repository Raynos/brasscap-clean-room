# Writing a part for a gang

A gang is one file: `public/people/<gang>.gang`. Its parts lie on the card once.
A foe is a list of parts and a set of colours, drawn in one draw.

## What you edit

- `tools/people/gangs/<gang>.json`: the bodies, the parts with their triangles,
  the foes with what they wear and their colours.
- `tools/people/foes.py`: one function for each kind of part.

Nothing else. The packer (`gang.py`), the materials and `foe.ts` stay as they are.
For a new foe, add its id to `GANG_OF` in `src/chars/folk/foe.ts`; a test says if
you forgot.

## A part

    def sash(g, c, level, y=.995, side=1):
        ...
        return [piece, piece]

- `g` is the body it is cut for. `g.t` is the tailor: `g.t.cloth(...)` lays cloth
  over a part of the body, `g.t.drum` says how far out the trunk is at each turn
  and height. `g.on(parts, bone)` puts a hat on the head. `g.once(name, f)` keeps
  what several parts ask for.
- `level` is 1 from 3 to 9 m and 2 further off. Build it coarser at 2: thinning
  takes the rest, but it cannot make a round thing of four triangles.
- `c['leather']` is a colour of the gang. `c['shirt']`, `trousers`, `coat`, `hat`,
  `accent` and `tin` are dyes: each foe brings the colour. Multiply them by a
  shade (0 to 1.6) and by nothing else, or the dye is lost.
- Options come from the JSON, so one function makes several parts:
  `"kettle helm": { "make": "dome_helm", "brim": 15, "tris": [560, 130] }`.
- Metres, Y up, facing +Z, arms down. A head's things are in millimetres about
  the middle of the eyes until `g.placed(piece)`.

Bones, for `bone((number, share), ...)`: 0 hips, 1 spine, 2 chest, 3 neck, 4 head,
5 to 7 left arm, 8 to 10 right arm, 11 to 13 left leg, 14 to 16 right leg,
18 and 19 the coat's sides, 20 to 23 its tails, 24 and 25 the holstered guns,
27 a hat. A thing on the belt is on the hips. A thing on the back is on the chest.

## How far out things lie

| Layer            | Metres off the skin |
|------------------|---------------------|
| shirt            | .008 to .010        |
| breastplate      | .022                |
| long coat        | .026                |
| plate over coat  | .044                |

Two layers nearer than .006 come through each other when the body bends.

## Look at it

    WORK=<folder> tools/people/build.sh gang tin-hand sash
    $WORK/.venv/bin/python tools/people/look_gang.py $WORK tin-hand mid
    WORK=<folder> tools/people/build.sh gang tin-hand
    npx vitest run src/chars/folk/foe.test.ts

The first packs only who wears the sash. The second makes a picture in
`$WORK/tmp`: magenta is a hole, or cloth turned inside out. The third packs all of
them and ships the file. In the game: `?foes=tin-hand`, or
`?foes=tin_bruiser&dist=3&turn=30&clip=slam`.

## Budgets (the build stops if one is broken)

8,000 triangles a foe near by, 2,200 far off, 2.5 MB a gang on the card.

The packer also cuts each foe to 4,000 and to 1,300 from the points that are
there already. A fight shares 30,000 triangles, weapons included: the nearest are
served first, and whoever fills the lens is always whole (`foeRank.ts`).

## Rules

- What the sheet paints as a stroke of paint is a flat strip 2 mm over the plate.
- Do not wear what is not seen: no shirt body under a shut coat.
- What hangs below the belt takes part of the leg's bone, or the thigh comes
  through it in a lunge.
- Three tries on a look, then keep the best and write down what is wrong.

## What a drifter can change

`gear.py` cuts the hats, coats and boots a player finds for one drifter's body.
A person whose JSON says `"changes": true` gets them in `public/people/<id>.gear`,
fetched when something from it is first worn. `src/chars/folk/gear.ts` says which
parts and colours each item is, and joins them to the body: no draw is added.

- In the outfit, mark what comes off: `off('coat', pieces)` from `wear.py`. The
  marks are `front`, `coat`, `bag`, `legs` and `boots`. The hat needs none.
- What has no mark is never taken off: belt, holster, neck cloth, plait.
- A new part: a function in `gear.py`, its triangles in `TRIS`, its name in `PARTS`.
- The dye called `trousers` is the boots' here. Trousers keep their own colour.
- Look: `?people=drifter-h&worn=hat_vaquero,coat_serape,boots_vaquera`.

## The town's wardrobe

`gangs/town.json` has no foes but a `kit`. `dressed()` in `src/chars/folk/town.ts`
turns a look (looks.ts) into a body, a face and a list of parts.

- A body has several faces, `a`, `b`, `c` and `old`. Parts that lie on a face are
  cut for each: `beard@old`.
- `samples` are the people drawn for looking and held to the budget. They do not ship.
- The dye called `tin` is the hair's here. A skirt takes the trousers' dye.
- `lap skirt` is for whoever sits all through what they are there for.
- All parts of one level share one short index: 65,535 points, and it is nearly full.
- Look: `?foes=town`, `?foes=nine`, `?foes=nine&still`.

## A head for one close look

Fourteen passengers have a head of their own for the count: skin, wet eyes, lids
and a jaw on the wardrobe's body. It shows when the lens is within 3.6 m; past
4.2 m they are the wardrobe's again (`src/chars/folk/heads.ts`).

- `tools/people/passengers.json` says who they are made of. `blend.py` takes shares
  of two or three fitted people (`from`) and paints from others (`paint`), so nobody
  is only one of them. Paint the clean-shaven from the clean-shaven.
- Then `person.py <who>.json H` and `squeeze.mjs`. The work folder needs those
  people's `H-<name>.npz` and `out/H-<name>-color.png`. Compare such a picture with
  the one that ships before repacking a named person: a work folder may hold an old one.
- Hair without a hat is `piled` or `short`. `tied_back` is made for under a brim.
- One head is about 270 KB. All of them stay under 4 MB (a test), and are fetched
  from the boarding of quest 13 on, never in the first download.
- They use the named people's materials: no program of their own (a test).
- The wardrobe's collars are cut for its own thick necks. `hugging` in `heads.ts`
  draws a collar in to the head's neck, takes away the loose strip under it and
  lays cloth from the dress's edge up to it. A new piece with a collar: look at it
  from the front, the side and behind.
- `rest` in `passengers.json` is the face at rest. A smile over .4 tears small
  dark ticks into a thin cheek.
- Lid heights in a person's file are metres. Files packed before 24 December 2026
  hold them a thousand times too small, which darkened every eye: `unpack` mends it.
- `bring(key, look, seed, parent, undefined, name)`: the name in the book is the key.
- Look: `?foes=heads&first=0&many=4&dist=1.7&at=1.55&up=0&fov=50` (`&say`: mouths).

## Nobody is met in the old body

The faceted bodies of V2 are only for `?oldbody` and for a line that brings no
files.

- **In a scene.** `story/ahead.ts` `IN_SCENE` names everybody a scene brings.
  They are sent for a step ahead, and the scene stays behind its black until
  each can be made. `story/no-dolls.test.ts` reads the sets and fails when one
  brings somebody the table does not name. They are painted from the first
  frame, so nothing in a set may reach into the old body's mesh: that threw on
  the new ones (`props/portrait.ts`).
- **In the world.** A boss, or an elite with a name, does not stand anywhere
  until his body can be made (`folk/leaders.ts` `awaited`: `mobs.ts`,
  `trainfight.ts`, `duels.ts`). He is waited for at most 20 s, or until his
  files have failed twice; then he comes in the old one, and changes in view
  between two blows. `mobs/named.test.ts` holds this.
- **Anybody else** is made with `someone()` (`folk/town.ts`), after
  `townSettled()`, and not with `buildHumanoid`.
