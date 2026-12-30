/**
 * Checks that every built reference page actually rendered its reference.
 *
 * The port is page by page over 70 pages, and almost everything on a page is generated: the header,
 * the API sections, the live examples. A plugin that stops matching does not fail the build — it
 * quietly emits a page that looks complete and is missing its API table, or renders a demo as a plain
 * code block. Nothing in the repo's `verify` can see that, because the gate reads source rather than
 * output.
 *
 * So this reads the built HTML and asserts, per page, the things a reference page must have: the
 * component header, one live example per authored `{.example}` fence, and — the part that matters —
 * every API section the manifest says the component has, each with exactly as many table rows as the
 * manifest supplies. It compares against the CEM and the source markdown rather than a stored
 * baseline, so it stays true as pages are edited.
 *
 * Counting rows is not belt-and-braces. An earlier version checked only that `<h2 id="api">` existed
 * and passed every page while `cs-input` silently shipped 7 fewer properties than it has: a CEM type
 * union wrapped across lines, the newline ended the markdown table early, and the remaining rows
 * rendered as plaintext. A marker-based check cannot see that. A row count can.
 *
 * Run after `npm run build`. Exits non-zero on the first page that fails, listing every failure.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, headingCategory } from '@cruglobal/cornerstone-build-tools/changelog-categories.js';
import { getApiSections, getComponent, loadComponents } from '@cruglobal/cornerstone-build-tools/component-api.js';
import { componentsDir, repoDir } from '@cruglobal/cornerstone-build-tools/workspace.js';
import { brandBlocks, brands as siteBrands } from '../src/brands.js';
import { brandTheme, brandViews } from '../src/plugins/remark-theming.js';
import { themeStylesheets, themes, tints } from '../src/themer.js';
import { withoutCode } from './displayed-source.js';

const siteDir = dirname(dirname(fileURLToPath(import.meta.url)));
const contentDir = join(siteDir, 'src', 'content', 'docs', 'components');
const builtDir = join(siteDir, 'dist', 'components');
const distDir = join(siteDir, 'dist');

/** Counts the authored live examples in a page's markdown. */
const countFences = (markdown) => (markdown.match(/^```html \{[^}]*\.example[^}]*\}/gm) ?? []).length;

const isDraft = (markdown) => /^draft:\s*true\s*$/m.test(markdown.split('---')[1] ?? '');

/** Counts the body rows of the first table following a section heading. */
function countRowsAfter(html, id) {
  const start = html.indexOf(`id="${id}"`);
  const body = html.slice(start, start === -1 ? 0 : undefined);
  const table = body.slice(body.indexOf('<tbody>'), body.indexOf('</tbody>'));

  // Rows in the CSS Parts table carry data-part-name, so the opening tag is not always bare.
  return start === -1 ? -1 : (table.match(/<tr[\s>]/g) ?? []).length;
}

/** Every Font Awesome Pro icon name the showcase used before the port, so none can come back. */
const PRO_ICONS = [
  'book-sparkles',
  'chevrons-up',
  'coin-vertical',
  'egg-fried',
  'moon-stars',
  'robot-astromech',
  'space-station-moon',
  'starfighter-twin-ion-engine',
  'sword-laser',
  'user-bounty-hunter',
];

/**
 * Checks the versions the SSR page tells readers to install, which nothing else would catch going stale.
 *
 * Each install command has to name the range the component library's `package.json` declares. The `@types/node`
 * limit has to match the one in the installed `@lit-labs/ssr`, and goes from the page once that package drops it.
 */
function checkSsrVersions(failures) {
  const page = readFileSync(join(siteDir, 'src', 'content', 'docs', 'ssr.md'), 'utf8');
  const readManifest = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const library = readManifest(componentsDir());
  const ranges = { ...library.dependencies, ...library.peerDependencies };
  const commands = (page.match(/^npm install .+$/gm) ?? []).join(' ');

  for (const name of ['@lit-labs/ssr', '@lit-labs/ssr-client']) {
    const installs = commands.split(/\s+/).filter((word) => /^"?(@[\w-]+\/[\w-]+)/.exec(word)?.[1] === name);
    const expected = `"${name}@${ranges[name]}"`;

    if (installs.length === 0) {
      failures.push(`ssr: no install command names ${name}`);
    }

    for (const install of installs.filter((word) => word !== expected)) {
      failures.push(`ssr: an install command has ${install}, and the library's package.json makes it ${expected}`);
    }
  }

  const ssr = readManifest(join(repoDir(), 'node_modules', '@lit-labs', 'ssr'));
  const limit = ssr.peerDependencies?.['@types/node']?.match(/<(\d+)/)?.[1];
  const printed = page.match(/`@lit-labs\/ssr` only accepts versions below (\d+)/)?.[1];

  if (printed !== limit) {
    failures.push(
      `ssr: the page's @types/node limit is ${printed ?? 'missing'}, and @lit-labs/ssr ${ssr.version} has ${limit ?? 'none'}`,
    );
  }
}

