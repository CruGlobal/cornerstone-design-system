import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { globbySync } from 'globby';

/**
 * The usage guide's "Events from nested components" note is typed by hand, and it ships in the docs site and
 * the agent skill. These cases check three of its claims against the source: that the note is there and names
 * the four show and hide events, that their event classes bubble and are composed, and that the components it
 * says "do not bubble" are the ones that send these events another way. The rest of the note has no check.
 */
const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const EVENTS = ['cs-show', 'cs-after-show', 'cs-hide', 'cs-after-hide'];
const HEADING = '### Events from nested components';

/**
 * Whether `source` sends one of these events as a plain `Event` or `CustomEvent` that does not bubble out the
 * way the event classes do: one with no options, or with options that do not set both `bubbles: true` and
 * `composed: true`.
 */
function sendsWithoutBubblingOut(source) {
  const sent = new RegExp(`new (?:Custom)?Event\\(\\s*['"\`](?:${EVENTS.join('|')})['"\`]`, 'g');

  return [...source.matchAll(sent)].some((match) => {
    // Read to the parenthesis that closes this call, so a nested call in the options does not end it early.
    let depth = 1;
    let end = match.index + match[0].length;
    while (end < source.length && depth > 0) {
      if (source[end] === '(') {
        depth += 1;
      }
      if (source[end] === ')') {
        depth -= 1;
      }
      end += 1;
    }
    const options = source.slice(match.index + match[0].length, end);

    return !(/\bbubbles:\s*true\b/.test(options) && /\bcomposed:\s*true\b/.test(options));
  });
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

  it('counts a plain event as an exception unless it bubbles and is composed', () => {
    assert.equal(sendsWithoutBubblingOut("this.dispatchEvent(new CustomEvent('cs-show'));"), true);
    assert.equal(sendsWithoutBubblingOut("this.dispatchEvent(new Event('cs-hide', { composed: true }));"), true);
    assert.equal(sendsWithoutBubblingOut("new CustomEvent('cs-show', { bubbles: true })"), true);
    assert.equal(sendsWithoutBubblingOut("new CustomEvent('cs-show', { bubbles: true, composed: true })"), false);
    assert.equal(
      sendsWithoutBubblingOut("new CustomEvent('cs-hide', { detail: read(), bubbles: true, composed: true })"),
      false,
    );
    assert.equal(sendsWithoutBubblingOut('this.dispatchEvent(new CsShowEvent());'), false);
    assert.equal(sendsWithoutBubblingOut("new Event('change', { bubbles: true })"), false);
  });

  it('lists as exceptions exactly the components that send these events without bubbling out', () => {
    const senders = globbySync('src/components/**/*.ts', { cwd: fileURLToPath(root), ignore: ['**/*.test.ts'] })
      .filter((path) => sendsWithoutBubblingOut(read(path)))
      .map((path) => `cs-${path.split('/')[2]}`);

    // Only the sentence that says "do not bubble" names an exception. Other sentences may name components too.
    const exceptions = note
      .split(/(?<=\.)\s+/)
      .filter((sentence) => sentence.includes('do not bubble'))
      .flatMap((sentence) => [...sentence.matchAll(/`<(cs-[a-z-]+)>`/g)].map((match) => match[1]));

    assert.deepEqual(
      [...new Set(exceptions)].sort(),
      [...new Set(senders)].sort(),
      'the components the note says "do not bubble" differ from the ones that send these events without bubbling out',
    );
  });
});
