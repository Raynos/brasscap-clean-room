// Files selected by runtime manifests. The bake checks its own ground and horizon.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { VOICE_SET } from '../src/story/voice-set.ts';
import voiced from '../src/story/voiced.json' with { type: 'json' };
import bank from '../src/audio/bank.json' with { type: 'json' };
import score from '../src/audio/score.json' with { type: 'json' };

type Sound = { file: string };
interface Media {
  voices: Record<string, unknown>;
  packs: Record<string, Sound>;
  tracks: Record<string, { base: Sound; drums?: Sound }>;
  props: readonly string[];
}

function manifests(root: string): Media {
  const dir = join(root, '../src/world/props/packs');
  const props = readdirSync(dir).filter(name => name.endsWith('.json'))
    .map(name => JSON.parse(readFileSync(join(dir, name), 'utf8')).pack);
  return { voices: voiced, packs: bank.packs, tracks: score.tracks, props };
}

export function checkFiles(root: string, files: Media = manifests(root)): void {
  const paths = files.props.map(name => `packs/${name}.pack`);
  for (const line of Object.keys(files.voices)) paths.push(`${VOICE_SET.dir}/${line}.mp3`);
  for (const pack of Object.values(files.packs)) paths.push(`audio/${pack.file}`);
  for (const track of Object.values(files.tracks)) {
    paths.push(`audio/${track.base.file}`);
    if (track.drums) paths.push(`audio/${track.drums.file}`);
  }
  const missing = paths.filter(path => {
    const stat = statSync(join(root, path), { throwIfNoEntry: false });
    return !stat?.isFile() || !stat.size;
  });
  if (missing.length) throw new Error(`Missing or empty manifest files in ${root}\n${missing.join('\n')}`);
}
