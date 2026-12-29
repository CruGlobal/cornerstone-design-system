import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { DOCS_URL } from '@cruglobal/cornerstone-build-tools/site-url.js';
import { builtAgentFiles, checkDocsLinks, checkDocsLinksIn } from './agent-skill-links.js';

describe('checkDocsLinks', () => {
  let docs;

  before(() => {
    docs = mkdtempSync(join(tmpdir(), 'agent-skill-links-'));
    for (const file of [
      'src/content/docs/index.mdx',
      'src/content/docs/components/button.md',
      'src/content/docs/components/index.md',
      'public/assets/images/logo.svg',
      'public/dist/llms.txt',
      'public/.well-known/site.json',
      'src/content/docs/resources/README.md',
    ]) {
      mkdirSync(dirname(join(docs, file)), { recursive: true });
      writeFileSync(join(docs, file), '');
    }
  });

  after(() => rmSync(docs, { recursive: true, force: true }));

  it('should accept a page, a section index, the home page and an asset', () => {
    const text = [
      `See [Button](${DOCS_URL}/components/button#sizes) and ${DOCS_URL}/components/.`,
      `**Documentation:** ${DOCS_URL}/components/button`,
      `<img src="${DOCS_URL}/assets/images/logo.svg"> on ${DOCS_URL}`,
    ].join('\n');

    assert.deepEqual(checkDocsLinks(text, docs), { checked: 5, broken: [] });
  });

  it('should report a missing page and a missing asset with their lines', () => {
    const page = `${DOCS_URL}/components/no-such-page`;
    const image = `${DOCS_URL}/assets/images/layout-anatomy.svg`;

    assert.deepEqual(checkDocsLinks(`Intro\n[Date](${page})\n<!-- ![Anatomy](${image}) -->`, docs), {
      checked: 2,
      broken: [
        { line: 2, url: page },
        { line: 3, url: image },
      ],
    });
  });

  it('should not accept a folder in public as a page', () => {
    assert.equal(checkDocsLinks(`${DOCS_URL}/assets/images`, docs).broken.length, 1);
  });

  it('should ignore links to other sites', () => {
    assert.deepEqual(checkDocsLinks('[Lit](https://lit.dev/nothing-here)', docs), { checked: 0, broken: [] });
  });

  // One link to a line, so a rule that stops working fails on the ending it was for.
  for (const [name, wrap] of [
    ['bold text', (url) => `**${url}**`],
    ['italic text', (url) => `_${url}_`],
    ['an exclamation', (url) => `Read ${url}!`],
    ['a sentence', (url) => `Read ${url}.`],
    ['a tag', (url) => `<td>${url}</td>`],
    ['a brace', (url) => `{${url}}`],
    ['a bracket', (url) => `[${url}]`],
    ['a table cell', (url) => `|${url}|`],
    ['a backslash', (url) => `${url}\\`],
    ['a query', (url) => `${url}?tab=api#sizes`],
  ]) {
    it(`should end a bare link before ${name}`, () => {
      assert.deepEqual(checkDocsLinks(wrap(`${DOCS_URL}/components/button`), docs), { checked: 1, broken: [] });
    });
  }

  it('should read a Markdown target and a quoted address to their ends', () => {
    const text = [`[a](${DOCS_URL}/components/button})`, `<a href="${DOCS_URL}/components/button_">`].join('\n');

    assert.deepEqual(checkDocsLinks(text, docs).broken, [
      { line: 1, url: `${DOCS_URL}/components/button}` },
      { line: 2, url: `${DOCS_URL}/components/button_` },
    ]);
  });

  it('should ignore a site whose address only starts the same', () => {
    assert.equal(checkDocsLinks(`${DOCS_URL}-figma/start ${DOCS_URL}.example/start`, docs).checked, 0);
  });

  it('should accept a dotfile in public, and a page at its lowercased name', () => {
    const text = `${DOCS_URL}/.well-known/site.json ${DOCS_URL}/resources/readme`;

    assert.deepEqual(checkDocsLinks(text, docs), { checked: 2, broken: [] });
  });

  it('should report a page or an asset spelled in the wrong case', () => {
    const text = `${DOCS_URL}/components/Button ${DOCS_URL}/assets/images/Logo.svg`;

    assert.equal(checkDocsLinks(text, docs).broken.length, 2);
  });

  it("should not accept the docs site's ignored copy of the package as an asset", () => {
    assert.equal(checkDocsLinks(`${DOCS_URL}/dist/llms.txt`, docs).broken.length, 1);
  });

  it('should find a broken link in a built skill and in llms.txt', () => {
    const build = join(docs, 'build');
    const skill = join(build, 'skills/cornerstone/references/button.md');
    const llms = join(build, 'llms.txt');
    const url = `${DOCS_URL}/components/no-such-page`;
    mkdirSync(dirname(skill), { recursive: true });
    writeFileSync(skill, `# Button\n${url}`);
    writeFileSync(llms, url);
    writeFileSync(join(build, 'custom-elements.json'), url);

    assert.deepEqual(checkDocsLinksIn(builtAgentFiles(build), docs), {
      checked: 2,
      broken: [
        { file: llms, line: 1, url },
        { file: skill, line: 2, url },
      ],
    });
  });
});
