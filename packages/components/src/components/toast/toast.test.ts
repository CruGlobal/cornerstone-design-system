import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { expectAnimationDuration } from '../../internal/test/expect-animation-duration.js';
import { useFakeFrameClock } from '../../internal/test/fake-frame-clock.js';
import { finishAnimations, settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement } from '../../internal/test/pointer-utilities.js';
import type CsToast from './toast.js';

describe('<cs-toast>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await expect(el).to.be.accessible();
        });
      });

      describe('basic functionality', () => {
        it('should render with default placement', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await el.updateComplete;

          expect(el.placement).to.equal('top-end');
          expect(el.getAttribute('placement')).to.equal('top-end');
        });

        it('should have popover="manual" set on connect', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await el.updateComplete;

          expect(el.popover).to.equal('manual');
        });
      });

      describe('placement', () => {
        const placements = [
          'top-start',
          'top-center',
          'top-end',
          'bottom-start',
          'bottom-center',
          'bottom-end',
        ] as const;

        for (const placement of placements) {
          it(`should support ${placement} placement`, async () => {
            const el = await fixture<CsToast>(html`<cs-toast placement="${placement}"></cs-toast>`);
            await el.updateComplete;

            expect(el.placement).to.equal(placement);
            expect(el.getAttribute('placement')).to.equal(placement);
          });
        }

        it('should keep centered placements within a narrow viewport', async () => {
          const originalViewport = { width: window.innerWidth, height: window.innerHeight };

          try {
            await setViewport({ width: 390, height: originalViewport.height });

            for (const placement of ['top-center', 'bottom-center'] as const) {
              const el = await fixture<CsToast>(html`<cs-toast placement="${placement}"></cs-toast>`);
              await el.create('A notification that should remain visible', { duration: 0 });

              const hostRect = el.getBoundingClientRect();
              const itemRect = el.querySelector('cs-toast-item')!.getBoundingClientRect();

              expect(hostRect.left).to.be.closeTo(0, 1);
              expect(hostRect.right).to.be.closeTo(window.innerWidth, 1);
              expect(itemRect.left).to.be.at.least(0);
              expect(itemRect.right).to.be.at.most(window.innerWidth);

              el.remove();
            }
          } finally {
            await setViewport(originalViewport);
          }
        });
      });

      describe('create() method', () => {
        it('should create a toast item with default options', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message');

          expect(toastItem).to.exist;
          expect(toastItem.textContent.trim()).to.equal('Test message');
          expect(toastItem.variant).to.equal('neutral');
          expect(toastItem.duration).to.equal(5000);
        });

        it('should create a toast item with custom variant', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          const variants = ['brand', 'highlight', 'information', 'success', 'warning', 'danger', 'neutral'] as const;
          for (const variant of variants) {
            const toastItem = await el.create(`${variant} message`, { variant });
            expect(toastItem.variant).to.equal(variant);
            toastItem.remove();
          }
        });

        it('should create a toast item with custom duration', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message', { duration: 10000 });

          expect(toastItem.duration).to.equal(10000);
        });

        it('should create a toast item with duration 0 (no auto-dismiss)', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message', { duration: 0 });

          expect(toastItem.duration).to.equal(0);
        });

        it('should create a toast item with icon as string', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message', { icon: 'check' });

          const icon = toastItem.querySelector('cs-icon[slot="icon"]');
          expect(icon).to.exist;
          expect(icon?.getAttribute('name')).to.equal('check');
        });

        it('should create a toast item with icon as object', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message', {
            icon: {
              name: 'notifications',
              family: 'rounded',
              variant: 'fill',
              library: 'custom',
            },
          });

          const icon = toastItem.querySelector('cs-icon[slot="icon"]');
          expect(icon).to.exist;
          expect(icon?.getAttribute('name')).to.equal('notifications');
          expect(icon?.getAttribute('family')).to.equal('rounded');
          expect(icon?.getAttribute('variant')).to.equal('fill');
          expect(icon?.getAttribute('library')).to.equal('custom');
        });

        it('should create a toast item with HTML content when allowHtml is true', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('<strong>Bold</strong> message', { allowHtml: true });

          const strong = toastItem.querySelector('strong');
          expect(strong).to.exist;
          expect(strong?.textContent).to.equal('Bold');
        });

        it('should escape HTML content when allowHtml is false', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('<strong>Bold</strong> message', { allowHtml: false });

          const strong = toastItem.querySelector('strong');
          expect(strong).to.not.exist;
          expect(toastItem.textContent).to.include('<strong>');
        });

        it('should prepend new toast items to the stack', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          await el.create('First message');
          await el.create('Second message');
          await el.create('Third message');

          const toastItems = el.querySelectorAll('cs-toast-item');
          expect(toastItems.length).to.equal(3);
          expect(toastItems[0].textContent.trim()).to.equal('Third message');
          expect(toastItems[2].textContent.trim()).to.equal('First message');
        });

        it('should show the popover when creating a toast', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          expect(el.matches(':popover-open')).to.be.false;

          await el.create('Test message');

          expect(el.matches(':popover-open')).to.be.true;
        });

        it('should set visible custom state when toast is shown', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          expect(el.customStates.has('visible')).to.be.false;

          await el.create('Test message');

          expect(el.customStates.has('visible')).to.be.true;
        });
      });

      describe('accessibility announcements', () => {
        it('should mount a visually hidden live region container in the document body', async () => {
          await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          const container = document.querySelector('[data-cs-toast-live-region]');
          expect(container).to.exist;
          expect(container?.id).to.match(/^cs-toast-live-region-/);
        });

        it('should add a polite announcer for non-danger toasts and inject text on a later frame', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          // Step the frames by hand: the text lands on the second one, and a busy runner can go longer than any
          // fixed wait without a frame.
          const clock = useFakeFrameClock();
          try {
            await el.create('Hello world', { variant: 'success' });

            const announcer = document.querySelector('[data-cs-toast-live-region] [aria-live="polite"]');
            expect(announcer).to.exist;
            expect(announcer?.getAttribute('role')).to.equal('status');
            expect(announcer?.textContent).to.equal('');

            clock.tick(16);
            expect(announcer?.textContent).to.equal('', 'The first frame only mounts the empty region');

            clock.tick(16);
            expect(announcer?.textContent).to.equal('Hello world');
          } finally {
            clock.restore();
          }
        });

        it('should add an assertive announcer for danger toasts', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await el.create('Something failed', { variant: 'danger' });

          const announcer = document.querySelector('[data-cs-toast-live-region] [aria-live="assertive"]');
          expect(announcer).to.exist;
          expect(announcer?.getAttribute('role')).to.equal('alert');
        });

        it('should add a separate announcer node for each toast', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await el.create('First');
          await el.create('Second');
          await el.create('Third');

          const announcers = document.querySelectorAll('[data-cs-toast-live-region] > div');
          expect(announcers.length).to.equal(3);
        });

        it('should clean up the live region container when removed from the DOM', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          expect(document.querySelector('[data-cs-toast-live-region]')).to.exist;

          el.remove();
          await aTimeout(0);

          expect(document.querySelector('[data-cs-toast-live-region]')).to.not.exist;
        });
      });

      describe('toast item lifecycle', () => {
        it('should remove toast item from DOM after cs-after-hide', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message', { duration: 0 });

          expect(el.querySelectorAll('cs-toast-item').length).to.equal(1);

          toastItem.hide();
          await settleAnimations(el);

          expect(el.querySelectorAll('cs-toast-item').length).to.equal(0);
        });

        it('should hide the stack when all toast items are removed', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const toastItem = await el.create('Test message', { duration: 0 });

          expect(el.matches(':popover-open')).to.be.true;

          toastItem.hide();
          await settleAnimations(el);

          expect(el.matches(':popover-open')).to.be.false;
          expect(el.customStates.has('visible')).to.be.false;
        });

        it('should keep stack visible when there are remaining toast items', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await el.create('First message', { duration: 0 });
          const secondToast = await el.create('Second message', { duration: 0 });

          secondToast.hide();
          // Settle the hide, then the move that slides the remaining toast into its place: the stack only decides
          // whether to close once both are done, and the invariant under test is that settled state.
          await settleAnimations(el);
          await settleAnimations(el);

          expect(el.querySelectorAll('cs-toast-item').length).to.equal(1);
          expect(el.matches(':popover-open')).to.be.true;
          expect(el.customStates.has('visible')).to.be.true;
        });
      });

      describe('reordering', () => {
        it('should move the existing toast items into place at once when the user prefers reduced motion', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          await emulateMedia({ reducedMotion: 'reduce' });
          try {
            const first = await el.create('First message', { duration: 0 });
            await settleAnimations(el);
            const top = first.getBoundingClientRect().top;

            await el.create('Second message', { duration: 0 });

            expect(first.getBoundingClientRect().top).to.be.above(top);
            expect(first.getAnimations()).to.be.empty;
          } finally {
            await emulateMedia({ reducedMotion: 'no-preference' });
          }
        });

        it('should slide the existing toast items into place over --cs-transition-normal', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const first = await el.create('First message', { duration: 0 });
          await settleAnimations(el);

          // Not the theme's own value, so a duration written into the component can't pass.
          el.style.setProperty('--cs-transition-normal', '400ms');
          await el.create('Second message', { duration: 0 });
          await expectAnimationDuration(first, '--cs-transition-normal');
          await settleAnimations(el);
        });

        it('should still slide the existing toast items into place when no theme sets the motion token', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const first = await el.create('First message', { duration: 0 });
          await settleAnimations(el);

          el.style.setProperty('--cs-transition-normal', 'initial');
          await el.create('Second message', { duration: 0 });
          await waitUntil(() => first.getAnimations().length > 0);
          expect(first.getAnimations().map((animation) => animation.effect?.getTiming().duration)).to.deep.equal([200]);
          await settleAnimations(el);
        });
      });

      describe('manual toast items via slot', () => {
        it('should activate slotted toast items', async () => {
          const el = await fixture<CsToast>(html`
            <cs-toast>
              <cs-toast-item>Slotted message</cs-toast-item>
            </cs-toast>
          `);

          // Give time for slot change handler
          await aTimeout(50);
          await el.updateComplete;

          expect(el.matches(':popover-open')).to.be.true;
        });

        it('should handle dynamically added toast items', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          expect(el.matches(':popover-open')).to.be.false;

          const toastItem = document.createElement('cs-toast-item');
          toastItem.textContent = 'Dynamic message';
          el.prepend(toastItem);

          await aTimeout(50);
          await el.updateComplete;

          expect(el.matches(':popover-open')).to.be.true;
        });
      });

      describe('keyboard interaction', () => {
        it('should dismiss the oldest toast item when Escape is pressed', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          await el.create('First message', { duration: 0 });
          await el.create('Second message', { duration: 0 });
          await el.create('Third message', { duration: 0 });

          expect(el.querySelectorAll('cs-toast-item').length).to.equal(3);

          // Need to click first to make sure the page is focused
          await clickOnElement(el);
          await sendKeys({ press: 'Escape' });
          // The toast defers its Escape handling by a task; yield past it, then settle the hide it starts.
          await aTimeout(0);
          await settleAnimations(el);

          expect(el.querySelectorAll('cs-toast-item').length).to.equal(2);
          // The oldest (last in DOM order) should be dismissed, leaving the two most recent
          const remainingItems = el.querySelectorAll('cs-toast-item');
          expect(remainingItems[0].textContent.trim()).to.equal('Third message');
          expect(remainingItems[1].textContent.trim()).to.equal('Second message');
        });

        it('should not dismiss toast item when Escape is already handled', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);

          await el.create('Test message', { duration: 0 });

          // Add a handler that prevents default
          document.addEventListener(
            'keydown',
            (event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
              }
            },
            { once: true },
          );

          await clickOnElement(el);
          await sendKeys({ press: 'Escape' });
          await aTimeout(0);
          await settleAnimations(el);

          // Toast should still be there since Escape was prevented
          expect(el.querySelectorAll('cs-toast-item').length).to.equal(1);
        });
      });

      describe('multiple toast instances', () => {
        it('should work with multiple toast containers on the page', async () => {
          const container = await fixture<HTMLDivElement>(html`
            <div>
              <cs-toast id="toast1" placement="top-start"></cs-toast>
              <cs-toast id="toast2" placement="bottom-end"></cs-toast>
            </div>
          `);

          const toast1 = container.querySelector<CsToast>('#toast1')!;
          const toast2 = container.querySelector<CsToast>('#toast2')!;

          await toast1.create('Message in toast 1');
          await toast2.create('Message in toast 2');

          expect(toast1.querySelectorAll('cs-toast-item').length).to.equal(1);
          expect(toast2.querySelectorAll('cs-toast-item').length).to.equal(1);
        });
      });

      describe('events from toast items', () => {
        it('should bubble cs-show event from toast item', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const showHandler = sinon.spy();

          el.addEventListener('cs-show', showHandler);

          await el.create('Test message');

          await waitUntil(() => showHandler.calledOnce);
          expect(showHandler).to.have.been.calledOnce;
        });

        it('should bubble cs-after-show event from toast item', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const afterShowHandler = sinon.spy();

          el.addEventListener('cs-after-show', afterShowHandler);

          await el.create('Test message');
          await settleAnimations(el);

          expect(afterShowHandler).to.have.been.calledOnce;
        });

        it('should bubble cs-hide event from toast item', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);

          const toastItem = await el.create('Test message', { duration: 0 });
          toastItem.hide();

          await waitUntil(() => hideHandler.calledOnce);
          expect(hideHandler).to.have.been.calledOnce;
        });

        it('should bubble cs-after-hide event from toast item', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          const afterHideHandler = sinon.spy();

          el.addEventListener('cs-after-hide', afterHideHandler);

          const toastItem = await el.create('Test message', { duration: 0 });
          toastItem.hide();
          await settleAnimations(el);

          expect(afterHideHandler).to.have.been.calledOnce;
        });
      });

      describe('auto-dismiss behavior', () => {
        it('should auto-dismiss toast item after duration', async () => {
          const el = await fixture<CsToast>(html`<cs-toast></cs-toast>`);
          // The countdown is a frame loop; drive it by hand, and settle the show and hide animations around it.
          const clock = useFakeFrameClock();
          try {
            const toastItem = await el.create('Test message', { duration: 100 });
            expect(el.querySelectorAll('cs-toast-item').length).to.equal(1);

            const shown = oneEvent(toastItem, 'cs-after-show');
            finishAnimations(el);
            await shown;

            clock.tick(120);
            const hidden = oneEvent(toastItem, 'cs-after-hide');
            finishAnimations(el);
            await hidden;

            expect(el.querySelectorAll('cs-toast-item').length).to.equal(0);
          } finally {
            clock.restore();
          }
        });
      });
    });
  }
});
