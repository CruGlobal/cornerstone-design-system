import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyze, analyzeRendered } from './check-slots.js';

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
    component('card', `css\`/* <slot name="styled"> */\`;`, 'card.styles.ts');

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
