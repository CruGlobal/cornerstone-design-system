/**
 * Guards the component slot surface statically (no build):
 *   1. every rendered `<slot>` has a matching `@slot` tag, so docs can't drift from render;
 *   2. every `@slot` tag names a slot that is actually rendered, so docs can't promise a slot that
 *      does nothing.
 *
 * The default slot is `<slot>` with no `name`, documented as `@slot -`.
 *
 * A `name=` built from an expression is read as far as it can be: a string literal, a ternary whose
 * two branches are string literals, and a `const` bound once to either of those. Any other name (a
 * parameter, a map lookup, text glued to an expression) is unresolved. An unresolved name exempts its
 * component from check 2, and that slot is not checked by check 1 either, since its name is unknown.
 * A slot element made with `document.createElement('slot')` does the same, because its name is set
 * somewhere this script does not read. The output lists every component this applies to.
 *
 * Only the files in a component's own folder are read. A slot rendered by a shared helper or a base
 * class in another folder is not seen, so a `@slot` tag for one would be reported as never rendered.
 *
 * A slot that only the component itself fills is listed in `DEFAULT_INTERNAL_SLOTS` and stays out of
 * the docs. An entry there that is documented, or that nothing renders, fails the check. The second
 * half is skipped for a component with an unresolved name, since its rendered slots are not all known.
 */
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { globby } from 'globby';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = dirname(__dirname);

// The name the docs use for the default slot: `@slot - The default slot.`
export const DEFAULT_SLOT = '-';

