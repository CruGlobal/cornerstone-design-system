import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import { html as staticHtml, unsafeStatic } from 'lit/static-html.js';
import sinon from 'sinon';
import { type AxNode, axNode, axNodeInTree, axText } from '../../internal/test/ax-node.js';
import { expectAnimationDuration, expectNoMotion } from '../../internal/test/expect-animation-duration.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement, isWebkit, moveMouseOnElement } from '../../internal/test/pointer-utilities.js';
import type CsTooltip from './tooltip.js';

/** An element a tooltip can point at, and what its own content names it. */
interface Anchor {
  kind: string;
  name: string;
  /** The element that owns the anchor's role, as an `axNode` selector. */
  roleElement: string;
  /** The `cs-*` host wrapping the role element, which must stay free of ARIA. */
  wrapper?: string;
  /** Static markup, since the server-rendered fixture cannot take a nested template. */
  markup?: string;
}

const anchors: Anchor[] = [
  {
    kind: 'a text <cs-button>',
    name: 'Save',
    roleElement: '#anchor [part~="button"]',
    wrapper: '#anchor',
    markup: '<cs-button id="anchor">Save</cs-button>',
  },
  {
    kind: 'an icon-only <cs-button>',
    name: 'Settings',
    roleElement: '#anchor [part~="button"]',
    wrapper: '#anchor',
    markup: '<cs-button id="anchor"><cs-icon library="system" name="settings" label="Settings"></cs-icon></cs-button>',
  },
  {
    kind: 'a native <button>',
    name: 'Save',
    roleElement: '#anchor',
    markup: '<button id="anchor">Save</button>',
  },
];

/** Resolves an `axNode` selector in the DOM, stepping into a shadow root at each space. */
function queryDeep(container: HTMLElement, selector: string) {
  const [host, ...inner] = selector.split(' ');
  const element = container.querySelector<HTMLElement>(host)!;
  return inner.length > 0 ? element.shadowRoot!.querySelector<HTMLElement>(inner.join(' '))! : element;
}

function ariaAttributes(element: Element) {
  return [...element.attributes].map((attribute) => attribute.name).filter((name) => name.startsWith('aria-'));
}

/** Waits for every element in the container to finish updating, twice: a tooltip's wiring requests its anchor's update. */
async function settle(container: HTMLElement) {
  const elements = [...container.querySelectorAll('*')].filter(
    (element): element is CsTooltip => 'updateComplete' in element,
  );
  await Promise.all(elements.map((element) => element.updateComplete));
  await Promise.all(elements.map((element) => element.updateComplete));
}

/**
 * The anchor keeps the name its content gives it and is described by the tooltip, on its role element and nowhere
 * else. WebKit's snapshot reports no description, so there the wiring is checked in the DOM alone.
 */
async function expectDescribed(container: HTMLElement, anchor: Anchor, tooltip: CsTooltip) {
  const roleElement = queryDeep(container, anchor.roleElement);
  const node = await axNodeInTree(anchor.roleElement);

  expect(node.name).to.equal(anchor.name);
  if (!isWebkit) {
    expect(node.description).to.equal(tooltip.textContent.trim());
  }
  expect(roleElement.ariaDescribedByElements).to.include(tooltip);
  expect(roleElement.hasAttribute('aria-labelledby')).to.be.false;
  if (anchor.wrapper) {
    expect(ariaAttributes(container.querySelector(anchor.wrapper)!)).to.be.empty;
  }
}

async function expectNotDescribed(container: HTMLElement, anchor: Anchor, tooltip: CsTooltip) {
  const roleElement = queryDeep(container, anchor.roleElement);
  const node = await axNodeInTree(anchor.roleElement);

  expect(node.name).to.equal(anchor.name);
  if (!isWebkit) {
    expect(node.description ?? '').to.equal('');
  }
  expect(roleElement.ariaDescribedByElements ?? []).to.not.include(tooltip);
  expect(roleElement.getAttribute('aria-describedby') ?? '').to.not.include(tooltip.id);
  if (anchor.wrapper) {
    expect(ariaAttributes(container.querySelector(anchor.wrapper)!)).to.be.empty;
  }
}

