import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it, mock } from 'node:test';
import { generateAgentSkill } from './agent-skill.js';

describe('the framework guides in the agent skill', () => {
  let root;
  let guides;

  // Runs the whole generator on a small content folder. It holds only the framework guides, so the generator
  // warns about every other page it lists by name; those warnings are silenced here.
  before(async () => {
    root = mkdtempSync(join(tmpdir(), 'agent-skill-'));
    const page = { customElement: true, tagName: 'cs-page', slots: [{ name: 'header' }] };
    const files = {
      'custom-elements.json': JSON.stringify({
        modules: [{ path: 'components/page/page.js', declarations: [page] }],
      }),
      'content/components/page.md': '---\ntitle: Page\n---\n',
      'content/frameworks/index.md': '---\ntitle: Frameworks\n---\n',
      'content/frameworks/notes.txt': 'Not a guide.',
      'content/frameworks/react.md': '---\ntitle: React\n---\n\nUse it in React.\n',
      'content/frameworks/brand-new.md': '---\ntitle: Brand New\n---\n\nUse it in Brand New.\n',
    };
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
    guides = join(root, 'skill/references/frameworks');
  });

  after(() => rmSync(root, { recursive: true, force: true }));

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
});
