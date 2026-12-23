import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { grainPixels } from './grain-pixels';

it('keeps all eight layers byte-identical to the original full search', () => {
  expect(createHash('sha256').update(grainPixels()).digest('hex')).toBe('f548c2f3b36c692d31fe28fd811a28c285382563de54948e5b93d4a897752874');
});
