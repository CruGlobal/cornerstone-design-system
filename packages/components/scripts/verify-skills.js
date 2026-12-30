/**
 * Verifies skill content stays in sync with the library.
 *
 * Catches the regression we hit when shipping `choosing-components.md`: silent drift between the
 * hand-authored decision tree and the actual component catalog (tags that don't exist, etc.). Also
 * checks relative markdown links inside the skill files resolve.
 *
 * Run: `node scripts/verify-skills.js`. Exits non-zero on any failure so it can be wired into CI.
 *
 * Checks:
 *  1. Every `<cs-*>` tag in `agent-skill/**.md`, `design-skill/**.md`, the built skills and `llms.txt` exists
 *     as a component under `src/components/<name>/`.
 *  2. Every attribute cited alongside those tags in the sources exists on that component per the CEM, and a
 *     value from a closed set is one of its values.
 *  3. Every relative markdown link in `agent-skill/**.md`, `design-skill/**.md` and the built skill
 *     resolves to a file that exists, and every absolute docs link in those and in the built `llms.txt` names a
 *     page the site builds.
 *  4. No file asserts a claim known to be false: a domain Cru does not own, a Pro product that does not
 *     exist, a mangled third-party host, or a component count that is wrong.
 *  5. The build wrote the agent files whole: each skill's `SKILL.md`, every listed docs page, a reference file
 *     per component, and `llms.txt`, with the bundled copy matching the unbundled one. With no build at all this
 *     is a warning at a terminal and an error in CI.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { builtAgentFiles, checkDocsLinksIn } from './agent-skill-links.js';
import { getFrameworkPages, SKILL_PAGES } from './agent-skill.js';
import { bundledDifferences, closedSet, skillPageFiles, tagsWithAttributes, unknownTags } from './skill-checks.js';
import { getContentDir } from './utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, '..');

// CI sets `CI=true`. A missing build output is a warning at a terminal, so `npm run verify:skills` works
// before a first build, but an error in CI: nobody reads a warning in a passing job, and a build that crashed
// while writing the agent files used to exit 0, leaving this check the only thing that could notice.
const IN_CI = Boolean(process.env.CI) && process.env.CI !== 'false';

const COMPONENTS_DIR = path.join(PACKAGE_ROOT, 'src', 'components');

const CEM_PATH = path.join(PACKAGE_ROOT, 'dist', 'unbundled', 'custom-elements.json');

const CHOOSING_COMPONENTS = path.join(__dirname, 'agent-skill', 'choosing-components.md');
const DESIGN_SKILL_DIR = path.join(__dirname, 'design-skill');
/**
 * Every markdown source the agent files are compiled from. Checks 2 and 2b run over all of them:
 * scoping them to `choosing-components.md` alone is how `size="large"` — a value deleted by an
 * earlier sweep — survived in `SKILL.md` and `references/layouts-page.md`.
 */
function skillMarkdownSources() {
  const files = [];
  const dirs = [path.join(__dirname, 'agent-skill'), DESIGN_SKILL_DIR, path.join(DESIGN_SKILL_DIR, 'references')];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      continue;
    }
    for (const name of fs.readdirSync(dir)) {
      // README.md is developer documentation about the skill, not shipped skill content, and it
      // quotes deliberately-wrong markup as an example of what this checker catches.
      if (name.endsWith('.md') && name !== 'README.md') {
        files.push(path.join(dir, name));
      }
    }
  }
  return files.sort();
}

// `choosing-components.md` lives at source in `scripts/agent-skill/` but ships into the same
// `references/` dir as everything else the agent-skill generator produces — so relative links it
// makes to its runtime siblings (form-controls.md, themes.md, etc.) won't resolve against the source
// path. This allowlist captures the sibling refs the generator is known to emit; relative links
// against any of these are accepted.
const AGENT_SKILL_RUNTIME_SIBLINGS = new Set([
  'themes.md',
  'support.md',
  'installation.md',
  'usage.md',
  'form-controls.md',
  'customizing.md',
  'localization.md',
  'choosing-components.md',
]);

// Attributes a component reads via CSS selectors (`:host([disable-sticky~='banner'])` in
// page.styles.ts) but doesn't expose via a `@property` decorator, so they never appear in the CEM.
// The skills correctly document them; the CEM is the one out of sync. Allowlisted so a real bug
// elsewhere isn't drowned out. Re-evaluate if/when those components add the missing declarations.
const CSS_ONLY_ATTRS = new Set(['disable-sticky']);

