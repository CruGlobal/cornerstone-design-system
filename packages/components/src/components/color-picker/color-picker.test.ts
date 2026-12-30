import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { axNodeInTree } from '../../internal/test/ax-node.js';
import { expectAnimationDuration, expectNoMotion } from '../../internal/test/expect-animation-duration.js';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { runFormControlBaseTests } from '../../internal/test/form-control-base-tests.js';
import { clickOnElement, dragElement, isWebkit } from '../../internal/test/pointer-utilities.js';
import { serialize } from '../../utilities/form.js';
import type CsPopover from '../popover/popover.js';
import type CsColorPicker from './color-picker.js';

describe('<cs-color-picker>', () => {
  describe('as a form control', () => {
    // A base test that calls `reportValidity()` can end with the browser's validation bubble showing. Firefox keeps the
    // bubble after its field is removed, and a later test's click that lands on it never returns. Typing closes it.
    afterEach(async () => {
      const el = document.querySelector<CsColorPicker>('cs-color-picker');
      if (el?.open && !el.validity.valid) {
        await sendKeys({ press: '1' });
      }
    });

    runFormControlBaseTests({ tagName: 'cs-color-picker', formValue: { dirtyValue: '#ff0000' } });
  });

  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsColorPicker>(
            html`<cs-color-picker label="Brand colour" value="#000000"></cs-color-picker>`,
          );
          await expect(el).to.be.accessible();
        });

        it('should name the value field and the format button in the open panel', async () => {
          const el = await fixture<CsColorPicker>(
            html`<cs-color-picker label="Brand colour" value="#000000"></cs-color-picker>`,
          );
          await el.show();
          await settleAnimations(el);

          const input = el.shadowRoot!.querySelector('cs-input')!;
          const label = input.shadowRoot!.querySelector('[part~="form-control-label"]')!;
          const formatButton = el.shadowRoot!.querySelector('[part~="format-button"]')!;
          const tidy = (text: string | null) => text?.replace(/\s+/g, ' ').trim();

          // Linux WebKit has no accessibility node for these, so in WebKit only check the DOM the names come from
          if (!isWebkit) {
            expect((await axNodeInTree('cs-color-picker cs-input input')).name).to.equal('Current value');
            const { name } = await axNodeInTree('cs-color-picker [part~="format-button"] button');
            expect(tidy(name)).to.equal('hex Toggle color format');
          }
          expect(tidy(label.textContent)).to.equal('Current value');
          expect(tidy(formatButton.textContent)).to.equal('hex Toggle color format');

          // The field's name is for a screen reader, so it takes no room in the panel.
          expect(label.getBoundingClientRect().width).to.equal(1);
        });
      });

      describe('properties', () => {
        it('should display a color when an initial value is provided', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker value="#000"></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]');
          expect(trigger?.style.color).to.equal('rgb(0, 0, 0)');
        });

        it('should ignore alpha in the initial value when opacity is not enabled', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker value="#ff000080"></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]');
          expect(el.value).to.equal('#ff0000');
          expect(trigger?.style.color).to.equal('rgb(255, 0, 0)');
        });

        it('should display the label, not only announce it', async () => {
          const el = await fixture<CsColorPicker>(html`<cs-color-picker label="Brand colour"></cs-color-picker>`);
          const label = el.shadowRoot!.querySelector<HTMLElement>('[part~="form-control-label"]')!;
          const { width, height } = label.getBoundingClientRect();

          // A visually hidden label still has text, but is clipped to a 1px box.
          expect(label.textContent.trim()).to.equal('Brand colour');
          expect(width).to.be.greaterThan(1);
          expect(height).to.be.greaterThan(1);
        });

        it('should show opacity slider when opacity is enabled', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker opacity></cs-color-picker> `);
          const opacitySlider = el.shadowRoot!.querySelector('[part*="opacity-slider"]')!;
          expect(opacitySlider).to.exist;
        });

        it('should render the correct swatches when passing a string of color values', async () => {
          const el = await fixture<CsColorPicker>(html`
            <cs-color-picker swatches="red; #008000; rgb(0,0,255);"></cs-color-picker>
          `);
          const swatches = [...el.shadowRoot!.querySelectorAll('[part~="swatch"] > div')];

          expect(swatches.length).to.equal(3);
          expect(getComputedStyle(swatches[0]).backgroundColor).to.equal('rgb(255, 0, 0)');
          expect(getComputedStyle(swatches[1]).backgroundColor).to.equal('rgb(0, 128, 0)');
          expect(getComputedStyle(swatches[2]).backgroundColor).to.equal('rgb(0, 0, 255)');
        });

        it('should render the correct swatches when passing an array of color values', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          el.swatches = ['red', '#008000', 'rgb(0,0,255)'];
          await el.updateComplete;

          const swatches = [...el.shadowRoot!.querySelectorAll('[part~="swatch"] > div')];

          expect(swatches.length).to.equal(3);
          expect(getComputedStyle(swatches[0]).backgroundColor).to.equal('rgb(255, 0, 0)');
          expect(getComputedStyle(swatches[1]).backgroundColor).to.equal('rgb(0, 128, 0)');
          expect(getComputedStyle(swatches[2]).backgroundColor).to.equal('rgb(0, 0, 255)');
        });
      });

      describe('animation', () => {
        // Here rather than in the test, so one that times out cannot leave the next in reduced motion.
        afterEach(async () => {
          await emulateMedia({ reducedMotion: 'no-preference' });
        });

        it('should run the show and hide animations for --cs-transition-fast', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          const panel = el.popup.popup;

          el.open = true;
          await expectAnimationDuration(panel, '--cs-transition-fast');
          await settleAnimations(el);

          el.open = false;
          await expectAnimationDuration(panel, '--cs-transition-fast');
          await settleAnimations(el);
        });

        // A page can lengthen the shared durations; reduced motion must still win.
        it('should show and hide without motion when the user prefers reduced motion', async () => {
          const el = await fixture<CsColorPicker>(
            html`<cs-color-picker style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms"></cs-color-picker>`,
          );
          const panel = el.popup.popup;

          await emulateMedia({ reducedMotion: 'reduce' });
          const shown = oneEvent(el, 'cs-after-show');
          el.open = true;
          await expectNoMotion(panel, 'show-with-scale');
          await shown;

          const hidden = oneEvent(el, 'cs-after-hide');
          el.open = false;
          await expectNoMotion(panel, 'hide-with-scale');
          await hidden;
        });
      });

      describe('closing and reopening mid-change', () => {
        it('should stay shown when reopened during the hide animation', async () => {
          const el = await fixture<CsColorPicker>(
            html`<cs-color-picker style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms"></cs-color-picker>`,
          );
          const afterHideSpy = sinon.spy();
          await el.show();
          // Both classes use the same keyframes, so the hide would count as the finished show. `getAnimations()` applies
          // pending styles, which ends the show first.
          expect(el.popup.popup.getAnimations().length).to.equal(0);
          el.addEventListener('cs-after-hide', afterHideSpy);

          // Start closing, then reopen before the hide animation ends.
          el.open = false;
          await el.updateComplete;
          expect(el.popup.popup.classList.contains('hide-with-scale')).to.be.true;
          expect(el.popup.popup.getAnimations().length).to.be.greaterThan(0);
          const afterShow = oneEvent(el, 'cs-after-show');
          el.open = true;
          await afterShow;

          expect(el.open).to.be.true;
          expect(el.base.hidden).to.be.false;
          expect(el.popup.active).to.be.true;
          expect(afterHideSpy.callCount).to.equal(0);
        });

        it('should stay hidden when closed during the show animation', async () => {
          // Longer than the 50ms between polls below, so a slow machine cannot miss the class.
          const el = await fixture<CsColorPicker>(
            html`<cs-color-picker style="--cs-show-duration: 400ms"></cs-color-picker>`,
          );
          const afterShowSpy = sinon.spy();
          el.addEventListener('cs-after-show', afterShowSpy);

          // Start opening, then close before the show animation ends.
          el.open = true;
          await waitUntil(() => el.popup.popup.classList.contains('show-with-scale'));
          const afterHide = oneEvent(el, 'cs-after-hide');
          el.open = false;
          await afterHide;

          expect(el.base.hidden).to.be.true;
          expect(el.popup.active).to.be.false;
          expect(afterShowSpy.callCount).to.equal(0);
        });

        it('should drop a pending validity report when closed during the show animation', async () => {
          const el = await fixture<CsColorPicker>(
            html`<cs-color-picker required style="--cs-show-duration: 400ms"></cs-color-picker>`,
          );

          // Opens the panel, to report again once it is shown. The second report is stubbed, so a failure here shows no
          // browser bubble for a later test to click on.
          el.reportValidity();
          const secondReport = sinon.stub(el, 'reportValidity');
          await waitUntil(() => el.popup.popup.classList.contains('show-with-scale'));
          const afterHide = oneEvent(el, 'cs-after-hide');
          el.open = false;
          await afterHide;

          expect(el.open).to.be.false;
          expect(el.base.hidden).to.be.true;
          // The picker still failed the check, so it keeps its error state.
          expect(el.customStates.has('user-invalid')).to.be.true;

          // Someone opening the picker later did not ask for a report.
          await el.show();
          expect(secondReport.callCount).to.equal(0);
        });

        it('should not show the panel when a cs-show listener closes it', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="cancelled-show-anchor">Open popover</cs-button>
              <cs-popover for="cancelled-show-anchor">Popover content</cs-popover>
              <cs-color-picker></cs-color-picker>
            </div>
          `);
          const popover = wrapper.querySelector<CsPopover>('cs-popover')!;
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          await popover.show();
          el.addEventListener('cs-show', () => (el.open = false), { once: true });

          el.open = true;
          await el.updateComplete;
          await el.updateComplete;

          expect(el.popup.active).to.be.false;
          expect(trigger.getAttribute('aria-expanded')).to.equal('false');

          // Escape goes to the popover, not to the picker that never opened.
          await sendKeys({ press: 'Escape' });
          expect(popover.open).to.be.false;

          // The next open still works.
          await el.show();
          expect(el.base.hidden).to.be.false;
          expect(el.popup.active).to.be.true;
        });

        describe('when a cs-hide listener keeps it open', () => {
          it('should stay shown and expanded', async () => {
            const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
            const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
            const hideSpy = sinon.spy(() => (el.open = true));
            await el.show();
            el.addEventListener('cs-hide', hideSpy, { once: true });

            await sendKeys({ press: 'Escape' });
            await el.updateComplete;

            expect(hideSpy.callCount).to.equal(1);
            expect(el.open).to.be.true;
            expect(el.base.hidden).to.be.false;
            expect(el.popup.active).to.be.true;
            expect(trigger.getAttribute('aria-expanded')).to.equal('true');
          });

          it('should still close on the next Escape', async () => {
            const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
            const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
            await el.show();
            el.addEventListener('cs-hide', () => (el.open = true), { once: true });
            await sendKeys({ press: 'Escape' });
            await el.updateComplete;
            expect(el.open).to.be.true;

            const afterHide = oneEvent(el, 'cs-after-hide');
            await sendKeys({ press: 'Escape' });
            expect(el.open).to.be.false;
            await afterHide;

            expect(el.base.hidden).to.be.true;
            expect(el.popup.active).to.be.false;
            expect(trigger.getAttribute('aria-expanded')).to.equal('false');
          });
        });
      });

      describe('leaving the page while open', () => {
        const withPopover = async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button id="removed-picker-anchor">Open popover</cs-button>
              <cs-popover for="removed-picker-anchor">Popover content</cs-popover>
              <cs-color-picker></cs-color-picker>
            </div>
          `);
          const popover = wrapper.querySelector<CsPopover>('cs-popover')!;
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await popover.show();
          return { wrapper, popover, el };
        };

        it('should not catch Escape once removed, even when a cs-hide listener always reopens it', async () => {
          const { popover, el } = await withPopover();
          await el.show();
          el.addEventListener('cs-hide', () => (el.open = true));

          el.remove();
          await sendKeys({ press: 'Escape' });

          expect(popover.open).to.be.false;
        });

        it('should not catch Escape when opened while off the page', async () => {
          const { popover, el } = await withPopover();

          el.remove();
          el.open = true;
          await el.updateComplete;
          await el.updateComplete;
          await sendKeys({ press: 'Escape' });

          expect(popover.open).to.be.false;
        });

        it('should close on one Escape once it is back on the page', async () => {
          const { wrapper, popover, el } = await withPopover();
          el.remove();
          el.open = true;
          await el.updateComplete;
          await el.updateComplete;

          wrapper.append(el);
          await sendKeys({ press: 'Escape' });
          expect(el.open).to.be.false;
          expect(popover.open).to.be.true;

          await sendKeys({ press: 'Escape' });
          expect(popover.open).to.be.false;
        });

        it('should stay under what opened after it when it is moved', async () => {
          const { wrapper, popover, el } = await withPopover();
          await popover.hide();
          await el.show();
          await popover.show();

          wrapper.prepend(el);
          await sendKeys({ press: 'Escape' });
          expect(popover.open).to.be.false;
          expect(el.open).to.be.true;

          await sendKeys({ press: 'Escape' });
          expect(el.open).to.be.false;
        });

        it('should still close on one Escape after it is moved', async () => {
          const { wrapper, popover, el } = await withPopover();
          await el.show();

          wrapper.prepend(el);
          await sendKeys({ press: 'Escape' });
          expect(el.open).to.be.false;
          expect(popover.open).to.be.true;

          await sendKeys({ press: 'Escape' });
          expect(popover.open).to.be.false;
        });
      });

      // The panel once read an unprefixed --color that nothing set, so a page's --color recolored its text.
      describe('panel text color', () => {
        it("should use the theme's text color whatever --color a page sets", async () => {
          const wrapper = await fixture<HTMLDivElement>(
            html`<div style="--color: rgb(255, 0, 0)">
              <cs-color-picker></cs-color-picker>
              <span style="color: var(--cs-color-text-normal)">probe</span>
            </div>`,
          );
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;
          const panel = el.shadowRoot!.querySelector('[part~="color-picker"]')!;

          expect(getComputedStyle(panel).color).to.equal(getComputedStyle(wrapper.querySelector('span')!).color);
        });
      });

      describe('events', () => {
        it('should not emit change or input when the value is changed programmatically', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          const color = 'rgb(255, 204, 0)';

          el.addEventListener('change', () => expect.fail('change should not be emitted'));
          el.addEventListener('input', () => expect.fail('change should not be emitted'));
          el.value = color;
          await el.updateComplete;
        });

        it('should emit change and input when the color grid selector is moved', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const grid = el.shadowRoot!.querySelector<HTMLElement>('[part~="grid"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          // Finish the open animation instead of waiting, so the pointer lands where the panel ends up.
          await el.updateComplete;
          await settleAnimations(el);

          // Simulate a drag event. "change" should not fire until we stop dragging.
          await dragElement(grid, 2, 0, {
            afterMouseDown: () => {
              expect(changeHandler).to.have.not.been.called;
              expect(inputHandler).to.have.been.calledOnce;
            },
            afterMouseMove: () => {
              expect(inputHandler).to.have.been.calledTwice;
            },
          });

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledTwice;
        });

        it('should emit change and input when the opacity slider is moved', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker opacity></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const slider = el.shadowRoot!.querySelector<HTMLElement>('[part~="opacity-slider"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await el.updateComplete;
          await settleAnimations(el);

          // Simulate a drag event. "change" should not fire until we stop dragging.
          await dragElement(slider, 2, 0, {
            afterMouseDown: () => {
              expect(changeHandler).to.have.not.been.called;
              expect(inputHandler).to.have.been.calledOnce;
            },
            afterMouseMove: () => {
              expect(inputHandler).to.have.been.calledTwice;
            },
          });

          await el.updateComplete;

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledTwice;
        });

        it('should emit change and input when toggling the format', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker value="#fff"></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const formatButton = el.shadowRoot!.querySelector<HTMLElement>('[part~="format-button"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await el.updateComplete;
          await settleAnimations(el);
          await clickOnElement(formatButton); // click on the format button
          await el.updateComplete;

          expect(el.value).to.equal('rgb(255, 255, 255)');
          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should emit change and input when clicking on a swatch', async () => {
          const el = await fixture<CsColorPicker>(html`
            <cs-color-picker swatches="red; green; blue;"></cs-color-picker>
          `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const swatch = el.shadowRoot!.querySelector<HTMLElement>('[part~="swatch"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await el.updateComplete;
          await settleAnimations(el);
          await clickOnElement(swatch); // click on the swatch
          await el.updateComplete;

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should emit change and input when selecting a swatch with the keyboard', async () => {
          const el = await fixture<CsColorPicker>(html`
            <cs-color-picker swatches="red; green; blue;"></cs-color-picker>
          `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const swatch = el.shadowRoot!.querySelector<HTMLElement>('[part~="swatch"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await aTimeout(200); // wait for the dropdown to open
          swatch.focus();
          await sendKeys({ press: 'Enter' });
          await el.updateComplete;

          expect(el.value).to.equal('#ff0000');
          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should set a fully transparent value when selecting a transparent swatch with opacity enabled', async () => {
          const el = await fixture<CsColorPicker>(html`
            <cs-color-picker opacity swatches="transparent;"></cs-color-picker>
          `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;

          await clickOnElement(trigger); // open the dropdown
          await el.updateComplete;
          await settleAnimations(el);
          const swatch = el.shadowRoot!.querySelector<HTMLElement>('[part~="swatch"]')!;
          await clickOnElement(swatch); // click on the swatch
          await el.updateComplete;

          expect(el.value).to.equal('#00000000');
        });

        it('should render the correct format when selecting a swatch of a different format', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker format="rgb"></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          el.swatches = ['#fff'];
          await el.updateComplete;
          const swatch = el.shadowRoot!.querySelector<HTMLElement>('[part~="swatch"]')!;

          await clickOnElement(trigger); // open the dropdown
          await el.updateComplete;
          await settleAnimations(el);
          await clickOnElement(swatch); // click on the swatch
          await el.updateComplete;

          expect(el.value).to.equal('rgb(255, 255, 255)');
          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });
      });

      describe('var() swatches', () => {
        function getSwatches(el: CsColorPicker) {
          return [...el.shadowRoot!.querySelectorAll<HTMLElement>('[part~="swatch"]')];
        }

        // Reads the background the picker wrote, not the computed one. With the popup closed, WebKit returned the old
        // computed background for a swatch re-rendered in a new color, though its inline style was already the new one.
        function getSwatchColors(el: CsColorPicker) {
          return getSwatches(el).map((swatch) => swatch.querySelector('div')!.style.backgroundColor);
        }

        /** What the browser itself makes of a `var()` in this context, as a computed `rgb()` color. */
        function resolveInBrowser(context: Element, value: string) {
          const probe = document.createElement('span');
          probe.style.color = value;
          context.append(probe);
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        }

        it('should render a var() swatch in the color its custom property resolves to', async () => {
          // Under the SSR fixture this also checks the server skipped the swatch. Resolving it there would throw, and
          // rendering it there would not match the first client render, which is a hydration error.
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--cs-swatch-red: #ff0000">
              <cs-color-picker swatches="var(--cs-swatch-red); #008000"></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;

          expect(getSwatchColors(el)).to.deep.equal(['rgb(255, 0, 0)', 'rgb(0, 128, 0)']);
        });

        it('should resolve a --cs-* token, and a custom property whose value carries a comment', async () => {
          // The default palette writes each color as `#0071ec /* oklch(...) */`, with the comment inside the value, and
          // Firefox keeps it there. Without stripping it, every palette token fails in Firefox.
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--cs-swatch-commented: #ff0000 /* red */">
              <cs-color-picker swatches="var(--cs-color-brand-fill-loud); var(--cs-swatch-commented)"></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;

          expect(getSwatchColors(el)).to.deep.equal([
            resolveInBrowser(wrapper, 'var(--cs-color-brand-fill-loud)'),
            'rgb(255, 0, 0)',
          ]);
        });

        it('should accept var() in a string array and in { color, label } objects', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--cs-swatch-red: #ff0000; --cs-swatch-green: #008000">
              <cs-color-picker></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;

          el.swatches = ['var(--cs-swatch-red)'];
          await el.updateComplete;
          expect(getSwatchColors(el)).to.deep.equal(['rgb(255, 0, 0)']);

          el.swatches = [{ color: 'var(--cs-swatch-green)', label: 'Green' }];
          await el.updateComplete;
          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 128, 0)']);
          expect(getSwatches(el)[0].getAttribute('aria-label')).to.equal('Green');
        });

        it('should name a var() swatch given as a string after its custom property', async () => {
          const el = await fixture<CsColorPicker>(html`
            <cs-color-picker swatches="var(--cs-color-brand-fill-loud)"></cs-color-picker>
          `);
          await el.updateComplete;

          expect(getSwatches(el).map((swatch) => swatch.getAttribute('aria-label'))).to.deep.equal(['brand fill loud']);
        });

        it('should use the fallback when the custom property is not set', async () => {
          const el = await fixture<CsColorPicker>(html`
            <cs-color-picker
              swatches="var(--cs-swatch-unset, #0000ff); var(--cs-swatch-unset, var(--cs-swatch-also-unset, rgb(0, 128, 0)))"
            ></cs-color-picker>
          `);
          await el.updateComplete;

          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 0, 255)', 'rgb(0, 128, 0)']);
        });

        it('should skip a var() swatch that does not resolve to a color, without throwing', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--cs-swatch-size: 12px">
              <cs-color-picker
                swatches="var(--cs-swatch-unset); var(--cs-swatch-size); var(--cs-swatch-unset, var(--cs-swatch-also-unset)); var(--cs-swatch-unclosed; #008000"
              ></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;
          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 128, 0)']);

          // Opening resolves the swatches again.
          await el.show();
          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 128, 0)']);
        });

        it('should skip a var() of a custom property outside --cs-*, even when it is set', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--brand-blue: #0000ff">
              <cs-color-picker
                swatches="var(--brand-blue); var(--brand-blue, #0000ff); var(--cs-swatch-unset, var(--brand-blue)); #008000"
              ></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;
          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 128, 0)']);

          await el.show();
          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 128, 0)']);
        });

        it("should set the resolved color, in the picker's format, when a var() swatch is clicked", async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--cs-swatch-red: #ff0000">
              <cs-color-picker format="rgb" swatches="var(--cs-swatch-red)"></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();
          await el.updateComplete;

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await el.show();
          await clickOnElement(getSwatches(el)[0]);
          await el.updateComplete;

          expect(el.value).to.equal('rgb(255, 0, 0)');
          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should pick up a custom property change on an ancestor the next time it opens', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div style="--cs-swatch-theme: #ff0000">
              <cs-color-picker swatches="var(--cs-swatch-theme)"></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;

          await el.show();
          expect(getSwatchColors(el)).to.deep.equal(['rgb(255, 0, 0)']);
          await el.hide();

          wrapper.style.setProperty('--cs-swatch-theme', '#0000ff');
          await el.show();
          expect(getSwatchColors(el)).to.deep.equal(['rgb(0, 0, 255)']);

          await clickOnElement(getSwatches(el)[0]);
          await el.updateComplete;
          expect(el.value).to.equal('#0000ff');
        });

        it('should pick up a light to dark switch on an ancestor the next time it opens', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div class="cs-light">
              <cs-color-picker swatches="var(--cs-color-brand-fill-quiet)"></cs-color-picker>
            </div>
          `);
          const el = wrapper.querySelector<CsColorPicker>('cs-color-picker')!;
          await el.updateComplete;

          const light = resolveInBrowser(wrapper, 'var(--cs-color-brand-fill-quiet)');
          await el.show();
          expect(getSwatchColors(el)).to.deep.equal([light]);
          await el.hide();

          wrapper.classList.replace('cs-light', 'cs-dark');
          const dark = resolveInBrowser(wrapper, 'var(--cs-color-brand-fill-quiet)');
          expect(dark).to.not.equal(light);

          await el.show();
          expect(getSwatchColors(el)).to.deep.equal([dark]);
        });
      });

      describe('keyboard navigation', () => {
        it('should emit change and input when selecting a color with the keyboard on the grid handle', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const gridHandle = el.shadowRoot!.querySelector<HTMLElement>('[part~="grid-handle"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await aTimeout(200); // wait for the dropdown to open
          gridHandle.focus();
          await sendKeys({ press: 'ArrowRight' }); // move the grid handle
          await el.updateComplete;

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should emit change and input when selecting hue with the keyboard', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const handle = el.shadowRoot!.querySelector<HTMLElement>('[part~="hue-slider"] > span')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await aTimeout(200); // wait for the dropdown to open
          handle.focus();
          await sendKeys({ press: 'ArrowRight' }); // move the handle
          await el.updateComplete;

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should emit change and input when selecting opacity with the keyboard', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker opacity></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const handle = el.shadowRoot!.querySelector<HTMLElement>('[part~="opacity-slider"] > span')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await aTimeout(200); // wait for the dropdown to open
          handle.focus();
          await sendKeys({ press: 'ArrowRight' }); // move the handle
          await el.updateComplete;

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should emit change and input when entering a value in the color input and pressing enter', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker opacity></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const input = el.shadowRoot!.querySelector<HTMLElement>('[part~="input"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await aTimeout(200); // wait for the dropdown to open
          input.focus(); // focus the input
          await el.updateComplete;
          await sendKeys({ type: 'fc0' }); // type in a color
          await sendKeys({ press: 'Enter' }); // press enter
          await el.updateComplete;

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });

        it('should emit change and input when entering a value in the color input and blurring the field', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker opacity></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
          const input = el.shadowRoot!.querySelector<HTMLElement>('[part~="input"]')!;
          const changeHandler = sinon.spy();
          const inputHandler = sinon.spy();

          el.addEventListener('change', changeHandler);
          el.addEventListener('input', inputHandler);

          await clickOnElement(trigger); // open the dropdown
          await aTimeout(200); // wait for the dropdown to open
          input.focus(); // focus the input
          await el.updateComplete;
          await sendKeys({ type: 'fc0' }); // type in a color
          input.blur(); // commit changes by blurring the field
          await el.updateComplete;
          await aTimeout(1);

          expect(changeHandler).to.have.been.calledOnce;
          expect(inputHandler).to.have.been.calledOnce;
        });
      });

      describe('focus and blur', () => {
        it('should focus and blur when calling focus() and blur() and rendered as a dropdown', async () => {
          const colorPicker = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          const focusHandler = sinon.spy();
          const blurHandler = sinon.spy();

          colorPicker.addEventListener('focus', focusHandler);
          colorPicker.addEventListener('blur', blurHandler);

          // Focus
          colorPicker.focus();
          await colorPicker.updateComplete;

          expect(document.activeElement).to.equal(colorPicker);
          expect(focusHandler).to.have.been.calledOnce;

          // Blur
          colorPicker.blur();
          await colorPicker.updateComplete;

          expect(document.activeElement).to.equal(document.body);
          expect(blurHandler).to.have.been.calledOnce;
        });
      });

      describe('form integration', () => {
        it('should preserve alpha when initialized with a HEXA value and opacity enabled', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-color-picker name="a" format="hex" opacity value="#4d64d54d"></cs-color-picker>
            </form>
          `);
          const colorPicker = form.querySelector<CsColorPicker>('cs-color-picker')!;

          expect(colorPicker.value).to.equal('#4d64d54d');
          expect(new FormData(form).get('a')).to.equal('#4d64d54d');
        });

        it('should preserve alpha and letter case when initialized with an uppercase HEXA value', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-color-picker name="a" format="hex" opacity uppercase value="#4d64d54d"></cs-color-picker>
            </form>
          `);
          const colorPicker = form.querySelector<CsColorPicker>('cs-color-picker')!;

          expect(colorPicker.value).to.equal('#4D64D54D');
          expect(new FormData(form).get('a')).to.equal('#4D64D54D');
        });

        it('should serialize its name and value with FormData', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-color-picker name="a" value="#ffcc00"></cs-color-picker>
            </form>
          `);

          const formData = new FormData(form);
          expect(formData.get('a')).to.equal('#ffcc00');
        });

        it('should serialize its name and value with JSON', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-color-picker name="a" value="#ffcc00"></cs-color-picker>
            </form>
          `);
          const json = serialize(form);
          expect(json.a).to.equal('#ffcc00');
        });

        it('should be present in form data when using the form attribute and located outside of a <form>', async () => {
          const el = await fixture<HTMLFormElement>(html`
            <div>
              <form id="f">
                <cs-button type="submit">Submit</cs-button>
              </form>
              <cs-color-picker form="f" name="a" value="#ffcc00"></cs-color-picker>
            </div>
          `);
          const form = el.querySelector('form')!;
          const formData = new FormData(form);

          expect(formData.get('a')).to.equal('#ffcc00');
        });

        it('should reset the element to its initial value', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-color-picker name="a" value="#ffffff"></cs-color-picker>
              <cs-button type="reset">Reset</cs-button>
            </form>
          `);
          const button = form.querySelector('cs-button')!;
          const colorPicker = form.querySelector<CsColorPicker>('cs-color-picker')!;
          colorPicker.value = '#000000';

          await colorPicker.updateComplete;

          setTimeout(() => button.click());
          await oneEvent(form, 'reset');
          await colorPicker.updateComplete;

          expect(colorPicker.value).to.equal('#ffffff');

          colorPicker.defaultValue = '';

          setTimeout(() => button.click());
          await oneEvent(form, 'reset');
          await colorPicker.updateComplete;

          expect(colorPicker.value).to.equal('');
        });
      });

      describe('CSS parts and states', () => {
        it('should be valid by default', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker></cs-color-picker> `);
          expect(el.checkValidity()).to.be.true;
        });

        it('should be invalid when required and empty', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker required></cs-color-picker> `);
          expect(el.checkValidity()).to.be.false;
        });

        it('should be invalid when required and disabled is removed', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker disabled required></cs-color-picker> `);
          el.disabled = false;
          await el.updateComplete;
          expect(el.checkValidity()).to.be.false;
        });

        it('should receive the correct validation attributes ("states") when valid', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker required value="#fff"></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector('[part~="trigger"]')!;
          const grid = el.shadowRoot!.querySelector('[part~="grid"]')!;

          expect(el.checkValidity()).to.be.true;
          expect(el.customStates.has('required')).to.be.true;
          expect(el.customStates.has('optional')).to.be.false;
          expect(el.customStates.has('invalid')).to.be.false;
          expect(el.customStates.has('valid')).to.be.true;
          expect(el.customStates.has('user-invalid')).to.be.false;
          expect(el.customStates.has('user-valid')).to.be.false;

          await clickOnElement(trigger);
          await el.updateComplete;
          await settleAnimations(el);
          await clickOnElement(grid);
          await el.updateComplete;

          expect(el.checkValidity()).to.be.true;
          expect(el.customStates.has('user-invalid')).to.be.false;
          expect(el.customStates.has('user-valid')).to.be.true;
        });

        it('should receive the correct validation attributes ("states") when invalid', async () => {
          const el = await fixture<CsColorPicker>(html` <cs-color-picker required></cs-color-picker> `);
          const trigger = el.shadowRoot!.querySelector('[part~="trigger"]')!;
          const grid = el.shadowRoot!.querySelector('[part~="grid"]')!;

          expect(el.customStates.has('required')).to.be.true;
          expect(el.customStates.has('optional')).to.be.false;
          expect(el.customStates.has('invalid')).to.be.true;
          expect(el.customStates.has('valid')).to.be.false;
          expect(el.customStates.has('user-invalid')).to.be.false;
          expect(el.customStates.has('user-valid')).to.be.false;

          await clickOnElement(trigger);
          await el.updateComplete;
          await settleAnimations(el);
          await clickOnElement(grid);
          await el.updateComplete;

          expect(el.checkValidity()).to.be.true;
          expect(el.customStates.has('user-invalid')).to.be.false;
          expect(el.customStates.has('user-valid')).to.be.true;
        });
      });
    });
  }

  describe('dismissible stack', () => {
    it('should only close the popover when pressing Escape with an open color-picker underneath', async () => {
      const fixture = fixtures[0];
      const el = await fixture<HTMLDivElement>(html`
        <div>
          <cs-color-picker id="test-color-picker"></cs-color-picker>
          <cs-button id="popover-anchor">Open Popover</cs-button>
          <cs-popover id="test-popover" for="popover-anchor">
            <div style="padding: 1rem;">Popover content</div>
          </cs-popover>
        </div>
      `);

      const colorPicker = el.querySelector<CsColorPicker>('#test-color-picker')!;
      const popover = el.querySelector<CsPopover>('#test-popover')!;

      // Open color picker
      const trigger = colorPicker.shadowRoot!.querySelector<HTMLButtonElement>('[part~="trigger"]')!;
      await clickOnElement(trigger);
      await aTimeout(200);
      await waitUntil(() => colorPicker.open);

      // Open popover on top
      popover.open = true;
      await waitUntil(() => popover.open);
      await aTimeout(200);

      await sendKeys({ press: 'Escape' });
      await aTimeout(200);

      expect(popover.open).to.be.false;
      expect(colorPicker.open).to.be.true;
    });
  });
});
