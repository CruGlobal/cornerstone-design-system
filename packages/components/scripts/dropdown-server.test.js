import assert from 'node:assert/strict';
import { it } from 'node:test';
import { LitElementRenderer } from '@lit-labs/ssr/lib/lit-element-renderer.js';
import '../dist/unbundled/components/dropdown/dropdown.js';
import { renderString } from '../dist/unbundled/ssr/render-string.js';

// Lit leaves `connectedCallback()` out of a server render unless an app turns it on. With it on, looking inside the
// shadow root there throws.
it('renders an open dropdown on a server that connects its components', () => {
  const connect = () => ({ connectedCallback: true });
  LitElementRenderer.renderOptions.push(connect);

  try {
    const markup = renderString('<cs-dropdown open><cs-dropdown-item>One</cs-dropdown-item></cs-dropdown>');
    assert.match(String(markup), /role="menu"/);
  } finally {
    LitElementRenderer.renderOptions.splice(LitElementRenderer.renderOptions.indexOf(connect), 1);
  }
});
