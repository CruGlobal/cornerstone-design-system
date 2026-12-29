import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'validate-tokens-'));
after(() => rmSync(dir, { recursive: true, force: true }));
mkdirSync(join(dir, 'sys'));
mkdirSync(join(dir, 'cmp'));

const color = ($value) => ({ $type: 'color', $value });
const write = (file, tokens) =>
  writeFileSync(join(dir, file), JSON.stringify(tokens));

/** Validates a small token tree whose `_sys` and `_cmp` colours have these values. */
function validate({
  sys = '{_ref.color.cru.blue}',
  cmp = '{_sys.color.primary}',
}) {
  write('ref.json', { _ref: { color: { cru: { blue: color('#0000ff') } } } });
  write('sys/cru-light.json', { _sys: { color: { primary: color(sys) } } });
  write('cmp/button.json', {
    _cmp: { button: { fill: color(cmp), text: color('{_sys.color.primary}') } },
  });
  const script = fileURLToPath(
    new URL('./validate-tokens.mjs', import.meta.url)
  );
  const { status, stderr } = spawnSync(process.execPath, [script, dir], {
    encoding: 'utf8',
  });
  return { status, stderr };
}

describe('the token layers', () => {
  it('pass when each aliases the one below it', () => {
    assert.equal(validate({}).status, 0);
  });
  for (const [name, tokens, code] of [
    ['_cmp aliases _ref', { cmp: '{_ref.color.cru.blue}' }, 'E2'],
    ['_cmp aliases _cmp', { cmp: '{_cmp.button.text}' }, 'E2'],
    ['_sys aliases _cmp', { sys: '{_cmp.button.text}' }, 'E1'],
    ['a raw colour is outside _ref', { cmp: '#ff0000' }, 'E3'],
    ['an alias leads nowhere', { cmp: '{_sys.color.missing}' }, 'E4'],
  ]) {
    it(`fail when ${name}`, () => {
      const { status, stderr } = validate(tokens);
      assert.equal(status, 1);
      assert.match(stderr, new RegExp(`${code} `));
    });
  }
});
