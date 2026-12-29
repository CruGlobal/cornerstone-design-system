/**
 * Guards what the component tests have to cover, statically (no build):
 *   1. no test leaves something out in one render mode, or is switched off, without saying why;
 *   2. every component's tests run in both render modes, through `for (const fixture of fixtures)`;
 *   3. every component asserts `to.be.accessible()`, apart from the ones that render nothing to use;
 *   4. every form control runs `runFormControlBaseTests()` with a `formValue`, so its reset is tested.
 *
 * A test that returns early for the server-rendered fixture passes while asserting nothing, so it reports
 * coverage it does not have. When something really differs there, say what, on the line above the condition:
 *
 *     // SSR: the server renders no icon, so there is nothing to measure until it hydrates.
 *     if (fixture.type === 'ssr-client-hydrated') {
 *
 * The rules are in the repo root's `docs/standards/testing.md`. The lists below hold what was here before this
 * check. Fixing one means taking it off its list, and the check fails until that is done.
 *
 * It reads the tests as text, so it sees that an assertion is there and not what it proves.
 */
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { globby } from 'globby';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

export const DEFAULT_KNOWN = {
  /** Unexplained render-mode conditions, by test file. UIUX-119 is the work to clear them. */
  conditions: {
    'src/components/breadcrumb/breadcrumb.test.ts': 2,
    'src/components/breadcrumb-item/breadcrumb-item.test.ts': 2,
    'src/components/button-group/button-group.test.ts': 1,
    'src/components/card/card.test.ts': 1,
    'src/components/input/input.test.ts': 2,
    'src/components/number-input/number-input.test.ts': 4,
  },
  /** Tests switched off with no reason, by test file. */
  skips: {
    'src/components/select/select.test.ts': 1,
    'src/internal/form.test.ts': 1,
  },
  /** Components tested in the browser-rendered mode only. UIUX-119 covers all three. */
  clientOnly: ['animation', 'carousel', 'checkbox-group'],
  /** Utilities that render nothing to use, so an axe run tests nothing. `resources/accessibility.md` lists them. */
  noAxe: [
    'animation',
    'format-bytes',
    'format-date',
    'format-number',
    'include',
    'intersection-observer',
    'markdown',
    'mutation-observer',
    'relative-time',
    'resize-observer',
    'zoomable-frame',
  ],
  /** Form controls that own no value of their own to reset. */
  noFormValue: ['button', 'radio'],
};

/** The code on each line, with whether the comment right above it matches `reason`. */
function linesWith(source, pattern, reason) {
  const lines = source.split('\n');
  return lines.flatMap((line, i) => {
    if (!pattern.test(line) || /^\s*(\/\/|\*)/.test(line)) {
      return [];
    }
    let above = i - 1;
    let explained = false;
    while (/^\s*\/\//.test(lines[above] ?? '')) {
      explained ||= reason.test(lines[above]);
      above--;
    }
    return explained ? [] : [i + 1];
  });
}

/** Lines that treat one render mode differently, with no `// SSR:` reason. */
export const unexplainedConditions = (source) =>
  linesWith(source, /\bfixture\.type\s*[!=]==?|[!=]==?\s*fixture\.type\b/, /\/\/\s*SSR:\s*\S+\s+\S+/);

