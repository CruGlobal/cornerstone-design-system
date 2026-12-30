import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LitElementRenderer } from '@lit-labs/ssr/lib/lit-element-renderer.js';
import { renderString } from '../dist/unbundled/ssr/render-string.js';

const browserTest = readFileSync(new URL('../src/internal/host-aria-warning.test.ts', import.meta.url), 'utf8');

describe('the warning about ARIA on a wrapper host', () => {
  // Lit leaves `connectedCallback()` out of a server render unless an app turns it on.
  it('does not stop a server render that connects its components', async () => {
    const list = browserTest.match(/const wrappers = \[([^\]]*)\]/);
    assert.ok(list, 'host-aria-warning.test.ts no longer has a `wrappers` list');
    const wrappers = [...list[1].matchAll(/'(cs-[a-z-]+)'/g)].map(([, tag]) => tag);
    assert.ok(wrappers.length > 0, 'the `wrappers` list is empty');

    const connected = new Set();
    const connect = (element) => {
      connected.add(element.localName);
      return { connectedCallback: true };
    };
    LitElementRenderer.renderOptions.push(connect);

    try {
      for (const tag of wrappers) {
        const name = tag.replace('cs-', '');
        await import(`../dist/unbundled/components/${name}/${name}.js`);
        renderString(`<${tag} aria-label="x"></${tag}>`);
        assert.ok(connected.has(tag), `${tag} was not connected`);
      }
    } finally {
      LitElementRenderer.renderOptions.splice(LitElementRenderer.renderOptions.indexOf(connect), 1);
    }
  });
});
