import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { expectAnimationDuration } from '../../internal/test/expect-animation-duration.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement, moveMouseOnElement } from '../../internal/test/pointer-utilities.js';
import type CsTooltip from './tooltip.js';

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

      describe('accessibility', () => {
        it('should add aria-labelledby to the anchor element', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="my-button">Hover Me</cs-button>
              <cs-tooltip for="my-button">This is a tooltip</cs-tooltip>
            </div>
          `);
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const anchor = el.querySelector<HTMLElement>('#my-button')!;
          await tooltip.updateComplete;

          const labelledBy = anchor.getAttribute('aria-labelledby');
          expect(labelledBy).to.include(tooltip.id);
        });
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