/**
 * The closed tooltip is not rendered and exposes nothing. Firefox leaves it out of the tree. Chromium keeps an element
 * that a relationship points at as an ignored placeholder, role `none` with no text, which it never hands to assistive
 * technology. WebKit's snapshot goes on listing the objects it built while the tooltip was shown, even for a hidden
 * tooltip nothing points at, so it cannot say what WebKit exposes and is not read here.
 */
async function expectNotExposed(tooltip: CsTooltip) {
  const roles = (node: AxNode): string[] => [node.role, ...(node.children ?? []).flatMap(roles)];

  expect(tooltip.checkVisibility()).to.be.false;
  if (isWebkit) {
    return;
  }

  const node = await axNode(`#${tooltip.id}`);
  if (node) {
    expect(axText(node)).to.equal('');
    expect(roles(node).filter((role) => role !== 'none')).to.be.empty;
  }
}

/** An Escape pressed now goes on to the page with nothing prevented, as it would to a dialog or menu around the anchor. */
async function expectEscapeGoesOn() {
  const keyEvents: KeyboardEvent[] = [];
  const handleKeyDown = (event: KeyboardEvent) => keyEvents.push(event);
  window.addEventListener('keydown', handleKeyDown);
  try {
    await sendKeys({ press: 'Escape' });
  } finally {
    window.removeEventListener('keydown', handleKeyDown);
  }
  expect(keyEvents.map((event) => event.defaultPrevented)).to.deep.equal([false]);
}

