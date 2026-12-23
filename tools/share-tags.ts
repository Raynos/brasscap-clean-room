// What a link to the game is shown with. Sites that show a link want whole
// addresses, and the build only knows its own when it is told: VITE_SITE_URL.
// Without it the picture and the address are left out, never made up.
import type { HtmlTagDescriptor, Plugin } from 'vite';

export function shareTags(site: string | undefined): HtmlTagDescriptor[] {
  if (!site?.trim()) return [];
  const home = URL.canParse(site.trim()) ? new URL(site.trim()) : null;
  if (!home || !/^https?:$/.test(home.protocol)) throw Error(`VITE_SITE_URL has to be a whole address, such as https://example.com/: it is "${site}"`);
  home.search = home.hash = '';
  if (!home.pathname.endsWith('/')) home.pathname += '/';
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' });
  return [
    meta({ property: 'og:url', content: home.href }),
    meta({ property: 'og:image', content: new URL('share.jpg', home).href }),
    meta({ property: 'og:image:width', content: '1200' }),
    meta({ property: 'og:image:height', content: '630' }),
    meta({ name: 'twitter:card', content: 'summary_large_image' }),
  ];
}

export function shareCard(): Plugin {
  let site: string | undefined;
  return {
    name: 'share-card',
    configResolved(config) { site = config.env.VITE_SITE_URL as string | undefined; },
    transformIndexHtml: () => shareTags(site),
  };
}