// How many markdown sources checks 2 and 2b read, for the summary line.
let attrCheckFiles = 0;
let attrValuesChecked = 0;

const errors = [];
const warnings = [];

function listComponents(dir) {
  if (!fs.existsSync(dir)) {
    return new Set();
  }
  return new Set(
    fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name),
  );
}

const components = listComponents(COMPONENTS_DIR);

if (components.size === 0) {
  errors.push(`No components found under ${COMPONENTS_DIR}`);
}

/**
 * Loads the Custom Elements Manifest into a tagName → declaration map.
 * Each declaration carries `attributes`, `members`, `events`, etc. — used by the attribute-existence
 * check below. The CEM is produced by the build, so when running `verify:skills` standalone (no build),
 * the map may be empty; in that case the attribute check is skipped with a warning at a terminal and
 * fails in CI, where a skipped check would otherwise pass unread.
 */
function loadCem(cemPath) {
  if (!fs.existsSync(cemPath)) {
    return null;
  }
  const cem = JSON.parse(fs.readFileSync(cemPath, 'utf-8'));
  const decls = new Map();
  for (const mod of cem.modules || []) {
    for (const decl of mod.declarations || []) {
      if (decl.tagName) {
        decls.set(decl.tagName, decl);
      }
    }
  }
  return decls;
}

const cemByTag = loadCem(CEM_PATH) || new Map();
const cemAvailable = cemByTag.size > 0;
if (!cemAvailable) {
  (IN_CI ? errors : warnings).push(
    `Custom Elements Manifest not found (run \`npm run build\` first), so the attribute checks did not run`,
  );
}

// --- Check 1: every `<cs-*>` tag in the skill sources and the built agent files exists ---
const BUILT_DIR = path.join(PACKAGE_ROOT, 'dist', 'unbundled');
const builtAgent = builtAgentFiles(BUILT_DIR);
let tagFilesChecked = 0;
for (const file of [...skillMarkdownSources(), ...builtAgent]) {
  tagFilesChecked += 1;
  const label = `${builtAgent.includes(file) ? '[generated] ' : ''}${path.relative(PACKAGE_ROOT, file)}`;
  for (const { name, line } of unknownTags(fs.readFileSync(file, 'utf-8'), components)) {
    errors.push(`${label}:${line}: mentions <cs-${name}> but it doesn't exist`);
  }
}

// --- Check 2: attribute names cited in the skill sources exist on those components per CEM ---
//
// Tables and prose make concrete claims like `<cs-tag removable>` and `<cs-button variant="brand">`.
// Catch the case where the cited attribute doesn't actually exist on that component (e.g. the real
// attribute is `with-remove`, not `removable`). Skipped silently when no CEM is available.
//
// `data-*`, `aria-*`, `slot`, and a handful of globals are universal and not always declared in the
// CEM. Skip those rather than false-flag them.
const UNIVERSAL_ATTRS = new Set(['class', 'id', 'style', 'slot', 'role', 'title', 'hidden', 'tabindex']);
function isUniversalAttr(name) {
  return UNIVERSAL_ATTRS.has(name) || name.startsWith('data-') || name.startsWith('aria-') || name.startsWith('on');
}

if (cemAvailable) {
  for (const file of skillMarkdownSources()) {
    attrCheckFiles += 1;
    const label = path.relative(__dirname, file);
    for (const { tag: tagName, line, attributes } of tagsWithAttributes(fs.readFileSync(file, 'utf-8'))) {
      const decl = cemByTag.get(tagName);
      if (!decl) {
        continue;
      } // check 1 reports a tag that doesn't exist
      const declAttrs = new Map((decl.attributes || []).map((a) => [a.name.toLowerCase(), a]));

      for (const { name: attr, value } of attributes) {
        // HTML ignores the case of an attribute name, but not a missing hyphen: `withCaret` is not `with-caret`.
        const name = attr.toLowerCase();
        if (isUniversalAttr(name) || CSS_ONLY_ATTRS.has(name)) {
          continue;
        }
        const declared = declAttrs.get(name);
        if (!declared) {
          // Surface a helpful hint when a near-name exists (often a JS-property vs HTML-attribute mismatch).
          const memberNames = (decl.members || [])
            .filter((m) => m.kind === 'field' && m.privacy !== 'private')
            .map((m) => m.name);
          const hint = memberNames.find((m) => m.toLowerCase().replace(/[^a-z0-9]/g, '') === name.replace(/-/g, ''));
          const hintText = hint ? ` (did you mean the HTML attribute for the JS property \`${hint}\`?)` : '';
          errors.push(`${label}:${line}: <${tagName}> doesn't have an attribute named \`${attr}\`${hintText}`);
          continue;
        }

        // --- Check 2b: an attribute with a closed value set must carry a declared value ---
        const allowed = value === undefined ? null : closedSet(declared);
        if (!allowed) {
          continue;
        }
        attrValuesChecked += 1;
        if (!allowed.has(value)) {
          errors.push(
            `${label}:${line}: <${tagName} ${attr}="${value}"> is not a declared value ` +
              `(expected one of ${[...allowed].join(', ')})`,
          );
        }
      }
    }
  }
}

