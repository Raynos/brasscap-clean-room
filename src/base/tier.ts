// What a phone does less of, in one table (docs/v3/build/phone-budget.md): a phone's frame has 16 ms, and its
// picture is 7 cm wide. Read a number from `tier` where it counts; nothing else asks which machine it is.
// Every desk value is the game as it always was: the desk never changes by this file.

const desk = {
  phone: false,
};

export type Numbers = { -readonly [K in keyof typeof desk]: (typeof desk)[K] extends boolean ? boolean : (typeof desk)[K] extends number ? number : (typeof desk)[K] };

const phone: Numbers = {
  phone: true,
};

/** The numbers in force: the desk's till `setTier` says otherwise (base/gfx.ts, before anything is built or drawn). */
export const tier: Numbers = { ...desk };

export function setTier(onPhone: boolean): void {
  Object.assign(tier, onPhone ? phone : desk);
}
