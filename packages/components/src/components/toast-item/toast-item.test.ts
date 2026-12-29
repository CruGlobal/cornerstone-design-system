import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, resetMouse } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { expectAnimationDuration } from '../../internal/test/expect-animation-duration.js';
import { useFakeFrameClock } from '../../internal/test/fake-frame-clock.js';
import { finishAnimations, settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement } from '../../internal/test/pointer-utilities.js';
import type CsToastItem from './toast-item.js';

/**
 * Starts the timer and settles the show animation, so the countdown is running when this resolves. The countdown is a
 * frame loop, so tests that time it run under `useFakeFrameClock()` and tick it by hand.
 */
async function startTimerSettled(el: CsToastItem) {
  const finishShowing = await startShowing(el);
  await finishShowing();
}

/**
 * Starts the timer and stops while the toast is still animating in. Call the function it resolves with to finish the
 * animation, which is when the countdown would begin.
 */
async function startShowing(el: CsToastItem) {
  const started = el.startTimer();
  await el.updateComplete;
  expect(el.shadowRoot!.querySelector('.toast-item')!.classList.contains('show'), 'should be showing').to.be.true;

  return async () => {
    finishAnimations(el);
    await started;
  };
}

describe('<cs-toast-item>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should be accessible', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          await el.updateComplete;

          await expect(el).to.be.accessible();
        });
      });

      describe('variants', () => {
        // For some reason SSR tests tend to fail in these `for ()` loops in CI, so this should help fix them.
        const variants = ['brand', 'highlight', 'information', 'success', 'warning', 'danger', 'neutral'] as const;
        for (const variant of variants) {
          it(`should properly render ${variant}`, async () => {
            const el = await fixture<CsToastItem>(
              html`<cs-toast-item variant="${variant}">Test message</cs-toast-item>`,
            );
            await el.updateComplete;
            expect(el.variant).to.equal(variant);
            expect(el.getAttribute('variant')).to.equal(variant);
          });
        }

        it('should default to neutral variant', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          await el.updateComplete;

          expect(el.variant).to.equal('neutral');
        });
      });

      describe('sizes', () => {
        const sizes = ['xs', 's', 'm', 'l', 'xl'] as const;
        for (const size of sizes) {
          it(`should properly render ${size}`, async () => {
            const el = await fixture<CsToastItem>(html`<cs-toast-item size="${size}">Test message</cs-toast-item>`);
            await el.updateComplete;

            expect(el.size).to.equal(size);
            expect(el.getAttribute('size')).to.equal(size);
          });
        }

        it('should default to medium size', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          await el.updateComplete;

          expect(el.size).to.equal('m');
        });
      });

      describe('duration', () => {
        it('should default to 5000ms duration', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          await el.updateComplete;

          expect(el.duration).to.equal(5000);
        });

        it('should accept custom duration', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="3000">Test message</cs-toast-item>`);
          await el.updateComplete;

          expect(el.duration).to.equal(3000);
        });

        it('should show progress ring when duration is set', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="5000">Test message</cs-toast-item>`);
          await el.updateComplete;

          const toastItemElement = el.shadowRoot!.querySelector('.toast-item');
          expect(toastItemElement?.classList.contains('toast-item--has-duration')).to.be.true;
        });

        it('should not show progress ring when duration is 0', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          await el.updateComplete;

          const toastItemElement = el.shadowRoot!.querySelector('.toast-item');
          expect(toastItemElement?.classList.contains('toast-item--has-duration')).to.be.false;
        });
      });

      describe('animation', () => {
        it('should run the show and hide animations for --cs-transition-normal', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          const panel = el.shadowRoot!.querySelector('.toast-item')!;

          el.startTimer();
          await expectAnimationDuration(panel, '--cs-transition-normal');
          await settleAnimations(el);

          el.hide();
          await expectAnimationDuration(panel, '--cs-transition-normal');
          await settleAnimations(el);
        });

        it('should show and hide without animating when the user prefers reduced motion', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          const panel = el.shadowRoot!.querySelector('.toast-item')!;

          await emulateMedia({ reducedMotion: 'reduce' });
          try {
            // The show and hide classes still go on, with `animation: none`, so each after event follows a frame later.
            const shown = oneEvent(el, 'cs-after-show');
            el.startTimer();
            await el.updateComplete;
            expect(panel.classList.contains('show')).to.be.true;
            expect(panel.getAnimations()).to.be.empty;
            await shown;

            const hidden = oneEvent(el, 'cs-after-hide');
            el.hide();
            expect(panel.classList.contains('hide')).to.be.true;
            expect(panel.getAnimations()).to.be.empty;
            await hidden;
          } finally {
            await emulateMedia({ reducedMotion: 'no-preference' });
          }
        });
      });

      describe('events', () => {
        it('should emit cs-show and cs-after-show when startTimer() is called', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          const showHandler = sinon.spy();
          const afterShowHandler = sinon.spy();

          el.addEventListener('cs-show', showHandler);
          el.addEventListener('cs-after-show', afterShowHandler);
          el.startTimer();
          await el.updateComplete;
          await settleAnimations(el);

          expect(showHandler).to.have.been.calledOnce;
          expect(afterShowHandler).to.have.been.calledOnce;
        });

        it('should emit cs-hide and cs-after-hide when hide() is called', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();
          const afterHideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          el.addEventListener('cs-after-hide', afterHideHandler);
          el.hide();
          await settleAnimations(el);

          expect(hideHandler).to.have.been.calledOnce;
          expect(afterHideHandler).to.have.been.calledOnce;
        });

        it('should not show when cs-show is prevented', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          const afterShowHandler = sinon.spy();

          el.addEventListener('cs-show', (event) => event.preventDefault());
          el.addEventListener('cs-after-show', afterShowHandler);
          el.startTimer();
          await el.updateComplete;
          await settleAnimations(el);

          expect(afterShowHandler).to.not.have.been.called;
        });

        it('should not hide when cs-hide is prevented', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          const afterHideHandler = sinon.spy();

          el.addEventListener('cs-hide', (event) => event.preventDefault());
          el.addEventListener('cs-after-hide', afterHideHandler);
          await startTimerSettled(el);
          el.hide();
          await settleAnimations(el);

          expect(afterHideHandler).to.not.have.been.called;
        });
      });

      describe('close button', () => {
        // The click leaves the real pointer where the next test's toast appears, and hovering holds a toast open.
        afterEach(() => resetMouse());

        it('should hide when close button is clicked', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);

          const closeButton = el.shadowRoot!.querySelector<HTMLButtonElement>('[part="close-button"]')!;
          await clickOnElement(closeButton);

          await waitUntil(() => hideHandler.calledOnce);
          expect(hideHandler).to.have.been.calledOnce;
        });
      });

      // These count calls rather than use sinon-chai: on a failure, its message prints the event, and with it the page,
      // which hangs the run instead of failing the test.
      describe('timer behavior', () => {
        it('should auto-dismiss after duration expires', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);

            clock.tick(90);
            expect(hideHandler.callCount).to.equal(0);

            clock.tick(30);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });

        it('should not auto-dismiss when duration is 0', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            clock.tick(10_000);

            expect(hideHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should stop timer when stopTimer() is called', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            clock.tick(50);
            el.stopTimer();
            clock.tick(1000);

            expect(hideHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should not start the countdown when stopTimer() is called during the show animation', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            el.stopTimer();
            await finishShowing();
            clock.tick(1000);

            expect(hideHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should not start the countdown when a cs-show listener calls stopTimer()', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          el.addEventListener('cs-show', () => el.stopTimer());
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            clock.tick(1000);

            expect(hideHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should go away at once when a cs-show listener hides it before its first render', async () => {
          const container = await fixture<HTMLDivElement>(html`<div></div>`);
          const el = document.createElement('cs-toast-item');
          const events: string[] = [];

          for (const name of ['cs-show', 'cs-after-show', 'cs-hide', 'cs-after-hide']) {
            el.addEventListener(name, () => events.push(name));
          }
          el.addEventListener('cs-show', () => void el.hide());
          container.append(el);
          await el.startTimer();

          expect(el.isConnected).to.be.false;
          expect(events).to.deep.equal(['cs-show', 'cs-hide', 'cs-after-hide']);
        });

        it('should ignore a second hide, and hover ending, while it is hiding', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: true }));
            void el.hide();
            const secondHide = el.hide();

            el.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', bubbles: true }));
            clock.tick(50);
            expect(hideHandler.callCount).to.equal(1);
            expect(el.timeLeft, 'no countdown').to.equal(100);

            // The second call waits for it to be gone too.
            finishAnimations(el);
            await secondHide;
            expect(el.isConnected).to.be.false;
          } finally {
            clock.restore();
          }
        });

        it('should fire cs-hide once when a cs-hide listener calls hide() without cancelling', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy(() => void el.hide());

          el.addEventListener('cs-hide', hideHandler);
          const hidden = el.hide();
          finishAnimations(el);
          await hidden;

          expect(hideHandler.callCount).to.equal(1);
          expect(el.isConnected).to.be.false;
        });

        it('should hide when a cs-hide listener cancels it, then hides it itself', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="0">Test message</cs-toast-item>`);
          let asked = false;

          el.addEventListener('cs-hide', (event) => {
            if (!asked) {
              asked = true;
              event.preventDefault();
              void el.hide();
            }
          });
          const removed = oneEvent(el, 'cs-after-hide');
          await el.hide();
          finishAnimations(el);
          await removed;
          await aTimeout(0);

          expect(el.isConnected).to.be.false;
        });

        it('should count down again when focus leaves during a hide that is cancelled', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const closeButton = el.shadowRoot!.querySelector<HTMLButtonElement>('[part="close-button"]')!;
          const hideHandler = sinon.spy((event: Event) => {
            event.preventDefault();
            closeButton.blur();
          });

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            closeButton.focus();
            await el.hide();
            expect(hideHandler.callCount).to.equal(1);

            clock.tick(120);
            expect(hideHandler.callCount).to.equal(2);
          } finally {
            clock.restore();
          }
        });

        it('should hide once when dismissed during the show animation', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();
          const afterShowHandler = sinon.spy();
          // Keeps the toast in the page past its duration, so a countdown that began would be seen to end.
          const remove = sinon.stub(el, 'remove');

          el.addEventListener('cs-after-show', afterShowHandler);
          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            void el.hide();
            await finishShowing();
            clock.tick(1000);

            expect(hideHandler.callCount).to.equal(1);
            expect(afterShowHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
            remove.restore();
          }
        });

        it('should still count down after a cancelled hide during the show animation', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy((event: Event) => event.preventDefault());

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            await el.hide();
            expect(hideHandler.callCount).to.equal(1);

            await finishShowing();
            clock.tick(120);
            expect(hideHandler.callCount).to.equal(2);
          } finally {
            clock.restore();
          }
        });
      });

      describe('hover behavior', () => {
        const enter = () => new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: true });
        const leave = () => new PointerEvent('pointerleave', { pointerType: 'mouse', bubbles: true });

        it('should pause timer on mouse enter and reset on leave', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            clock.tick(150);

            // Hovering holds it open for longer than its duration
            el.dispatchEvent(enter());
            clock.tick(1000);
            expect(hideHandler.callCount).to.equal(0);

            // Leaving starts the whole duration again, not the 50 ms that were left
            el.dispatchEvent(leave());
            clock.tick(180);
            expect(hideHandler.callCount).to.equal(0);

            clock.tick(40);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });

        it('should stay open when hovered during the show animation, until the mouse leaves', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            el.dispatchEvent(enter());
            await finishShowing();
            clock.tick(1000);
            expect(hideHandler.callCount).to.equal(0);

            el.dispatchEvent(leave());
            clock.tick(220);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });

        it('should count down once, from the end of the show animation, when the mouse only passes over it', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            el.dispatchEvent(enter());
            el.dispatchEvent(leave());
            clock.tick(1000);
            expect(hideHandler.callCount, 'while it is still showing').to.equal(0);

            await finishShowing();
            clock.tick(180);
            expect(hideHandler.callCount).to.equal(0);

            clock.tick(40);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });

        it('should not pause timer for touch events', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);

            // Simulate touch pointer event while the countdown runs
            el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch', bubbles: true }));

            // Should still hide since touch doesn't pause
            clock.tick(120);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });
      });

      describe('focus behavior', () => {
        it('should pause timer when close button receives focus and resume on blur', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const closeButton = el.shadowRoot!.querySelector<HTMLButtonElement>('[part="close-button"]')!;
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            clock.tick(150);

            // Focus holds it open for longer than its duration
            closeButton.focus();
            clock.tick(1000);
            expect(hideHandler.callCount).to.equal(0);

            closeButton.blur();
            clock.tick(180);
            expect(hideHandler.callCount).to.equal(0);

            clock.tick(40);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });

        it('should stay open when the close button is focused during the show animation, until it loses focus', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const closeButton = el.shadowRoot!.querySelector<HTMLButtonElement>('[part="close-button"]')!;
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            closeButton.focus();
            await finishShowing();
            clock.tick(1000);
            expect(hideHandler.callCount).to.equal(0);

            closeButton.blur();
            clock.tick(220);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });

        it('should not resume timer when focus leaves but mouse is still hovering', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const closeButton = el.shadowRoot!.querySelector<HTMLButtonElement>('[part="close-button"]')!;
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: true }));
            closeButton.focus();

            // Focus leaves, but the mouse is still over it
            closeButton.blur();
            clock.tick(1000);
            expect(hideHandler.callCount).to.equal(0);

            el.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', bubbles: true }));
            clock.tick(220);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });
      });

      describe('icon slot', () => {
        it('should show icon when slot is used', async () => {
          const el = await fixture<CsToastItem>(html`
            <cs-toast-item>
              <cs-icon slot="icon" name="check"></cs-icon>
              Test message
            </cs-toast-item>
          `);
          await el.updateComplete;

          const toastItemElement = el.shadowRoot!.querySelector('.toast-item');
          expect(toastItemElement?.classList.contains('toast-item--has-icon')).to.be.true;
        });

        it('should not have icon class when no icon slot is used', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          await el.updateComplete;

          const toastItemElement = el.shadowRoot!.querySelector('.toast-item');
          expect(toastItemElement?.classList.contains('toast-item--has-icon')).to.be.false;
        });
      });

      describe('content slot', () => {
        it('should render text content', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item>Test message</cs-toast-item>`);
          await el.updateComplete;

          expect(el.textContent.trim()).to.equal('Test message');
        });

        it('should render HTML content', async () => {
          const el = await fixture<CsToastItem>(html` <cs-toast-item> <strong>Bold</strong> message </cs-toast-item> `);
          await el.updateComplete;

          const strong = el.querySelector('strong');
          expect(strong).to.exist;
          expect(strong?.textContent).to.equal('Bold');
        });
      });

      describe('cleanup on disconnect', () => {
        it('should stop timer when disconnected', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);

            // Remove from DOM
            el.remove();
            clock.tick(1000);

            // Timer should have been stopped, so no hide event
            expect(hideHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should not start the countdown when removed during the show animation', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();
          const afterShowHandler = sinon.spy();

          el.addEventListener('cs-after-show', afterShowHandler);
          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            await startShowing(el);
            el.remove();
            // A frame lets the show finish, since a removed toast has no animation left to wait for. Only then could the
            // countdown begin, so it takes a second tick to see one end.
            clock.tick(50);
            await aTimeout(0);
            clock.tick(1000);

            expect(hideHandler.callCount).to.equal(0);
            expect(afterShowHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should not start the countdown when a cs-after-show listener removes it', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="100">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          el.addEventListener('cs-after-show', () => el.remove());
          const clock = useFakeFrameClock();
          try {
            await startTimerSettled(el);
            clock.tick(1000);

            expect(hideHandler.callCount).to.equal(0);
          } finally {
            clock.restore();
          }
        });

        it('should still count down when moved during the show animation', async () => {
          const el = await fixture<CsToastItem>(html`<cs-toast-item duration="200">Test message</cs-toast-item>`);
          const hideHandler = sinon.spy();

          el.addEventListener('cs-hide', hideHandler);
          const clock = useFakeFrameClock();
          try {
            const finishShowing = await startShowing(el);
            // Hovered when it moved, which is over once it leaves the page
            el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: true }));
            el.parentElement!.append(el);
            await finishShowing();
            clock.tick(180);
            expect(hideHandler.callCount).to.equal(0);

            clock.tick(40);
            expect(hideHandler.callCount).to.equal(1);
          } finally {
            clock.restore();
          }
        });
      });
    });
  }
});
