/**
 * Guards the component slot surface statically (no build):
 *   1. every rendered `<slot>` has a matching `@slot` tag, so docs can't drift from render;
 *   2. every `@slot` tag names a slot that is actually rendered, so docs can't promise a slot that
 *      does nothing.
 *
 * The default slot is `<slot>` with no `name`, documented as `@slot -`.
 *
 * A `name=` built from an expression is read as far as it can be: an expression whose branches are
 * string literals is enumerated, and a local `const` built from string literals is followed. Only the
 * names that genuinely can't be resolved (a parameter, a map lookup, text glued to an expression)
 * exempt a component from check 2. A slot element made with `document.createElement('slot')` exempts
 * it too, because its name is set somewhere this script does not read.
 *
 * A slot that only the component itself fills is listed in `DEFAULT_INTERNAL_SLOTS` and stays out of
 * the docs. An entry there that is documented, or that nothing renders, fails the check.
 */
import { readFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { globby } from 'globby';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = dirname(__dirname);

// The name the docs use for the default slot: `@slot - The default slot.`
export const DEFAULT_SLOT = '-';

// The start of a slot element. The lookahead rejects `<slotted>` and other longer names.
const SLOT_OPEN = /<slot(?=[\s/>])/g;
// The `name` attribute inside one opening tag. The lookbehind rejects `data-name=` and the like.
const NAME_ATTR = /(?<![\w-])name=(?:"([^"]*)"|'([^']*)'|(\$\{(?:[^{}]|\{[^{}]*\})*\}))/;
// A `${…}` expression; one level of nested braces is tolerated.
const EXPRESSION = /\$\{(?:[^{}]|\{[^{}]*\})*\}/g;
// String literals inside such an expression: the names it can actually resolve to.
const EXPRESSION_LITERAL = /'([^']*)'|"([^"]*)"/g;
// A standalone expression that is just a local name, e.g. `${INTERNAL_TOOLTIP_SLOT}`.
const BARE_IDENTIFIER = /^\$\{\s*([A-Za-z_$][\w$]*)\s*\}$/;
// `@slot name - description`. The whitespace keeps `@slotchange=` out.
const DECLARED_SLOT = /@slot[ \t]+(\S+)/g;
// A slot element built in script, whose name this check can't follow.
const CREATED_SLOT = /createElement\(\s*(['"])slot\1\s*\)/;
// Block comments hold example markup (`<slot name="x">` in JSDoc) that nothing renders.
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
// A whole-line `//` comment. Trailing comments are left alone: `//` also appears inside URLs.
const LINE_COMMENT = /^\s*\/\/.*$/gm;

/** Returns the opening tag that starts at `start`, reading past any `>` inside a `${…}` expression. */
function readOpeningTag(source, start) {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (char === '$' && source[i + 1] === '{') {
      depth++;
      i++;
    } else if (char === '{' && depth > 0) {
      depth++;
    } else if (char === '}' && depth > 0) {
      depth--;
    } else if (char === '>' && depth === 0) {
      return source.slice(start, i + 1);
    }
  }
  return source.slice(start);
}

// `name="${INTERNAL_TOOLTIP_SLOT}"` is only as opaque as its declaration. A `const` built from string
// literals names the slot just as plainly as writing it inline would, so read it.
function literalsOf(expression, source) {
  const direct = [...expression.matchAll(EXPRESSION_LITERAL)]
    .map((match) => match[1] ?? match[2])
    .filter((literal) => literal.trim() !== '');
  if (direct.length > 0) {
    return direct;
  }

  const identifier = expression.match(BARE_IDENTIFIER)?.[1];
  if (!identifier) {
    return [];
  }

  // Resolve only an unambiguous binding: one plain declaration, and no parameter or destructured
  // name that shadows it. Picking the wrong one would turn real slots into phantoms.
  const simple = [...source.matchAll(new RegExp(`\\b(?:const|let|var)\\s+${identifier}\\s*=\\s*([^;\\n]+)`, 'g'))];
  const rebound = new RegExp(`\\b(?:const|let|var)\\s*[{[][^}\\]]*\\b${identifier}\\b|\\b${identifier}\\s*:`).test(
    source,
  );
  if (simple.length !== 1 || rebound) {
    return [];
  }

  return [...simple[0][1].matchAll(EXPRESSION_LITERAL)]
    .map((match) => match[1] ?? match[2])
    .filter((literal) => literal.trim() !== '');
}

/**
 * Reads every `<slot>` in a component's source. Returns the slot names known to render, plus whether
 * any name was left unresolved, which is what exempts a component from check 2.
 */
export function analyzeRendered(source) {
  const code = source.replace(BLOCK_COMMENT, '').replace(LINE_COMMENT, '');
  const rendered = new Set();
  let unresolved = CREATED_SLOT.test(code);

  for (const match of code.matchAll(SLOT_OPEN)) {
    const tag = readOpeningTag(code, match.index);
    const name = tag.match(NAME_ATTR);
    if (!name) {
      rendered.add(DEFAULT_SLOT);
      continue;
    }

    const value = (name[1] ?? name[2] ?? name[3]).trim();
    const expressions = value.match(EXPRESSION) ?? [];
    if (expressions.length === 0) {
      // `name=""` is the default slot, the same as leaving the attribute off.
      rendered.add(value === '' ? DEFAULT_SLOT : value);
      continue;
    }

    // Text glued to an expression, as in `name="${side}-icon"`: the whole name isn't knowable.
    if (expressions.length !== 1 || expressions[0] !== value) {
      unresolved = true;
      continue;
    }

    const literals = literalsOf(value, code);
    if (literals.length === 0) {
      unresolved = true;
      continue;
    }
    for (const literal of literals) {
      rendered.add(literal.trim());
    }
  }

  return { rendered, unresolved };
}

// Rendered but left out of the docs on purpose, per component. A documented slot is a promise that
// a consumer can fill it, and these are filled only by the component itself.
//   copy-button: `cs-internal-tooltip` holds the tooltip the component creates for its own button.
const DEFAULT_INTERNAL_SLOTS = {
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
  return contents.join('\n');
}

/**
 * Compares rendered slots with documented slots for every component under `rootDir`.
 * Returns one entry per component: its name, its problems (empty when it passes), and whether its
 * slot names could all be resolved.
 */
export async function analyze(options = {}) {
  const rootDir = options.rootDir || root;
  const internalSlots = options.internalSlots ?? DEFAULT_INTERNAL_SLOTS;
  const dirs = await globby('src/components/*', { cwd: rootDir, absolute: true, onlyDirectories: true });
  const results = [];

  for (const dir of dirs.sort()) {
    const name = basename(dir);
    const source = await readComponentSource(dir);
    const { rendered, unresolved } = analyzeRendered(source);
    const declared = collectDeclared(source);

    const internal = new Set(internalSlots[name] ?? []);

    const undocumented = [...rendered].filter((slot) => !declared.has(slot) && !internal.has(slot)).sort();
    const phantoms = unresolved ? [] : [...declared].filter((slot) => !rendered.has(slot)).sort();
    // An internal entry that is now documented, or that nothing renders any more, has gone stale.
    const stale = [...internal].filter((slot) => declared.has(slot) || (!unresolved && !rendered.has(slot))).sort();

    const problems = [];
    if (undocumented.length > 0) {
      problems.push(`undocumented slot(s): ${undocumented.map(describe).join(', ')}`);
    }
    if (phantoms.length > 0) {
      problems.push(`documented but never rendered: ${phantoms.map(describe).join(', ')}`);
    }
    if (stale.length > 0) {
      problems.push(`listed as internal but documented or no longer rendered: ${stale.map(describe).join(', ')}`);
    }

    results.push({ name, problems, unresolved, declared: declared.size });
  }

  return results;
}

function describe(slot) {
  return slot === DEFAULT_SLOT ? '- (the default slot)' : slot;
}

export async function check(options = {}) {
  const results = await analyze(options);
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
  const passed = await check().catch((error) => {
    console.error(error);
    return false;
  });
  process.exit(passed ? 0 : 1);
}
