import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { globbySync } from 'globby';

/**
 * The usage guide's "Events from nested components" note is typed by hand, and it ships in the docs site and
 * the agent skill. These cases fail when the source stops matching what the note says.
 */
const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const EVENTS = ['cs-show', 'cs-after-show', 'cs-hide', 'cs-after-hide'];
const HEADING = '### Events from nested components';

/**
 * Whether `source` sends one of these events as a plain `Event` or `CustomEvent` that does not bubble: one
 * with no options, or with options that do not set `bubbles: true`.
 */
function sendsWithoutBubbling(source) {
  const sent = new RegExp(`new (?:Custom)?Event\\(\\s*['"\`](?:${EVENTS.join('|')})['"\`]([^)]*)\\)`, 'g');

  return [...source.matchAll(sent)].some((match) => !/\bbubbles:\s*true\b/.test(match[1]));
}

const usage = read('../docs/src/content/docs/usage.md');
const start = usage.indexOf(HEADING);
const end = usage.indexOf('\n## ', start);
const note = start === -1 ? '' : usage.slice(start, end === -1 ? undefined : end);

describe('the usage guide note on nested show and hide events', () => {
  it('is on the page, under Events', () => {
    assert.notEqual(start, -1, `usage.md has no "${HEADING}" heading`);
    assert.ok(
      usage.lastIndexOf('\n## ', start) === usage.indexOf('\n## Events\n'),
      'the note is not under "## Events"',
    );
  });

  it('names each event it covers, and tells the reader to check event.target', () => {
    for (const name of EVENTS) {
      assert.ok(note.includes('`' + name + '`'), `the note does not name ${name}`);
    }
    assert.ok(note.includes('event.target'), 'the note does not mention event.target');
  });

  it('is right that the event classes bubble and are composed', () => {
    for (const name of EVENTS) {
      const source = read(`src/events/${name.replace(/^cs-/, '')}.ts`);
      const options = source.match(new RegExp(`super\\('${name}',\\s*\\{([^}]*)\\}`))?.[1] ?? '';

      assert.match(options, /\bbubbles:\s*true\b/, `${name} no longer bubbles; the note says it does`);
      assert.match(options, /\bcomposed:\s*true\b/, `${name} is no longer composed; the note says it is`);
    }
  });

  it('counts a plain event as an exception only when it does not bubble', () => {
    assert.equal(sendsWithoutBubbling("this.dispatchEvent(new CustomEvent('cs-show'));"), true);
    assert.equal(sendsWithoutBubbling("this.dispatchEvent(new Event('cs-hide', { composed: true }));"), true);
    assert.equal(sendsWithoutBubbling("new CustomEvent('cs-show', { bubbles: true, composed: true })"), false);
    assert.equal(sendsWithoutBubbling('this.dispatchEvent(new CsShowEvent());'), false);
    assert.equal(sendsWithoutBubbling("new Event('change', { bubbles: true })"), false);
  });

  it('lists as exceptions exactly the components that send these events without the classes', () => {
    const senders = globbySync('src/components/**/*.ts', { cwd: fileURLToPath(root), ignore: ['**/*.test.ts'] })
      .filter((path) => sendsWithoutBubbling(read(path)))
      .map((path) => `cs-${path.split('/')[2]}`);

    // Only the sentence that says "do not bubble" names an exception. Other sentences may name components too.
    const exceptions = note
      .split(/(?<=\.)\s+/)
      .filter((sentence) => sentence.includes('do not bubble'))
      .flatMap((sentence) => [...sentence.matchAll(/`<(cs-[a-z-]+)>`/g)].map((match) => match[1]));

    assert.deepEqual(
      [...new Set(exceptions)].sort(),
      [...new Set(senders)].sort(),
      'the components the note says "do not bubble" differ from the ones that send a plain event',
    );
  });
});
