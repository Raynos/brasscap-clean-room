import { describe, expect, it } from 'vitest';
import type { QuestView } from '../quests/types';
import { slotOf, taskHtml, trackerHtml } from './tracker';

const view = (o: Partial<QuestView> & { id: string }): QuestView => ({
  name: o.id,
  kind: 'side',
  level: 1,
  state: 'active',
  giver: 'larkin',
  turnIn: 'larkin',
  summary: '',
  objectives: [],
  current: 0,
  rewards: { xp: 0, money: 0, items: [], choice: [] },
  ...o,
});

describe('quest tracker', () => {
  it('shows the current objective with its count', () => {
    const html = trackerHtml([
      view({
        id: 'mq01',
        name: 'End of the Line',
        kind: 'main',
        objectives: [
          { text: 'Follow the road', done: true },
          { text: 'Clear the coyotes', done: false, count: 2, need: 6 },
        ],
        current: 1,
      }),
    ]);
    expect(html).toContain('class="q main"');
    expect(html).toContain('End of the Line');
    expect(html).toContain('Clear the coyotes <b>2/6</b>');
    expect(html).not.toContain('Follow the road');
  });

  it('points a finished quest back at whoever takes it, and escapes text', () => {
    const html = trackerHtml([view({ id: 'q', name: 'Pelts & <Hides>', state: 'ready', turnIn: 'odalys', objectives: [{ text: 'x', done: true }], current: 1 })]);
    expect(html).toContain('Return to Odalys Quint');
    expect(html).toContain('Pelts &amp; &lt;Hides&gt;');
    expect(trackerHtml([view({ id: 'b', state: 'ready', turnIn: 'board' })])).toContain('the bounty board');
  });

  it('at rest, shows one objective line: the first quest, without its name', () => {
    const qs = [
      view({ id: 'a', name: 'First', objectives: [{ text: 'Ride north', done: false }] }),
      view({ id: 'b', name: 'Second', objectives: [{ text: 'Dig', done: false }] }),
    ];
    const one = trackerHtml(qs, Infinity, true);
    expect(one).toContain('Ride north');
    expect(one).not.toContain('First');
    expect(one).not.toContain('Dig');
    expect(one.match(/<p/g)?.length).toBe(1);
    expect(trackerHtml(qs)).toContain('Second');
  });
});

describe('the job slot in a set piece', () => {
  const sheriff = view({ id: 'mq01', objectives: [{ text: 'Find Sheriff Larkin at her office', done: false }] });
  const hanged = view({ id: 'mq12', objectives: [{ text: 'Bring down the Hanged Judge', done: false }] });
  it('says what the set piece asks, whatever the quests are', () => {
    expect(slotOf({ text: 'Shoot the bell down' }, 'The Hanged Judge', [sheriff, hanged])).toEqual({ task: { text: 'Shoot the bell down' } });
    expect(taskHtml({ text: 'Mind <that>', title: 'Bell' })).toContain('<h4>Bell</h4><p>Mind &lt;that&gt;</p>');
  });
  it('with a boss up, says the quest about the boss, or the boss', () => {
    expect(slotOf(null, 'The Hanged Judge', [sheriff, hanged])).toEqual({ quests: [hanged] });
    expect(slotOf(null, 'The Hanged Judge', [sheriff])).toEqual({ task: { text: 'Bring down The Hanged Judge' } });
  });
  it('and the quests come back after', () => {
    expect(slotOf(null, null, [sheriff, hanged])).toEqual({ quests: [sheriff, hanged] });
  });
});