/** Lines that switch a test off everywhere, with no `// Skipped:` reason. One that skips a browser is not one. */
export const unexplainedSkips = (source) =>
  linesWith(source, /^\s*(?:(?:it|describe|test)\.skip|xit|xdescribe)\(/, /\/\/\s*Skipped:\s*\S+\s+\S+/);

/** Compares line numbers found in a file with how many are known, and says what to do about a difference. */
function countProblems(file, lines, known, advice) {
  if (lines.length > known) {
    const where = lines.map((line) => `line ${line}`).join(', ');
    const allowed = known > 0 ? ` (${known} known)` : '';
    return [`${file}: ${where}${allowed} ${advice}`];
  }
  return lines.length < known
    ? [`${file}: listed with ${known}, and ${lines.length} are left. Update the list in this script`]
    : [];
}

/** Problems with one component's tests. `source` is the component's own code, and `tests` its test files. */
export function componentProblems({ name, source, tests }, known = DEFAULT_KNOWN) {
  const problems = [];
  const rule = (list, passes, missing) => {
    const exempt = list.includes(name);
    if (!passes && !exempt) {
      problems.push(`${name}: ${missing}`);
    } else if (passes && exempt) {
      problems.push(`${name}: listed as an exception it no longer needs. Take it off the list in this script`);
    }
  };

  rule(
    known.clientOnly,
    /\bof fixtures\b/.test(tests),
    'its tests run in one render mode. Loop over `fixtures` from `src/internal/test/fixture.js`',
  );
  rule(known.noAxe, /\.to\.be\.accessible\(/.test(tests), 'no test asserts `await expect(el).to.be.accessible()`');

  if (/extends CornerstoneFormAssociatedElement\b/.test(source)) {
    if (!/\brunFormControlBaseTests\b.*\(/.test(tests)) {
      problems.push(`${name}: a form control that does not call \`runFormControlBaseTests()\``);
    } else {
      rule(
        known.noFormValue,
        /\bformValue\s*[:,]/.test(tests),
        '`runFormControlBaseTests()` gets no `formValue`, so nothing tests its reset',
      );
    }
  }
  return problems;
}

async function readAll(cwd, patterns) {
  const files = await globby(patterns, { cwd, absolute: true });
  return Promise.all(files.sort().map(async (file) => ({ file, source: await readFile(file, 'utf8') })));
}

export async function analyze({ rootDir = root, known = DEFAULT_KNOWN } = {}) {
  const problems = [];
  const tests = (await readAll(rootDir, ['src/**/*.test.ts'])).map(({ file, source }) => ({
    file: relative(rootDir, file),
    source,
  }));

  const files = new Set(tests.map(({ file }) => file));
  for (const file of [...Object.keys(known.conditions), ...Object.keys(known.skips)]) {
    if (!files.has(file)) {
      problems.push(`${file}: listed in this script, but there is no such test file`);
    }
  }
  for (const { file, source } of tests) {
    problems.push(
      ...countProblems(
        file,
        unexplainedConditions(source),
        known.conditions[file] ?? 0,
        'treats one render mode differently and does not say why. Test both, or put `// SSR: <what differs>` above it',
      ),
      ...countProblems(
        file,
        unexplainedSkips(source),
        known.skips[file] ?? 0,
        'switches a test off and does not say why. Fix it, delete it, or put `// Skipped: <reason and ticket>` above it',
      ),
    );
  }

  const folders = await globby('src/components/*', { cwd: rootDir, absolute: true, onlyDirectories: true });
  const names = folders.map((folder) => basename(folder)).sort();
  for (const folder of folders.sort()) {
    const all = await readAll(folder, ['**/*.ts']);
    const text = (isTest) =>
      all
        .filter(({ file }) => file.endsWith('.test.ts') === isTest)
        .map(({ source }) => source)
        .join('\n');
    problems.push(...componentProblems({ name: basename(folder), source: text(false), tests: text(true) }, known));
  }
  for (const name of new Set([...known.clientOnly, ...known.noAxe, ...known.noFormValue])) {
    if (!names.includes(name)) {
      problems.push(`${name}: listed as an exception, but there is no component by that name`);
    }
  }
  return { problems, components: names.length, files: tests.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // An optional argument points the check at another package root. The test uses it.
  const none = { conditions: {}, skips: {}, clientOnly: [], noAxe: [], noFormValue: [] };
  const { problems, components, files } = await analyze(
    process.argv[2] ? { rootDir: resolve(process.argv[2]), known: none } : {},
  );
  if (components === 0) {
    problems.push(`no component folders found under ${join(process.argv[2] ?? root, 'src/components')}`);
  }
  if (problems.length > 0) {
    console.log(problems.map((problem) => `❌ ${problem}.`).join('\n'));
    console.log(`\nFAILED: ${problems.length} problem(s). The rules are in docs/standards/testing.md.`);
    process.exitCode = 1;
  } else {
    const total = (counts) => Object.values(counts).reduce((sum, count) => sum + count, 0);
    const { conditions, skips } = DEFAULT_KNOWN;
    console.log(`PASSED: ${files} test files across ${components} components.`);
    console.log(
      `Still to fix: ${total(conditions)} render-mode conditions (UIUX-119), ${total(skips)} tests off (UIUX-494).`,
    );
  }
}
