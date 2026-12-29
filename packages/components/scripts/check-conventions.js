/**
 * Guards the component conventions a linter can't see, statically (no build):
 *   1. every component has `@summary`, `@documentation`, `@status` and `@since`;
 *   2. every public event it dispatches has an `@event` tag;
 *   3. every custom state it sets or styles has a `@cssstate` tag;
 *   4. every component it imports to render has a `@dependency` tag;
 *   5. a property with more than one word names its attribute in kebab-case, since Lit only lowercases it;
 *   6. every class in `src/events/` is one `Cs<Name>Event`, named for its event, composed and typed.
 *
 * The rules are in `CLAUDE.md` and the repo root's `docs/standards/api-surface.md`. The tags drive the manifest,
 * the docs page and the React wrapper, so a missing one is a gap a consumer sees. `check-slots.js`,
 * `check-css-parts.js` and `check-css-properties.js` cover the other tags.
 *
 * It reads the source as text. An event dispatched through a variable, or a state whose name is built when it
 * runs, is not seen.
 */
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { globby } from 'globby';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const REQUIRED_TAGS = ['summary', 'documentation', 'status', 'since'];

/** Attributes HTML already defines without a hyphen. A property for one keeps HTML's name. */
const NATIVE_ATTRIBUTES = new Set([
  'formaction',
  'formenctype',
  'formmethod',
  'formnovalidate',
  'formtarget',
  'tabindex',
]);

/**
 * Attributes that shipped lowercase. Renaming one breaks the markup that uses it, so each waits for its own
 * decision. Do not add a new property here.
 */
export const DEFAULT_LOWERCASE_ATTRIBUTES = {
  carousel: ['currentSlide'],
  'dropdown-item': ['submenuOpen'],
};

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const eventName = (className) => `cs${kebab(className.replace(/^Cs|Event$/g, ''))}`;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matches = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);
const unique = (list) => [...new Set(list)].sort();

/** The names of the events in `src/events/` marked `@internal`, which stay out of the docs. */
function internalEvents(events) {
  return new Set(
    events
      .filter(({ source }) => source.includes('@internal'))
      .flatMap(({ source }) => matches(source, /class (\w+)/g)),
  );
}