// The start of a slot element. The lookahead rejects `<slotted>` and other longer names.
const SLOT_OPEN = /<slot(?=[\s/>])/g;
// Stands in for one `${…}` expression while a tag's attributes are read: `\uE000<index>\uE000`.
const PLACEHOLDER = /\uE000(\d+)\uE000/g;
// Any `name=` on a tag. The lookbehind rejects `data-name=` and the like.
const HAS_NAME = /(?<![\w-])name=/;
// A `name` attribute this script can read: quoted, or an unquoted value up to the next space or `>`.
const NAME_ATTR = /(?<![\w-])name=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/;
// One string literal and nothing else.
const WHOLE_LITERAL = /^(['"])([^'"]*)\1$/;
// `condition ? 'a' : 'b'`: both branches are literals. The condition is never read for names. It may
// use `?.` and `??`, but not another ternary.
const LITERAL_TERNARY = /^(?:[^?]|\?\.|\?\?)+\?\s*(['"])([^'"]*)\1\s*:\s*(['"])([^'"]*)\3$/;
// Just a local name, e.g. `INTERNAL_TOOLTIP_SLOT`.
const BARE_IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
// `@slot name - description` at the start of a JSDoc line. Prose that mentions `@slot` mid-line, and
// `@slotchange=` in a template, don't count.
const DECLARED_SLOT = /^[ \t]*(?:\/\*\*|\*)[ \t]*@slot[ \t]+(\S+)/gm;
// A slot element built in script, whose name this check can't follow.
const CREATED_SLOT = /createElement\(\s*(['"])slot\1\s*\)/;
// Block comments hold example markup (`<slot name="x">` in JSDoc) that nothing renders.
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
// A whole-line `//` comment. Trailing comments are left alone: `//` also appears inside URLs.
const LINE_COMMENT = /^\s*\/\/.*$/gm;
// A commented-out piece of a template renders nothing either.
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

/**
 * Returns the opening tag that starts at `start`, with each top-level `${…}` expression swapped for a
 * placeholder, and the expressions themselves. Braces may nest to any depth, and a `>` or a `name=`
 * inside an expression can't be mistaken for the tag's own.
 */
function readOpeningTag(source, start) {
  const expressions = [];
  let tag = '';
  let depth = 0;
  let expressionStart = 0;

  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (depth === 0) {
      if (char === '$' && source[i + 1] === '{') {
        depth = 1;
        expressionStart = i + 2;
        i++;
      } else if (char === '>') {
        return { tag: tag + char, expressions };
      } else {
        tag += char;
      }
    } else if (char === '{') {
      depth++;
    } else if (char === '}') {
      depth--;
      if (depth === 0) {
        tag += `\uE000${expressions.length}\uE000`;
        expressions.push(source.slice(expressionStart, i).trim());
      }
    }
  }
  return { tag, expressions };
}

// The names a literal or a ternary of literals can give, or null when the text is anything else.
function literalNames(text) {
  const whole = text.match(WHOLE_LITERAL);
  if (whole) {
    return [whole[2]];
  }
  const ternary = text.match(LITERAL_TERNARY);
  return ternary ? [ternary[2], ternary[4]] : null;
}

/**
 * The slot names an expression can resolve to, or null when it can't be read. Only three shapes are
 * read: one string literal, a ternary whose two branches are string literals, and a name bound once by
 * `const` to either of those. A comparison, a `+`, a map lookup or a call is left unresolved, because
 * guessing would report slots that don't exist.
 */
function namesOf(expression, source) {
  const direct = literalNames(expression);
  if (direct) {
    return direct;
  }
  if (!BARE_IDENTIFIER.test(expression)) {
    return null;
  }

  // `name="${INTERNAL_TOOLTIP_SLOT}"` is only as opaque as its declaration. Follow it only when the
  // binding is unambiguous: one `const`, and no parameter or destructured name that shadows it.
  const declared = [...source.matchAll(new RegExp(`\\b(?:const|let|var)\\s+${expression}\\s*=\\s*([^;]+)`, 'g'))];
  // Up to the semicolon, so a ternary that wraps onto more lines is read whole.
  const constants = [...source.matchAll(new RegExp(`\\bconst\\s+${expression}\\s*=\\s*([^;]+)`, 'g'))];
  const rebound = new RegExp(`\\b(?:const|let|var)\\s*[{[][^}\\]]*\\b${expression}\\b|\\b${expression}\\s*:`).test(
    source,
  );
  if (declared.length !== 1 || constants.length !== 1 || rebound) {
    return null;
  }
  return literalNames(constants[0][1].replace(/\s+as\s+const\s*$/, '').trim());
}

/**
 * Reads every `<slot>` in a component's source. Returns the slot names known to render, plus whether
 * any name was left unresolved. An unresolved name exempts the component from check 2, and that one
 * slot from check 1.
 */
export function analyzeRendered(source) {
  const code = source.replace(BLOCK_COMMENT, '').replace(LINE_COMMENT, '').replace(HTML_COMMENT, '');
  const rendered = new Set();
  let unresolved = CREATED_SLOT.test(code);

  for (const match of code.matchAll(SLOT_OPEN)) {
    const { tag, expressions } = readOpeningTag(code, match.index);
    if (!HAS_NAME.test(tag)) {
      rendered.add(DEFAULT_SLOT);
      continue;
    }

    const name = tag.match(NAME_ATTR);
    // A `name=` with nothing this script can read after it is not the default slot.
    if (!name) {
      unresolved = true;
      continue;
    }

    // An unquoted value on a self-closing tag ends before the `/`.
    const value = (name[1] ?? name[2] ?? name[3].replace(/\/$/, '')).trim();
    const placeholders = [...value.matchAll(PLACEHOLDER)];
    if (placeholders.length === 0) {
      // `name=""` is the default slot, the same as leaving the attribute off.
      rendered.add(value === '' ? DEFAULT_SLOT : value);
      continue;
    }

    // Text glued to an expression, as in `name="${side}-icon"`: the whole name isn't knowable.
    if (placeholders.length !== 1 || placeholders[0][0] !== value) {
      unresolved = true;
      continue;
    }

    const names = namesOf(expressions[Number(placeholders[0][1])], code);
    if (!names) {
      unresolved = true;
      continue;
    }
    for (const literal of names) {
      rendered.add(literal.trim() === '' ? DEFAULT_SLOT : literal.trim());
    }
  }

  return { rendered, unresolved };
}

// Rendered but left out of the docs on purpose, per component. A documented slot is a promise that
// a consumer can fill it, and these are filled only by the component itself.
//   copy-button: `cs-internal-tooltip` holds the tooltip the component creates for its own button.
export const DEFAULT_INTERNAL_SLOTS = {
  'copy-button': ['cs-internal-tooltip'],
};

/** The slot names a component's `@slot` tags document. */
export function collectDeclared(source) {
  return new Set([...source.matchAll(DECLARED_SLOT)].map((match) => match[1]));
}

// Skip tests and styles: a test fixture's `<slot>` is not the component's own.
async function readComponentSource(dir) {
  const files = await globby('**/*.ts', { cwd: dir, absolute: true });
  const relevant = files.filter((f) => !/\.(test|styles)\.ts$/.test(f));
  const contents = await Promise.all(relevant.sort().map((f) => readFile(f, 'utf8')));
  return { source: contents.join('\n'), files: relevant.length };
}

/**
 * Compares rendered slots with documented slots for every component under `rootDir`.
 * Returns one entry per component folder: its `name`, its `problems` (empty when it passes),
 * `unresolved` (whether any of its slot names could not be read), `declared` (how many `@slot` tags
 * it has) and `found: true`. A name in the internal list with no folder also gets an entry, with a
 * problem and `found: false`.
 */
export async function analyze(options = {}) {
  const rootDir = options.rootDir || root;
  const internalSlots = options.internalSlots ?? DEFAULT_INTERNAL_SLOTS;
  const dirs = await globby('src/components/*', { cwd: rootDir, absolute: true, onlyDirectories: true });
  const results = [];

  for (const dir of dirs.sort()) {
    const name = basename(dir);
    const { source, files } = await readComponentSource(dir);
    const { rendered, unresolved } = analyzeRendered(source);
    const declared = collectDeclared(source);

    const internal = new Set(internalSlots[name] ?? []);

    const undocumented = [...rendered].filter((slot) => !declared.has(slot) && !internal.has(slot)).sort();
    const phantoms = unresolved ? [] : [...declared].filter((slot) => !rendered.has(slot)).sort();
    // An internal entry that is now documented, or that nothing renders any more, has gone stale.
    const stale = [...internal].filter((slot) => declared.has(slot) || (!unresolved && !rendered.has(slot))).sort();

    const problems = [];
    // A folder with nothing to read would otherwise get a check mark for nothing.
    if (files === 0) {
      problems.push('no source files were read');
    }
    if (undocumented.length > 0) {
      problems.push(`undocumented slot(s): ${undocumented.map(describe).join(', ')}`);
    }
    if (phantoms.length > 0) {
      problems.push(`documented but never rendered: ${phantoms.map(describe).join(', ')}`);
    }
    if (stale.length > 0) {
      problems.push(`listed as internal but documented or no longer rendered: ${stale.map(describe).join(', ')}`);
    }

    results.push({ name, problems, unresolved, declared: declared.size, found: true });
  }

  // An internal entry for a component that was renamed or removed would otherwise never be reported.
  const names = new Set(dirs.map((dir) => basename(dir)));
  for (const name of Object.keys(internalSlots).sort()) {
    if (!names.has(name)) {
      results.push({
        name,
        problems: ['listed in the internal slots, but there is no component folder by that name'],
        unresolved: false,
        declared: 0,
        found: false,
      });
    }
  }

  return results;
}

function describe(slot) {
  return slot === DEFAULT_SLOT ? '- (the default slot)' : slot;
}

export async function check(options = {}) {
  const results = await analyze(options);
  // No folders means the script is looking in the wrong place, not that every component passes.
  if (!results.some((result) => result.found)) {
    console.log(`FAILED: no component folders found under ${join(options.rootDir || root, 'src/components')}.`);
    return false;
  }

  const failures = results.filter((result) => result.problems.length > 0);
  const unverifiable = results.filter((result) => result.unresolved);

  for (const result of results) {
    if (result.problems.length > 0) {
      console.log(`❌ ${result.name}: ${result.problems.join('; ')}`);
    } else {
      console.log(`✅ ${result.name}`);
    }
  }

  console.log('');
  if (unverifiable.length > 0) {
    const total = unverifiable.reduce((sum, entry) => sum + entry.declared, 0);
    const summary = unverifiable.map((entry) => `${entry.name} (${entry.declared})`).join(', ');
    console.log(`ℹ️  ${unverifiable.length} component(s) build slot names dynamically, so ${total} documented`);
    console.log(`    slot(s) can't be verified as rendered: ${summary}`);
    console.log('    A slot with a dynamic name is not checked for a missing `@slot` tag either, and an');
    console.log('    internal slot entry for one of these components is not checked as rendered.');
    console.log('');
  }

  if (failures.length > 0) {
    console.log(`FAILED: slot issues across ${failures.length} component(s).`);
    console.log('Add a matching `@slot <name> - <description>` for any stray `<slot name="…">`, and');
    console.log('`@slot - <description>` for an unnamed `<slot>`. For a documented slot nothing renders,');
    console.log('either render it or drop the tag. A slot only the component itself fills goes in');
    console.log('`DEFAULT_INTERNAL_SLOTS` in this script, with the reason.');
    return false;
  }

  console.log('PASSED: rendered slots and documented slots match.');
  return true;
}

function isRunAsMain() {
  if (import.meta.url.startsWith('file:')) {
    return process.argv[1] === fileURLToPath(import.meta.url);
  }
  return false;
}

if (isRunAsMain()) {
  // An optional first argument points the check at another package root. The test uses it.
  const passed = await check(process.argv[2] ? { rootDir: resolve(process.argv[2]) } : {}).catch((error) => {
    console.error(error);
    return false;
  });
  process.exit(passed ? 0 : 1);
}
