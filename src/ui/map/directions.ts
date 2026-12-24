import type { SaveData } from '../../game/defs';
import { LIFTS } from '../../game/ride-solids';
import { homePost } from '../../game/rpg/posts';
import { type Link, type Route, RouteMap } from './route';

export function accessible(save: SaveData, link: Link, up: boolean): boolean {
  // (the cliff dwelling is come down through, from the rim: until that way in is found, no arrow leads up it from the river)
  if (up && link.kind === 'ladder' && !link.id.startsWith('bank_') && save.quests.mq09?.state === 'active' && !save.quests.mq09.objective) return false;
  if (link.kind !== 'lift') return true;
  const lift = LIFTS.find(l => l.id === link.id);
  if (!lift || (lift.lock && !save.flags[lift.lock])) return false;
  return up || !lift.lockDown || !!save.flags[lift.lockDown] || (link.id === 'long_drop' && homePost(save) === 'brasscap_halt');
}

let request: Promise<RouteMap> | undefined;
export function loadRoutes(): Promise<RouteMap> {
  return request ??= fetch(import.meta.env.BASE_URL + 'map/routes.bin').then(async response => {
    if (!response.ok || !response.body) throw Error('Missing survey');
    const raw = new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
    return new RouteMap(await raw.arrayBuffer());
  }).catch(e => { request = undefined; throw e; });
}

export function directions(route: Route): string {
  const ways = new Set<string>();
  for (const p of route.pts) {
    if (p.by === 'lift') ways.add('lift');
    if (p.by === 'ladder') ways.add('ladder');
    if (p.by === 'wire') ways.add('wire');
    if (p.by === 'rope') ways.add('rope');
    if (p.by === 'hop') ways.add('jump');
  }
  return Math.round(route.walk) + ' m on foot' + (ways.size ? ' · ' + [...ways].join(' · ') : '');
}
