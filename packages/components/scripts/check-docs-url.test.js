import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./check-docs-url.js', import.meta.url));
const buildTools = dirname(fileURLToPath(import.meta.resolve('@cruglobal/cornerstone-build-tools/site-url.js')));
const globby = dirname(fileURLToPath(import.meta.resolve('globby')));

const PAGES = 'https://cruglobal.github.io/cornerstone-design-system';
const USTECH = 'https://cornerstone.ustech.app';

describe('check-docs-url', () => {
  let repo;

  const write = (file, text) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), text);
  };
  const setHomepage = (homepage) =>
    write('packages/components/package.json', JSON.stringify({ type: 'module', homepage }));
  const check = () =>
    spawnSync(process.execPath, [join(repo, 'packages/components/scripts/check-docs-url.js')], {
      encoding: 'utf8',
      env: { ...process.env, COMPONENTS_DIR: join(repo, 'packages/components') },
    });

  // The script finds its files from its own location, so each test runs a copy inside a small repo.
  beforeEach(() => {
    repo = realpathSync(mkdtempSync(join(tmpdir(), 'check-docs-url-')));
    write('packages/components/scripts/check-docs-url.js', '');
    cpSync(script, join(repo, 'packages/components/scripts/check-docs-url.js'));
    for (const file of ['package.json', 'site-url.js', 'workspace.js']) {
      cpSync(join(buildTools, file), join(repo, 'packages/build-tools', file));
    }
    mkdirSync(join(repo, 'node_modules/@cruglobal'), { recursive: true });
    symlinkSync(join(repo, 'packages/build-tools'), join(repo, 'node_modules/@cruglobal/cornerstone-build-tools'));
    symlinkSync(globby, join(repo, 'node_modules/globby'));
    setHomepage(PAGES);
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('fails on a link to the old ustech address', () => {
    write('plugins/example/SKILL.md', `See\n${USTECH}/components/button\n`);

    const { status, stderr } = check();

    assert.equal(status, 1);
    assert.match(stderr, /plugins\/example\/SKILL\.md:2 {2}dead host `cornerstone\.ustech\.app`/);
  });

  it('allows the ustech address when it is the homepage again', () => {
    setHomepage(USTECH);
    write('plugins/example/SKILL.md', `${USTECH}/components/button\n`);

    const { status, stderr } = check();

    assert.equal(status, 0, stderr);
  });

  it('names the patterns it scanned when it passes', () => {
    write('packages/components/README.md', `${PAGES}\n`);
    write('plugins/example/SKILL.md', `${PAGES}\n`);

    const { status, stdout } = check();

    assert.equal(status, 0);
    assert.match(stdout, /the 2 file\(s\) these patterns match:/);
    assert.match(stdout, /^ {2}packages\/components\/README\.md \(1\)$/m);
    assert.match(stdout, /^ {2}plugins\/\*\*\/\*\.md \(1\)$/m);
    assert.match(stdout, /^ {2}packages\/components\/src\/\*\*\/\*\.ts \(0\)$/m);
  });
});
