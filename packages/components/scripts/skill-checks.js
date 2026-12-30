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

const TAG_START = /<cs-([a-z][a-z0-9-]*)(?=\s)/g;
const QUOTED = /"[^"]*"|'[^']*'/y;
const BRACE_OPEN = /\$?\{/y;
const NAME = /[^\s"'=<>/{}]+/y;
const EQUALS = /\s*=\s*/y;
/** What can hold a brace that does not count: a comment or a string inside a framework's `{...}`. */
const COMMENT_OR_STRING = /\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/y;

/** The text that the sticky `pattern` matches at `index`, or an empty string. */
function matchAt(pattern, text, index) {
  pattern.lastIndex = index;
  return pattern.exec(text)?.[0] ?? '';
}

/** A framework's `{...}` or `${...}` at `index`, however deep it nests, or an empty string. */
function bracedAt(text, index) {
  const open = matchAt(BRACE_OPEN, text, index);
  if (!open) {
    return '';
  }
  let depth = 1;
  let end = index + open.length;
  while (end < text.length && depth > 0) {
    const skipped = matchAt(COMMENT_OR_STRING, text, end);
    if (!skipped) {
      depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
    }
    end += skipped.length || 1;
  }
  return text.slice(index, end);
}

/** The attributes from `index` up to the tag's `>`. Each value is read with its name, so no word in it is a name. */
function attributesAt(text, index) {
  const attributes = [];
  while (index < text.length && !'<>'.includes(text[index])) {
    const skipped = bracedAt(text, index) || matchAt(QUOTED, text, index);
    const name = skipped ? '' : matchAt(NAME, text, index);
    index += skipped.length || name.length || 1;
    if (!name) {
      continue;
    }
    const equals = matchAt(EQUALS, text, index);
    index += equals.length;
    const quoted = equals && matchAt(QUOTED, text, index);
    index += equals ? (quoted || bracedAt(text, index) || matchAt(NAME, text, index)).length : 0;
    attributes.push({ name, value: quoted ? quoted.slice(1, -1) : undefined });
  }
  return attributes;
}

/**
 * Every `<cs-*>` opening tag in `text` that has attributes. Framework binding syntax, such as `:value`,
 * `@cs-change` or `{...props}`, is left out: it is not an HTML attribute name. `value` is set only when quoted.
 * A tag that never closes still gives the attributes read so far, so a broken tag is not skipped.
 */
export function tagsWithAttributes(text) {
  return [...text.matchAll(TAG_START)].map((match) => ({
    tag: `cs-${match[1]}`,
    line: lineAt(text, match.index),
    attributes: attributesAt(text, match.index + match[0].length).filter(({ name }) => /^[a-z][a-z0-9-]*$/i.test(name)),
  }));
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
