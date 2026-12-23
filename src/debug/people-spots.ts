/** where people stand on the review pages: x, z, the compass bearing the camera looks from, and for a place under a roof a height to drop them from */
export const SPOTS: Record<string, { x: number; z: number; from: number; y?: number }> = {
  sun: { x: 233, z: 95, from: -22 },
  // the mine under the mesa: a hanging lamp two metres off, no sky at all, and a gallery 38 m long to look down
  lamp: { x: 166.7, z: 76.6, y: 121.5, from: 220 },
};
