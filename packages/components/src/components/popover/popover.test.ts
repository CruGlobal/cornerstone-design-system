import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import {
  descendantAnimationStops,
  frames,
  startDescendantAnimation,
} from '../../internal/test/descendant-animation.js';
import { expectAnimationDuration, expectNoMotion } from '../../internal/test/expect-animation-duration.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement } from '../../internal/test/pointer-utilities.js';
import type CsPopover from './popover.js';

describe('<cs-popover>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture(
            html`<div>
              <cs-button id="pop-anchor">Anchor</cs-button><cs-popover for="pop-anchor">Popover content</cs-popover>
            </div>`,
          );
          await expect(el).to.be.accessible();
        });
      });

      describe('accessibility', () => {
        it('should use a dialog element internally', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Popover content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          await popover.updateComplete;
          const dialog = popover.shadowRoot!.querySelector('dialog');
          expect(dialog).to.exist;
        });
      });

      describe('properties', () => {
        it('should render a component', async () => {
          const el = await fixture(html`<cs-popover></cs-popover>`);
          expect(el).to.exist;
        });

        it('should default to closed', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.open).to.be.false;
        });

        it('should default placement to top', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.placement).to.equal('top');
        });

        it('should accept a custom placement', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" placement="bottom-start">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.placement).to.equal('bottom-start');
        });

        it('should default distance to 8', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.distance).to.equal(8);
        });

        it('should accept a custom distance', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" distance="20">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.distance).to.equal(20);
        });

        it('should accept skidding property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" skidding="15">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.skidding).to.equal(15);
        });

        it('should accept the for property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="my-anchor">Anchor</cs-button>
              <cs-popover for="my-anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.for).to.equal('my-anchor');
        });

        it('should accept without-arrow property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" without-arrow>Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          expect(popover.withoutArrow).to.be.true;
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
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const panel = popover.popup.popup;

          popover.open = true;
          await expectAnimationDuration(panel, '--cs-transition-fast');
          await settleAnimations(popover);

          popover.open = false;
          await expectAnimationDuration(panel, '--cs-transition-fast');
          await settleAnimations(popover);
        });

        // A page can lengthen the shared durations; reduced motion must still win.
        it('should show and hide without motion when the user prefers reduced motion', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms">
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const panel = popover.popup.popup;

          await emulateMedia({ reducedMotion: 'reduce' });
          const shown = oneEvent(popover, 'cs-after-show');
          popover.open = true;
          await expectNoMotion(panel, 'show-with-scale');
          await shown;

          const hidden = oneEvent(popover, 'cs-after-hide');
          popover.open = false;
          await expectNoMotion(panel, 'hide-with-scale');
          await hidden;
        });

        // Animation events bubble. Slotted content that stopped animating mid-show used to end the popover's own
        // animation, snapping the panel into place and firing the after event early.
        describe('when slotted content stops animating first', () => {
          for (const { name, animation, stop } of descendantAnimationStops) {
            it(`should wait for its own show animation when a child's animation ${name}`, async () => {
              const el = await fixture<HTMLDivElement>(html`
                <div>
                  <cs-button id="anchor">Anchor</cs-button>
                  <cs-popover for="anchor" style="--cs-show-duration: 60s"><div class="child">Loading</div></cs-popover>
                </div>
              `);
              const popover = el.querySelector<CsPopover>('cs-popover')!;
              const panel = popover.popup.popup;
              const child = popover.querySelector<HTMLElement>('.child')!;
              const afterShow = sinon.spy();
              popover.addEventListener('cs-after-show', afterShow);

              popover.open = true;
              await popover.updateComplete;
              await startDescendantAnimation(child, animation);
              stop(child);
              await frames(2);

              expect(afterShow.called, 'cs-after-show fired before the popover finished showing').to.be.false;
              expect(panel.classList.contains('show-with-scale')).to.be.true;

              await settleAnimations(popover);

              expect(afterShow.calledOnce).to.be.true;
              expect(panel.classList.contains('show-with-scale')).to.be.false;
            });

            it(`should wait for its own hide animation when a child's animation ${name}`, async () => {
              const el = await fixture<HTMLDivElement>(html`
                <div>
                  <cs-button id="anchor">Anchor</cs-button>
                  <cs-popover for="anchor" style="--cs-hide-duration: 60s"><div class="child">Loading</div></cs-popover>
                </div>
              `);
              const popover = el.querySelector<CsPopover>('cs-popover')!;
              const panel = popover.popup.popup;
              const child = popover.querySelector<HTMLElement>('.child')!;
              // Opened here rather than with the `open` attribute: a server-rendered open popover hydrates with its
              // panel hidden, so it would have no hide animation to wait for.
              popover.open = true;
              await popover.updateComplete;
              await settleAnimations(popover);
              const afterHide = sinon.spy();
              popover.addEventListener('cs-after-hide', afterHide);

              popover.open = false;
              await popover.updateComplete;
              await startDescendantAnimation(child, animation);
              stop(child);
              await frames(2);

              expect(afterHide.called, 'cs-after-hide fired before the popover finished hiding').to.be.false;
              expect(panel.classList.contains('hide-with-scale')).to.be.true;

              await settleAnimations(popover);

              expect(afterHide.calledOnce).to.be.true;
              expect(panel.classList.contains('hide-with-scale')).to.be.false;
            });
          }
        });
      });

      describe('events', () => {
        it('should fire cs-show and cs-after-show when opening via open property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;

          await expectEvent(popover, ['cs-show', 'cs-after-show'], async () => {
            popover.open = true;
            await popover.updateComplete;
            await settleAnimations(popover);
          });

          expect(popover.open).to.be.true;
        });

        it('should fire cs-hide and cs-after-hide when closing via open property', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" open>Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          await popover.updateComplete;
          await settleAnimations(popover);

          await expectEvent(popover, ['cs-hide', 'cs-after-hide'], async () => {
            popover.open = false;
            await popover.updateComplete;
            await settleAnimations(popover);
          });

          expect(popover.open).to.be.false;
        });

        it('should fire cs-show and cs-after-show when calling show()', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;

          await expectEvent(popover, ['cs-show', 'cs-after-show'], async () => {
            popover.show();
            await popover.updateComplete;
            await settleAnimations(popover);
          });

          expect(popover.open).to.be.true;
        });

        it('should fire cs-hide and cs-after-hide when calling hide()', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" open>Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          await popover.updateComplete;
          await settleAnimations(popover);

          await expectEvent(popover, ['cs-hide', 'cs-after-hide'], async () => {
            popover.hide();
            await popover.updateComplete;
            await settleAnimations(popover);
          });

          expect(popover.open).to.be.false;
        });

        it('should not fire cs-after-show when cs-show is prevented', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const afterShowSpy = sinon.spy();

          popover.addEventListener('cs-show', (event) => event.preventDefault());
          popover.addEventListener('cs-after-show', afterShowSpy);

          popover.open = true;
          // A show that went ahead would only report once its animation ends, so end it before asserting none came.
          await popover.updateComplete;
          await settleAnimations(popover);

          expect(afterShowSpy.callCount).to.equal(0);
          expect(popover.open).to.be.false;
        });

        it('should not fire cs-after-hide when cs-hide is prevented', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor" open>Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          await popover.updateComplete;
          await settleAnimations(popover);

          const afterHideSpy = sinon.spy();
          popover.addEventListener('cs-hide', (event) => event.preventDefault());
          popover.addEventListener('cs-after-hide', afterHideSpy);

          popover.open = false;
          await popover.updateComplete;
          await settleAnimations(popover);

          expect(afterHideSpy.callCount).to.equal(0);
          expect(popover.open).to.be.true;
        });
      });

      describe('rapid toggling', () => {
        it('should stay visible when reopened during the hide animation', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const dialog = popover.shadowRoot!.querySelector('dialog')!;
          const afterHideSpy = sinon.spy();
          await popover.show();
          popover.addEventListener('cs-after-hide', afterHideSpy);

          // Start closing, then reopen before the hide animation ends.
          popover.open = false;
          await popover.updateComplete;
          const afterShow = oneEvent(popover, 'cs-after-show');
          popover.open = true;
          await afterShow;

          expect(popover.open).to.be.true;
          expect(dialog.open).to.be.true;
          expect(afterHideSpy.callCount).to.equal(0);
        });

        it('should stay hidden when closed during the show animation', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const dialog = popover.shadowRoot!.querySelector('dialog')!;
          const afterShowSpy = sinon.spy();
          popover.addEventListener('cs-after-show', afterShowSpy);

          // Start opening, then close before the show animation ends.
          popover.open = true;
          await popover.updateComplete;
          const afterHide = oneEvent(popover, 'cs-after-hide');
          popover.open = false;
          await afterHide;

          expect(popover.open).to.be.false;
          expect(dialog.open).to.be.false;
          expect(afterShowSpy.callCount).to.equal(0);
        });
      });

      describe('slots', () => {
        it('should accept content in the default slot', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">
                <p>Hello world</p>
              </cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const content = popover.querySelector('p');
          expect(content).to.exist;
          expect(content!.textContent).to.equal('Hello world');
        });
      });

      describe('keyboard navigation', () => {
        it('should close on Escape', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;

          popover.open = true;
          await waitUntil(() => popover.open);
          await aTimeout(200);

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !popover.open);

          expect(popover.open).to.be.false;
        });
      });

      describe('CSS parts and states', () => {
        it('should expose the dialog CSS part', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const dialog = popover.shadowRoot!.querySelector('[part~="dialog"]');
          expect(dialog).to.exist;
        });

        it('should expose the body CSS part', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const body = popover.shadowRoot!.querySelector('[part~="body"]');
          expect(body).to.exist;
        });

        it('should expose the popup CSS part', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="anchor">Anchor</cs-button>
              <cs-popover for="anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const popup = popover.shadowRoot!.querySelector('[part~="popup"]');
          expect(popup).to.exist;
        });
      });

      describe('removal', () => {
        it('should not keep an error as its abort reason after it is removed', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="removed-anchor">Anchor</cs-button>
              <cs-popover for="removed-anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          await popover.updateComplete;

          popover.remove();

          // An error's saved stack keeps whatever removed the popover, such as a whole page swap, in memory.
          // No public surface reaches the listeners' controller, so read the private field.
          const { signal } = (popover as unknown as { eventController: AbortController }).eventController;
          expect(signal.reason).not.to.be.an.instanceOf(Error);
        });

        it('should stop answering its anchor when removed and answer it again when re-inserted', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="reinserted-anchor">Anchor</cs-button>
              <cs-popover for="reinserted-anchor">Content</cs-popover>
            </div>
          `);
          const popover = el.querySelector<CsPopover>('cs-popover')!;
          const anchor = el.querySelector<HTMLElement>('#reinserted-anchor')!;
          await popover.updateComplete;

          popover.remove();
          anchor.click();
          expect(popover.open).to.be.false;

          el.append(popover);
          await popover.updateComplete;
          anchor.click();
          expect(popover.open).to.be.true;
          await popover.updateComplete;
          await settleAnimations(popover);
        });
      });
    });
  }

  describe('trigger interaction', () => {
    it('should toggle open when the anchor is clicked', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="anchor">Anchor</cs-button>
          <cs-popover for="anchor">Content</cs-popover>
        </div>
      `);
      const popover = el.querySelector<CsPopover>('cs-popover')!;
      const anchor = el.querySelector<HTMLElement>('#anchor')!;

      await clickOnElement(anchor);
      await waitUntil(() => popover.open);
      expect(popover.open).to.be.true;

      await aTimeout(200);

      await clickOnElement(anchor);
      await waitUntil(() => !popover.open);
      expect(popover.open).to.be.false;
    });

    it('should close when clicking outside', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div style="padding: 200px;">
          <cs-button id="anchor">Anchor</cs-button>
          <cs-popover for="anchor">Content</cs-popover>
        </div>
      `);
      const popover = el.querySelector<CsPopover>('cs-popover')!;

      popover.open = true;
      await waitUntil(() => popover.open);
      await aTimeout(200);

      // Click outside the popover
      await clickOnElement(el, 'top');
      await waitUntil(() => !popover.open);

      expect(popover.open).to.be.false;
    });

    it('should close when a data-popover="close" button is clicked', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="anchor">Anchor</cs-button>
          <cs-popover for="anchor">
            <button data-popover="close">Close me</button>
          </cs-popover>
        </div>
      `);
      const popover = el.querySelector<CsPopover>('cs-popover')!;

      popover.open = true;
      await waitUntil(() => popover.open);
      // The click lands where the button is measured, so let the popup finish scaling in first.
      await settleAnimations(popover);

      const closeButton = popover.querySelector<HTMLElement>('[data-popover="close"]')!;
      await clickOnElement(closeButton);
      await waitUntil(() => !popover.open);

      expect(popover.open).to.be.false;
    });
  });

  describe('dismissible stack', () => {
    it('should only close the dropdown when pressing Escape on a popover with a dropdown inside', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-button id="popover-anchor">Open Popover</cs-button>
          <cs-popover id="test-popover" for="popover-anchor">
            <div style="padding: 1rem;">
              <cs-dropdown id="test-dropdown">
                <cs-button slot="trigger" caret>Open Dropdown</cs-button>
                <cs-dropdown-item>Item 1</cs-dropdown-item>
              </cs-dropdown>
            </div>
          </cs-popover>
        </div>
      `);

      const popover = el.querySelector<CsPopover>('#test-popover')!;
      const dropdown = el.querySelector<any>('#test-dropdown')!;

      popover.open = true;
      await waitUntil(() => popover.open);
      await aTimeout(200);

      dropdown.open = true;
      await waitUntil(() => dropdown.open);
      await aTimeout(200);

      await sendKeys({ press: 'Escape' });
      await aTimeout(200);

      expect(dropdown.open).to.be.false;
      expect(popover.open).to.be.true;
    });

    it('should only close the tooltip when pressing Escape on a popover with a tooltip inside', async () => {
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

      const popover = el.querySelector<CsPopover>('#test-popover')!;
      const tooltip = el.querySelector<any>('#test-tooltip')!;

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
