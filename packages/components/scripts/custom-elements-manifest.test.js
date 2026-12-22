import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const config = fileURLToPath(new URL('../custom-elements-manifest.js', import.meta.url));
const cem = createRequire(import.meta.url).resolve('@custom-elements-manifest/analyzer/cem.js');

/** An event class written the way `src/events/` writes them. */
const eventClass = (className, name, cancelable) =>
  `export class ${className} extends Event {
  constructor() {
    super('${name}', { bubbles: true, cancelable: ${cancelable}, composed: true });
  }
}`;

const fixtureBase = {
  'package.json': '{ "name": "fixture", "version": "0.0.0", "type": "module" }',
  'tsconfig.json': '{ "compilerOptions": { "target": "es2022", "module": "nodenext" }, "include": ["src"] }',
};

/** Writes `files` into a new temporary folder and returns its path. */
function writeFixture(files) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'cem-config-')));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}

describe('the Custom Elements Manifest config', () => {
  let root;
  let modules;
  let events;
  let rawEvents;

  // Runs the analyzer the way `scripts/build.js` does, on a small tree, so the config's module filter runs too.
  before(() => {
    root = writeFixture({
      ...fixtureBase,
      'src/components/button/button.ts': [
        '/**',
        ' * @event cs-show - Cancelable in its class.',
        ' * @event cs-after-show - Not cancelable in its class.',
        ' * @event focus - A native event, with no class in src/events.',
        ' * @event cs-load - Its class passes no options.',
        ' * @event cs-select - Its class quotes the cancelable key.',
        ' */',
        'export default class CsButton extends HTMLElement {}',
      ].join('\n'),
      // Ways to send a plain event under a name that has a class: three documented like a real one, and `cs-load`
      // with no `@event` line at all.
      'src/components/raw/raw.ts': [
        '/**',
        ' * @event {{ source: Element }} cs-show - Documented with a detail type.',
        ' * @event cs-after-show - Sent through a variable.',
        ' * @event cs-hide - Sent from an arrow field.',
        ' */',
        'export default class CsRaw extends HTMLElement {',
        '  open() {',
        "    this.dispatchEvent(new CustomEvent('cs-show'));",
        "    this.dispatchEvent(new CustomEvent('cs-load'));",
        "    const after = new CustomEvent('cs-after-show');",
        '    this.dispatchEvent(after);',
        '  }',
        "  close = () => this.dispatchEvent(new Event('cs-hide'));",
        '}',
      ].join('\n'),
      'src/events/hide.ts': eventClass('CsHideEvent', 'cs-hide', true),
      // No options at all, which the DOM reads as not cancelable.
      'src/events/load.ts':
        "export class CsLoadEvent extends Event {\n  constructor() {\n    super('cs-load');\n  }\n}",
      'src/events/show.ts': eventClass('CsShowEvent', 'cs-show', true),
      'src/events/after-show.ts': eventClass('CsAfterShowEvent', 'cs-after-show', false),
      // A quoted key is still the `cancelable` option.
      'src/events/select.ts':
        "export class CsSelectEvent extends Event {\n  constructor() {\n    super('cs-select', { 'cancelable': true });\n  }\n}",
      'src/components/button/button.styles.ts': 'export default "";',
      'src/components/button/button.test.ts': 'export {};',
      'src/internal/cornerstone-element.ts': 'export default class CornerstoneElement extends HTMLElement {}',
      // What an earlier build leaves behind.
      'src/react/index.ts': 'export { default as CsButton } from "./button/index.js";',
      'src/react/button/index.ts': 'export { default } from "../../components/button/button.js";',
    });
    execFileSync(process.execPath, [cem, 'analyze', '--config', config], {
      cwd: root,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const manifest = JSON.parse(readFileSync(join(root, 'dist/bundled/custom-elements.json'), 'utf8'));
    modules = manifest.modules.map((module) => module.path).sort();
    const declarations = manifest.modules.flatMap((module) => module.declarations ?? []);
    const button = declarations.find((d) => d.name === 'CsButton');
    events = Object.fromEntries(button.events.map((event) => [event.name, event.cancelable]));
    rawEvents = declarations.find((d) => d.name === 'CsRaw').events;
  });

  after(() => rmSync(root, { recursive: true, force: true }));

  it('leaves out the React wrappers an earlier build wrote to src/react', () => {
    assert.deepEqual(
      modules.filter((path) => path.startsWith('react/')),
      [],
    );
  });

  it('still lists the component and internal modules', () => {
    assert.deepEqual(modules, [
      'components/button/button.js',
      'components/raw/raw.js',
      'events/after-show.js',
      'events/hide.js',
      'events/load.js',
      'events/select.js',
      'events/show.js',
      'internal/cornerstone-element.js',
    ]);
  });

  it('marks each cs- event cancelable or not, from its class, and leaves native events unmarked', () => {
    assert.deepEqual(events, {
      'cs-show': true,
      'cs-after-show': false,
      'cs-load': false,
      'cs-select': true,
      focus: undefined,
    });
  });

  for (const [shape, options] of [
    ['a variable', '{ bubbles: true, cancelable: someVariable, composed: true }'],
    ['a shorthand', '{ bubbles: true, cancelable, composed: true }'],
    ['a spread', '{ ...base }'],
  ]) {
    it(`stops the build when an event class writes cancelable as ${shape}`, () => {
      const broken = writeFixture({
        ...fixtureBase,
        'src/events/show.ts': `export class CsShowEvent extends Event {\n  constructor() {\n    super('cs-show', ${options});\n  }\n}`,
      });

      try {
        assert.throws(
          () => execFileSync(process.execPath, [cem, 'analyze', '--config', config], { cwd: broken, stdio: 'pipe' }),
          (error) => /cs-show: write `cancelable` as a literal true or false/.test(String(error.stderr)),
        );
      } finally {
        rmSync(broken, { recursive: true, force: true });
      }
    });
  }

  it('leaves a cs- event unmarked when the component sends a plain CustomEvent or Event instead of the class', () => {
    assert.deepEqual(Object.fromEntries(rawEvents.map((event) => [event.name, event.cancelable])), {
      'cs-show': undefined,
      'cs-after-show': undefined,
      'cs-hide': undefined,
      'cs-load': undefined,
    });
  });
});
