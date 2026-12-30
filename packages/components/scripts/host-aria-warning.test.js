import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LitElementRenderer } from '@lit-labs/ssr/lib/lit-element-renderer.js';
import { renderString } from '../dist/unbundled/ssr/render-string.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** The quoted names in the first list that `pattern` finds. */
const listIn = (source, pattern) =>
  [...source.match(pattern)[1].matchAll(/['`]([a-z-]+)['`]/g)].map(([, name]) => name);

describe('the warning about ARIA on a wrapper host', () => {
  it('lists on the accessibility page the same attributes the code checks', () => {
    const code = listIn(read('../src/internal/host-aria-warning.ts'), /const warnedAttributes = \[([^\]]*)\]/);
    const page = listIn(
      read('../../docs/src/content/docs/resources/accessibility.md'),
      /A wrapper logs a console warning when it carries ([^.]*)\./,
    );

    assert.deepEqual(page.sort(), code.sort());
  });

  // Lit leaves `connectedCallback()` out of a server render unless an app turns it on.
  it('does not stop a server render that connects its components', async () => {
    const wrappers = listIn(read('../src/internal/host-aria-warning.test.ts'), /const wrappers = \[([^\]]*)\]/);
    const connect = () => ({ connectedCallback: true });
    LitElementRenderer.renderOptions.push(connect);

    try {
      for (const tag of wrappers) {
        const name = tag.replace('cs-', '');
        await import(`../dist/unbundled/components/${name}/${name}.js`);
        assert.match(renderString(`<${tag} aria-label="x"></${tag}>`), /<template /, tag);
      }
    } finally {
      LitElementRenderer.renderOptions.splice(LitElementRenderer.renderOptions.indexOf(connect), 1);
    }
  });
});