// --- Check 3: layouts-page.md API tables match cs-page CEM declaration ---
//
// The design skill's `layouts-page.md` ends with hand-authored summary tables of `<cs-page>`'s slots,
// attributes, and CSS custom properties. These drift the same way `choosing-components.md` did — the
// maintainer README explicitly calls this out as a known risk. Cross-check every cited name against
// the actual CEM declaration so renames or removals upstream don't silently outlive the doc.
//
// Forward direction only: every cited name must exist in the CEM. The reverse (every CEM entry must
// appear in the doc) is intentionally NOT enforced — the design skill curates, omitting internal-only
// slots/attrs like `dir`, `lang`, `did-ssr`.
const LAYOUTS_PAGE = path.join(DESIGN_SKILL_DIR, 'references', 'layouts-page.md');
if (cemAvailable && fs.existsSync(LAYOUTS_PAGE)) {
  const csPageDecl = cemByTag.get('cs-page');
  if (!csPageDecl) {
    warnings.push(`cs-page not found in CEM; skipping layouts-page.md API table cross-check`);
  } else {
    const cemSlots = new Set((csPageDecl.slots || []).map((s) => s.name || '_default'));
    const cemAttrs = new Set((csPageDecl.attributes || []).map((a) => a.name));
    const cemCssProps = new Set((csPageDecl.cssProperties || []).map((p) => p.name));

    for (const a of CSS_ONLY_ATTRS) {
      cemAttrs.add(a);
    }

    const sections = {
      '### Slots': cemSlots,
      '### Attributes': cemAttrs,
      '### CSS custom properties': cemCssProps,
    };

    const layoutsLines = fs.readFileSync(LAYOUTS_PAGE, 'utf-8').split('\n');

    for (const [heading, validSet] of Object.entries(sections)) {
      const startIdx = layoutsLines.findIndex((l) => l.trim() === heading);
      if (startIdx === -1) {
        warnings.push(`layouts-page.md missing expected heading "${heading}"`);
        continue;
      }
      // Find the table's separator row (| --- | --- |) following the heading.
      let sepIdx = startIdx + 1;
      while (sepIdx < layoutsLines.length && !/^\|\s*-+/.test(layoutsLines[sepIdx])) {
        if (/^#{1,4}\s/.test(layoutsLines[sepIdx])) {
          sepIdx = -1;
          break;
        }
        sepIdx++;
      }
      if (sepIdx === -1 || sepIdx >= layoutsLines.length) {
        continue;
      }

      // Walk the data rows until we leave the table.
      for (let i = sepIdx + 1; i < layoutsLines.length; i++) {
        const line = layoutsLines[i];
        if (!line.startsWith('|')) {
          break;
        }
        const firstCell = line.split('|')[1]?.trim();
        if (!firstCell) {
          continue;
        }
        let name;
        if (firstCell === '_(default)_') {
          name = '_default';
        } else {
          const m = firstCell.match(/^`([^`]+)`$/);
          if (!m) {
            continue;
          }
          name = m[1];
        }
        if (!validSet.has(name)) {
          errors.push(
            `layouts-page.md:${i + 1}: "${name}" cited under ${heading} but not in <cs-page>'s CEM declaration`,
          );
        }
      }
    }
  }
}

// --- Check 4: relative markdown links resolve, and absolute docs links name a page ---
function* walkMarkdown(dir) {
  if (!fs.existsSync(dir)) {
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walkMarkdown(p);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      yield p;
    }
  }
}

const linkRegex = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const AGENT_SKILL_DIR = path.join(__dirname, 'agent-skill');
const filesToScan = [
  ...new Set([CHOOSING_COMPONENTS, ...walkMarkdown(AGENT_SKILL_DIR), ...walkMarkdown(DESIGN_SKILL_DIR)]),
];

