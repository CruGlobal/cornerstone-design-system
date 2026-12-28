import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyze, analyzeRendered, DEFAULT_INTERNAL_SLOTS } from './check-slots.js';

const script = fileURLToPath(new URL('./check-slots.js', import.meta.url));

describe('check-slots', () => {
  let rootDir;

  const component = (name, source, file = `${name}.ts`) => {
    const path = join(rootDir, 'src/components', name, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  };
  const problemsOf = async (name, options = {}) => {
    const results = await analyze({ rootDir, internalSlots: {}, ...options });
    return results.find((result) => result.name === name).problems;
  };

  beforeEach(() => {
    rootDir = realpathSync(mkdtempSync(join(tmpdir(), 'check-slots-')));
  });

  afterEach(() => {
    rmSync(rootDir, { recursive: true, force: true });
  });

  it('passes when every rendered slot is documented and every documented slot is rendered', async () => {
    component(
      'card',
      `/**
        * @slot - The card's content.
        * @slot footer - The card's footer.
        */
       html\`<slot></slot><slot name="footer"></slot>\`;`,
    );

    assert.deepEqual(await problemsOf('card'), []);
  });

  it('names a rendered slot that has no @slot tag', async () => {
    component('card', `/** @slot - The content. */ html\`<slot></slot><slot name="footer"></slot>\`;`);

    assert.deepEqual(await problemsOf('card'), ['undocumented slot(s): footer']);
  });

  it('names a @slot tag whose slot is never rendered', async () => {
    component('card', `/** @slot - The content.\n * @slot header - The header. */ html\`<slot></slot>\`;`);

    assert.deepEqual(await problemsOf('card'), ['documented but never rendered: header']);
  });

  it('treats an unnamed slot as the default slot, documented as "@slot -"', async () => {
    component('card', `/** @summary A card. */ html\`<slot @slotchange=\${this.handleSlotChange}></slot>\`;`);

    assert.deepEqual(await problemsOf('card'), ['undocumented slot(s): - (the default slot)']);
  });

  it('reads the name of a slot whose tag spans lines and holds an arrow function', async () => {
    component(
      'card',
      `/** @slot header - The header. */
       html\`<slot
         @slotchange=\${() => this.requestUpdate()}
         name="header"
       ></slot>\`;`,
    );

    assert.deepEqual(await problemsOf('card'), []);
  });

  it('never reads a ternary condition as a slot name', async () => {
    component(
      'card',
      `/** @slot start - The start.\n * @slot end - The end. */ html\`<slot name=\${side === 'left' ? 'start' : 'end'}></slot>\`;`,
    );

    assert.deepEqual(await problemsOf('card'), []);
  });

  it('maps an empty-string branch to the default slot', async () => {
    component(
      'card',
      `/** @slot - The content.\n * @slot label - The label. */ html\`<slot name=\${named ? 'label' : ''}></slot>\`;`,
    );

    assert.deepEqual(await problemsOf('card'), []);
  });

  for (const [what, source] of [
    ['a literal joined to something else with +', `html\`<slot name=\${position + '-icon'}></slot>\`;`],
    ['a ternary with a branch that is not a literal', `html\`<slot name=\${named ? 'label' : fallback}></slot>\`;`],
    ['a map lookup', `html\`<slot name=\${names['start']}></slot>\`;`],
    ['text glued to an expression', `html\`<slot name="\${side}-icon"></slot>\`;`],
    ['document.createElement', `const slot = document.createElement('slot');`],
    [
      'a const that a parameter shadows',
      `const slotName = 'a';\nconst item = (slotName: string) => html\`<slot name=\${slotName}></slot>\`;`,
    ],
    ['a name declared twice', `const slotName = 'a';\nlet slotName = 'b';\nhtml\`<slot name=\${slotName}></slot>\`;`],
    ['an unquoted name with text glued to an expression', `html\`<slot name=\${side}-icon></slot>\`;`],
    ['a name= with no value', `html\`<slot name= ></slot>\`;`],
    ['a single let binding', `let slotName = 'a';\nhtml\`<slot name=\${slotName}></slot>\`;`],
  ]) {
    it(`leaves ${what} unresolved`, () => {
      const { rendered, unresolved } = analyzeRendered(source);

      assert.equal(unresolved, true);
      assert.deepEqual([...rendered], []);
    });
  }

  for (const [what, source, expected] of [
    ['a plain unquoted name', `html\`<slot name=footer></slot><slot name=header/>\`;`, ['footer', 'header']],
    [
      'a ternary whose condition uses ?. and ??',
      `html\`<slot name=\${this.item?.open ?? fallback ? 'open' : 'closed'}></slot>\`;`,
      ['closed', 'open'],
    ],
    ['a const marked "as const"', `const INNER = 'inner' as const;\nhtml\`<slot name=\${INNER}></slot>\`;`, ['inner']],
    [
      'a const bound to a ternary',
      `const side = rtl ? 'end' : 'start';\nhtml\`<slot name=\${side}></slot>\`;`,
      ['end', 'start'],
    ],
    [
      'a const ternary that wraps onto more lines',
      `const side = isRightToLeft\n  ? 'end'\n  : 'start';\nhtml\`<slot name=\${side}></slot>\`;`,
      ['end', 'start'],
    ],
  ]) {
    it(`reads ${what}`, () => {
      const { rendered, unresolved } = analyzeRendered(source);

      assert.equal(unresolved, false);
      assert.deepEqual([...rendered].sort(), expected);
    });
  }

  it('reports a component folder with no source files', async () => {
    component('card', `html\`<slot name="fixture"></slot>\`;`, 'card.test.ts');

    assert.deepEqual(await problemsOf('card'), ['no source files were read']);
  });

  it('reads name= on the tag only, past expressions with nested braces', () => {
    const { rendered, unresolved } = analyzeRendered(
      `html\`<slot @slotchange=\${() => { if (a) { this.name='x'; } }} class=\${classMap({ a: { b: 1 } })} name="footer"></slot>
            <slot @slotchange=\${() => (this.other.name="y")}></slot>\`;`,
    );

    assert.equal(unresolved, false);
    assert.deepEqual([...rendered].sort(), ['-', 'footer']);
  });

  it('ignores a slot inside an HTML comment', async () => {
    component('card', `/** @slot - The content. */ html\`<slot></slot><!-- <slot name="old"></slot> -->\`;`);

    assert.deepEqual(await problemsOf('card'), []);
  });

  it('counts @slot only at the start of a JSDoc line', async () => {
    component(
      'card',
      `/**\n * @slot - The content. Unlike the old @slot header tag, this one is rendered.\n */\n// See the @slot footer note.\nhtml\`<slot></slot>\`;`,
    );

    assert.deepEqual(await problemsOf('card'), []);
  });

  it('reports an internal entry for a component that does not exist', async () => {
    component('card', `/** @slot - The content. */ html\`<slot></slot>\`;`);

    const results = await analyze({ rootDir, internalSlots: { gone: ['x'] } });
    assert.deepEqual(results.find((result) => result.name === 'gone').problems, [
      'listed in the internal slots, but there is no component folder by that name',
    ]);
  });

  it('exits 1 and names the component and slot when a slot is undocumented', () => {
    component('card', `/** @slot - The content. */ html\`<slot></slot><slot name="footer"></slot>\`;`);

    // The command line uses the real internal list, so the fixture needs every component it names.
    for (const [name, slots] of Object.entries(DEFAULT_INTERNAL_SLOTS)) {
      const internal = slots.map((slot) => `<slot name="${slot}"></slot>`).join('');
      component(name, `/** @slot - The content. */ html\`<slot></slot>${internal}\`;`);
    }

    const result = spawnSync(process.execPath, [script, rootDir], { encoding: 'utf8' });

    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stdout, /❌ card: undocumented slot\(s\): footer/);
    assert.match(result.stdout, /FAILED: slot issues across 1 component\(s\)\./);
  });

  it('exits 1 when it finds no component folders', () => {
    const result = spawnSync(process.execPath, [script, rootDir], { encoding: 'utf8' });

    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stdout, /FAILED: no component folders found/);
  });

  it('enumerates an expression whose branches are string literals', async () => {
    component('card', `/** @slot start - The start. */ html\`<slot name=\${rtl ? 'end' : 'start'}></slot>\`;`);

    assert.deepEqual(await problemsOf('card'), ['undocumented slot(s): end']);
  });

  it('follows a const built from a string literal', async () => {
    component('card', `const INNER = 'inner';\n/** @summary A card. */ html\`<slot name="\${INNER}"></slot>\`;`);

    assert.deepEqual(await problemsOf('card'), ['undocumented slot(s): inner']);
  });

  it('exempts a component from the never-rendered check when a name cannot be resolved', async () => {
    component(
      'pager',
      `/** @slot previous-icon - The previous icon.\n * @slot next-icon - The next icon. */
       const button = (slotName: string) => html\`<slot name=\${slotName}></slot>\`;`,
    );

    const results = await analyze({ rootDir, internalSlots: {} });
    assert.deepEqual(results[0].problems, []);
    assert.equal(results[0].unresolved, true);
  });

  it('ignores slot markup in comments, tests and styles', async () => {
    component(
      'card',
      `/**\n * @slot - The content.\n * Example: <slot name="example"></slot>\n */ html\`<slot></slot>\`;`,
    );
    component('card', `html\`<slot name="fixture"></slot>\`;`, 'card.test.ts');
    component('card', `css\`slot[name='x'] {}\`; const example = '<slot name="styled"></slot>';`, 'card.styles.ts');

    assert.deepEqual(await problemsOf('card'), []);
  });

  it('does not read @slotchange or slot[name=x] selectors as slots', () => {
    const { rendered } = analyzeRendered(
      `@query('slot[name=children]') childrenSlot;\nhtml\`<slot @slotchange=\${this.handleSlotChange}></slot>\`;`,
    );

    assert.deepEqual([...rendered], ['-']);
  });

  it('lets a listed internal slot go undocumented', async () => {
    component('copy', `/** @slot - The trigger. */ html\`<slot></slot><slot name="cs-internal-tooltip"></slot>\`;`);

    assert.deepEqual(await problemsOf('copy', { internalSlots: { copy: ['cs-internal-tooltip'] } }), []);
  });

  it('fails an internal entry that is documented or no longer rendered', async () => {
    component(
      'copy',
      `/** @slot - The trigger.\n * @slot shown - Documented. */ html\`<slot></slot><slot name="shown"></slot>\`;`,
    );

    assert.deepEqual(await problemsOf('copy', { internalSlots: { copy: ['shown', 'gone'] } }), [
      'listed as internal but documented or no longer rendered: gone, shown',
    ]);
  });

  it('passes on the real components', () => {
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /PASSED: rendered slots and documented slots match\./);
  });
});
