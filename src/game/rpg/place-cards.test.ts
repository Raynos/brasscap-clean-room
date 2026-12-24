import { expect, it } from 'vitest';
import { POIS } from '../../world/pois';
import { discoveryBanner } from './logic';

it('says what stands in town in a line, and has a card for the places beyond it', () => {
  const card = (id: string) => discoveryBanner(POIS.find((p) => p.id === id)!);
  // (each of these stood over the picture a few seconds after "Brasscap" had)
  expect(['brasscap', 'depot', 'cliff_lift_top', 'gallery', 'general_store'].filter(card)).toEqual([]);
  expect(['brasscap_halt', 'pruitt_homestead', 'consolidated_head', 'lazy_k', 'underhalt'].filter((id) => !card(id))).toEqual([]);
});
