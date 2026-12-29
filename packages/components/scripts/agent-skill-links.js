/**
 * Finds absolute documentation links that name no page, for `verify-skills.js`.
 *
 * A link is resolved against the docs source rather than fetched, so the check stays offline. A route is a page
 * when the content collection holds `<route>.md` or `<route>/index.md`, or an asset when `public/` holds that
 * file. A redirect source in `astro.config.mjs` does not count: a skill should link the page itself.
 */

import fs from 'fs';
import path from 'path';
import { DOCS_URL } from '@cruglobal/cornerstone-build-tools/site-url.js';
import { docsDir } from '@cruglobal/cornerstone-build-tools/workspace.js';

const PAGE_EXTENSIONS = ['.md', '.mdx', '/index.md', '/index.mdx'];
const docsUrlRegex = new RegExp(`${DOCS_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\s)>\`"']*`, 'g');

/** Reads every absolute docs link in `text`: how many there are, and each one that names no page or asset. */
export function checkDocsLinks(text, root = docsDir()) {
  const contentDir = path.join(root, 'src', 'content', 'docs');
  const publicDir = path.join(root, 'public');
  const broken = [];
  let checked = 0;

  text.split('\n').forEach((line, index) => {
    for (const [url] of line.matchAll(docsUrlRegex)) {
      checked += 1;
      const route = url
        .slice(DOCS_URL.length)
        .split('#')[0]
        .replace(/[.,;:]+$/, '')
        .replace(/^\/+|\/+$/g, '');
      const isPage = PAGE_EXTENSIONS.some((ext) => fs.existsSync(path.join(contentDir, (route || 'index') + ext)));
      if (!isPage && !fs.statSync(path.join(publicDir, route), { throwIfNoEntry: false })?.isFile()) {
        broken.push({ line: index + 1, url });
      }
    }
  });

  return { checked, broken };
}
