import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { bundledDifferences, closedSet, skillPageFiles, tagsWithAttributes, unknownTags } from './skill-checks.js';

describe('unknownTags', () => {
  const components = new Set(['button', 'dropdown-item']);

  it('should report a made-up tag, opening or closing, with its line', () => {
    const text = 'Use `<cs-button>`.\nNot a `<cs-menu>`.\n<cs-dropdown-item>x</cs-dropdown-itm>';

    assert.deepEqual(unknownTags(text, components), [
      { name: 'menu', line: 2 },
      { name: 'dropdown-itm', line: 3 },
    ]);
  });

  it('should pass real tags and a wildcard such as <cs-*>', () => {
    assert.deepEqual(unknownTags('<cs-button size="s"></cs-button> and every `<cs-*>` tag', components), []);
  });
});

describe('tagsWithAttributes', () => {
  it('should read a tag split over lines', () => {
    assert.deepEqual(tagsWithAttributes('Text\n<cs-button\n  removable\n  variant="brand"\n>'), [
      {
        tag: 'cs-button',
        line: 2,
        attributes: [
          { name: 'removable', value: undefined },
          { name: 'variant', value: 'brand' },
        ],
      },
    ]);
  });

  it('should not read a word inside a quoted value as an attribute, or stop at a > inside one', () => {
    const [{ attributes }] = tagsWithAttributes(`<cs-input label="Choose a > b now" hint='pick one'>`);

    assert.deepEqual(
      attributes.map((attribute) => attribute.name),
      ['label', 'hint'],
    );
  });

  it('should keep a camelCase name, so that it gets reported', () => {
    assert.equal(tagsWithAttributes('<cs-button withCaret>')[0].attributes[0].name, 'withCaret');
  });

  it('should leave out framework bindings', () => {
    const [{ attributes }] = tagsWithAttributes('<cs-input {...field} :value="v" @cs-input="f" onClick={() => go()}>');

    assert.deepEqual(attributes, [{ name: 'onClick', value: undefined }]);
  });

  it('should read a tag whose handler nests braces, quotes one, or never closes them', () => {
    for (const handler of ['{() => { a({ b: { c: 1 } }); }}', "{() => log('}')}", '{() => log(1)']) {
      const [{ attributes }] = tagsWithAttributes(`<cs-button size="zz" onClick=${handler}>`);

      assert.deepEqual(attributes[0], { name: 'size', value: 'zz' }, handler);
      assert.deepEqual(
        attributes.map((attribute) => attribute.name),
        ['size', 'onClick'],
        handler,
      );
    }
  });

  it('should read an attribute after a nested handler', () => {
    const [{ attributes }] = tagsWithAttributes('<cs-button onClick={() => { a({ b: 1 }); }} size="zz">');

    assert.deepEqual(attributes[1], { name: 'size', value: 'zz' });
  });

  it('should not read a word inside a Lit binding, a JSX comment or a spread as an attribute', () => {
    for (const binding of ['?disabled=${loading}', '${spread(rest)}', "{/* don't } */}", '{...register("x")}']) {
      const [{ attributes }] = tagsWithAttributes(`<cs-input ${binding} size="s">`);

      assert.deepEqual(attributes, [{ name: 'size', value: 's' }], binding);
    }
  });
});

describe('closedSet', () => {
  it('should close an optional attribute', () => {
    assert.deepEqual(closedSet({ type: { text: "'x' | 'y' | undefined" } }), new Set(['x', 'y']));
  });

  it('should read the resolved union when the type is an alias', () => {
    const attribute = { type: { text: 'PlaybackDirection' }, parsedType: { text: "'normal' | 'reverse'" } };

    assert.deepEqual(closedSet(attribute), new Set(['normal', 'reverse']));
  });

  it('should leave open types alone', () => {
    for (const text of ['string | undefined', "'auto' | number", 'boolean', 'undefined']) {
      assert.equal(closedSet({ type: { text } }), null, text);
    }
  });
});

describe('skillPageFiles', () => {
  it('should name where each listed page lands in the component skill', () => {
    const pages = [
      ['theming-overview.md', '', 'theming-overview.md'],
      ['utilities/color.md', 'utilities', 'color.md'],
    ];

    assert.deepEqual(skillPageFiles(pages), [
      'skills/cornerstone/references/theming-overview.md',
      'skills/cornerstone/references/utilities/color.md',
    ]);
  });
});

describe('bundledDifferences', () => {
  let root;

  const write = (file, content) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  };
  const differences = () => bundledDifferences(join(root, 'unbundled'), join(root, 'bundled'));

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'skill-checks-'));
    for (const build of ['unbundled', 'bundled']) {
      write(`${build}/llms.txt`, 'llms');
      write(`${build}/skills/cornerstone/SKILL.md`, 'skill');
    }
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('should pass two builds that match', () => {
    assert.deepEqual(differences(), []);
  });

  it('should report a file missing from either build, and one that was cut short', () => {
    write('unbundled/skills/cornerstone/references/themes.md', 'themes');
    write('bundled/skills/cornerstone/references/support.md', 'support');
    write('bundled/llms.txt', 'll');

    assert.deepEqual(differences(), [
      { file: 'llms.txt', problem: 'differs between the bundled and unbundled builds' },
      { file: 'skills/cornerstone/references/support.md', problem: 'is missing from the unbundled build' },
      { file: 'skills/cornerstone/references/themes.md', problem: 'is missing from the bundled build' },
    ]);
  });

  it('should report every file when the bundled build has none', () => {
    rmSync(join(root, 'bundled'), { recursive: true });

    assert.equal(differences().length, 2);
  });
});
