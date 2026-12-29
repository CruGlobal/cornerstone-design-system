/**
 * The absolute documentation links `verify-skills.js` checks: which built files carry them, and which ones name no
 * page.
 *
 * A link is resolved against the docs source rather than fetched, so the check stays offline. A route is a page
 * when the content collection holds `<route>.md` or `<route>/index.md`, or an asset when `public/` holds that
 * file. A redirect source in `astro.config.mjs` does not count: a skill should link the page itself.
 */

import fs from 'fs';
import path from 'path';
import { DOCS_URL } from '@cruglobal/cornerstone-build-tools/site-url.js';
import { docsDir } from '@cruglobal/cornerstone-build-tools/workspace.js';
import { globbySync } from 'globby';

const PAGE_EXTENSIONS = ['.md', '.mdx', '/index.md', '/index.mdx'];
const DOCS_ADDRESS = DOCS_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The address has to end there: a longer name, such as another site's, is not this one.
const ADDRESS_END = '(?=[/?#\\s)<>\\]}|\\\\`"\'*_!,;:]|\\.(?:\\s|$)|$)';
/**
 * A docs URL in one of three places. A Markdown target runs to its `)` and a quoted URL to its quote, so whatever is
 * inside belongs to the address. A bare URL in prose ends where the markup or the sentence around it does.
 */
const docsUrlRegex = new RegExp(
  [
    `(?<=\\]\\()(?<target>${DOCS_ADDRESS}${ADDRESS_END}[^\\s)]*)`,
    `(?<=")(?<quoted>${DOCS_ADDRESS}${ADDRESS_END}[^\\s"]*)`,
    `(?<bare>${DOCS_ADDRESS}${ADDRESS_END}[^\\s)<>\\]}|\\\\\`"']*)`,
  ].join('|'),
  'g',
);
const filesByRoot = new Map();

/** Every file the build generates for agents under `buildDir`: the skills' Markdown, and `llms.txt`. */
export function builtAgentFiles(buildDir) {
  return globbySync(['skills/**/*.md', 'llms.txt'], { cwd: buildDir, absolute: true }).sort();
}

/**
 * The docs site's files, by their exact names. Asking the disk about one name at a time would accept the wrong case
 * on macOS. `public/dist/` is left out because it is a git-ignored copy of this package, absent in CI.
 */
function docsFiles(root) {
  if (!filesByRoot.has(root)) {
    filesByRoot.set(root, {
      // Astro serves a page at its lowercased name.
      pages: new Set(
        globbySync('**/*.{md,mdx}', { cwd: path.join(root, 'src', 'content', 'docs') }).map((name) =>
          name.toLowerCase(),
        ),
      ),
      assets: new Set(globbySync(['**/*', '!dist/**'], { cwd: path.join(root, 'public'), dot: true })),
    });
  }
  return filesByRoot.get(root);
}

/** Reads every absolute docs link in `text`: how many there are, and each one that names no page or asset. */
export function checkDocsLinks(text, root = docsDir()) {
  const { pages, assets } = docsFiles(root);
  const broken = [];
  let checked = 0;

  text.split('\n').forEach((line, index) => {
    for (const { 0: url, groups } of line.matchAll(docsUrlRegex)) {
      checked += 1;
      const address = url.slice(DOCS_URL.length).split(/[?#]/)[0];
      const route = (groups.bare ? address.replace(/[.,;:*_!]+$/, '') : address).replace(/^\/+|\/+$/g, '');
      if (!assets.has(route) && !PAGE_EXTENSIONS.some((ext) => pages.has((route || 'index') + ext))) {
        broken.push({ line: index + 1, url });
      }
    }
  });

  return { checked, broken };
}

/** `checkDocsLinks` over `files`, with the file on each broken link. */
export function checkDocsLinksIn(files, root = docsDir()) {
  let checked = 0;
  const broken = files.flatMap((file) => {
    const result = checkDocsLinks(fs.readFileSync(file, 'utf-8'), root);
    checked += result.checked;
    return result.broken.map((link) => ({ file, ...link }));
  });

  return { checked, broken };
}
