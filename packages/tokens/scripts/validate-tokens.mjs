#!/usr/bin/env node
// Token validator for Cornerstone Design System.
// Rules: E1-E7 fail; W1-W2 warn. Exits 1 on any error.
// Validates `tokens/` and the brand files in the component library's `tools/brands/`, or the two folders
// given as arguments, which is how its tests run it.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const TOKENS = process.argv[2] ?? join(ROOT, 'tokens');
const BRANDS = process.argv[3] ?? join(ROOT, '../components/tools/brands');

const HEX_RE = /^#[0-9a-fA-F]{3,8}$/;
const RGB_RE = /^(rgb|rgba|hsl|hsla)\(/i;
const ALIAS_RE = /^\{(.+)\}$/;

const errors = [];
const warnings = [];

function err(file, path, msg) {
  errors.push({ file, path, msg });
}

function warn(file, path, msg) {
  warnings.push({ file, path, msg });
}

function readJSON(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function flatten(obj, prefix = '', out = {}) {
  if (obj && typeof obj === 'object' && '$value' in obj && '$type' in obj) {
    out[prefix] = { $type: obj.$type, $value: obj.$value };
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

function resolveAlias(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const match = value.match(ALIAS_RE);
  return match ? match[1] : null;
}

function isRawColor(value) {
  return (
    typeof value === 'string' && (HEX_RE.test(value) || RGB_RE.test(value))
  );
}

/**
 * Converts a file name into a brand slug. Example: tokens/sys/cru-light.json -> 'cru'
 */
function brandFromSysFile(file) {
  const name = basename(file, '.json');
  return name.split('-')[0];
}

// Load ref + all sys + all cmp.
const refMap = flatten(readJSON(join(TOKENS, 'ref.json')));
const cmpFiles = readdirSync(join(TOKENS, 'cmp'))
  .filter((filename) => filename.endsWith('.json'))
  .map((filename) => join(TOKENS, 'cmp', filename));
const cmpMap = {};
for (const cmpFile of cmpFiles) {
  Object.assign(cmpMap, flatten(readJSON(cmpFile)));
}

const sysFiles = readdirSync(join(TOKENS, 'sys'))
  .filter((filename) => filename.endsWith('.json'))
  .map((filename) => join(TOKENS, 'sys', filename));

function validateLeaf(file, path, leaf, namespace, mergedMap) {
  const { $type, $value } = leaf;
  const aliasPath = resolveAlias($value);

  if (aliasPath) {
    // E4 — dangling alias
    if (!(aliasPath in mergedMap)) {
      err(file, path, `E4 dangling alias: \`{${aliasPath}}\` not found`);
      return;
    }
    // E1/E2 — namespace rules
    if (namespace === '_sys' && !aliasPath.startsWith('_ref.')) {
      err(file, path, `E1 sys must alias _ref, got \`{${aliasPath}}\``);
    }
    if (namespace === '_cmp') {
      if (aliasPath.startsWith('_cmp.')) {
        err(
          file,
          path,
          `E2 cmp may not alias other cmp tokens, got \`{${aliasPath}}\``
        );
      } else if (aliasPath.startsWith('_ref.')) {
        err(
          file,
          path,
          `E2 cmp must alias _sys, not _ref directly, got \`{${aliasPath}}\``
        );
      } else if (!aliasPath.startsWith('_sys.')) {
        err(file, path, `E2 cmp must alias _sys, got \`{${aliasPath}}\``);
      }
    }
    // W2 — alias type mismatch
    const target = mergedMap[aliasPath];
    if (target && target.$type !== $type) {
      warn(
        file,
        path,
        `W2 alias type mismatch: ${path} is ${$type} but target is ${target.$type}`
      );
    }
    // W1 — cross-brand alias
    if (namespace === '_sys' && file.includes('/sys/')) {
      const brand = brandFromSysFile(file);
      const match = aliasPath.match(/^_ref\.color\.([a-z-]+)\./);
      if (match) {
        const refBrand = match[1];
        // Only warn when the alias explicitly names a different brand's color palette.
        if (refBrand !== brand) {
          warn(
            file,
            path,
            `W1 cross-brand alias: ${brand}-* mode aliases _ref.color.${refBrand}.*`
          );
        }
      }
    }
  } else {
    // Non-alias literal value
    if (namespace !== '_ref' && $type === 'color' && isRawColor($value)) {
      err(file, path, `E3 raw color literal outside _ref: \`${$value}\``);
    }
  }
}

// 1) Validate ref tokens (no rules other than no dangling self-refs)
for (const [path, leaf] of Object.entries(refMap)) {
  validateLeaf(join(TOKENS, 'ref.json'), path, leaf, '_ref', refMap);
}

/** The value at the end of an alias chain. */
function resolveValue(value, map) {
  const alias = resolveAlias(value);
  return alias && alias in map
    ? resolveValue(map[alias].$value, map)
    : String(value).toLowerCase();
}

const COLOR = '_sys.color.';

/** The surfaces a text, outline or icon colour is named for, so it must not look the same as them. */
function surfacesFor(name) {
  const onInverse = /-on-inverse$|^inverse-on-/.test(name);
  const [, group, state] = name.match(/^(.+)\.on-(.+)$/) ?? [];
  const [, surface] = name.match(/^on-(.+)$/) ?? [];
  const [, outlined] = name.match(/^(.+)-outline$/) ?? [];
  if (onInverse) {
    return ['inverse-surface'];
  }
  if (group) {
    return [`${group}.${state}`];
  }
  if (surface) {
    const base = surface.replace(/-variant$/, '');
    return [surface, `${base}.default`, `${base}-bright`, `${base}-dim`];
  }
  return outlined ? [`${outlined}-container`] : [];
}

// E5 — a colour that cannot be seen on the surface it is named for. Every alias can be legal and still end
// at the same value, so this compares what they resolve to.
function validatePairs(file, sysMap) {
  const map = { ...refMap, ...sysMap };
  for (const [path, leaf] of Object.entries(sysMap)) {
    if (!path.startsWith(COLOR)) {
      continue;
    }
    for (const surface of surfacesFor(path.slice(COLOR.length))) {
      const under = sysMap[COLOR + surface];
      const value = resolveValue(leaf.$value, map);
      if (under && value === resolveValue(under.$value, map)) {
        err(
          file,
          path,
          `E5 same colour as the surface it sits on, \`${surface}\` (${value}), so it cannot be seen`
        );
      }
    }
  }
}

// E6 — light and dark of one brand may differ in colour only.
function validateModes(sysMaps) {
  for (const [file, dark] of sysMaps) {
    if (!file.endsWith('-dark.json')) {
      continue;
    }
    const lightFile = file.replace(/-dark\.json$/, '-light.json');
    const light = sysMaps.get(lightFile) ?? {};
    for (const path of new Set([...Object.keys(light), ...Object.keys(dark)])) {
      const [there, here] = [light[path]?.$value, dark[path]?.$value];
      const missing = there === undefined || here === undefined;
      if (missing || (!path.startsWith(COLOR) && there !== here)) {
        err(
          file,
          path,
          `E6 light has \`${there ?? 'no such token'}\` and dark has \`${
            here ?? 'no such token'
          }\`. Only a colour may differ between them`
        );
      }
    }
  }
}

// E7 — a brand file's colours come from that brand's `_ref` palette, or name the brand they are borrowed from.
function validateBrands() {
  if (!existsSync(BRANDS)) {
    return;
  }
  const palette = (brand) =>
    Object.entries(refMap)
      .filter(([path]) => path.startsWith(`_ref.color.${brand}.`))
      .map(([, { $value }]) => String($value).toLowerCase());
  for (const name of readdirSync(BRANDS).filter((f) => f.endsWith('.json'))) {
    const file = join(BRANDS, name);
    const {
      brand,
      hues = {},
      neutralPoints = {},
      borrowed = {},
    } = readJSON(file);
    const own = palette(brand);
    for (const [hue, hex] of Object.entries({ ...neutralPoints, ...hues })) {
      const from = borrowed[hue];
      if (!(from ? palette(from) : own).includes(hex.toLowerCase())) {
        err(
          file,
          `hues.${hue}`,
          `E7 ${hex} is not in \`_ref.color.${
            from ?? brand
          }\`. Use a colour from that palette, or name the brand it comes from in \`borrowed\``
        );
      }
    }
  }
}

// 2) Validate each sys mode file with merged map (ref + this sys file + cmp)
const sysMaps = new Map();
for (const sysFile of sysFiles) {
  const sysMap = flatten(readJSON(sysFile));
  const merged = { ...refMap, ...sysMap, ...cmpMap };
  for (const [path, leaf] of Object.entries(sysMap)) {
    validateLeaf(sysFile, path, leaf, '_sys', merged);
  }
  validatePairs(sysFile, sysMap);
  sysMaps.set(sysFile, sysMap);
}

validateModes(sysMaps);
validateBrands();

// 3) Validate cmp files using ref + ALL sys merged (so any alias to _sys.* must exist in at least the union — same value across modes by convention).
const allSys = {};
for (const sysFile of sysFiles) {
  Object.assign(allSys, flatten(readJSON(sysFile)));
}
for (const cmpFile of cmpFiles) {
  const thisCmp = flatten(readJSON(cmpFile));
  const merged = { ...refMap, ...allSys, ...thisCmp };
  for (const [path, leaf] of Object.entries(thisCmp)) {
    validateLeaf(cmpFile, path, leaf, '_cmp', merged);
  }
}

// Report
const rel = (filePath) => filePath.replace(ROOT + '/', '');

if (errors.length) {
  console.error('\nERRORS:');
  for (const error of errors) {
    console.error(`  ${rel(error.file)}  ${error.path}\n    ${error.msg}`);
  }
}
if (warnings.length) {
  console.error('\nWARNINGS:');
  for (const warning of warnings) {
    console.error(
      `  ${rel(warning.file)}  ${warning.path}\n    ${warning.msg}`
    );
  }
}

console.error(
  `\n${errors.length} error${errors.length === 1 ? '' : 's'}, ${
    warnings.length
  } warning${warnings.length === 1 ? '' : 's'}`
);

process.exit(errors.length > 0 ? 1 : 0);
