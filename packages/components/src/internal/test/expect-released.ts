import { aTimeout, expect } from '@open-wc/testing';
import { executeServerCommand } from '@web/test-runner-commands';

declare global {
  interface Window {
    /** Where the test runner keeps what a page logged, to print at the end of the run. */
    __wtr_browser_logs__?: { logs: unknown[] };
  }
}

/** Removes an element from the page and hands back only a weak reference, so no variable here keeps it alive. */
async function createAndRemove(create: () => Promise<Element>) {
  const element = await create();
  await aTimeout(0);
  element.remove();
  return new WeakRef(element);
}

/**
 * Fails if an element is still in memory after it leaves the page. `create` puts it on the page and returns it.
 *
 * The real console has to be in place, not a stub: a browser keeps every object it logs alive, and so does a stub. What
 * `create` logs is taken back out of the run's output.
 */
export async function expectReleased(create: () => Promise<Element>) {
  const logs = window.__wtr_browser_logs__?.logs;
  const logged = logs?.length ?? 0;
  const reference = await createAndRemove(create);
  logs?.splice(logged);

  // One request does not promise to collect everything, so ask a few times before calling it a leak.
  for (let attempt = 0; attempt < 5 && reference.deref(); attempt++) {
    await executeServerCommand('request-gc');
    await aTimeout(0);
  }

  expect(reference.deref() === undefined, 'the element was released').to.be.true;
}
