// The link to the game: whole addresses, or none.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shareTags } from '../../tools/share-tags';

const said = (site?: string) => Object.fromEntries(shareTags(site).map((t) => [t.attrs!.property ?? t.attrs!.name, t.attrs!.content]));

describe('a shared link', () => {
  it('has no picture and no address until the build is told where it lives', () => {
    expect(shareTags(undefined)).toEqual([]);
    expect(shareTags(' ')).toEqual([]);
    const page = readFileSync(join(import.meta.dirname, '../../index.html'), 'utf8');
    expect(page).not.toMatch(/og:image|og:url|twitter:card/);
  });

  it('gives both whole, also from a folder and without the last slash', () => {
    expect(said('https://example.com')).toMatchObject({ 'og:url': 'https://example.com/', 'og:image': 'https://example.com/share.jpg' });
    expect(said('https://example.com/play/mesa?x=1#y')).toMatchObject({ 'og:url': 'https://example.com/play/mesa/', 'og:image': 'https://example.com/play/mesa/share.jpg' });
  });

  it('stops the build at an address that is not one', () => {
    for (const bad of ['example.com', '/play', 'ftp://example.com']) expect(() => shareTags(bad), bad).toThrow(/VITE_SITE_URL/);
  });
});
