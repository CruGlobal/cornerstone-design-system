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

describe('the Custom Elements Manifest config', () => {
  let root;
  let modules;

  // Runs the analyzer the way `scripts/build.js` does, on a small tree, so the config's module filter runs too.
  before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'cem-config-')));
    const files = {
      'package.json': '{ "name": "fixture", "version": "0.0.0", "type": "module" }',
      'tsconfig.json': '{ "compilerOptions": { "target": "es2022", "module": "nodenext" }, "include": ["src"] }',
      'src/components/button/button.ts': 'export default class CsButton extends HTMLElement {}',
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
  });

  after(() => rmSync(root, { recursive: true, force: true }));

  it('leaves out the React wrappers an earlier build wrote to src/react', () => {
    assert.deepEqual(
      modules.filter((path) => path.startsWith('react/')),
      [],
    );
  });

  it('still lists the component and internal modules', () => {
    assert.deepEqual(modules, ['components/button/button.js', 'internal/cornerstone-element.js']);
  });
});