describe('<cs-tooltip>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture(
            html`<div>
              <cs-button id="tip-anchor">Hover Me</cs-button><cs-tooltip for="tip-anchor">This is a tooltip</cs-tooltip>
            </div>`,
          );
          await expect(el).to.be.accessible();
        });
      });

      describe('describes its anchor and never names it', () => {
        it('should stay out of the tree while closed when a page sets display on it', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <style>
                cs-tooltip {
                  display: block !important;
                }
              </style>
              <cs-button id="anchor">Save</cs-button>
              <cs-tooltip id="tip" for="anchor">Save your work</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await settle(el);

          // The closed rule does the hiding, so the hidden attribute stays the app's.
          expect(tooltip.hidden).to.be.false;
          await expectNotExposed(tooltip);
          await expectDescribed(el, anchors[0], tooltip);

          await tooltip.show();
          await settle(el);
          expect(tooltip.checkVisibility()).to.be.true;

          await tooltip.hide();
          await settle(el);
          expect(tooltip.hidden).to.be.false;
          await expectNotExposed(tooltip);
          await expectDescribed(el, anchors[0], tooltip);
        });

        it('should not open on hover, click or focus, or take Escape, while the app sets hidden on it', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Save</cs-button>
              <cs-tooltip id="tip" for="anchor" show-delay="0" trigger="hover click focus" hidden>
                Save your work
              </cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const anchor = el.querySelector<HTMLElement>('#anchor')!;
          const showHandler = sinon.spy();
          tooltip.addEventListener('cs-show', showHandler);
          await settle(el);

          // A failure part way must not leave the pointer over, or focus on, where the next test's anchor renders.
          try {
            await moveMouseOnElement(anchor);
            await clickOnElement(anchor);
            anchor.focus();
            await aTimeout(100);
            await expectEscapeGoesOn();

            expect(showHandler.called).to.be.false;
            expect(tooltip.open).to.be.false;
            expect(tooltip.hidden).to.be.true;
            await expectNotExposed(tooltip);

            // The attribute stays the app's to remove, and then the triggers work again.
            anchor.blur();
            tooltip.hidden = false;
            const shown = oneEvent(tooltip, 'cs-after-show');
            anchor.focus();
            await shown;
            expect(tooltip.checkVisibility()).to.be.true;

            const hidden = oneEvent(tooltip, 'cs-after-hide');
            anchor.blur();
            await hidden;
          } finally {
            await moveMouseOnElement(document.body, 'top', 0, 0);
            anchor.blur();
          }
        });

        it('should stay closed, with open false, when shown or opened while the app sets hidden on it', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Save</cs-button>
              <cs-tooltip id="tip" for="anchor" trigger="manual" hidden>Save your work</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const showHandler = sinon.spy();
          const hideHandler = sinon.spy();
          tooltip.addEventListener('cs-show', showHandler);
          tooltip.addEventListener('cs-hide', hideHandler);
          await settle(el);

          // show() settles at once rather than waiting for a cs-after-show that will not come.
          await tooltip.show();
          tooltip.open = true;
          await tooltip.updateComplete;

          expect(tooltip.open).to.be.false;
          expect(tooltip.hasAttribute('open')).to.be.false;
          expect(showHandler.called).to.be.false;
          expect(hideHandler.called).to.be.false;
          expect(tooltip.matches(':state(visible)')).to.be.false;
          await expectNotExposed(tooltip);
          await expectEscapeGoesOn();

          // Nothing is left half open, so once the app removes hidden the tooltip shows as usual.
          tooltip.hidden = false;
          await tooltip.show();
          expect(tooltip.checkVisibility()).to.be.true;
          await tooltip.hide();
        });

        it('should close when the app sets hidden on it while open', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Save</cs-button>
              <cs-tooltip id="tip" for="anchor" show-delay="0" trigger="focus">Save your work</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const anchor = el.querySelector<HTMLElement>('#anchor')!;
          await settle(el);

          try {
            const shown = oneEvent(tooltip, 'cs-after-show');
            anchor.focus();
            await shown;

            const hidden = oneEvent(tooltip, 'cs-after-hide');
            tooltip.hidden = true;
            await hidden;

            expect(tooltip.open).to.be.false;
            await expectNotExposed(tooltip);
            await expectEscapeGoesOn();
          } finally {
            anchor.blur();
          }
        });

        for (const anchor of anchors) {
          it(`should keep the name of ${anchor.kind} and describe it with its text, closed, open and closed again`, async () => {
            const el = await fixture<HTMLDivElement>(staticHtml`
              <div>${unsafeStatic(anchor.markup!)}<cs-tooltip id="tip" for="anchor">Save your work</cs-tooltip></div>
            `);
            const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
            await settle(el);

            // Closed, before the first open. The tooltip exposes nothing itself, and its text describes the anchor.
            await expectDescribed(el, anchor, tooltip);
            await expectNotExposed(tooltip);

            await tooltip.show();
            await settle(el);
            await expectDescribed(el, anchor, tooltip);
            // The text a sighted user sees is the text the anchor is described by. Playwright's snapshot of the tooltip
            // host is empty on Linux WebKit, as for any generic element, so there the text shown is read from the DOM.
            expect(tooltip.checkVisibility()).to.be.true;
            if (isWebkit) {
              expect(tooltip.innerText.trim()).to.equal('Save your work');
            } else {
              expect(axText(await axNodeInTree('#tip'))).to.equal('Save your work');
            }

            await tooltip.hide();
            await settle(el);
            await expectDescribed(el, anchor, tooltip);
            await expectNotExposed(tooltip);
          });

          it(`should leave nothing behind on ${anchor.kind} when the tooltip is retargeted`, async () => {
            const el = await fixture<HTMLDivElement>(staticHtml`
              <div>
                ${unsafeStatic(anchor.markup!)}<button id="other">Other</button>
                <cs-tooltip id="tip" for="anchor">Save your work</cs-tooltip>
              </div>
            `);
            const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
            await settle(el);
            await expectDescribed(el, anchor, tooltip);

            tooltip.for = 'other';
            await settle(el);

            // The tooltip is still on the page, so a stale reference would still describe the anchor.
            await expectNotDescribed(el, anchor, tooltip);
            await expectDescribed(el, { kind: 'a native <button>', name: 'Other', roleElement: '#other' }, tooltip);
          });

          it(`should stop and start describing ${anchor.kind} as describesAnchor turns off and on`, async () => {
            const el = await fixture<HTMLDivElement>(staticHtml`
              <div>${unsafeStatic(anchor.markup!)}<cs-tooltip id="tip" for="anchor">Save your work</cs-tooltip></div>
            `);
            const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
            await settle(el);
            await expectDescribed(el, anchor, tooltip);

            tooltip.describesAnchor = false;
            await settle(el);
            await expectNotDescribed(el, anchor, tooltip);

            tooltip.describesAnchor = true;
            await settle(el);
            await expectDescribed(el, anchor, tooltip);
          });

          it(`should leave nothing behind on ${anchor.kind} when the tooltip is removed`, async () => {
            const el = await fixture<HTMLDivElement>(staticHtml`
              <div>${unsafeStatic(anchor.markup!)}<cs-tooltip id="tip" for="anchor">Save your work</cs-tooltip></div>
            `);
            const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
            await settle(el);
            await expectDescribed(el, anchor, tooltip);

            tooltip.remove();
            await settle(el);
            await expectNotDescribed(el, anchor, tooltip);

            // A reference to a removed element is ignored, so put the tooltip back, pointing nowhere, and look again.
            tooltip.removeAttribute('for');
            el.append(tooltip);
            await settle(el);
            await expectNotDescribed(el, anchor, tooltip);
          });
        }
      });

      describe('properties', () => {
        it('should render a component', async () => {
          const el = await fixture(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          expect(el.querySelector('cs-tooltip')).to.exist;
        });

        it('should be visible with the open attribute', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip open for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.false;
        });

        it('should not be visible without the open attribute', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.true;
        });

        it('should default placement to top', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.placement).to.equal('top');
        });

        it('should accept a custom placement', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn" placement="bottom-end">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.placement).to.equal('bottom-end');
        });

        it('should default distance to 8', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.distance).to.equal(8);
        });

        it('should accept a custom distance', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn" distance="20">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.distance).to.equal(20);
        });

        it('should accept skidding property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn" skidding="10">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.skidding).to.equal(10);
        });

        it('should default disabled to false', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.disabled).to.be.false;
        });

        it('should accept the disabled property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn" disabled>Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.disabled).to.be.true;
        });

        it('should default trigger to "hover focus"', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.trigger).to.equal('hover focus');
        });

        it('should accept a custom trigger', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Click</cs-button>
              <cs-tooltip for="btn" trigger="click">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.trigger).to.equal('click');
        });

        it('should accept the without-arrow property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn" without-arrow>Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip.withoutArrow).to.be.true;
        });

        it('should show when open initially', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          await tooltip.updateComplete;
          expect(body.hidden).to.be.false;
        });
      });

      describe('animation', () => {
        // Here rather than in the test, so one that times out cannot leave the next in reduced motion.
        afterEach(async () => {
          await emulateMedia({ reducedMotion: 'no-preference' });
        });

        it('should run the show and hide animations for --cs-transition-fast', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const panel = tooltip.popup.popup;

          tooltip.open = true;
          await expectAnimationDuration(panel, '--cs-transition-fast');
          await settleAnimations(tooltip);

          tooltip.open = false;
          await expectAnimationDuration(panel, '--cs-transition-fast');
          await settleAnimations(tooltip);
        });

        // A page can lengthen the shared durations; reduced motion must still win.
        it('should show and hide without motion when the user prefers reduced motion', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms">
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const panel = tooltip.popup.popup;

          await emulateMedia({ reducedMotion: 'reduce' });
          const shown = oneEvent(tooltip, 'cs-after-show');
          tooltip.open = true;
          await expectNoMotion(panel, 'show-with-scale');
          await shown;

          const hidden = oneEvent(tooltip, 'cs-after-hide');
          tooltip.open = false;
          await expectNoMotion(panel, 'hide-with-scale');
          await hidden;
        });
      });

      describe('events', () => {
        it('should emit cs-show and cs-after-show when calling show()', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;

          await expectEvent(tooltip, ['cs-show', 'cs-after-show'], async () => {
            tooltip.show();
            await tooltip.updateComplete;
            await settleAnimations(tooltip);
          });

          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.false;
        });

        it('should emit cs-hide and cs-after-hide when calling hide()', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await tooltip.updateComplete;

          await expectEvent(tooltip, ['cs-hide', 'cs-after-hide'], async () => {
            tooltip.hide();
            await tooltip.updateComplete;
            await settleAnimations(tooltip);
          });

          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.true;
        });

        it('should emit cs-show and cs-after-show when setting open = true', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;

          await expectEvent(tooltip, ['cs-show', 'cs-after-show'], async () => {
            tooltip.open = true;
            await tooltip.updateComplete;
            await settleAnimations(tooltip);
          });

          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.false;
        });

        it('should emit cs-hide and cs-after-hide when setting open = false', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await tooltip.updateComplete;

          await expectEvent(tooltip, ['cs-hide', 'cs-after-hide'], async () => {
            tooltip.open = false;
            await tooltip.updateComplete;
            await settleAnimations(tooltip);
          });

          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.true;
        });

        it('should stay open when cs-hide is cancelled', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          const showSpy = sinon.spy();
          const afterHideSpy = sinon.spy();
          tooltip.addEventListener('cs-show', showSpy);
          tooltip.addEventListener('cs-after-hide', afterHideSpy);

          tooltip.addEventListener('cs-hide', (event) => event.preventDefault(), { once: true });
          tooltip.open = false;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          // Restoring `open` folds into the same update, so it neither replays the show nor finishes the hide.
          expect(tooltip.open).to.be.true;
          expect(tooltip.hasAttribute('open')).to.be.true;
          expect(body.hidden).to.be.false;
          expect(showSpy.called).to.be.false;
          expect(afterHideSpy.called).to.be.false;

          // The cancelled hide left the Escape listener in place, and this close is not cancelled.
          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !tooltip.open);
          await settleAnimations(tooltip);
          expect(body.hidden).to.be.true;
          expect(afterHideSpy.calledOnce).to.be.true;
        });

        it('should keep closing on Escape after being moved in the DOM while open', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          // Moving an open tooltip re-registers its listeners without replaying the hide and show.
          const hideSpy = sinon.spy();
          const showSpy = sinon.spy();
          tooltip.addEventListener('cs-hide', hideSpy);
          tooltip.addEventListener('cs-show', showSpy);
          el.appendChild(tooltip);
          await tooltip.updateComplete;
          // A replayed show would be queued behind the first update, so wait out a second one before checking.
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          expect(tooltip.open).to.be.true;
          expect(hideSpy.called).to.be.false;
          expect(showSpy.called).to.be.false;

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !tooltip.open);
        });

        it('should keep closing on Escape after a cancelled hide and a move in the DOM', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          // A cancelled hide keeps the tooltip's claim on the Escape listener and stack entry.
          tooltip.addEventListener('cs-hide', (event) => event.preventDefault(), { once: true });
          tooltip.open = false;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);
          expect(tooltip.open).to.be.true;

          // So a move restores them without replaying the hide and show.
          const hideSpy = sinon.spy();
          const showSpy = sinon.spy();
          const afterHideSpy = sinon.spy();
          tooltip.addEventListener('cs-hide', hideSpy);
          tooltip.addEventListener('cs-show', showSpy);
          tooltip.addEventListener('cs-after-hide', afterHideSpy);
          el.appendChild(tooltip);
          await tooltip.updateComplete;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);
          expect(showSpy.called).to.be.false;

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !tooltip.open);
          await settleAnimations(tooltip);
          expect(hideSpy.calledOnce).to.be.true;
          expect(afterHideSpy.calledOnce).to.be.true;
        });

        it('should register once when shown while detached and then reconnected', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip id="under" for="under-anchor" open>Underneath</cs-tooltip>
              <cs-button id="under-anchor">Under</cs-button>
              <cs-tooltip id="moved" for="moved-anchor">Moved</cs-tooltip>
              <cs-button id="moved-anchor">Moved</cs-button>
            </div>
          `);
          const under = el.querySelector<CsTooltip>('#under')!;
          const moved = el.querySelector<CsTooltip>('#moved')!;
          await under.updateComplete;
          await moved.updateComplete;
          await settleAnimations(under);

          // Showing while detached claims the stack entry; only the reconnect may add it.
          moved.remove();
          moved.open = true;
          await moved.updateComplete;
          el.appendChild(moved);
          await moved.updateComplete;
          await settleAnimations(moved);

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !moved.open);
          expect(under.open).to.be.true;

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !under.open);
        });

        it('should leave the dismissible beneath it reachable after being opened and moved in the same tick', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip id="under" for="under-anchor" open>Underneath</cs-tooltip>
              <cs-button id="under-anchor">Under</cs-button>
              <cs-tooltip id="moved" for="moved-anchor">Moved</cs-tooltip>
              <cs-button id="moved-anchor">Moved</cs-button>
            </div>
          `);
          const under = el.querySelector<CsTooltip>('#under')!;
          const moved = el.querySelector<CsTooltip>('#moved')!;
          await under.updateComplete;
          await moved.updateComplete;
          await settleAnimations(under);

          // The open is still pending when the move reconnects, so only the show branch may register it.
          moved.open = true;
          el.appendChild(moved);
          await moved.updateComplete;
          await settleAnimations(moved);
          expect(moved.open).to.be.true;

          // Escape closes the moved tooltip and leaves no stale entry above the one underneath.
          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !moved.open);
          expect(under.open).to.be.true;

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !under.open);
        });

        it('should not take Escape from the dismissible beneath it after being moved while open but disabled', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip id="under" for="under-anchor" open>Underneath</cs-tooltip>
              <cs-button id="under-anchor">Under</cs-button>
              <cs-tooltip id="moved" for="moved-anchor" open disabled>Moved</cs-tooltip>
              <cs-button id="moved-anchor">Moved</cs-button>
            </div>
          `);
          const under = el.querySelector<CsTooltip>('#under')!;
          const moved = el.querySelector<CsTooltip>('#moved')!;
          await under.updateComplete;
          await moved.updateComplete;
          await settleAnimations(under);

          // A disabled tooltip never showed, so a move must not register it.
          el.appendChild(moved);
          await moved.updateComplete;

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !under.open);
          expect(moved.open).to.be.true;
        });

        it('should not fire cs-after-show when cs-show is prevented', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const afterShowSpy = sinon.spy();

          tooltip.addEventListener('cs-show', (event) => event.preventDefault());
          tooltip.addEventListener('cs-after-show', afterShowSpy);

          tooltip.open = true;
          // A show that went ahead would only report once its animation ends, so end it before asserting none came.
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          expect(afterShowSpy.callCount).to.equal(0);
          expect(tooltip.open).to.be.false;
        });
      });

      describe('rapid toggling', () => {
        it('should keep the body visible when reopened during the hide animation', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          const afterHideSpy = sinon.spy();
          await tooltip.show();
          tooltip.addEventListener('cs-after-hide', afterHideSpy);

          // Start closing, then reopen before the hide animation ends.
          tooltip.open = false;
          await tooltip.updateComplete;
          const afterShow = oneEvent(tooltip, 'cs-after-show');
          tooltip.open = true;
          await afterShow;

          expect(tooltip.open).to.be.true;
          expect(body.hidden).to.be.false;
          expect(afterHideSpy.callCount).to.equal(0);
        });

        it('should keep the body hidden when closed during the show animation', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          const afterShowSpy = sinon.spy();
          tooltip.addEventListener('cs-after-show', afterShowSpy);

          // Start opening, then close before the show animation ends.
          tooltip.open = true;
          await tooltip.updateComplete;
          const afterHide = oneEvent(tooltip, 'cs-after-hide');
          tooltip.open = false;
          await afterHide;

          expect(tooltip.open).to.be.false;
          expect(body.hidden).to.be.true;
          expect(afterShowSpy.callCount).to.equal(0);
        });

        it('should hide the body when opened while disabled during the hide animation', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button">This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          await tooltip.show();

          tooltip.open = false;
          await tooltip.updateComplete;
          tooltip.disabled = true;
          await tooltip.updateComplete;
          const afterHide = oneEvent(tooltip, 'cs-after-hide');
          tooltip.open = true;
          await afterHide;

          expect(body.hidden).to.be.true;
        });
      });

      describe('disabled behavior', () => {
        it('should hide the tooltip when it becomes disabled while open', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await tooltip.updateComplete;

          const hideHandler = sinon.spy();
          const afterHideHandler = sinon.spy();
          tooltip.addEventListener('cs-hide', hideHandler);
          tooltip.addEventListener('cs-after-hide', afterHideHandler);

          tooltip.disabled = true;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);

          await waitUntil(() => hideHandler.calledOnce);
          await waitUntil(() => afterHideHandler.calledOnce);

          expect(hideHandler).to.have.been.calledOnce;
          expect(afterHideHandler).to.have.been.calledOnce;

          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.true;
        });

        it('should not show when disabled and open is set to true', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" disabled>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;

          tooltip.open = true;
          await aTimeout(200);

          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('[part~="body"]')!;
          expect(body.hidden).to.be.true;
        });
      });

      describe('slots', () => {
        it('should accept content in the default slot', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">
                <strong>Bold tooltip</strong>
              </cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const content = tooltip.querySelector('strong');
          expect(content).to.exist;
          expect(content!.textContent).to.equal('Bold tooltip');
        });
      });

      describe('CSS parts and states', () => {
        it('should expose the tooltip CSS part', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const base = tooltip.shadowRoot!.querySelector('[part~="tooltip"]');
          expect(base).to.exist;
        });

        it('should expose the body CSS part', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="btn">Hover</cs-button>
              <cs-tooltip for="btn">Tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const body = tooltip.shadowRoot!.querySelector('[part~="body"]');
          expect(body).to.exist;
        });

        it('should not accept user selection on the tooltip body', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="cs-button" open>This is a tooltip</cs-tooltip>
              <cs-button id="cs-button">Hover Me</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const tooltipBody = tooltip.shadowRoot!.querySelector('.body')!;
          const userSelect =
            getComputedStyle(tooltipBody).userSelect || (getComputedStyle(tooltipBody) as any).webkitUserSelect;
          expect(userSelect).to.equal('none');
        });
      });

      describe('removal', () => {
        it('should not keep an error as its abort reason after it is removed', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="removed-anchor">Removed</cs-tooltip>
              <cs-button id="removed-anchor">Anchor</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          await tooltip.updateComplete;

          tooltip.remove();

          // An error's saved stack keeps whatever removed the tooltip, such as a whole page swap, in memory.
          // No public surface reaches the listeners' controller, so read the private field.
          const { signal } = (tooltip as unknown as { eventController: AbortController }).eventController;
          expect(signal.reason).not.to.be.an.instanceOf(Error);
        });

        it('should stop answering its anchor when removed and answer it again when re-inserted', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-tooltip for="reinserted-anchor" trigger="click">Re-inserted</cs-tooltip>
              <cs-button id="reinserted-anchor">Anchor</cs-button>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const anchor = el.querySelector<HTMLElement>('#reinserted-anchor')!;
          await tooltip.updateComplete;

          tooltip.remove();
          anchor.click();
          expect(tooltip.open).to.be.false;

          el.prepend(tooltip);
          await tooltip.updateComplete;
          anchor.click();
          expect(tooltip.open).to.be.true;
          await tooltip.updateComplete;
          await settleAnimations(tooltip);
        });
      });
    });
  }

  describe('trigger interactions', () => {
    it('should show on click when trigger is "click"', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="click-btn">Click me</cs-button>
          <cs-tooltip for="click-btn" trigger="click">Click tooltip</cs-tooltip>
        </div>
      `);
      const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
      const anchor = el.querySelector<HTMLElement>('#click-btn')!;

      await clickOnElement(anchor);
      await waitUntil(() => tooltip.open);

      expect(tooltip.open).to.be.true;

      // Click again to close
      await clickOnElement(anchor);
      await waitUntil(() => !tooltip.open);

      expect(tooltip.open).to.be.false;
    });

    it('should show on focus when trigger includes "focus"', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="focus-btn">Focus me</cs-button>
          <cs-tooltip for="focus-btn" trigger="focus" show-delay="0">Focus tooltip</cs-tooltip>
        </div>
      `);
      const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
      const anchor = el.querySelector<HTMLElement>('#focus-btn')!;

      anchor.focus();
      await waitUntil(() => tooltip.open);

      expect(tooltip.open).to.be.true;
    });

    it('should not show when trigger is "manual"', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="manual-btn">Manual</cs-button>
          <cs-tooltip for="manual-btn" trigger="manual">Manual tooltip</cs-tooltip>
        </div>
      `);
      const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
      const anchor = el.querySelector<HTMLElement>('#manual-btn')!;

      await clickOnElement(anchor);
      await aTimeout(200);

      expect(tooltip.open).to.be.false;

      // Should only open programmatically
      tooltip.open = true;
      await waitUntil(() => tooltip.open);
      expect(tooltip.open).to.be.true;
    });

    it('should remain open when the pointer moves onto a slotted child element of the tooltip', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="hover-child-btn">Hover me</cs-button>
          <cs-tooltip for="hover-child-btn" trigger="hover" show-delay="0" hide-delay="0">
            <a href="#" id="tooltip-link" style="display: inline-block; padding: 1rem;">A link inside the tooltip</a>
          </cs-tooltip>
        </div>
      `);
      const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
      const anchor = el.querySelector<HTMLElement>('#hover-child-btn')!;
      const childLink = el.querySelector<HTMLElement>('#tooltip-link')!;

      // Open the tooltip by hovering its anchor, so a real pointer is positioned over the trigger.
      await moveMouseOnElement(anchor);
      await waitUntil(() => tooltip.open);
      expect(tooltip.open).to.be.true;

      // Move the pointer off the anchor and onto a slotted child element of the tooltip. This generates a real
      // `mouseout` whose `relatedTarget` is the slotted child, which the tooltip should recognize as "still within me"
      // and stay open. (Synthetic MouseEvents can't set relatedTarget, so a real pointer move is required to exercise
      // the fix.)
      await moveMouseOnElement(childLink);
      await aTimeout(tooltip.hideDelay + 50);

      expect(tooltip.open).to.be.true;

      // Move the pointer fully away and confirm it now hides, proving the test isn't a false positive.
      await moveMouseOnElement(document.body, 'top', 0, 0);
      await waitUntil(() => !tooltip.open);
      expect(tooltip.open).to.be.false;
    });
  });

  describe('keyboard navigation', () => {
    it('should close on Escape when open', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="esc-btn">Button</cs-button>
          <cs-tooltip for="esc-btn" trigger="click">Tooltip content</cs-tooltip>
        </div>
      `);
      const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;

      tooltip.open = true;
      await waitUntil(() => tooltip.open);
      await aTimeout(200);

      await sendKeys({ press: 'Escape' });
      await waitUntil(() => !tooltip.open);

      expect(tooltip.open).to.be.false;
    });
  });

  describe('dismissible stack', () => {
    it('should only close the tooltip when pressing Escape with a popover open underneath', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="popover-anchor">Open Popover</cs-button>
          <cs-popover id="test-popover" for="popover-anchor">
            <div style="padding: 1rem;">
              <cs-button id="tooltip-anchor">Hover me</cs-button>
              <cs-tooltip id="test-tooltip" for="tooltip-anchor" trigger="click">Tooltip content</cs-tooltip>
            </div>
          </cs-popover>
        </div>
      `);

      const popover = el.querySelector<any>('#test-popover')!;
      const tooltip = el.querySelector<CsTooltip>('#test-tooltip')!;

      popover.open = true;
      await waitUntil(() => popover.open);
      await aTimeout(200);

      tooltip.open = true;
      await waitUntil(() => tooltip.open);
      await aTimeout(200);

      await sendKeys({ press: 'Escape' });
      await aTimeout(200);

      expect(tooltip.open).to.be.false;
      expect(popover.open).to.be.true;
    });
  });
});
