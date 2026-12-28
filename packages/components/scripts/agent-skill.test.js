import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it, mock } from 'node:test';
import { generateAgentSkill } from './agent-skill.js';

describe('the framework guides in the agent skill', () => {
  const roots = [];
  let guides;

  // Runs the whole generator on a small content folder. It holds only the framework guides, so the generator
  // warns about every other page it lists by name; those warnings are silenced here.
  async function buildSkill(frameworks) {
    const root = mkdtempSync(join(tmpdir(), 'agent-skill-'));
    roots.push(root);
    mkdirSync(join(root, 'content/frameworks'), { recursive: true });
    const page = { customElement: true, tagName: 'cs-page', slots: [{ name: 'header' }] };
    const files = {
      'custom-elements.json': JSON.stringify({
        modules: [{ path: 'components/page/page.js', declarations: [page] }],
      }),
      'content/components/page.md': '---\ntitle: Page\n---\n',
    };
    for (const [name, text] of Object.entries(frameworks)) {
      files[`content/frameworks/${name}`] = text;
    }
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
    }

    const warn = mock.method(console, 'warn', () => {});
    try {
      await generateAgentSkill({
        outdir: join(root, 'skill'),
        contentDir: join(root, 'content'),
        copyTo: [],
        cemPath: join(root, 'custom-elements.json'),
        baseUrl: 'https://docs.example',
      });
    } finally {
      warn.mock.restore();
    }
    return join(root, 'skill/references/frameworks');
  }

  const react = '---\ntitle: React\n---\n\nUse it in React.\n';

  before(async () => {
    guides = await buildSkill({
      'index.md': '---\ntitle: Frameworks\n---\n',
      'notes.txt': 'Not a guide.',
      'react.md': react,
      'brand-new.md': '---\ntitle: Brand New\n---\n\nUse it in Brand New.\n',
    });
  });

  after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

  it('ships a guide that nobody added to a list', () => {
    assert.ok(existsSync(join(guides, 'brand-new.md')), 'brand-new.md is missing from the skill');
    const guide = readFileSync(join(guides, 'brand-new.md'), 'utf8');
    assert.match(guide, /^# Brand New\n/);
    assert.ok(guide.includes('https://docs.example/frameworks/brand-new\n'), guide);
    assert.ok(guide.includes('Use it in Brand New.'), guide);
  });

  it('ships every guide in the folder, and only the guides', () => {
    assert.deepEqual(readdirSync(guides).sort(), ['brand-new.md', 'react.md']);
  });

  it('leaves out a draft guide', async () => {
    const draft = '---\ntitle: Vue\ndraft: true\n---\n';
    const built = await buildSkill({ 'react.md': react, 'vue.md': draft, 'svelte.mdx': draft });
    assert.deepEqual(readdirSync(built), ['react.md']);
  });

  it('leaves out a file whose name starts with an underscore', async () => {
    const notes = '---\ntitle: Notes\n---\n';
    const built = await buildSkill({ 'react.md': react, '_notes.md': notes, '_notes.mdx': notes });
    assert.deepEqual(readdirSync(built), ['react.md']);
  });

  it('leaves out a hidden file', async () => {
    const built = await buildSkill({ 'react.md': react, '._react.md': 'Not a guide.' });
    assert.deepEqual(readdirSync(built), ['react.md']);
  });

  it('fails when the folder holds no guides', async () => {
    await assert.rejects(buildSkill({}), /No framework guides found in .*content[\\/]frameworks/);
  });

  it('fails when every guide is a draft', async () => {
    await assert.rejects(buildSkill({ 'vue.md': '---\ntitle: Vue\ndraft: true\n---\n' }), /No framework guides found/);
  });

  it('fails on an .mdx guide, which the skill cannot copy', async () => {
    await assert.rejects(buildSkill({ 'react.md': react, 'vue.mdx': react }), /cannot copy frameworks\/vue\.mdx/);
  });

  it('fails on a subfolder, whatever it holds or is called', async () => {
    const error = /Subfolders are not allowed in .*frameworks, whatever they hold/;
    await assert.rejects(buildSkill({ 'react.md': react, 'images/logo.svg': '<svg></svg>' }), error);
    await assert.rejects(buildSkill({ 'react.md': react, '_js/vue.md': react }), error);
  });
});
