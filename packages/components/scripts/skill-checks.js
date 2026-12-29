/**
 * The checks `verify-skills.js` runs that read only what they are given, so each one can be tested on its own.
 */

import fs from 'fs';
import path from 'path';
import { globbySync } from 'globby';

/** The line of `text` that the character at `index` is on, counting from 1. */
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

/** Each `<cs-*>` tag in `text`, opening or closing, that names no component in `components` (names without `cs-`). */
export function unknownTags(text, components) {
  return [...text.matchAll(/<\/?cs-([a-z0-9]+(?:-[a-z0-9]+)*)/g)]
    .filter((match) => !components.has(match[1]))
    .map((match) => ({ name: match[1], line: lineAt(text, match.index) }));
}

// An attribute value: quoted, or a framework's `{...}` with up to one level of braces inside it.
const QUOTED = `"[^"]*"|'[^']*'`;
const BRACED = `\\{(?:[^{}]|\\{[^{}]*\\})*\\}`;
/** An opening tag and everything up to its `>`, over as many lines as it takes. */
const OPENING_TAG = new RegExp(`<cs-([a-z][a-z0-9-]*)(\\s(?:${QUOTED}|${BRACED}|[^"'<>{}])*)>`, 'g');
/** One attribute. The value is consumed with it, so a word inside a value is never read as a name. */
const ATTRIBUTE = new RegExp(`([^\\s"'=<>/{}]+)(?:\\s*=\\s*(${QUOTED}|${BRACED}|[^\\s"'=<>{}]+))?`, 'g');

/**
 * Every `<cs-*>` opening tag in `text` that has attributes. Framework binding syntax, such as `:value`,
 * `@cs-change` or `{...props}`, is left out: it is not an HTML attribute name. `value` is set only when quoted.
 */
export function tagsWithAttributes(text) {
  return [...text.matchAll(OPENING_TAG)].map((match) => {
    const [, suffix, rest] = match;
    const attributes = [...rest.matchAll(ATTRIBUTE)]
      .filter(([, name]) => /^[a-z][a-z0-9-]*$/i.test(name))
      .map(([, name, raw]) => ({
        name,
        value: raw && /^["']/.test(raw) ? raw.slice(1, -1) : undefined,
      }));
    return { tag: `cs-${suffix}`, line: lineAt(text, match.index), attributes };
  });
}

/**
 * The declared value set of a manifest attribute, or null when its type is not a union of string literals.
 * `string`, `number` and booleans are open. `undefined` and `null` only say the attribute is optional.
 */
export function closedSet(attribute) {
  const type = attribute.parsedType?.text ?? attribute.type?.text ?? '';
  const parts = type
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part && part !== 'undefined' && part !== 'null');
  if (parts.length === 0 || !parts.every((part) => /^'[^']*'$/.test(part))) {
    return null;
  }
  return new Set(parts.map((part) => part.slice(1, -1)));
}

/** The files the component skill must hold for `pages`, rows of `[source, section, file name]`. */
export function skillPageFiles(pages) {
  return pages.map(([, section, file]) => path.posix.join('skills/cornerstone/references', section, file));
}

/**
 * Where the two builds' agent files differ. The package ships both, and only one of them is read by the other
 * checks, so each file has to be in both with the same bytes.
 */
export function bundledDifferences(unbundledDir, bundledDir) {
  const list = (cwd) => (fs.existsSync(cwd) ? globbySync(['skills/**', 'llms.txt'], { cwd, dot: true }) : []);
  const unbundled = new Set(list(unbundledDir));
  const bundled = new Set(list(bundledDir));

  return [...new Set([...unbundled, ...bundled])].sort().flatMap((file) => {
    if (!bundled.has(file)) {
      return [{ file, problem: 'is missing from the bundled build' }];
    }
    if (!unbundled.has(file)) {
      return [{ file, problem: 'is missing from the unbundled build' }];
    }
    const same = fs.readFileSync(path.join(unbundledDir, file)).equals(fs.readFileSync(path.join(bundledDir, file)));
    return same ? [] : [{ file, problem: 'differs between the bundled and unbundled builds' }];
  });
}