// The hand-written sources above are only half the skill. The rest is generated from the docs, and that
// half shipped `Cornerstone Pro` and a link to a repository that does not exist while this check was
// passing — because it never looked at the built output. Scan it too.
const BUILT_SKILLS_DIR = path.join(BUILT_DIR, 'skills');
const BUNDLED_DIR = path.join(PACKAGE_ROOT, 'dist', 'bundled');
const builtFilesToScan = fs.existsSync(BUILT_SKILLS_DIR) ? [...walkMarkdown(BUILT_SKILLS_DIR)] : [];
// A skill's directory is named after the `name` in its SKILL.md. The design skill's is hand-written, so its
// name is read from the source; the component skill's is generated, and is the `cornerstone` that the
// reference-file check below already names.
const designSkillName = /^name:\s*(\S+)\s*$/m.exec(
  fs.readFileSync(path.join(DESIGN_SKILL_DIR, 'SKILL.md'), 'utf-8'),
)?.[1];
if (!designSkillName) {
  errors.push(`design-skill/SKILL.md has no \`name\` in its front matter, so its built copy cannot be found`);
}
const skillPages = [...SKILL_PAGES, ...getFrameworkPages(getContentDir())];
const requiredBuiltFiles = [
  'skills/cornerstone/SKILL.md',
  designSkillName && `skills/${designSkillName}/SKILL.md`,
  'llms.txt',
].filter(Boolean);

if (builtFilesToScan.length === 0) {
  const where = path.relative(PACKAGE_ROOT, BUILT_SKILLS_DIR);
  if (IN_CI) {
    errors.push(
      `no built skill found at ${where}. Build before this check; if it did, the build wrote no agent skill ` +
        `and the package would ship without one`,
    );
  } else {
    warnings.push(`no built skill found at ${where} — run \`npm run build\` to check the generated half`);
  }
} else {
  // Something was built, so a missing piece is a build that stopped partway rather than one that has not run:
  // an error at a terminal too. These are the files no link points at. The references each SKILL.md links to
  // are covered by the relative-link check, and every component's by the reference-file check below.
  for (const file of requiredBuiltFiles) {
    if (!fs.existsSync(path.join(BUILT_DIR, file))) {
      errors.push(`the build is incomplete: ${path.relative(PACKAGE_ROOT, path.join(BUILT_DIR, file))} is missing`);
    }
  }
  // Every page the generator is told to copy. It only warns about one it cannot find, so a renamed docs page
  // would otherwise drop out of the skill, and nothing links to some of them.
  for (const file of skillPageFiles(skillPages)) {
    if (!fs.existsSync(path.join(BUILT_DIR, file))) {
      errors.push(
        `the build is incomplete: ${path.relative(PACKAGE_ROOT, path.join(BUILT_DIR, file))} is missing. ` +
          `Its source is listed in SKILL_PAGES (scripts/agent-skill.js) or is a guide in frameworks/`,
      );
    }
  }
  for (const { file, problem } of bundledDifferences(BUILT_DIR, BUNDLED_DIR)) {
    errors.push(`the build is incomplete: ${file} ${problem}`);
  }
}