/** Problems with one component's tags and attributes. `source` holds its files, and `styles` its stylesheets. */
export function componentProblems({ name, source, styles, internal, lowercase = [] }) {
  const problems = [];
  const has = (tag, value) => new RegExp(`@${tag}\\b[^\\n]*(?<![\\w-])${escape(value)}(?![\\w-])`).test(source);
  const report = (what, list) => {
    if (list.length > 0) {
      problems.push(`${what}: ${list.join(', ')}`);
    }
  };

  report(
    'missing tag(s)',
    REQUIRED_TAGS.filter((tag) => !new RegExp(`^ \\* @${tag} \\S`, 'm').test(source)).map((tag) => `@${tag}`),
  );

  const dispatched = unique(matches(source, /\bnew (Cs\w+Event)\(/g)).filter((event) => !internal.has(event));
  report(
    'event(s) with no `@event`',
    dispatched.map(eventName).filter((event) => !has('event', event)),
  );

  const states = unique([
    ...matches(styles, /:state\(([\w-]+)\)/g),
    ...matches(source, /customStates\.set\(\s*'([\w-]+)'/g),
  ]);
  report(
    'state(s) with no `@cssstate`',
    states.filter((state) => !has('cssstate', state)),
  );

  const imported = unique(matches(source, /^import '(?:\.\.|\.\.\/\.\.\/components)\/([\w-]+)\/\1\.js';/gm));
  report(
    'dependency(ies) with no `@dependency`',
    imported.map((file) => `cs-${file}`).filter((tag) => !has('dependency', tag)),
  );

  const found = new Set();
  for (const [, options = '', property, rest] of source.matchAll(
    /@property\((\{[^}]*\})?\)\s*(?:(?:override|readonly|accessor|declare|get|set)\s+)*([a-z]\w*)([^\n]*)/g,
  )) {
    // An object or a function has no useful attribute, whatever it is called.
    const noAttribute = /attribute:|type: (Object|Array)/.test(options) || /^\??: \(/.test(rest);
    const bad = /[A-Z]/.test(property) && !noAttribute && !NATIVE_ATTRIBUTES.has(property.toLowerCase());
    if (bad) {
      found.add(property);
    }
  }
  report(
    'property(ies) with no kebab-case `attribute`',
    [...found]
      .filter((property) => !lowercase.includes(property))
      .map((property) => `${property} ('${kebab(property)}')`),
  );
  report(
    'listed as a lowercase attribute but no longer one',
    lowercase.filter((property) => !found.has(property)),
  );

  return problems.map((problem) => `${name}: ${problem}`);
}

/** Problems with one file in `src/events/`. */
export function eventProblems({ name, source }) {
  const problems = [];
  const classes = [...source.matchAll(/class (\w+)[^{]*? extends (\w+)/g)];
  const [, className, parent] = classes[0] ?? [];

  if (classes.length !== 1 || !/^Cs\w+Event$/.test(className) || parent !== 'Event') {
    return [`${name}: has to hold one class, \`Cs<Name>Event extends Event\``];
  }
  const expected = eventName(className);
  const [, actual, options = ''] = source.match(/super\(\s*'([^']+)'(?:,\s*(\{[^}]*\}))?/) ?? [];
  if (actual !== expected) {
    problems.push(`\`${className}\` has to be named '${expected}', not '${actual}'`);
  }
  if (source.includes('@internal')) {
    return problems.map((problem) => `${name}: ${problem}`);
  }
  if (!/composed: true/.test(options)) {
    problems.push('has to set `composed: true`, or nothing outside the shadow root hears it');
  }
  if (!new RegExp(`interface GlobalEventHandlersEventMap \\{[^}]*'${escape(expected)}': ${className}`).test(source)) {
    problems.push('has to add its event to `GlobalEventHandlersEventMap`');
  }
  return problems.map((problem) => `${name}: ${problem}`);
}

async function read(cwd, pattern) {
  const files = await globby(pattern, { cwd, absolute: true });
  return Promise.all(
    files.sort().map(async (file) => ({ name: basename(file, '.ts'), file, source: await readFile(file, 'utf8') })),
  );
}

export async function analyze({ rootDir = root, lowercaseAttributes = DEFAULT_LOWERCASE_ATTRIBUTES } = {}) {
  const all = await read(rootDir, ['src/events/*.ts']);
  // `events.ts` only re-exports the rest.
  const events = all.filter(({ name }) => name !== 'events');
  const internal = internalEvents(events);
  const problems = events.flatMap((event) => eventProblems({ ...event, name: `events/${event.name}` }));

  const folders = await globby('src/components/*', { cwd: rootDir, absolute: true, onlyDirectories: true });
  for (const folder of folders.sort()) {
    const files = (await read(folder, ['**/*.ts'])).filter(({ file }) => !file.endsWith('.test.ts'));
    const isStyles = ({ file }) => file.endsWith('.styles.ts');
    const join = (list) => list.map(({ source }) => source).join('\n');
    const name = basename(folder);
    problems.push(
      ...componentProblems({
        name,
        source: join(files.filter((file) => !isStyles(file))),
        styles: join(files.filter(isStyles)),
        internal,
        lowercase: lowercaseAttributes[name],
      }),
    );
  }
  const names = new Set(folders.map((folder) => basename(folder)));
  for (const name of Object.keys(lowercaseAttributes).filter((name) => !names.has(name))) {
    problems.push(`${name}: listed for a lowercase attribute, but there is no component by that name`);
  }
  return { problems, components: folders.length, events: events.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // An optional argument points the check at another package root. The test uses it.
  const { problems, components, events } = await analyze(
    process.argv[2] ? { rootDir: resolve(process.argv[2]), lowercaseAttributes: {} } : {},
  );
  if (components === 0) {
    problems.push(`no component folders found under ${join(process.argv[2] ?? root, 'src/components')}`);
  }
  if (problems.length > 0) {
    console.log(problems.map((problem) => `❌ ${problem}`).join('\n'));
    console.log(`\nFAILED: ${problems.length} convention problem(s). The rules are in packages/components/CLAUDE.md.`);
    process.exitCode = 1;
  } else {
    console.log(`PASSED: tags, attributes and event classes across ${components} components and ${events} events.`);
  }
}
