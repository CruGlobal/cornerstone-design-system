import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { DEFAULTS, mergeGlobsAndExcludes } from '@custom-elements-manifest/analyzer/src/utils/cli-helpers.js';
import { globbySync } from 'globby';
// Run from the package root, as `npm run test:scripts` does: a plugin the config imports reads `./package.json`.
import config from '../custom-elements-manifest.js';

/** The files the analyzer's own glob merge selects under `cwd`. It does not run the analyzer itself. */
const analyzed = (cwd) => globbySync(mergeGlobsAndExcludes({ ...DEFAULTS }, config, {}), { cwd }).sort();

describe('the Custom Elements Manifest config', () => {
  let root;

  before(() => {
    root = mkdtempSync(join(tmpdir(), 'cem-config-'));
    for (const file of [
      'src/components/button/button.ts',
      'src/components/button/button.styles.ts',
      'src/components/button/button.test.ts',
      'src/internal/cornerstone-element.ts',
      // What an earlier build leaves behind.
      'src/react/index.ts',
      'src/react/button/index.ts',
    ]) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), '');
    }
  });

  after(() => rmSync(root, { recursive: true, force: true }));

  it('does not analyze the React wrappers an earlier build wrote to src/react', () => {
    assert.deepEqual(
      analyzed(root).filter((file) => file.startsWith('src/react/')),
      [],
    );
  });

  it('still analyzes the components and the internals they inherit from', () => {
    assert.deepEqual(analyzed(root), ['src/components/button/button.ts', 'src/internal/cornerstone-element.ts']);
  });
});
