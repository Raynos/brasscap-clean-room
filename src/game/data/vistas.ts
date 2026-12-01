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
}

export const VISTAS: Vista[] = [
  // the north end of the Longrope: the wire falling away across the canyon to the Lazy K
  { id: 'longrope', stand: [376.0, 262.1, 78.0], r: 5, look: [421, 250, 188] },
];
