import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyze, componentProblems, eventProblems } from './check-conventions.js';

const TAGS = ['summary Text.', 'documentation https://x', 'status stable', 'since 1.0'];

const component = (tags = [], body = '', { styles = '', ...more } = {}) =>
  componentProblems({
    name: 'thing',
    source: `/**\n${[...TAGS, ...tags].map((tag) => ` * @${tag}`).join('\n')}\n */\nclass CsThing {\n${body}\n}`,
    styles,
    internal: new Set(['CsHiddenEvent']),
    ...more,
  });
const fails = (problems, pattern) => {
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], pattern);
};
const passes = (problems) => assert.deepEqual(problems, []);

describe('check-conventions', () => {
  it('passes on this library', async () => {
    const { problems, components, events } = await analyze();
    passes(problems);
    assert.ok(components > 50 && events > 20);
  });

  describe('tags', () => {
    it('fails without a required tag, or with an empty one', () => {
      const problems = componentProblems({
        name: 'thing',
        source: '/**\n * @summary Text.\n * @status\n * @since 1.0\n */',
        styles: '',
        internal: new Set(),
      });
      fails(problems, /missing tag\(s\): @documentation, @status$/);
    });

    it('wants an @event for a public event, with or without a type', () => {
      const fire = 'a() { this.dispatchEvent(new CsAfterShowEvent()); }';
      fails(component([], fire), /no `@event`: cs-after-show/);
      fails(component(['event cs-after-show-all - Other.'], fire), /cs-after-show/);
      passes(component(['event cs-after-show - Text.'], fire));
      passes(component(['event {{ item: { id: string } }} cs-after-show - Text.'], fire));
      passes(component([], 'a() { this.dispatchEvent(new CsHiddenEvent()); }'));
    });

    it('wants a @cssstate for a state it sets or styles', () => {
      const set = "a() { this.customStates.set('open', true); }";
      const styles = ':host(:not(:state(menu-open))) {}';
      fails(component([], set), /no `@cssstate`: open/);
      fails(component(['cssstate open - Text.'], set, { styles }), /no `@cssstate`: menu-open/);
      passes(component(['cssstate open - Text.', 'cssstate menu-open - Text.'], set, { styles }));
    });

    it('wants a @dependency for a component it imports to render', () => {
      const imports = "import '../icon/icon.js';\nimport '../../components/popup/popup.js';";
      fails(component(['dependency cs-icon'], `\n${imports}`), /no `@dependency`: cs-popup/);
      passes(component(['dependency cs-icon', 'dependency cs-popup'], `\n${imports}`));
      passes(component([], "\nimport '../../internal/polyfill.js';\nimport type CsTag from '../tag/tag.js';"));
    });
  });

  describe('attributes', () => {
    it('fails when a property with more than one word names no attribute', () => {
      fails(component([], '@property({ type: Boolean }) withClear = false;'), /withClear \('with-clear'\)/);
      fails(component([], "@property() override fooBar = '';"), /fooBar/);
    });
    it('passes one that does, or that needs none', () => {
      for (const body of [
        "@property({ attribute: 'with-clear', type: Boolean }) withClear = false;",
        '@property({ attribute: false }) dataSource?: Source;',
        '@property({ type: Object }) flipBoundary: Element;',
        '@property() getSymbol: (value: number) => string = () => "";',
        '@property({ type: Number, reflect: true }) tabIndex = 0;',
        "@property() value = '';",
      ]) {
        passes(component([], body));
      }
    });
    it('allows a listed one, until it is fixed', () => {
      const lowercase = ['withClear'];
      passes(component([], '@property() withClear = false;', { lowercase }));
      fails(
        component([], "@property({ attribute: 'with-clear' }) withClear = false;", { lowercase }),
        /no longer one: withClear/,
      );
    });
  });

  describe('event classes', () => {
    const event = ({ name = 'CsAfterShowEvent', type = 'cs-after-show', composed = true, map = type } = {}) =>
      eventProblems({
        name: 'after-show',
        source: `export class ${name} extends Event {
  constructor() {
    super('${type}', { bubbles: true, cancelable: false, composed: ${composed} });
  }
}
declare global {
  interface GlobalEventHandlersEventMap {
    '${map}': ${name};
  }
}`,
      });
    it('passes one written the house way', () => passes(event()));
    it('fails a wrong name, a private event or a missing type', () => {
      fails(event({ type: 'cs-shown' }).slice(0, 1), /named 'cs-after-show', not 'cs-shown'/);
      fails(event({ composed: false }), /composed: true/);
      fails(event({ map: 'other' }), /GlobalEventHandlersEventMap/);
      fails(event({ name: 'AfterShow' }), /one class/);
    });
    it('fails two classes in one file', () => {
      const source = 'class CsAEvent extends Event {}\nclass CsBEvent extends Event {}';
      fails(eventProblems({ name: 'a', source }), /one class/);
    });
    it('lets an internal event stay inside its component', () => {
      const source = "/** @internal */\nclass CsAEvent extends Event { constructor() { super('cs-a', {}); } }";
      passes(eventProblems({ name: 'a', source }));
    });
  });

  describe('run as a script', () => {
    const dir = mkdtempSync(join(tmpdir(), 'check-conventions-'));
    after(() => rmSync(dir, { recursive: true, force: true }));
    const run = () => {
      const script = fileURLToPath(new URL('./check-conventions.js', import.meta.url));
      return spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
    };
    it('fails when it finds no components, and when one is wrong', () => {
      const empty = run();
      assert.equal(empty.status, 1);
      assert.match(empty.stdout, /no component folders/);

      const file = join(dir, 'src/components/thing/thing.ts');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, 'class CsThing {}');
      const wrong = run();
      assert.equal(wrong.status, 1);
      assert.match(wrong.stdout, /thing: missing tag/);
    });
  });
});
