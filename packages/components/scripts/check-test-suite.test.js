import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyze, componentProblems, unexplainedConditions, unexplainedSkips } from './check-test-suite.js';

const none = { conditions: {}, skips: {}, clientOnly: [], noAxe: [], noFormValue: [] };
const GOOD = `for (const fixture of fixtures) {
  describe(\`with "\${fixture.type}" rendering\`, () => {
    it('is accessible', async () => { await expect(el).to.be.accessible(); });
  });
}`;
const FORM = 'class CsThing extends CornerstoneFormAssociatedElement {}';

const fails = (problems, pattern) => {
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], pattern);
};

describe('check-test-suite', () => {
  it('passes on this library', async () => {
    const { problems, components } = await analyze();
    assert.deepEqual(problems, []);
    assert.ok(components > 50);
  });

  describe('a render-mode condition', () => {
    const early = "if (fixture.type === 'ssr-client-hydrated') {\n  return;\n}";
    it('is found, whichever way it is written', () => {
      for (const line of [
        early,
        "if (fixture.type !== 'client-only') return;",
        "if ('client-only' === fixture.type) {",
        "const skip = fixture.type === 'client-only';",
        `// these fail in CI\n${early}`,
        `// SSR:\n${early}`,
      ]) {
        assert.equal(unexplainedConditions(line).length, 1, line);
      }
      assert.deepEqual(unexplainedConditions(`a();\n${early}`), [2]);
    });
    it('is fine with a reason, or when it is only a label', () => {
      for (const line of [
        `// SSR: the server renders no icon.\n${early}`,
        `// SSR: the server renders no icon,\n// so there is nothing to measure.\n${early}`,
        'describe(`with "${fixture.type}" rendering`, () => {',
        "// fixture.type === 'client-only'",
      ]) {
        assert.deepEqual(unexplainedConditions(line), [], line);
      }
    });
  });

  describe('a skipped test', () => {
    it('is found when it never runs, and needs a reason', () => {
      assert.equal(unexplainedSkips("  it.skip('works', () => {});").length, 1);
      assert.equal(unexplainedSkips("describe.skip('works', () => {});").length, 1);
      assert.equal(unexplainedSkips("xit('works', () => {});").length, 1);
      assert.deepEqual(unexplainedSkips("// Skipped: flaky, UIUX-1.\nit.skip('works', () => {});"), []);
    });
    it('is fine when it skips one browser', () => {
      assert.deepEqual(unexplainedSkips("(isWebkit ? it.skip : it)('works', () => {});"), []);
    });
  });

  describe('a component', () => {
    const problems = (tests, { source = '', known = {} } = {}) =>
      componentProblems({ name: 'thing', source, tests }, { ...none, ...known });

    it('needs both render modes and an accessibility check', () => {
      assert.deepEqual(problems(GOOD), []);
      fails(problems(GOOD.replace('of fixtures', 'of [clientFixture]')), /one render mode/);
      fails(problems(GOOD.replace('be.accessible', 'be.ok')), /to\.be\.accessible/);
    });
    it('needs the base tests and a reset value when it is a form control', () => {
      const call = "runFormControlBaseTests({ tagName: 'cs-thing', formValue: { dirtyValue: 'x' } });";
      const generic = call.replace('(', '<CsThing>(');
      assert.deepEqual(problems(`${GOOD}\n${call}`, { source: FORM }), []);
      assert.deepEqual(problems(`${GOOD}\n${generic}`, { source: FORM }), []);
      fails(problems(GOOD, { source: FORM }), /does not call/);
      fails(problems(`${GOOD}\nrunFormControlBaseTests('cs-thing');`, { source: FORM }), /no `formValue`/);
    });
    it('may be listed, until it no longer needs to be', () => {
      const noAxe = GOOD.replace('be.accessible', 'be.ok');
      assert.deepEqual(problems(noAxe, { known: { noAxe: ['thing'] } }), []);
      fails(problems(GOOD, { known: { noAxe: ['thing'] } }), /no longer needs/);
    });
  });

  describe('the lists of what was already here', () => {
    const dir = mkdtempSync(join(tmpdir(), 'check-test-suite-'));
    after(() => rmSync(dir, { recursive: true, force: true }));
    const FILE = 'src/components/thing/thing.test.ts';
    const put = (file, source) => {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), source);
    };
    const early = "if (fixture.type === 'client-only') {}\n";
    const check = async (conditions) => (await analyze({ rootDir: dir, known: { ...none, conditions } })).problems;
    beforeEach(() => put(FILE, early + GOOD));

    it('allow the known number, and no more or fewer', async () => {
      assert.deepEqual(await check({ [FILE]: 1 }), []);
      fails(await check({}), /thing\.test\.ts: line 1 treats/);
      fails(await check({ [FILE]: 2 }), /1 are left/);
      put(FILE, early + early + GOOD);
      fails(await check({ [FILE]: 1 }), /line 1, line 2 \(1 known\)/);
    });
    it('fail for a file that is gone', async () => {
      fails(await check({ [FILE]: 1, 'src/gone.test.ts': 1 }), /no such test file/);
    });
    it('are not used when the script is pointed somewhere else', () => {
      const script = fileURLToPath(new URL('./check-test-suite.js', import.meta.url));
      const { status, stdout } = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
      assert.equal(status, 1);
      assert.match(stdout, /line 1 treats/);
    });
  });
});
