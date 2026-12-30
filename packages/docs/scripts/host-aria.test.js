import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const COMPONENTS = '../../components/src/internal/host-aria-warning';

/** The quoted `aria-*` names and `role` in the part of `file` that `pattern` captures. */
function attributesIn(file, pattern) {
  const match = readFileSync(new URL(file, import.meta.url), 'utf8').match(pattern);
  assert.ok(match, `${file} no longer has the text this test looks for: ${pattern}`);
  return [...match[1].matchAll(/['`](aria-[a-z]+|role)['`]/g)].map(([, name]) => name).sort();
}

// The page is written by hand, so this keeps its list, the code and the browser test the same.
describe('the attributes that warn on a wrapper host', () => {
  const code = attributesIn(`${COMPONENTS}.ts`, /const warnedAttributes = \[([^\]]*)\]/);

  it('are the ones the accessibility page lists', () => {
    const page = attributesIn(
      '../src/content/docs/resources/accessibility.md',
      /A wrapper logs a console warning when it carries ([^.]*)\./,
    );
    assert.deepEqual(page, code);
  });

  it('are the ones the browser test covers', () => {
    assert.deepEqual(attributesIn(`${COMPONENTS}.test.ts`, /const attributes = \[([^\]]*)\]/), code);
  });
});
