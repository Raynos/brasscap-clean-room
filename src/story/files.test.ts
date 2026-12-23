import { expect, it } from 'vitest';
import { checkFiles } from '../../tools/check-files';

it('rejects a release naming missing voice, effects, score or prop files', () => {
  const check = () => checkFiles('no-such-public', {
    voices: { '01_01': 1 },
    packs: { train: { file: 'train.mp3' } },
    tracks: { ride: { base: { file: 'ride.mp3' }, drums: { file: 'beat.mp3' } } },
    props: ['street'],
  });
  expect(check).toThrow(/street\.pack.*01_01\.mp3.*train\.mp3.*ride\.mp3.*beat\.mp3/s);
});
