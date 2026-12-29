import { nextFrame } from '@open-wc/testing';
import { executeServerCommand } from '@web/test-runner-commands';

/** One node of an engine's own accessibility tree, as Playwright's `page.accessibility.snapshot()` reports it. */
export interface AxNode {
  role: string;
  name: string;
  /**
   * The ARIA description in Chromium and Firefox. In WebKit this field is not the ARIA description: it is missing for
   * a native `<button aria-describedby>`, and on a range `cs-slider` thumb it holds part of the name. Never assert on
   * it in WebKit.
   */
  description?: string;
  expanded?: boolean;
  haspopup?: string;
  /** `aria-pressed` on a toggle button. */
  pressed?: boolean | 'mixed';
  children?: AxNode[];
}

type AxNodeResult = AxNode | { missing: true } | { notInTree: true };

/**
 * The accessibility tree node of the first element matching `selector`, or `null` when that element is not in the
 * tree. Read through the `ax-node` command in `web-test-runner.config.js`. Playwright selectors pierce open shadow
 * roots, so `#save [part~="button"]` reaches a `cs-button`'s inner button.
 *
 * Unlike `a11ySnapshot`, this keeps nodes that have nothing to say, so a node that is out of the tree reads as `null`
 * rather than as one that is in it but empty. It throws when nothing matches, where `a11ySnapshot` reads the whole page.
 *
 * On Linux WebKit the snapshot of a generic element, such as a `div` or a `cs-*` host, comes back empty and reads as
 * `null`, though a control such as a button reads as it does elsewhere. So in WebKit, read controls only, or check the
 * DOM. Use `axNodeInTree()` wherever a node is expected.
 */
export async function axNode(selector: string): Promise<AxNode | null> {
  // Firefox and WebKit update their accessibility trees when they render, so wait for two frames after a DOM change.
  await nextFrame();
  await nextFrame();

  const result = await executeServerCommand<AxNodeResult, { selector: string }>('ax-node', { selector });

  if ('missing' in result) {
    throw new Error(`No element matches ${selector}`);
  }

  return 'notInTree' in result ? null : result;
}

/** The node of an element that must be in the accessibility tree. Fails with a clear message when it is not. */
export async function axNodeInTree(selector: string): Promise<AxNode> {
  const node = await axNode(selector);

  if (!node) {
    throw new Error(`${selector} has no node in the accessibility tree`);
  }

  return node;
}

/** The text a node and its descendants show, read from the leaves of the tree. */
export function axText(node: AxNode): string {
  const text = node.children?.length ? node.children.map(axText).join(' ') : (node.name ?? '');
  return text.replace(/\s+/g, ' ').trim();
}
