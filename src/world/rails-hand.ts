// Guards set by hand where the scan (rails-data.ts) left a real fall open:
// short pieces it dropped for want of footing on a straight line, and the
// breach in Perdition's coach road rail (docs/round-1/world.md, "Left out:
// rail these by hand"). Each gets the same collider as a scanned guard and a
// body of its kind (props/guards.ts). Ends are at the feet, on the ground or
// the deck, read from the game's own collision.
//
// Not here, because they are railed already by their own model: the Longrope
// top station deck (crossings.ts rails it all round, with a chain across the
// launch; the scan's pieces there were the tops of those rails) and the
// standing spans of Perdition's coach road rail.
import type { RailSegment } from './rails-data';

export const HAND_RAILS: RailSegment[] = [
  // the Rim Run: a step between two scanned pieces
  { id: 'hand-brasscap-1', place: 'brasscap', a: [308.29, 250.94, 128.79], b: [307.79, 250.59, 129.79], kind: 'rocks', why: 'rim beside the Rim Run course, 71 m fall' },
  // the Rim Run: the square pit in the open ground, 27 m deep, which the scan guarded on its south side alone (brasscap-39)
  { id: 'hand-brasscap-2', place: 'brasscap', a: [316.79, 250.83, 125.21], b: [316.79, 250.8, 122.79], kind: 'rail', why: 'the pit beside the Rim Run course, 28 m fall' },
  { id: 'hand-brasscap-3', place: 'brasscap', a: [316.79, 250.8, 122.79], b: [319.21, 250.61, 122.79], kind: 'rail', why: 'the pit beside the Rim Run course, 28 m fall' },
  { id: 'hand-brasscap-4', place: 'brasscap', a: [319.21, 250.61, 122.79], b: [319.21, 250.48, 125.21], kind: 'rail', why: 'the pit beside the Rim Run course, 28 m fall' },
  // the top of Mission Butte
  { id: 'hand-mission-1', place: 'mission', a: [67.21, 335.63, 229.71], b: [66.21, 335.11, 229.71], kind: 'rocks', why: 'rim of the top of mission butte, 61 m fall' },
  { id: 'hand-mission-2', place: 'mission', a: [87.21, 334.87, 208.21], b: [87.21, 335.45, 209.21], kind: 'rocks', why: 'rim of the top of mission butte, 60 m fall' },
  // the Lazy K yard
  { id: 'hand-lazy_k-1', place: 'lazy_k', a: [455.71, 247.48, 217.21], b: [455.71, 248.52, 218.21], kind: 'fence', why: 'rim of the Lazy K yard, 39 m fall' },
  // Perdition's coach road: the span of its rail that is gone through and has nothing in it (the coach fills the upper breach, the scan guards the lower)
  { id: 'hand-perdition-breach', place: 'perdition', a: [215.4, 119.12, 247.4], b: [213.4, 120.15, 250.6], kind: 'rope', why: 'the breach in the coach road rail, 81 m fall' },
  // Perdition's terrace, along the lip itself. The scan's two pieces here (perdition-30 and 35, taken out) stood half a
  // metre and more down the slope past it, their tops at the knee of whoever walked inside, who stepped over; and there
  // was a metre open to the north of them, and more between the last scanned piece and the first post of the coach road
  { id: 'hand-perdition-lip-1', place: 'perdition', a: [211.7, 120.38, 273], b: [212, 120.14, 271.5], kind: 'rail', why: 'lookout edge (perdition), 60 m fall' },
  { id: 'hand-perdition-lip-2', place: 'perdition', a: [212, 120.14, 271.5], b: [211.85, 120.43, 268.1], kind: 'rail', why: 'lookout edge (perdition), 60 m fall' },
  { id: 'hand-perdition-lip-3', place: 'perdition', a: [211.29, 120.46, 264.71], b: [211.4, 120, 263], kind: 'rail', why: 'the head of the coach road, 60 m fall' },
  // (and on from there: five metres stood open to the next scanned piece, and who slid along the rail went off its end)
  { id: 'hand-perdition-lip-4', place: 'perdition', a: [211.4, 120, 263], b: [211.7, 119.81, 258], kind: 'rail', why: 'the head of the coach road, 30 m fall' },
  // single pieces
  { id: 'hand-perdition-1', place: 'perdition', a: [157.21, 122.45, 283.79], b: [157.71, 121.38, 284.79], kind: 'rail', why: 'lookout edge (houses from perdition), 76 m fall' },
  { id: 'hand-draw-1', place: 'draw', a: [103.79, 250.01, 174.21], b: [102.29, 250.04, 174.29], kind: 'fence', why: 'rim beside a worked yard, 65 m fall' },
  { id: 'hand-draw-2', place: 'draw', a: [221.7, 127.85, 210], b: [220.79, 128.98, 210.21], kind: 'rocks', why: 'edge by Stagecoach Draw, 45 m fall' },
  { id: 'hand-sorrow-1', place: 'sorrow', a: [292.21, 166.31, 251.79], b: [292.21, 167.19, 250.79], kind: 'rocks', why: 'rim of the top of widow, 100 m fall' },
  { id: 'hand-sorrow-2', place: 'sorrow', a: [353.92, 42.75, 124.58], b: [353.92, 42.75, 123.58], kind: 'rail', why: 'deck edge, 23 m fall' },
  { id: 'hand-boot_hill-1', place: 'boot_hill', a: [139.5, 246.6, 259.7], b: [141.79, 247.95, 257.79], kind: 'rocks', why: 'edge by Boot Hill, 63 m fall' },
];
