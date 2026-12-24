import { expect, it } from 'vitest';
import { oneOfEach } from './first-paint';

const el = (tagName: string, cls: string | null, id = 0) => ({ tagName, id, getAttribute: (n: string) => (n === 'class' ? cls : null) });

it('takes the first of each kind of thing, in the order of the page, so that twenty rows cost one frame', () => {
  const rows = Array.from({ length: 20 }, (_, i) => [el('BUTTON', 'row stk', i), el('SPAN', 'it q-common', i), el('SMALL', null, i)]).flat();
  const got = oneOfEach([el('SECTION', 'pn-sheet'), ...rows, el('BUTTON', 'pb pri')]);
  expect(got.map((e) => `${e.tagName} ${e.getAttribute('class')} ${e.id}`)).toEqual(['SECTION pn-sheet 0', 'BUTTON row stk 0', 'SPAN it q-common 0', 'SMALL null 0', 'BUTTON pb pri 0']);
});
