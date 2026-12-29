import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { resetMouse } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { axNodeInTree } from '../../internal/test/ax-node.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement, isWebkit, moveMouseOnElement } from '../../internal/test/pointer-utilities.js';
import type CsTooltip from '../tooltip/tooltip.js';
import type CsCopyButton from './copy-button.js';

const ignoredRules: string[] = [];

/** The default button is named by its label and not described by its own tooltip, whose text is that label. */
async function expectNamedNotDescribed(el: CsCopyButton, name: string) {
  const node = await axNodeInTree(`#${el.id} #copy-button`);
  const button = el.shadowRoot!.querySelector('#copy-button')!;

  expect(node).to.include({ role: 'button', name });
  // WebKit's snapshot has no ARIA description, so there only the DOM is checked.
  if (!isWebkit) {
    expect(node.description ?? '').to.equal('');
  }
  expect(button.hasAttribute('aria-describedby')).to.be.false;
}

describe('<cs-copy-button>', () => {
  afterEach(() => {
    sinon.restore();
  });

  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="something"></cs-copy-button>`);
          await expect(el).to.be.accessible({ ignoredRules });
        });

        it('should not be described by its own tooltip, before or after a copy', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();
          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button id="copy" value="test" feedback-duration="2000"></cs-copy-button>`,
          );
          // With SSR for copy-button, we need to wait for the first update and the following update to complete.
          el.requestUpdate();
          await el.updateComplete;

          // Without the tooltip pointed at the button there is nothing to test.
          const tooltip = el.shadowRoot!.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip).to.exist;
          await tooltip.updateComplete;
          expect(tooltip.anchor).to.equal(el.shadowRoot!.querySelector('#copy-button'));

          await expectNamedNotDescribed(el, 'Copy');

          await clickOnElement(el);
          await waitUntil(() => el.status === 'success');
          await el.updateComplete;
          await expectNamedNotDescribed(el, 'Copied');
        });

        it('should let its tooltip describe a custom trigger, whose name is its own', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test"><button id="custom">Copy link</button></cs-copy-button>
          `);
          await el.updateComplete;

          const trigger = el.querySelector<HTMLButtonElement>('#custom')!;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;
          expect(tooltip).to.exist;
          await tooltip.updateComplete;
          expect(tooltip.anchor).to.equal(trigger);

          const node = await axNodeInTree('#custom');
          expect(node).to.include({ role: 'button', name: 'Copy link' });
          // WebKit's snapshot has no ARIA description, so there only the DOM is checked.
          if (!isWebkit) {
            expect(node.description).to.equal('Copy');
          }
          expect(trigger.ariaDescribedByElements ?? []).to.have.members([tooltip]);
        });
      });

      describe('properties', () => {
        it('should have a default value of empty string', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.value).to.equal('');
        });

        it('should accept a value property', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="hello world"></cs-copy-button>`);
          expect(el.value).to.equal('hello world');
        });

        it('should have a default from of empty string', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.from).to.equal('');
        });

        it('should accept a from property', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button from="my-input"></cs-copy-button>`);
          expect(el.from).to.equal('my-input');
        });

        it('should default disabled to false', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.disabled).to.be.false;
        });

        it('should reflect disabled to attribute', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button disabled></cs-copy-button>`);
          expect(el.hasAttribute('disabled')).to.be.true;
        });

        it('should default feedbackDuration to 1000', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.feedbackDuration).to.equal(1000);
        });

        it('should default tooltipPlacement to top', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.tooltipPlacement).to.equal('top');
        });

        it('should default tooltip to "full"', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.tooltip).to.equal('full');
        });

        it('should have a default status of rest', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button></cs-copy-button>`);
          expect(el.status).to.equal('rest');
        });

        it('should accept custom label properties', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button
              value="test"
              copy-label="Copy it"
              success-label="Done"
              error-label="Failed"
            ></cs-copy-button>
          `);
          expect(el.copyLabel).to.equal('Copy it');
          expect(el.successLabel).to.equal('Done');
          expect(el.errorLabel).to.equal('Failed');
        });
      });

      describe('events', () => {
        it('should emit cs-copy on successful copy', async () => {
          // Stub clipboard API
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test value"></cs-copy-button>`);

          const events = await expectEvent(el, 'cs-copy', async () => {
            await clickOnElement(el);
          });

          expect(events.length).to.equal(1);
        });

        it('should emit cs-error when copy fails', async () => {
          // Stub clipboard API to reject
          sinon.stub(navigator.clipboard, 'writeText').rejects(new Error('denied'));

          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test value"></cs-copy-button>`);

          await expectEvent(el, 'cs-error', async () => {
            await clickOnElement(el);
          });
        });

        it('should emit cs-error when value is empty', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value=""></cs-copy-button>`);

          await expectEvent(el, 'cs-error', async () => {
            await clickOnElement(el);
          });
        });

        it('should not copy when disabled', async () => {
          const writeTextStub = sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test" disabled></cs-copy-button>`);

          await clickOnElement(el);
          await aTimeout(50);

          expect(writeTextStub.called).to.be.false;
        });
      });

      describe('status states', () => {
        it('should change status to success after copying', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button value="test" feedback-duration="200"></cs-copy-button>`,
          );

          await clickOnElement(el);
          await waitUntil(() => el.status === 'success');
          expect(el.status).to.equal('success');
        });

        it('should change status to error when copy fails', async () => {
          sinon.stub(navigator.clipboard, 'writeText').rejects(new Error('denied'));

          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button value="test" feedback-duration="200"></cs-copy-button>`,
          );

          await clickOnElement(el);
          await waitUntil(() => el.status === 'error');
          expect(el.status).to.equal('error');
        });

        it('should reset status to rest after feedbackDuration', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button value="test" feedback-duration="100"></cs-copy-button>`,
          );

          // Not a real click: the pointer it leaves on the button would open the tooltip again whenever its delay ran out.
          el.shadowRoot!.querySelector<HTMLButtonElement>('#copy-button')!.click();
          await waitUntil(() => el.status === 'success');
          await waitUntil(() => el.status === 'rest', 'Expected status to reset to rest', { timeout: 2000 });
          expect(el.status).to.equal('rest');
        });

        it('should reset status to rest when the tooltip opens again while it hides', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button
              value="test"
              feedback-duration="100"
              style="--cs-hide-duration: 10s"
            ></cs-copy-button>`,
          );
          // With SSR for copy-button, we need to wait for the first update and the following update to complete.
          el.requestUpdate();
          await el.updateComplete;
          const tooltip = el.shadowRoot!.querySelector<CsTooltip>('cs-tooltip')!;
          const afterHide = sinon.spy();
          tooltip.addEventListener('cs-after-hide', afterHide);

          const hiding = oneEvent(tooltip, 'cs-hide');
          el.shadowRoot!.querySelector<HTMLButtonElement>('#copy-button')!.click();
          await hiding;
          expect(el.status).to.equal('success');

          // The hide lasts 10 seconds, so this is during it.
          void tooltip.show();
          await waitUntil(() => el.status === 'rest', 'Expected status to reset to rest', { timeout: 2000 });
          expect(tooltip.open).to.be.true;
          expect(afterHide.callCount).to.equal(0);
          expect(el.isCopying, 'can copy again').to.be.false;
        });

        it('should reset status to rest after a real click that leaves the pointer on the button', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button value="test" feedback-duration="100"></cs-copy-button>`,
          );

          try {
            await clickOnElement(el);
            await waitUntil(() => el.status === 'success');
            await waitUntil(() => el.status === 'rest', 'Expected status to reset to rest', { timeout: 2000 });
            expect(el.isCopying, 'can copy again').to.be.false;
          } finally {
            await resetMouse();
          }
        });

        it('should reset status to rest in the end when the tooltip neither hides nor opens again', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(
            html`<cs-copy-button value="test" feedback-duration="100"></cs-copy-button>`,
          );
          // With SSR for copy-button, we need to wait for the first update and the following update to complete.
          el.requestUpdate();
          await el.updateComplete;
          const tooltip = el.shadowRoot!.querySelector<CsTooltip>('cs-tooltip')!;
          const settled = oneEvent(tooltip, 'cs-hide');
          tooltip.addEventListener('cs-hide', (event) => event.preventDefault());

          el.shadowRoot!.querySelector<HTMLButtonElement>('#copy-button')!.click();
          const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldClearNativeTimers: true });
          try {
            // The timers start once the icons have swapped, so keep moving the clock until the hide is asked for.
            let asked = false;
            void settled.then(() => (asked = true));
            while (!asked) {
              await clock.tickAsync(20);
              await new Promise((resolve) => requestAnimationFrame(resolve));
            }
            expect(el.status).to.equal('success');

            await clock.tickAsync(5000);
          } finally {
            clock.restore();
          }

          await waitUntil(() => el.status === 'rest', 'Expected status to reset to rest', { timeout: 2000 });
          expect(el.isCopying, 'can copy again').to.be.false;
        });
      });

      describe('from property', () => {
        it('should copy textContent from referenced element', async () => {
          const writeTextStub = sinon.stub(navigator.clipboard, 'writeText').resolves();

          const container = await fixture<HTMLDivElement>(html`
            <div>
              <span id="source-el">Hello World</span>
              <cs-copy-button from="source-el"></cs-copy-button>
            </div>
          `);

          const el = container.querySelector<CsCopyButton>('cs-copy-button')!;
          await clickOnElement(el);
          await waitUntil(() => writeTextStub.called);

          expect(writeTextStub.firstCall.args[0]).to.equal('Hello World');
        });

        it('should copy attribute value using bracket syntax', async () => {
          const writeTextStub = sinon.stub(navigator.clipboard, 'writeText').resolves();

          const container = await fixture<HTMLDivElement>(html`
            <div>
              <input id="source-input" value="input-value" />
              <cs-copy-button from="source-input[value]"></cs-copy-button>
            </div>
          `);

          const el = container.querySelector<CsCopyButton>('cs-copy-button')!;
          await clickOnElement(el);
          await waitUntil(() => writeTextStub.called);

          expect(writeTextStub.firstCall.args[0]).to.equal('input-value');
        });

        it('should copy property value using dot syntax', async () => {
          const writeTextStub = sinon.stub(navigator.clipboard, 'writeText').resolves();

          const container = await fixture<HTMLDivElement>(html`
            <div>
              <input id="source-prop" />
              <cs-copy-button from="source-prop.value"></cs-copy-button>
            </div>
          `);

          const input = container.querySelector<HTMLInputElement>('#source-prop')!;
          input.value = 'prop-value';

          const el = container.querySelector<CsCopyButton>('cs-copy-button')!;
          await clickOnElement(el);
          await waitUntil(() => writeTextStub.called);

          expect(writeTextStub.firstCall.args[0]).to.equal('prop-value');
        });

        it('should emit cs-error when referenced element is not found', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button from="nonexistent-element"></cs-copy-button>`);

          // Fires twice: once for missing target, once for empty value
          await expectEvent(
            el,
            'cs-error',
            async () => {
              await clickOnElement(el);
            },
            { count: 2 },
          );
        });
      });

      describe('slots', () => {
        it('should accept a custom trigger via default slot', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);

          expect(el).to.contain.text('Custom Copy');
        });
      });

      describe('custom trigger tooltip', () => {
        it('should auto-assign an id to a custom trigger that has none', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          const trigger = el.querySelector<HTMLButtonElement>('button')!;
          expect(trigger.id).to.match(/^cs-copy-button-trigger-/);
        });

        it('should preserve a pre-existing id on a custom trigger', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test">
              <button id="my-trigger">Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          const trigger = el.querySelector<HTMLButtonElement>('button')!;
          expect(trigger.id).to.equal('my-trigger');
        });

        it('should append a light-DOM tooltip anchored to the custom trigger', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          const trigger = el.querySelector<HTMLButtonElement>('button')!;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;

          expect(tooltip).to.exist;
          expect(tooltip.getAttribute('for')).to.equal(trigger.id);
          // The tooltip should resolve and store its anchor
          await tooltip.updateComplete;
          expect(tooltip.anchor).to.equal(trigger);
        });

        it('should activate tooltip on hover of custom trigger when tooltip="full"', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="full">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);

          await el.updateComplete;

          const trigger = el.querySelector<HTMLButtonElement>('button')!;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;

          expect(tooltip).to.exist;
          expect(tooltip.anchor).to.equal(trigger);
          expect(tooltip.open).to.be.false;

          await resetMouse();
          await moveMouseOnElement(trigger, 'center');

          // Wait for showDelay (150ms default) + buffer. `waitUntil` defaults to a 1000ms budget, which
          // this hover clears alone but misses under full-suite load with three browsers in flight —
          // the one baseline failure that isolated re-runs always cleared. The behaviour is fine; the
          // budget was not.
          await waitUntil(() => tooltip.open === true, 'tooltip never opened on hover', { timeout: 3000 });

          expect(tooltip.open).to.be.true;
          // The tooltip body must actually render — catches the case where the tooltip is in the
          // light DOM but unprojected, so it has no rendered box even when `open` is true.
          const body = tooltip.shadowRoot!.querySelector<HTMLElement>('.body')!;
          expect(body.offsetHeight).to.be.greaterThan(0);
        });

        it('should render a tooltip with hover/focus trigger when tooltip="full" on the default trigger', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test" tooltip="full"></cs-copy-button>`);
          // With SSR for copy-button, we need to wait for the first update and the following update to complete.
          el.requestUpdate();
          await el.updateComplete;

          const tooltip = el.shadowRoot!.querySelector<CsTooltip>('cs-tooltip')!;
          expect(tooltip).to.exist;
          expect(tooltip.getAttribute('trigger')).to.equal('hover focus');
        });

        it('should render a tooltip with hover/focus trigger when tooltip="full" on a custom trigger', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="full">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;
          expect(tooltip).to.exist;
          expect(tooltip.getAttribute('trigger')).to.equal('hover focus');
        });

        it('should render a tooltip with manual trigger when tooltip="copy" on the default trigger', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test" tooltip="copy"></cs-copy-button>`);
          // With SSR for copy-button, we need to wait for the first update and the following update to complete.
          el.requestUpdate();
          await el.updateComplete;
          const tooltip = el.shadowRoot!.querySelector<CsTooltip>('cs-tooltip')!;

          expect(tooltip).to.exist;
          expect(tooltip.getAttribute('trigger')).to.equal('manual');
        });

        it('should render a tooltip with manual trigger when tooltip="copy" on a custom trigger', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="copy">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;
          expect(tooltip).to.exist;
          expect(tooltip.getAttribute('trigger')).to.equal('manual');
        });

        it('should not open the feedback-mode tooltip on hover', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="copy">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          const trigger = el.querySelector<HTMLButtonElement>('button')!;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;

          trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, composed: true }));
          await aTimeout(250);

          expect(tooltip.open).to.be.false;
        });

        it('should open the feedback-mode tooltip during copy', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="copy" feedback-duration="2000">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          const tooltip = el.querySelector<CsTooltip>('cs-tooltip[slot="cs-internal-tooltip"]')!;
          await clickOnElement(el);
          await waitUntil(() => tooltip.open === true, 'expected tooltip to open during copy', { timeout: 2000 });
          expect(tooltip.open).to.be.true;
        });

        it('should not render any tooltip when tooltip="none" on a custom trigger', async () => {
          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="none">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          expect(el.querySelector('cs-tooltip[slot="cs-internal-tooltip"]')).to.be.null;
        });

        it('should not render any tooltip when tooltip="none" on the default trigger', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test" tooltip="none"></cs-copy-button>`);
          expect(el.shadowRoot!.querySelector('cs-tooltip')).to.be.null;
        });

        it('should not render or open a tooltip during copy when tooltip="none"', async () => {
          sinon.stub(navigator.clipboard, 'writeText').resolves();

          const el = await fixture<CsCopyButton>(html`
            <cs-copy-button value="test" tooltip="none" feedback-duration="200">
              <button>Custom Copy</button>
            </cs-copy-button>
          `);
          await el.updateComplete;

          await clickOnElement(el);
          await waitUntil(() => el.status === 'success');
          expect(el.querySelector('cs-tooltip[slot="cs-internal-tooltip"]')).to.be.null;
          expect(el.shadowRoot!.querySelector('cs-tooltip')).to.be.null;
        });

        it('should clean up the light-DOM tooltip on disconnect', async () => {
          const container = await fixture<HTMLDivElement>(html`
            <div>
              <cs-copy-button value="test">
                <button>Custom Copy</button>
              </cs-copy-button>
            </div>
          `);
          const el = container.querySelector<CsCopyButton>('cs-copy-button')!;
          await el.updateComplete;

          expect(container.querySelector('cs-tooltip[slot="cs-internal-tooltip"]')).to.exist;

          el.remove();

          expect(container.querySelector('cs-tooltip[slot="cs-internal-tooltip"]')).to.be.null;
        });
      });

      describe('CSS parts and states', () => {
        it('should expose the button CSS part', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test"></cs-copy-button>`);
          expect(el.shadowRoot!.querySelector('[part~="button"]')).to.exist;
        });

        it('should expose the copy-icon CSS part', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test"></cs-copy-button>`);
          expect(el.shadowRoot!.querySelector('[part~="copy-icon"]')).to.exist;
        });

        it('should expose the success-icon CSS part', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test"></cs-copy-button>`);
          expect(el.shadowRoot!.querySelector('[part~="success-icon"]')).to.exist;
        });

        it('should expose the error-icon CSS part', async () => {
          const el = await fixture<CsCopyButton>(html`<cs-copy-button value="test"></cs-copy-button>`);
          expect(el.shadowRoot!.querySelector('[part~="error-icon"]')).to.exist;
        });
      });
    });
  }
});
