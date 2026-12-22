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

describe('the Custom Elements Manifest config', () => {
  let root;
  let modules;
  let events;
  let rawEvents;

  // Runs the analyzer the way `scripts/build.js` does, on a small tree, so the config's module filter runs too.
  before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'cem-config-')));
    const files = {
      'package.json': '{ "name": "fixture", "version": "0.0.0", "type": "module" }',
      'tsconfig.json': '{ "compilerOptions": { "target": "es2022", "module": "nodenext" }, "include": ["src"] }',
      'src/components/button/button.ts': [
        '/**',
        ' * @event cs-show - Cancelable in its class.',
        ' * @event cs-after-show - Not cancelable in its class.',
        ' * @event focus - A native event, with no class in src/events.',
        ' */',
        'export default class CsButton extends HTMLElement {}',
      ].join('\n'),
      'src/components/raw/raw.ts': [
        'export default class CsRaw extends HTMLElement {',
        '  open() {',
        "    this.dispatchEvent(new CustomEvent('cs-show'));",
        '  }',
        '}',
      ].join('\n'),
      'src/events/show.ts': eventClass('CsShowEvent', 'cs-show', true),
      'src/events/after-show.ts': eventClass('CsAfterShowEvent', 'cs-after-show', false),
      'src/components/button/button.styles.ts': 'export default "";',
      'src/components/button/button.test.ts': 'export {};',
      'src/internal/cornerstone-element.ts': 'export default class CornerstoneElement extends HTMLElement {}',
      // What an earlier build leaves behind.
      'src/react/index.ts': 'export { default as CsButton } from "./button/index.js";',
      'src/react/button/index.ts': 'export { default } from "../../components/button/button.js";',
    };
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
    }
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
      'events/show.js',
      'internal/cornerstone-element.js',
    ]);
  });

  it('marks each cs- event cancelable or not, from its class, and leaves native events unmarked', () => {
    assert.deepEqual(events, { 'cs-show': true, 'cs-after-show': false, focus: undefined });
  });

  it('leaves a cs- event unmarked when the component dispatches a plain CustomEvent instead of the class', () => {
    assert.deepEqual(
      rawEvents.map((event) => [event.name, event.cancelable]),
      [['cs-show', undefined]],
    );
  });
});