/** How many times `pattern` matches, for a pattern with the global flag. */
const count = (html, pattern) => (html.match(pattern) ?? []).length;

/**
 * Checks the two theming pages and the showcase they preview.
 *
 * All three are generated from `docs/_data/themer.js`, so the thing worth asserting is that each list came
 * out the length the data says: a palette that stops appearing in the picker, or a swatch grid that renders
 * nine hues instead of ten, is exactly the kind of silent shortfall the reference-page row counts catch.
 *
 * The showcase also gets checked for Pro icon names. This fork resolves icons from Font Awesome's free CDN,
 * where a Pro name is a 403 and renders as nothing — a page of invisible icons that still builds clean.
 */
/**
 * The components browse page: one card per published reference page, plus the hero and the toolbar.
 *
 * Every part of it is generated by `remarkComponentBrowser`, so it fails the same way the reference
 * pages do — the plugin stops matching, the page still builds, and it ships as an empty content panel.
 * Counting cards against the directory is what notices.
 *
 * The count is derived rather than stored: every non-draft `.md` beside `index.md` should appear exactly
 * once. The controls are checked too, because the grid is only browsable if they render — and the `<h1>`
 * because this page supplies its own, `PageTitle.astro` having stepped aside for it, so a regression
 * there leaves the page with no title at all rather than with two.
 */
