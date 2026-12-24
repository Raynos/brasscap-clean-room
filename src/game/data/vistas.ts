// First sights. Each is a spot the drifter walks onto for the first time with
// something worth a long look in front of them; the camera turns to it once
// (vistas.ts) and never again on that save. `stand` is where the boots are,
// `look` what the eye goes to. Data only: add a line, the system does the rest.

export interface Vista {
  id: string;
  stand: [number, number, number];
  /** Metres around `stand` that count as having arrived. */
  r: number;
  look: [number, number, number];
  /** Seconds the camera holds the view if the thumb leaves it alone. */
  hold?: number;
  /**
   * The camera steps in front of the drifter for this one (it does so anyway
   * for a view high overhead): for tight places where the camera behind them
   * would show mostly their back.
   */
  eye?: boolean;
  /** Where that camera stands, when a pace in front of the drifter will not do (a fence in the way). */
  from?: [number, number, number];
}

export const VISTAS: Vista[] = [
  // the north end of the Longrope: the wire falling away across the canyon to the Lazy K
  { id: 'longrope', stand: [376.0, 262.1, 78.0], r: 5, look: [421, 250, 188] },
  // the top of the Long Drop: the mast and its cage hung out over a quarter kilometre of air
  { id: 'long_drop_top', stand: [247, 250.6, 144], r: 5, look: [258, 262, 187] },
  // stepping out of the cage at the bottom: Brasscap Halt and the line, lamps lit
  { id: 'long_drop_foot', stand: [258, 22.6, 187], r: 3, look: [265, 23, 207] },
  // home by the rim with Amos: Stagecoach Draw falling away underfoot, and the Mission on its pillar beyond
  { id: 'draw_from_the_rim', stand: [181, 250.8, 132.5], r: 5, look: [104, 292, 226] },
  // inside the Mission, the first of the Ossuary's three great windows: the whole west, and how far up you are
  { id: 'mission_window', stand: [71, 291, 234.6], r: 2.4, look: [10, 282, 226], eye: true, from: [69.4, 292.9, 234.6] },
  // Boot Hill: the Mission of the Brass Bell on its pillar over the graves
  { id: 'mission_from_boot_hill', stand: [160, 250.5, 226], r: 6, look: [92, 332, 236] },
  // the fingerpost at the foot of the bench trail: the west trestle running out over the river
  { id: 'trestle_foot', stand: [236, 20.1, 282], r: 4, look: [227, 23, 322] },
  // the shelf between the two stair towers: the same trestle from thirty metres up, the river under it
  { id: 'bench_shelf', stand: [226.6, 50.0, 277.15], r: 3, look: [229, 19, 318] },
  // a few steps in from the River Stair, clear of the shacks at its head: Perdition's one street, down to the gallows
  { id: 'perdition', stand: [198, 123.6, 279], r: 4, look: [172, 128, 279], eye: true, from: [197.3, 125.4, 279.2] },
  // the west tip of Perdition's bench: the Hanging Houses across the gap, up the red wall
  { id: 'houses_from_perdition', stand: [152, 124.1, 281], r: 4, look: [98, 170, 277] },
  // Rosa's camp: the Widow's Needle standing over the rope bridge
  { id: 'widows_needle', stand: [336, 16.8, 300], r: 5, look: [292, 42, 244] },
  // the slot in the rim over the Hanging Houses: the headgear the whole town hangs from
  { id: 'houses_rim', stand: [103, 259.4, 276.5], r: 4, look: [84, 262, 277] },
  // the Hanging Houses landing on the river: the town overhead, deck over deck up the wall
  { id: 'houses_landing', stand: [86, 18.2, 340], r: 4, look: [95, 58, 298] },
  // the last metres of the way down: the Mother Lode, lit by nothing but its own silver
  { id: 'mother_lode', stand: [395.5, 7.2, 402.5], r: 3, look: [394, 15, 422], eye: true },
];
