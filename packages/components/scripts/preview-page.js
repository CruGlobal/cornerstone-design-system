/**
 * Builds one HTML file a reviewer can open and use, from this checkout's build of the library.
 *
 *   npm run build
 *   node scripts/preview-page.js <body.html> <out.html> --title "Dialog focus fix"
 *
 * `body.html` holds only what goes in the page: headings, what to try, and the markup to try it on, with a
 * `<script type="module">` if the example needs one. Everything it uses is put inside the file: the components it
 * names, both brand themes, its icons, and any local image it points at. The result loads nothing, so it works as a
 * private artifact, where the page may not fetch, and from disk. A bar at the bottom switches brand, colour scheme and
 * width.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import esbuild from 'esbuild';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const bundled = join(root, 'dist/bundled');

const IMAGES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

/** The components a page names, in markup or in a script that makes one. */
export const componentsIn = (html) =>
  [...new Set([...html.matchAll(/(?:<|createElement\(\s*['"])cs-([a-z-]+)/g)].map(([, name]) => name))].sort();

/** The Material Symbols a page names. Icons from another library, and names a script works out, are not seen. */
export const iconsIn = (html) =>
  [
    ...new Set(
      [
        ...html.matchAll(/<cs-icon\b(?![^>]*\slibrary=)[^>]*?\sname="([a-z0-9_]+)"/g),
        ...html.matchAll(/\bicon(?:: *|=)['"]([a-z0-9_]+)['"]/g),
      ].map(([, name]) => name),
    ),
  ].sort();

/** The file with its local images inside it. Paths are from `dir`. */
export async function inlineImages(html, dir) {
  const sources = [...new Set([...html.matchAll(/<img\b[^>]*?\ssrc="([^":]+)"/g)].map(([, src]) => src))];
  let result = html;
  for (const src of sources) {
    const type = IMAGES[extname(src).toLowerCase()];
    if (!type) {
      throw new Error(`${src} is not a PNG, JPEG, SVG or WebP image.`);
    }
    const data = await readFile(resolve(dir, src), 'base64');
    result = result.replaceAll(`src="${src}"`, `src="data:${type};base64,${data}"`);
  }
  return result;
}

/** Each icon's SVG, from the same release and address `cs-icon` uses. */
async function loadIcons(names) {
  const source = await readFile(join(root, 'src/components/icon/library.default.ts'), 'utf8');
  const version = /MS_VERSION = '([^']+)'/.exec(source)[1];
  const icons = {};
  for (const name of names) {
    const url = `https://cdn.jsdelivr.net/npm/@material-symbols/svg-400@${version}/sharp/${name}.svg`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Material Symbols has no icon named \`${name}\` (${response.status}).`);
    }
    icons[name] = await response.text();
  }
  return icons;
}

async function bundle(options) {
  const { outputFiles } = await esbuild.build({
    bundle: true,
    minify: true,
    write: false,
    logLevel: 'error',
    ...options,
  });
  return outputFiles[0].text;
}

const bundleCss = (path) => bundle({ entryPoints: [join(bundled, 'styles', path)] });

const PAGE_CSS = `
  body { margin: 0; }
  .preview-body { box-sizing: border-box; max-width: 100%; margin-inline: auto; padding: 24px 16px 120px; }
  .preview-body > * + :is(h2, h3) { margin-block-start: 48px; }
  .preview-body > :is(h2, h3, p) + * { margin-block-start: 16px; }
  .preview-body img { max-width: 100%; height: auto; }`;

/** In a shadow root, so the library's own form styles do not reach it. At the bottom, clear of toasts. */
const TOOLBAR = `
  <style>
    :host { position: fixed; inset: auto 0 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px 20px;
      align-items: center; padding: 10px 16px; background: #1b1b1b; color: #fff; font: 14px/1.4 system-ui, sans-serif; }
    strong { margin-inline-end: auto; }
    label { display: flex; gap: 6px; align-items: center; }
    select { min-height: 32px; border: 1px solid #777; border-radius: 4px; background: #333; color: #fff; font: inherit; }
  </style>
  <strong>Preview</strong>
  <label>Brand <select id="brand"><option value="cru">Cru</option><option value="fl">FamilyLife</option></select></label>
  <label>Scheme <select id="scheme"><option value="light">Light</option><option value="dark">Dark</option></select></label>
  <label>Width <input id="width" type="range" min="320" max="1240" value="1240" step="20"></label>`;

/** Before the components load: an artifact may not fetch, and `cs-icon` fetches even a `data:` address. */
const setup = (icons) => `
  const realFetch = window.fetch;
  window.fetch = (url, ...rest) => {
    const [, body] = /^data:image\\/svg\\+xml,(.*)$/s.exec(String(url)) ?? [];
    return body === undefined ? realFetch(url, ...rest)
      : Promise.resolve(new Response(decodeURIComponent(body), { headers: { 'Content-Type': 'image/svg+xml' } }));
  };
  window.previewIcons = ${JSON.stringify(icons).replaceAll('<', '\\u003c')};`;

const TOOLBAR_JS = `
  const page = document.documentElement;
  const body = document.querySelector('.preview-body');
  const toolbar = document.querySelector('.preview-bar').shadowRoot;
  const [brand, scheme, width] = ['brand', 'scheme', 'width'].map(id => toolbar.getElementById(id));
  const show = () => {
    document.getElementById('preview-fl').media = brand.value === 'fl' ? 'all' : 'not all';
    page.classList.toggle('cs-dark', scheme.value === 'dark');
    page.classList.toggle('cs-light', scheme.value !== 'dark');
    body.style.width = width.value === width.max ? '' : width.value + 'px';
  };
  for (const control of [brand, scheme, width]) control.addEventListener('input', show);
  show();`;

/** The whole page. `body` is the contents of the reviewer's file, and `dir` is where its images are. */
export async function buildPreview({ body, dir, title }) {
  const components = componentsIn(body);
  const imports = [...new Set([...components, 'icon'])].map(
    (name) => `import ${JSON.stringify(join(bundled, `components/${name}/${name}.js`))};`,
  );
  const [cornerstone, familyLife, icons, content, script] = await Promise.all([
    bundleCss('cornerstone.css'),
    bundleCss('themes/fl.css'),
    loadIcons(iconsIn(body)),
    inlineImages(body, dir),
    bundle({
      stdin: {
        contents: `
          import { registerIconLibrary } from ${JSON.stringify(join(bundled, 'components/icon/library.js'))};
          registerIconLibrary('default', {
            resolver: name => 'data:image/svg+xml,' + encodeURIComponent(window.previewIcons[name] ?? ''),
            mutator: svg => svg.setAttribute('fill', 'currentColor'),
          });
          ${imports.join('\n')}`,
        resolveDir: root,
      },
      format: 'esm',
    }),
  ]);
  const inScript = (text) => text.replaceAll('</script', '<\\/script');
  const name = escapeHtml(title);
  return `<!DOCTYPE html>
<html lang="en" class="cs-light">
<head>
<meta charset="utf-8">
<title>${name}</title>
<meta name="claude:search" content="A preview of a change to the Cornerstone design system: ${name}. Try it in both brands, light and dark, at any width.">
<meta name="viewport" content="width=device-width">
<style>${cornerstone}</style>
<style id="preview-fl" media="not all">${familyLife}</style>
<style>${PAGE_CSS}</style>
<script>${inScript(setup(icons))}</script>
</head>
<body>
<main class="preview-body">
${content}
</main>
<div class="preview-bar"><template shadowrootmode="open">${TOOLBAR}</template></div>
<script type="module">${inScript(script)}</script>
<script>{${TOOLBAR_JS}
}</script>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { title: { type: 'string' } } });
  const [input, output] = positionals;
  if (!input || !output) {
    console.error('Usage: node scripts/preview-page.js <body.html> <out.html> --title "What changed"');
    process.exit(2);
  }
  const page = await buildPreview({
    body: await readFile(input, 'utf8'),
    dir: dirname(resolve(input)),
    title: values.title ?? basename(input, '.html'),
  });
  await writeFile(output, page);
  console.log(`${resolve(output)} (${Math.round(Buffer.byteLength(page) / 1024)} KB)`);
}
