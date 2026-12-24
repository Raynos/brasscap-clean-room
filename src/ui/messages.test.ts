import { describe, expect, it } from 'vitest';
import { BANNER_HOLD, GAP, HINT_MIN, KEY_GAP, Messages, TOAST_HOLD, TOAST_KEEP, names, toastKey, type MsgFacts } from './messages-logic';

const calm: MsgFacts = { talk: false, fight: false };

/** Run the queue for `secs` and return what came up, in order ("b:" banners, "t:" toasts, "h" hints). */
function run(m: Messages, secs: number, f: MsgFacts = calm, step = 0.05): string[] {
  const out: string[] = [];
  let rev = m.rev;
  for (let t = 0; t < secs; t += step) {
    m.tick(step, f);
    if (m.rev !== rev) {
      rev = m.rev;
      const n = m.now;
      if (n?.kind === 'banner') out.push(`b:${n.banner.title}${n.banner.sub ? ` / ${n.banner.sub}` : ''}`);
      else if (n?.kind === 'toast') out.push(`t:${n.toast.text}`);
      else if (n?.kind === 'hint') out.push('h');
    }
  }
  return out;
}

describe('one queue for what the HUD says', () => {
  it('says that a thing is done even while the card that began it is still up', () => {
    const m = new Messages();
    m.banner({ title: 'Raid on the depot', sub: 'Hold the street' });
    expect(run(m, 1)).toEqual(['b:Raid on the depot / Hold the street']);
    m.banner({ title: 'Raid on the depot', sub: 'Hold the street' });
    m.banner({ title: 'Raid on the depot', sub: 'Done. $120' });
    expect(run(m, 12)).toEqual(['b:Raid on the depot / Done. $120']);
  });

  it('waits through consecutive spoken lines and their fade before starting the quest banner', () => {
    const m = new Messages();
    const speaking = { talk: false, fight: true, holdBanners: true };
    m.banner({ title: 'End of the Line', sub: 'Main quest accepted' });
    expect(run(m, 8, { ...calm, holdBanners: true })).toEqual([]);
    expect(run(m, 3, speaking)).toEqual([]);
    m.tick(GAP / 2, calm);
    expect(run(m, 2, speaking)).toEqual([]);
    expect(m.waiting).toBe(1);
    m.tick(GAP / 2, calm);
    expect(m.now).toBeNull();
    m.tick(GAP / 2, calm);
    expect(m.now).toMatchObject({ kind: 'banner', banner: { title: 'End of the Line' } });
    expect(m.left).toBe(BANNER_HOLD);
  });

  it('suspends a card already on screen for Bess, resumes it once, and never delays a fall', () => {
    const m = new Messages();
    const speaking = { talk: false, fight: true, holdBanners: true };
    m.banner({ title: 'End of the Line' });
    run(m, 1);
    const left = m.left;
    run(m, 5, speaking);
    expect(m.bannersHeld).toBe(true);
    expect(m.left).toBe(left);
    run(m, GAP + .5);
    expect(m.bannersHeld).toBe(false);
    expect(m.left).toBeLessThan(left);
    expect(m.banners).toBe(1);
    m.tick(.05, speaking);
    m.fall({ title: 'Gone to Boot Hill' });
    expect(run(m, .05)).toEqual(['b:Gone to Boot Hill']);
    expect(m.bannersHeld).toBe(false);
  });

  it('says one thing at a time: a banner first, then each line in turn', () => {
    const m2 = new Messages();
    m2.toast({ text: 'a', kind: 'info' });
    m2.toast({ text: 'b', kind: 'warn' });
    m2.banner({ title: 'Wanted Man', sub: 'A price on his head' });
    expect(run(m2, 20)).toEqual(['b:Wanted Man / A price on his head', 't:a', 't:b']);
    expect(m2.lines).toBe(2);
    expect(m2.banners).toBe(1);
  });

  it('holds a banner its full time, a lone line its full time, and hurries a line with others behind it', () => {
    const m = new Messages();
    m.banner({ title: 'Brasscap Mesa' });
    m.tick(0.05, calm);
    let held = 0;
    while (m.now?.kind === 'banner') {
      m.tick(0.05, calm);
      held += 0.05;
    }
    expect(held).toBeGreaterThan(BANNER_HOLD - 0.2);
    m.toast({ text: 'lone', kind: 'info' });
    run(m, 1);
    held = 0;
    while (m.now?.kind === 'toast') {
      m.tick(0.05, calm);
      held += 0.05;
    }
    expect(held).toBeGreaterThan(TOAST_HOLD - 1.2);
  });

  it('says each thing once', () => {
    const m = new Messages();
    m.toast({ text: 'Saddlebags full', kind: 'warn' });
    m.toast({ text: 'Saddlebags full', kind: 'warn' });
    expect(run(m, 6)).toEqual(['t:Saddlebags full']);
    // the same words again soon after: still once
    m.toast({ text: 'Saddlebags full', kind: 'warn' });
    expect(run(m, 6)).toEqual([]);
    // a banner said is not said again (a talk once put the same card up twice)
    m.banner({ title: 'A Dollar a Day', sub: 'Main quest accepted' });
    expect(run(m, 6)).toEqual(['b:A Dollar a Day / Main quest accepted']);
    m.banner({ title: 'A Dollar a Day', sub: 'Main quest accepted' });
    expect(run(m, 6)).toEqual([]);
  });

  it('drops a line that only repeats a banner, before or after it', () => {
    const m = new Messages();
    m.toast({ text: 'Quest complete: End of the Line', kind: 'quest' });
    m.banner({ title: 'End of the Line', sub: 'Quest complete' });
    m.toast({ text: 'New quest: End of the Line', kind: 'quest' });
    expect(run(m, 10)).toEqual(['b:End of the Line / Quest complete']);
    // a place card's name in a line is not an echo ("Brasscap" and "Discovered: Brasscap Depot")
    const p = new Messages();
    p.banner({ title: 'Brasscap', sub: 'Safe', soft: true });
    p.toast({ text: 'Discovered: Brasscap Depot', kind: 'info' });
    expect(run(p, 10)).toEqual(['b:Brasscap / Safe', 't:Discovered: Brasscap Depot']);
    expect(names('Quest complete: End of the Line', 'end of the line')).toBe(true);
    expect(names('Go', 'Go')).toBe(false);
  });

  it('keeps a running count to one line whose words change', () => {
    expect(toastKey('Coyotes on the Stage Road 6/8')).toBe('Coyotes on the Stage Road');
    expect(toastKey('Coyotes on the Stage Road: done. The board pays.')).toBe('Coyotes on the Stage Road');
    expect(toastKey('Saddlebags full')).toBeUndefined();
    const m = new Messages();
    m.toast({ text: 'Coyotes 1/8', kind: 'quest' });
    m.tick(0.05, calm);
    expect(m.now).toMatchObject({ kind: 'toast', toast: { text: 'Coyotes 1/8' } });
    // the next kill while it is up: the same line, new words
    m.toast({ text: 'Coyotes 2/8', kind: 'quest' });
    expect(m.now).toMatchObject({ kind: 'toast', toast: { text: 'Coyotes 2/8' }, same: true });
    run(m, TOAST_HOLD + 1);
    // after it goes: the count waits out its gap, and only the newest comes up
    m.toast({ text: 'Coyotes 3/8', kind: 'quest' });
    m.toast({ text: 'Coyotes 4/8', kind: 'quest' });
    const later = run(m, KEY_GAP + 4);
    expect(later).toEqual(['t:Coyotes 4/8']);
    expect(m.lines).toBe(2);
  });

  it('folds what lands in one breath: a level into its quest, a second quest into a line', () => {
    const m = new Messages();
    m.banner({ title: 'End of the Line', sub: 'Quest complete' });
    m.banner({ title: 'Level 2', sub: '+11 health · new work offered: J', short: '+11 health', now: true, level: true });
    m.banner({ title: 'A Dollar a Day', sub: 'Main quest accepted' });
    expect(run(m, 12)).toEqual(['b:End of the Line / Quest complete · Level 2, +11 health', 't:A Dollar a Day: main quest accepted']);
    expect(m.banners).toBe(1);
  });

  it('shows the final level when Ada pays for two levels at once', () => {
    const m = new Messages();
    m.banner({ title: 'Level 3', level: true, now: true });
    m.banner({ title: 'Level 4', level: true, now: true });
    m.banner({ title: 'A Dollar a Day', sub: 'Quest complete' });
    expect(run(m, 10)).toEqual(['b:A Dollar a Day / Quest complete · Level 4']);
  });

  it('takes a banner down at once when a talk opens, holds the rest until it closes, and drops place cards', () => {
    const m = new Messages();
    m.banner({ title: 'A Dollar a Day', sub: 'Main quest accepted' });
    m.tick(0.05, calm);
    expect(m.now?.kind).toBe('banner');
    m.banner({ title: 'Brasscap', sub: 'Safe', soft: true });
    m.tick(0.05, { talk: true, fight: false });
    expect(m.now).toBeNull();
    expect(m.ended).toBe('gone');
    // said in the talk: waits for it to close
    m.banner({ title: 'End of the Line', sub: 'Quest complete' });
    m.toast({ text: 'Hard landing.', kind: 'info' });
    expect(run(m, 5, { talk: true, fight: false })).toEqual([]);
    // after it: the card cut by the talk is not said again, the place card is gone, the rest in turn
    expect(run(m, 12)).toEqual(['b:End of the Line / Quest complete', 't:Hard landing.']);
  });

  it('cuts a place card when a fight starts and keeps them out of fights', () => {
    const m = new Messages();
    m.banner({ title: 'The Stage Road', sub: 'Lv 1-3', soft: true });
    m.tick(0.05, calm);
    m.tick(0.5, calm);
    m.tick(0.05, { talk: false, fight: true });
    expect(m.now).toBeNull();
    expect(m.ended).toBe('cut');
    m.banner({ title: 'Coyote Flats', soft: true });
    expect(run(m, 6, { talk: false, fight: true })).toEqual([]);
  });

  it('clears an active discovery and holds the next one until the fight ends', () => {
    const m = new Messages();
    m.toast({text:'Discovered: The Halt',kind:'info'});
    m.tick(.05, calm);
    expect(m.now?.kind).toBe('toast');
    m.toast({text:'Discovered: The Draw',kind:'info'});
    expect(run(m, 6, {...calm, fight:true})).toEqual([]);
    expect(run(m, 4)).toEqual(['t:Discovered: The Draw']);
  });

  it('lets a hint speak only into quiet, and gives way to what waits', () => {
    const m = new Messages();
    m.toast({ text: 'a', kind: 'info' });
    expect(m.hintStart()).toBe(false);
    run(m, 8);
    expect(m.hintStart()).toBe(true);
    expect(m.hintUp).toBe(true);
    // a line waits until the hint has been read
    m.toast({ text: 'b', kind: 'info' });
    m.tick(0.05, calm);
    expect(m.hintUp).toBe(true);
    run(m, HINT_MIN);
    expect(m.hintUp).toBe(false);
    // a banner does not wait
    run(m, 8);
    expect(m.hintStart()).toBe(true);
    m.banner({ title: 'Level 3', level: true, now: true });
    expect(m.hintUp).toBe(false);
  });

  it('keeps the waiting lines few, dropping plain ones first', () => {
    const m = new Messages();
    m.toast({ text: 'Out of dynamite', kind: 'warn' });
    for (let i = 0; i < 10; i++) m.toast({ text: `found ${i}`, kind: 'info' });
    expect(m.waiting).toBe(TOAST_KEEP);
    m.tick(0.05, calm);
    expect(m.now).toMatchObject({ toast: { text: 'Out of dynamite' } });
  });

  it('makes way for a death card: the line on screen goes and the card is up next', () => {
    const m = new Messages();
    m.toast({ text: 'Hard landing.', kind: 'info' });
    m.tick(0.05, calm);
    m.hush();
    m.banner({ title: 'Gone to Boot Hill', sub: 'The mesa keeps what it takes' });
    m.tick(0.05, calm);
    expect(m.now).toMatchObject({ kind: 'banner', banner: { title: 'Gone to Boot Hill' } });
    // and a place card up when he fell (he went over into a draw) gives way too
    const p = new Messages();
    p.banner({ title: 'Stagecoach Draw', sub: 'Lv 7-9', soft: true });
    p.tick(0.05, calm);
    p.banner({ title: 'Gone to Boot Hill', sub: 'The mesa keeps what it takes' });
    p.hush();
    run(p, 0.5);
    expect(p.now).toMatchObject({ kind: 'banner', banner: { title: 'Gone to Boot Hill' } });
    // the wake clears it, and nothing that waited through the fall comes up over the town
    p.banner({ title: 'End of the Line', sub: 'Quest complete' });
    p.toast({ text: 'A long way down.', kind: 'info' });
    p.clear();
    expect(run(p, 6)).toEqual([]);
  });

  it('clears for a wake: what is up goes at once', () => {
    const m = new Messages();
    m.banner({ title: 'Gone to Boot Hill', now: true });
    m.tick(0.05, calm);
    m.clear();
    expect(m.now).toBeNull();
    expect(m.ended).toBe('gone');
  });
});

it('shows each fall on the next tick even just out of a panel or during a quest card', () => {
  const m = new Messages();
  m.banner({ title: 'Quest complete' });
  m.tick(.05, calm);
  const death = { title: 'Gone to Boot Hill' };
  m.fall(death);
  expect(run(m, .05)).toEqual(['b:Gone to Boot Hill']);
  m.tick(.05, { talk: true, fight: false });
  m.fall(death);
  expect(run(m, .05)).toEqual(['b:Gone to Boot Hill']);
});
