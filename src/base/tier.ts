// What a phone does less of, in one table (docs/v3/build/phone-budget.md): a phone's frame has 16 ms, and its
// picture is 7 cm wide. Read a number from `tier` where it counts; nothing else asks which machine it is.
// Every desk value is the game as it always was: the desk never changes by this file.

const desk = {
  phone: false,

  // ---- drawing (render/bunch.ts)
  /** What is near is drawn before what is far, to hide it. (A phone's chip finds what is hidden by itself.) */
  nearFirst: true,
  /** From this many metres off people are drawn together, as one (render/crowd.ts). */
  crowdFrom: Infinity,
  /** In how many calls all blocks are asked whether the land hides them. (A phone calls every half metre, not every frame: world/dress.ts `cull`.) */
  hideIn: 16,
  /** The far train is neither posed nor drawn while none of it is in the view (world/props/rolling-view.ts). */
  trainRests: false,
  /** A small loose thing fewer dots high than this is not drawn. */
  dots: 0,

  // ---- the sun's shadow (base/light.ts)
  /** What moves throws a shadow within this many metres of the lens. Beyond, a body has the soft blot under it alone. */
  castTo: Infinity,
  /** Five reads of the maps for a dot of the picture, three near and two far, and not five of each. */
  fewReads: false,

  // ---- after the picture (base/gfx.ts)
  /** The glow from two blurs and not five. */
  shortGlow: false,
};

export type Numbers = { -readonly [K in keyof typeof desk]: (typeof desk)[K] extends boolean ? boolean : (typeof desk)[K] extends number ? number : (typeof desk)[K] };

const phone: Numbers = {
  phone: true,
  nearFirst: false,
  crowdFrom: 20,
  hideIn: 4,
  trainRests: true,
  dots: 3,
  castTo: 20,
  fewReads: true,
  shortGlow: true,
};

/** The numbers in force: the desk's till `setTier` says otherwise (base/gfx.ts, before anything is built or drawn). */
export const tier: Numbers = { ...desk };

export function setTier(onPhone: boolean): void {
  Object.assign(tier, onPhone ? phone : desk);
}