function checkBrowsePage(failures) {
  const built = join(builtDir, 'index.html');

  if (!existsSync(built)) {
    failures.push('components browse page: no page was built');
    return 0;
  }

  const expected = readdirSync(contentDir)
    .filter((name) => name.endsWith('.md') && name !== 'index.md')
    .filter((name) => !isDraft(readFileSync(join(contentDir, name), 'utf-8'))).length;

  const html = readFileSync(built, 'utf-8');
  const cards = (html.match(/class="component-card-link/g) ?? []).length;
  const titles = (html.match(/<h1[\s>]/g) ?? []).length;

  if (cards !== expected) {
    failures.push(`components browse page: ${expected} published component pages, ${cards} cards on the page`);
  }

  if (titles !== 1) {
    failures.push(`components browse page: ${titles} <h1> elements, expected exactly 1`);
  }

  if (!html.includes('id="_top"')) {
    failures.push('components browse page: no id="_top", so the skip link has nowhere to land');
  }

  for (const [what, marker] of [
    ['grid', 'component-browser-grid'],
    ['hero', 'component-browser-hero'],
    ['search field', 'component-browser-search'],
    ['category filter', 'component-browser-category'],
    ['sort control', 'component-browser-sort'],
  ]) {
    if (!html.includes(marker)) {
      failures.push(`components browse page: no ${what} rendered`);
    }
  }

  // Each card's status and version come from the manifest, so a manifest read that silently returns
  // nothing shows up as badges missing rather than as a broken page.
  const since = (html.match(/Since \d/g) ?? []).length;

  if (since !== expected) {
    failures.push(`components browse page: ${expected} cards, ${since} "Since" badges`);
  }

  return 1;
}

function checkTheming(failures) {
  // The pages that show a palette carry a version per brand, and the site shows the one picked in its header menu,
  // so every count is summed over the brands and comes from each palette's own stylesheet: nineteen hues for Cru
  // and ten for FamilyLife, eleven tints each, one key step per hue.
  const hues = brandViews.reduce((sum, view) => sum + view.palette.hues.length, 0);
  const roles = brandViews.find((view) => view.isDefault).variants;
  const blocksOf = (slug) => new RegExp(`data-brand-only="${slug}"`, 'g');
  const themeName = (theme) => theme.filename.replace(/\.css$/, '');

  // The themes previewed, one entry per `::theme-preview` in the page's source, so a preview added there is
  // expected here. A bare directive previews the brand theme.
  const previewed = [
    ...readFileSync(join(siteDir, 'src', 'content', 'docs', 'themes.md'), 'utf-8').matchAll(
      /^::theme-preview(?:\{theme="([a-z-]+)"\})?[ \t]*$/gm,
    ),
  ].map((match) => match[1] ?? themeName(brandTheme));

  // Every stylesheet a showcase frame may ask for, which the showcase lists in its script.
  const showcaseStylesheets = [...new Set(themes.flatMap((theme) => Object.values(themeStylesheets(theme))))];

  // themer.js names each file by hand, so each has to be one the library has. A wrong name builds clean and
  // leaves the frame on Cru's theme.
  for (const file of showcaseStylesheets) {
    if (!existsSync(join(componentsDir(), 'src', 'styles', file))) {
      failures.push(`themer.js names styles/${file}, which the library does not have`);
    }
  }

  // The variant matrix is built once, from role tokens, which holds only while every brand has the same roles.
  const roleSet = (view) => view.variants.map((variant) => `${variant.name}:${variant.attention}`).join(' ');

  for (const view of brandViews) {
    if (roleSet(view) !== roleSet(brandViews[0])) {
      failures.push(
        `tokens/color: ${view.name}'s roles differ from ${brandViews[0].name}'s, so one matrix cannot serve both`,
      );
    }
  }

  // The header menu offers every brand, and the pre-paint table lists each with stylesheets the site serves.
  const anyPage = readFileSync(join(distDir, 'color-palettes', 'index.html'), 'utf-8');
  const table = /<script type="application\/json" id="docs-brands">([^<]*)<\/script>/.exec(anyPage);
  const listed = table ? JSON.parse(table[1]) : null;

  if (!listed) {
    failures.push('header: no brand table (#docs-brands) in the page head, so no pick can apply before first paint');
  }

  for (const brand of siteBrands) {
    if (!new RegExp(`<cs-dropdown-item[^>]*value="${brand.slug}"[^>]*data-brand-choice`).test(anyPage)) {
      failures.push(`header: the menu offers no ${brand.name} item`);
    }

    const sheets = listed?.stylesheets[brand.slug];

    if (!sheets || (brand.isDefault ? sheets.length !== 0 : sheets.length === 0)) {
      failures.push(`header: the brand table lists ${JSON.stringify(sheets)} for ${brand.name}`);
    }

    for (const href of sheets ?? []) {
      if (!existsSync(join(distDir, href.replace(/^\/[^/]+(?=\/dist\/)/, '')))) {
        failures.push(`header: ${brand.name}'s stylesheet ${href} is not in the built site`);
      }
    }
  }

  const pages = [
    {
      label: 'color-palettes',
      path: join(distDir, 'color-palettes', 'index.html'),
      checks: [
        ['swatches', /class="palette-swatch-button"/g, hues * tints.length],
        ['hue scales', /class="palette-swatches/g, hues],
        // Exactly one key step marked per scale. The marker is emphasis on the tint label, so a scale with
        // none — or two — means the key map stopped matching the tints.
        ['marked key steps', /cs-text-center cs-font-weight-bold/g, hues],
        // None in the body. One was, and it would load after the picked brand's stylesheets and put its own
        // palette's values back over theirs.
        ['palette stylesheets', /<link rel="stylesheet" href="[^"]*\/dist\/styles\/color\/palettes\//g, 0],
        // Tabs for the default brand's palette only: another brand's palette comes with its theme, so its version
        // points at the theming page. No picker on the page; the header menu is the one.
        ['install tab groups', /<cs-tab panel="npm">/g, 1],
        ['pickers', /data-theming-picker/g, 0],
        // Each brand's grid and install instructions.
        ...brandViews.map((view) => [`${view.slug} blocks`, blocksOf(view.slug), 2]),
      ],
    },
    {
      label: 'themes',
      path: join(distDir, 'themes', 'index.html'),
      checks: [
        // Two frames per preview, both on the preview's theme. The frames are the same showcase under two colour
        // schemes, so both must name the theme in their query string or the preview shows the showcase's default.
        ['preview frames', /<cs-zoomable-frame/g, previewed.length * 2],
        ...[...new Set(previewed)].map((name) => [
          `frames on the ${name} theme`,
          new RegExp(`showcase\\?theme=${name}&`, 'g'),
          previewed.filter((each) => each === name).length * 2,
        ]),
        ['install tab groups', /<cs-tab panel="npm">/g, 1],
        ['pickers', /data-theming-picker/g, 0],
      ],
    },
    {
      label: 'tokens/color',
      path: join(distDir, 'tokens', 'color', 'index.html'),
      checks: [
        // The three generated tables. Each was a Nunjucks loop over a hard-coded list, which is what kept this
        // page a draft — and the lists were upstream's, so they named hues and variants this fork does not have.
        ['core colour rows', /<code>--cs-color-[a-z-]+-key<\/code>/g, hues],
        // Matched on the variant names, because the hue table has an on-colour column too. One table per brand.
        [
          'variant rows',
          new RegExp(`<code>--cs-color-(?:${roles.map((variant) => variant.name).join('|')})-on</code>`, 'g'),
          roles.length * brandViews.length,
        ],
        // One matrix: its cells are role tokens, which follow whichever brand is loaded.
        ['matrix rows', /id="token-color-/g, 9],
        // Two kinds of swatch grid: each brand palette's hues, and the role scales, which are shared.
        ['hue scales', /class="palette-swatches/g, hues + roles.length],
        // Per brand: the palette grid, the core-colour and variant-colour tables, and one swatch per role in the
        // hand-written variant table.
        ...brandViews.map((view) => [`${view.slug} blocks`, blocksOf(view.slug), 3 + roles.length]),
      ],
    },
    {
      label: 'theming-overview',
      path: join(distDir, 'theming-overview', 'index.html'),
      checks: [
        ['palette stylesheets', /<link rel="stylesheet" href="[^"]*\/dist\/styles\/color\/palettes\//g, 0],
        ...brandViews.map((view) => [`${view.slug} blocks`, blocksOf(view.slug), 1]),
      ],
    },
    {
      label: 'examples/themes/showcase',
      path: join(distDir, 'examples', 'themes', 'showcase', 'index.html'),
      checks: [
        // A frame holds one theme, the one its query string names. A theme or palette linked in the markup
        // would sit under every frame, and the last one loaded would win, as it did before.
        ['theme stylesheets linked in the markup', /<link[^>]*\/dist\/styles\/themes\//g, 0],
        ['palette stylesheets linked in the markup', /<link[^>]*\/dist\/styles\/color\/palettes\//g, 0],
        // And each stylesheet a theme in themer.js is made of is one a frame may ask for.
        ...showcaseStylesheets.map((file) => [
          `${file} listed for the frames`,
          new RegExp(`/dist/styles/${file.replace(/\./g, '\\.')}"`, 'g'),
          1,
        ]),
      ],
    },
  ];

  let checked = 0;

  for (const page of pages) {
    if (!existsSync(page.path)) {
      failures.push(`${page.label}: no page was built`);
      continue;
    }

    checked += 1;
    const html = readFileSync(page.path, 'utf-8');

    for (const [what, pattern, expected] of page.checks) {
      const found = count(html, pattern);

      if (found !== expected) {
        failures.push(`${page.label}: ${expected} ${what} expected, ${found} on the page`);
      }
    }

    // A block marked for a brand the site does not offer is hidden for every reader, whatever they pick.
    const strays = brandBlocks(html)
      .blocks.map((block) => block.slug)
      .filter((slug) => !siteBrands.some((brand) => brand.slug === slug));

    if (strays.length) {
      failures.push(`${page.label}: blocks marked for brands the menu does not offer: ${[...new Set(strays)]}`);
    }

    // A palette whose stylesheet defines no `.cs-palette-*` class cannot be selected with one. Naming it
    // anyway is the bug that had this page showing a mix of Cru's hues and the default palette's.
    if (page.label === 'color-palettes') {
      for (const { palette } of brandViews) {
        if (!palette.scoped && html.includes(`cs-palette-${palette.slug}`)) {
          failures.push(`${page.label}: ${palette.name} is not class-scoped, but the page uses a class for it`);
        }

        const missing = palette.hues.filter((hue) => !palette.keys[hue]);

        if (missing.length) {
          failures.push(`${page.label}: ${palette.name} declares no key step for ${missing.join(', ')}`);
        }

        // Every swatch names its own value in the tooltip, which is also its accessible name.
        const valued = palette.hues.filter((hue) => tints.every((tint) => palette.values[`${hue}-${tint}`]));

        if (valued.length !== palette.hues.length) {
          failures.push(
            `${page.label}: ${palette.name} has ${palette.hues.length - valued.length} scales with steps that ` +
              'have no value read from the stylesheet',
          );
        }
      }
    }

    const pro = PRO_ICONS.filter((icon) => html.includes(`name="${icon}"`));

    if (pro.length) {
      failures.push(`${page.label}: Font Awesome Pro icon names, which this fork cannot resolve: ${pro.join(', ')}`);
    }
  }

  return checked;
}

/**
 * The variant table on the Color tokens page, checked against the generated variant stylesheets.
 *
 * The table is written by hand because the agent skill ships this page as markdown and drops every `::`
 * directive, so a generated table would never reach the skill. Written by hand, it listed only Cru's
 * defaults after FamilyLife's theme shipped. So each brand's default hue per role is read from the comment
 * `tools/palette.mjs` writes into `color/variants/<brand>.css`, and every brand has to match one column of
 * the table, role for role. Columns are matched by content rather than by heading, because a brand's
 * display name exists nowhere in source.
 */
function checkVariantDefaults(failures) {
  const variantDir = join(componentsDir(), 'src', 'styles', 'color', 'variants');
  const brands = readdirSync(variantDir)
    .filter((name) => name.endsWith('.css'))
    .map((name) => ({
      name,
      defaults: Object.fromEntries(
        [...readFileSync(join(variantDir, name), 'utf-8').matchAll(/\/\* ([a-z]+) — defaults to ([a-z-]+) \*\//g)].map(
          (match) => [match[1], match[2]],
        ),
      ),
    }))
    // The reference theme's role files carry no such comment; only generated brands do.
    .filter((brand) => Object.keys(brand.defaults).length > 0);

  const lines = readFileSync(join(siteDir, 'src', 'content', 'docs', 'tokens', 'color.md'), 'utf-8').split('\n');
  const start = lines.findIndex((line) => line.startsWith('| Variant | Use |'));

  if (start === -1) {
    failures.push('tokens/color: no table headed `| Variant | Use |`, so no variant defaults were checked');
    return;
  }

  const cells = (line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
  const rows = [];

  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) {
      break;
    }

    rows.push(cells(line));
  }

  // Each column after Use, as role → hue. A cell leads with a swatch, so the markup is stripped first.
  const columns = cells(lines[start])
    .slice(2)
    .map((heading, offset) => ({
      heading,
      cells: rows.map((row) => row[offset + 2] ?? ''),
      defaults: Object.fromEntries(
        rows.map((row) => [row[0].toLowerCase(), (row[offset + 2] ?? '').replace(/<[^>]*>/g, '').trim()]),
      ),
    }));

  const same = (a, b) =>
    Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([role, hue]) => b[role] === hue);

  for (const brand of brands) {
    const column = columns.find((candidate) => same(candidate.defaults, brand.defaults));

    if (!column) {
      failures.push(
        `tokens/color: no column of the variant table matches the defaults in color/variants/${brand.name}`,
      );
      continue;
    }

    // Each cell's swatch shows only while its brand is loaded, and names the hue the cell does. A swatch on the
    // wrong brand, or on another hue, shows a colour the brand does not default to.
    const slug = brand.name.replace(/\.css$/, '');

    for (const cell of column.cells) {
      const hue = cell.replace(/<[^>]*>/g, '').trim();
      const swatch = /<cs-icon\b[^>]*>/.exec(cell)?.[0] ?? '';

      if (!swatch.includes(`data-brand-only="${slug}"`) || !swatch.includes(`var(--cs-color-${hue})`)) {
        failures.push(`tokens/color: the "${column.heading}" ${hue} swatch is not ${slug}'s own: ${swatch}`);
      }
    }
  }

  for (const column of columns) {
    if (!brands.some((brand) => same(column.defaults, brand.defaults))) {
      failures.push(`tokens/color: the "${column.heading}" column matches no generated variant stylesheet`);
    }
  }
}

/**
 * The roadmap page, which is generated from GitHub over the network.
 *
 * Checked differently from every other page here, and the difference is the point. `remarkRoadmap` will not
 * fail a build when GitHub cannot be reached — it renders a notice saying so instead, because taking down
 * 130 pages over one API call is worse than one page in a stated degraded state. If this check demanded
 * cards, the gate would fail on a bad minute at GitHub and the plugin's whole design would be undone one
 * step later.
 *
 * So what it asserts is that the plugin *ran*: `::roadmap` is gone from outside code, and the page carries one of
 * the three states the plugin can render. That catches the failure this script exists for — a plugin that stops
 * matching and ships a page with a hole in it — without coupling `npm run verify` to GitHub's uptime.
 *
 * The count and progress checks are a design constraint made enforceable. Open questions are tracked in
 * Flightdeck, which a public build cannot read, and GitHub's own numbers are wrong for them: a milestone whose
 * issues moved there has zero open, so a count would say "0 open questions" and a bar would show it as done.
 */
function checkRoadmap(failures) {
  const built = join(distDir, 'resources', 'roadmap', 'index.html');

  if (!existsSync(built)) {
    failures.push('resources/roadmap: no page was built');
    return 0;
  }

  const html = readFileSync(built, 'utf-8');

  if (withoutCode(html).includes('::roadmap')) {
    failures.push('resources/roadmap: the `::roadmap` directive is still on the page, so the plugin did not run');
  }

  const states = ['roadmap-release', 'roadmap-unavailable', 'roadmap-empty'].filter((state) => html.includes(state));

  if (!states.length) {
    failures.push(
      'resources/roadmap: no release card, no unavailable notice and no empty state — the block rendered nothing',
    );
  }

  const count = /\d+ open questions?\b/.exec(html);

  if (count) {
    failures.push(
      `resources/roadmap: "${count[0]}" is on the page. Open questions are tracked in Flightdeck, which the build ` +
        `cannot read, so any count here is wrong`,
    );
  }

  for (const bar of ['cs-progress-bar', 'cs-progress-ring']) {
    if (html.includes(`<${bar}`)) {
      failures.push(
        `resources/roadmap: a <${bar}> is on the page. GitHub's milestone counts are not progress: a release ` +
          `with no open issues would render as complete`,
      );
    }
  }

  return 1;
}

/**
 * The changelog page, whose released versions are generated from the library's `CHANGELOG.md`.
 *
 * `:::added` and its siblings once shipped as unlabelled `<div>`s through three releases before anyone looked,
 * and every generated release now renders through them, one block per `### <Category>` group the version step
 * wrote. So the counts come from the two sources: one block per `###` group in `CHANGELOG.md` and per authored
 * block on the page, a screen-reader label on every category block, and an anchor for every release.
 */
function checkChangelog(failures) {
  const built = join(distDir, 'resources', 'changelog', 'index.html');

  if (!existsSync(built)) {
    failures.push('resources/changelog: no page was built');
    return 0;
  }

  const html = readFileSync(built, 'utf-8');
  const generated = readFileSync(join(componentsDir(), 'CHANGELOG.md'), 'utf-8');
  const authored = readFileSync(join(siteDir, 'src', 'content', 'docs', 'resources', 'changelog.md'), 'utf-8');

  const generatedHeadings = (generated.match(/^### .*$/gm) ?? []).map((line) => line.slice(4));
  const authoredBlocks = (authored.match(/^:::[a-z-]+$/gm) ?? []).map((line) => line.slice(3));
  const categoryBlocks =
    generatedHeadings.filter((heading) => headingCategory(heading)).length +
    authoredBlocks.filter((name) => CATEGORIES[name]).length;

  const groups = count(html, /class="changelog-group"/g);
  const labelled = count(html, /class="changelog-group" data-change="[a-z]+"><p class="cs-visually-hidden">/g);

  if (groups !== generatedHeadings.length + authoredBlocks.length) {
    failures.push(
      `resources/changelog: ${generatedHeadings.length} groups in CHANGELOG.md and ${authoredBlocks.length} ` +
        `authored blocks, ${groups} groups on the page`,
    );
  }

  if (labelled !== categoryBlocks) {
    failures.push(`resources/changelog: ${categoryBlocks} category blocks expected, ${labelled} rendered with a label`);
  }

  for (const [, version] of generated.matchAll(/^## (\d+\.\d+\.\d+)\s*$/gm)) {
    if (!html.includes(`id="v${version.replace(/\./g, '-')}"`)) {
      failures.push(`resources/changelog: ${version} has no #v${version.replace(/\./g, '-')} anchor`);
    }
  }

  // Changeset prose names directives in code, and that prose is this page.
  if (withoutCode(html).includes(':::')) {
    failures.push('resources/changelog: a `:::` directive is on the page as text, so the plugin did not handle it');
  }

  return 1;
}

/**
 * No built page carries Starlight's aside markup.
 *
 * `stub-starlight-styles.js` removes Starlight's `asides.css`, so an aside reaches the reader unstyled.
 * `remark-markdown-features.js` renders `:::tip`, `:::note`, `:::caution` and `:::danger` as callouts instead,
 * and this holds it to that: two `:::note` blocks shipped unstyled before it existed (UIUX-267). It matches the
 * class on an element rather than the bare name, because Starlight's `print.css` names the selector too, and
 * that stylesheet inlined into a page would match on every page. Code is skipped, because inline code keeps its
 * quotes, so a page showing `class="starlight-aside"` would match too.
 */
function checkAsides(failures) {
  const pages = readdirSync(distDir, { encoding: 'utf8', recursive: true })
    .filter((file) => file.endsWith('.html'))
    .sort();

  if (pages.length === 0) {
    failures.push('no built pages were found, so none was checked for Starlight asides');
  }

  for (const page of pages) {
    const asides = count(withoutCode(readFileSync(join(distDir, page), 'utf-8')), /class="[^"]*\bstarlight-aside\b/g);

    if (asides > 0) {
      failures.push(
        `${page}: ${asides} Starlight aside(s), which this site does not style. ` +
          'remark-markdown-features.js should render `:::tip`, `:::note`, `:::caution` and `:::danger` as callouts.',
      );
    }
  }

  return pages.length;
}

function main() {
  if (!existsSync(builtDir)) {
    console.error(`No build found at ${builtDir}. Run \`npm run build\` first.`);
    process.exitCode = 1;
    return;
  }

  const components = loadComponents();
  const failures = [];
  let checked = 0;

  for (const file of readdirSync(contentDir)
    .filter((name) => name.endsWith('.md'))
    .sort()) {
    const name = basename(file, '.md');
    const markdown = readFileSync(join(contentDir, file), 'utf-8');

    // A draft is deliberately absent from a production build, so its absence is not a failure.
    if (isDraft(markdown)) {
      continue;
    }

    // The browse page is not a reference page — it has no tag, no API and no examples, and it builds
    // to `components/index.html` rather than `components/index/index.html`. It gets its own check
    // below, because it has exactly the failure mode this script exists to catch: if
    // `remarkPageIndex` stops matching, the page still builds and simply has no grid on it.
    if (name === 'index') {
      continue;
    }

    const builtPath = join(builtDir, name, 'index.html');

    if (!existsSync(builtPath)) {
      failures.push(`${name}: no page was built`);
      continue;
    }

    checked += 1;
    const html = readFileSync(builtPath, 'utf-8');
    const expected = countFences(markdown);
    // Matched on a class-list prefix rather than the exact string: an anatomy-only card carries an
    // extra class, and an exact match silently counted those cards as missing.
    const rendered = (html.match(/class="code-example[\s"]/g) ?? []).length;

    if (!html.includes('<div class="component-info')) {
      failures.push(`${name}: the component header is missing`);
    }

    if (!html.includes('<h2 id="api"')) {
      failures.push(`${name}: the API section is missing`);
    }

    if (!html.includes('id="importing"')) {
      failures.push(`${name}: the Importing section is missing`);
    }

    if (rendered !== expected) {
      failures.push(`${name}: ${expected} authored examples, ${rendered} rendered`);
    }

    for (const section of getApiSections(getComponent(components, `cs-${name}`))) {
      if (!html.includes(`id="${section.id}"`)) {
        failures.push(`${name}: the ${section.heading} section is missing`);
        continue;
      }

      if (section.type !== 'table') {
        continue;
      }

      const rows = countRowsAfter(html, section.id);

      if (rows !== section.rows.length) {
        failures.push(
          `${name}: ${section.heading} has ${section.rows.length} rows in the manifest, ${rows} on the page`,
        );
      }
    }
  }

  checked += checkBrowsePage(failures);
  checked += checkTheming(failures);
  checkVariantDefaults(failures);
  checked += checkRoadmap(failures);
  checked += checkChangelog(failures);
  checkSsrVersions(failures);
  const scannedForAsides = checkAsides(failures);

  for (const failure of failures) {
    console.error(`  ${failure}`);
  }

  console.log(
    `\n${checked} pages checked, ${scannedForAsides} scanned for Starlight asides, ${failures.length} problems.`,
  );

  if (failures.length) {
    process.exitCode = 1;
  }
}

main();
