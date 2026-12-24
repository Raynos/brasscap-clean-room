// What the worker found out goes to the page in parts, a message to each: whatever is sent at once is unpacked at once,
// and all of it together held a slow phone up for half a second in the middle of a fight.
import type { Placement } from './placement';

type Part = { key: string; value: unknown; more?: undefined } | { key: string; more: unknown[]; value?: undefined } | { end: true };
/** The longest piece of a list that goes in one message. */
const RUN = 700;

/** A list too long for one message goes in pieces, in its order. */
export function* partsOf(p: Placement): Generator<Part> {
  for (const [key, value] of Object.entries(p)) {
    if (!Array.isArray(value) || value.length <= RUN) yield { key, value };
    else for (let i = 0; i < value.length; i += RUN) yield { key, more: value.slice(i, i + RUN) };
  }
  yield { end: true };
}

/** Puts them together again: hand it each part as it comes. The whole, once the last is there. */
export function gathering(): (part: Part) => Placement | undefined {
  const all: Record<string, unknown> = {};
  return (part) => {
    if ('end' in part) return all as Placement;
    if (part.more) (all[part.key] = (all[part.key] as unknown[] | undefined) ?? [], all[part.key] as unknown[]).push(...part.more);
    else all[part.key] = part.value;
    return undefined;
  };
}
export type { Part };
