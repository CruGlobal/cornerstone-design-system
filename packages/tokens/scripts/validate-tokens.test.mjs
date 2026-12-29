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
mkdirSync(join(dir, 'brands'));

const color = ($value) => ({ $type: 'color', $value });
const write = (file, tokens) =>
  writeFileSync(join(dir, file), JSON.stringify(tokens));

const BLUE = '{_ref.color.cru.blue}';
/** The same blue, written in capitals. */
const BLUE_CAPS = '{_ref.color.cru.blue-caps}';
const WHITE = '{_ref.color.cru.white}';

/**
 * Validates a small token tree. `sys` and `dark` add to or replace the `_sys` colours of both modes or of dark
 * alone, by dotted name; `weight` is the dark font weight; `brand` adds to the brand file.
 */
function validate({
  sys = {},
  dark = {},
  weight = 400,
  cmp = '{_sys.color.primary}',
  brand = {},
} = {}) {
  const mode = (colors, fontWeight) => {
    const tree = {};
    for (const [name, value] of Object.entries(colors)) {
      const keys = name.split('.');
      const last = keys.pop();
      keys.reduce((node, key) => (node[key] ??= {}), tree)[last] = color(value);
    }
    const number = { weight: { $type: 'number', $value: fontWeight } };
    return { _sys: { color: tree, number } };
  };
  const both = { primary: BLUE, 'on-primary': WHITE, ...sys };
  write('ref.json', {
    _ref: {
      color: {
        cru: {
          blue: color('#0000ff'),
          'blue-caps': color('#0000FF'),
          white: color('#ffffff'),
        },
        fl: { green: color('#00ff00') },
      },
    },
  });
  write('sys/cru-light.json', mode(both, 400));
  write('sys/cru-dark.json', mode({ ...both, ...dark }, weight));
  write('cmp/button.json', {
    _cmp: { button: { fill: color(cmp), text: color('{_sys.color.primary}') } },
  });
  write('brands/cru.json', {
    brand: 'cru',
    hues: { blue: '#0000ff' },
    ...brand,
  });
  const script = fileURLToPath(
    new URL('./validate-tokens.mjs', import.meta.url)
  );
  const { status, stderr } = spawnSync(
    process.execPath,
    [script, dir, join(dir, 'brands')],
    { encoding: 'utf8' }
  );
  return { status, stderr };
}

const fails = (name, tokens, code) =>
  it(`fail when ${name}`, () => {
    const { status, stderr } = validate(tokens);
    assert.equal(status, 1, stderr);
    assert.match(stderr, new RegExp(`${code} `));
  });
const passes = (name, tokens) =>
  it(`pass when ${name}`, () => {
    const { status, stderr } = validate(tokens);
    assert.equal(status, 0, stderr);
  });

describe('the token layers', () => {
  passes('each aliases the one below it', {});
  fails('_cmp aliases _ref', { cmp: BLUE }, 'E2');
  fails('_cmp aliases _cmp', { cmp: '{_cmp.button.text}' }, 'E2');
  fails('_sys aliases _cmp', { sys: { primary: '{_cmp.button.text}' } }, 'E1');
  fails('a raw colour is outside _ref', { cmp: '#ff0000' }, 'E3');
  fails('an alias leads nowhere', { cmp: '{_sys.color.missing}' }, 'E4');
});

describe('a colour and its surface', () => {
  fails('on-X is X', { sys: { 'on-primary': BLUE } }, 'E5');
  fails(
    'only the hex case differs',
    { sys: { 'on-primary': BLUE_CAPS } },
    'E5'
  );
  fails(
    'only dark is wrong',
    { dark: { 'on-primary': BLUE } },
    'on-primary\n    E5'
  );
  for (const [name, surface] of [
    ['on-danger', 'danger.default'],
    ['warning.on-pressed', 'warning.pressed'],
    ['on-surface-variant', 'surface-variant'],
    ['on-surface', 'surface-bright'],
    ['on-success-container', 'success-container'],
    ['danger-outline', 'danger-container'],
    ['danger-on-inverse', 'inverse-surface'],
    ['inverse-on-surface', 'inverse-surface'],
  ]) {
    fails(
      `${name} is ${surface}`,
      { sys: { [name]: BLUE, [surface]: BLUE } },
      'E5'
    );
  }
  passes('an outline is the solid colour', {
    sys: { 'danger-outline': BLUE, 'danger.default': BLUE },
  });
});

describe('light and dark', () => {
  passes('only a colour differs', {
    dark: { primary: WHITE, 'on-primary': BLUE },
  });
  fails('a font weight differs', { weight: 700 }, 'E6');
  fails('one has a token the other lacks', { dark: { extra: BLUE } }, 'E6');
});

describe('a brand file', () => {
  const hues = { green: '#00FF00' };
  fails('a colour is from nowhere', { brand: { hues } }, 'E7');
  fails(
    'a neutral point is from nowhere',
    { brand: { neutralPoints: hues } },
    'E7'
  );
  passes('it names the brand it borrows from', {
    brand: { hues, borrowed: { green: 'fl' } },
  });
  fails(
    'that brand does not have it either',
    { brand: { hues: { red: '#ff0000' }, borrowed: { red: 'fl' } } },
    'E7'
  );
});
