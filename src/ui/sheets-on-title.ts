import { QuestLog } from '../game/quests/questlog';
import { PlayerState } from '../game/rules';
import { Panels } from './panels';
import { waysOnTitle } from './ways';

/**
 * While the title waits for an answer the browser writes its own programs for what will slide and fade in play, and for the
 * map, the bags and the other sheets, which held the picture 200 to 800 ms each when first opened. They are sheets of a
 * drifter who never was, over the title and too faint for any screen to show, and are given up as soon as `stop` says so.
 */
export async function sheetsOnTitle(ui: HTMLElement, stop: () => boolean): Promise<void> {
  await waysOnTitle(ui, stop);
  if (stop()) return;
  const root = document.createElement('div');
  root.className = 'panels unseen';
  root.inert = true;
  ui.append(root);
  const state = new PlayerState();
  const quests = new QuestLog(state);
  const none = () => {};
  const panels = new Panels({ root, state, quests, terrain: { heightAt: () => 0 }, player: { pos: { x: 250, y: 0, z: 250 }, yaw: 0 }, onOpenChange: none, travel: none, play: none });
  try {
    await panels.rehearse(stop);
    performance.mark('boot:sheets');
  } finally {
    panels.dispose();
    quests.dispose();
  }
}
