import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { componentsIn, iconsIn, inlineImages } from './preview-page.js';

describe('componentsIn', () => {
  it('finds each component once, in markup and in a script that makes one', () => {
    const html = `<cs-tab-group><cs-tab></cs-tab><cs-tab></cs-tab></cs-tab-group>
      <script>document.createElement('cs-dialog'); el.addEventListener('cs-hide', x);</script>`;
    assert.deepEqual(componentsIn(html), ['dialog', 'tab', 'tab-group']);
  });
});

describe('iconsIn', () => {
  it('finds icons in markup, in data-icon and in options', () => {
    const html = `<cs-icon slot="start" name="settings"></cs-icon><cs-button data-icon="warning">
      <script>toast.create('Hi', { icon: 'error' })</script>`;
    assert.deepEqual(iconsIn(html), ['error', 'settings', 'warning']);
  });

  it('leaves icons from another library alone', () => {
    assert.deepEqual(iconsIn('<cs-icon library="system" name="close"></cs-icon>'), []);
  });
});

describe('inlineImages', () => {
  it('puts a local image in the page, and leaves an address alone', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'preview-page-'));
    try {
      await writeFile(join(dir, 'before.png'), 'x');
      const html = '<img alt="Before" src="before.png"><img src="data:image/png;base64,eQ==">';
      assert.equal(
        await inlineImages(html, dir),
        '<img alt="Before" src="data:image/png;base64,eA=="><img src="data:image/png;base64,eQ==">',
      );
      await assert.rejects(inlineImages('<img src="notes.pdf">', dir), /not a PNG/);
    } finally {
      await rm(dir, { recursive: true });
    }
  });
});
