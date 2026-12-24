// The recordings of every chapter after the first, put with those that came with the game's code (tools/voiced-parts.ts).
// Asked for before anybody can be anywhere they are said: game.ts, late-world.ts.
import REST from './voiced.json?rest';
import RECORDED from './voiced.json';

Object.assign(RECORDED, REST);