for (const [file, generated] of [...filesToScan.map((f) => [f, false]), ...builtFilesToScan.map((f) => [f, true])]) {
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  const label = generated ? '[generated] ' : '';
  lines.forEach((line, idx) => {
    let m;
    const re = new RegExp(linkRegex.source, 'g');
    while ((m = re.exec(line)) !== null) {
      const href = m[2];
      // Skip http(s), mailto, anchors, and template placeholders
      if (/^(https?:|mailto:|#)/.test(href) || href.startsWith('${')) {
        continue;
      }
      // Strip any fragment
      const [pathPart] = href.split('#');
      if (!pathPart) {
        continue;
      }
      // Files in `agent-skill/` ship into the generated `references/` dir alongside other refs the
      // generator produces. Accept links that target those known runtime siblings.
      if (file.startsWith(path.join(__dirname, 'agent-skill')) && AGENT_SKILL_RUNTIME_SIBLINGS.has(pathPart)) {
        continue;
      }
      // Resolve relative to the file's directory
      const resolved = path.resolve(path.dirname(file), pathPart);
      if (!fs.existsSync(resolved)) {
        errors.push(
          `${label}${path.relative(PACKAGE_ROOT, file)}:${idx + 1}: broken link to '${href}' (resolved to ${path.relative(
            PACKAGE_ROOT,
            resolved,
          )})`,
        );
      }
    }
  });
}

const docsLinkFiles = [...filesToScan, ...builtAgent];
const docsLinks = checkDocsLinksIn(docsLinkFiles);

for (const { file, line, url } of docsLinks.broken) {
  const generated = builtAgent.includes(file);
  errors.push(
    `${generated ? '[generated] ' : ''}${path.relative(PACKAGE_ROOT, file)}:${line}: '${url}' names no page on the ` +
      `docs site${generated ? '. Fix what it was built from, then rebuild' : ''}`,
  );
}

// --- Prose claims ---
// The link check above proves a path resolves; it says nothing about what the prose asserts. Ticket 02's
// Pro purge missed the design skill entirely for exactly that reason, so these are the claims that were
// wrong and must not come back. Patterns are deliberately narrow: `Font Awesome Pro` is a real product a
// user may hold, so only `Cornerstone Pro` is forbidden.
const FORBIDDEN_PROSE = [
  [/cornerstone\.com/i, "a domain Cru does not own — it is upstream's own, with the rename applied"],
  [/Cornerstone Pro\b/i, 'there is no Pro product; Font Awesome Pro is a separate, real thing'],
  [/\bka-[fp]\./i, 'a third-party kit host the rename mangled into a domain Cru does not own'],
  [/shoelace-style\/cornerstone/i, 'a repository that does not exist'],
  [/50\+\s*components/i, 'the library ships 70'],
  [/Theme Builder/i, 'a Pro feature Cornerstone does not ship'],
];

for (const [file, generated] of [...filesToScan.map((f) => [f, false]), ...builtFilesToScan.map((f) => [f, true])]) {
  const lines = fs.readFileSync(file, 'utf-8').split('\n');
  lines.forEach((line, idx) => {
    for (const [pattern, why] of FORBIDDEN_PROSE) {
      const match = line.match(pattern);
      if (!match) {
        continue;
      }
      const message = `${path.relative(PACKAGE_ROOT, file)}:${idx + 1}: prose says '${match[0]}' — ${why}`;
      // Generated findings were warnings while the generator scraped the Eleventy tree, which carried
      // upstream's Pro documentation. It now reads `docs-site/src/content/docs` and the manifest, so a
      // violation in its output means a violation in a page we author. That is an error.
      errors.push(generated ? `[generated] ${message}` : message);
    }
  });
}

// Every component the manifest ships must have a reference file in the skill. A component with no
// reference is invisible to an agent, which is the failure this whole surface exists to prevent.
const COMPONENT_REFS_DIR = path.join(BUILT_SKILLS_DIR, 'cornerstone', 'references', 'components');
if (builtFilesToScan.length > 0) {
  const referenced = fs.existsSync(COMPONENT_REFS_DIR)
    ? new Set(
        fs
          .readdirSync(COMPONENT_REFS_DIR)
          .filter((name) => name.endsWith('.md'))
          .map((name) => name.replace(/\.md$/, '')),
      )
    : new Set();
  const missing = [...components].filter((tag) => !referenced.has(tag)).sort();
  if (missing.length > 0) {
    errors.push(`${missing.length} component(s) have no reference file in the skill: ${missing.join(', ')}`);
  }
}

// --- Report ---
if (warnings.length > 0) {
  console.warn('Warnings:');
  for (const w of warnings) {
    console.warn(`  ${w}`);
  }
}

if (errors.length > 0) {
  console.error(`\nFound ${errors.length} skill verification error(s):`);
  for (const e of errors) {
    console.error(`  ✗ ${e}`);
  }
  process.exit(1);
}

console.log(`✓ Skill verification passed.`);
console.log(`  <cs-*> tags in ${tagFilesChecked} file(s) checked against ${components.size} components`);
console.log(
  `  ${filesToScan.length} skill source(s) and ${builtFilesToScan.length} generated file(s) scanned for broken relative links`,
);
console.log(
  `  ${docsLinks.checked} absolute docs link(s) in ${docsLinkFiles.length} source and generated file(s) checked against the docs site's pages`,
);
console.log(
  `  ${attrValuesChecked} closed-set attribute value(s) checked against the CEM across ${attrCheckFiles} skill source(s)`,
);
console.log(
  `  ${FORBIDDEN_PROSE.length} forbidden prose claims checked across those and ${builtFilesToScan.length} generated file(s)`,
);
if (builtFilesToScan.length > 0) {
  console.log(`  ${components.size} manifest component(s) each have a reference file`);
  console.log(`  ${requiredBuiltFiles.join(', ')} present in ${path.relative(PACKAGE_ROOT, BUILT_DIR)}`);
  console.log(`  ${skillPages.length} listed docs page(s) present in the component skill`);
  console.log(`  the bundled build's agent files match the unbundled ones`);
}
