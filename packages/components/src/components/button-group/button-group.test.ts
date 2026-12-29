import { elementUpdated, expect, waitUntil } from '@open-wc/testing';
import { html } from 'lit';
import { axNodeInTree } from '../../internal/test/ax-node.js';
import { fixtures } from '../../internal/test/fixture.js';
import { formControlHeight } from '../../internal/test/form-control-height.js';
import type CsButtonGroup from './button-group.js';

function buttonPart(host: Element) {
  return host.shadowRoot!.querySelector<HTMLElement>('[part~="button"]')!;
}

describe('<cs-button-group>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group label="Actions">
              <cs-button>Button 1</cs-button>
              <cs-button>Button 2</cs-button>
              <cs-button>Button 3</cs-button>
            </cs-button-group>
          `);

          await expect(el).to.be.accessible();
        });

        it('should name a role="group" element from the label property in the accessibility tree', async () => {
          await fixture<CsButtonGroup>(html`
            <cs-button-group id="named" label="Text alignment">
              <cs-button>Left</cs-button>
              <cs-button>Right</cs-button>
            </cs-button-group>
          `);

          const node = await axNodeInTree('#named .button-group');
          expect(node.role).to.equal('group');
          expect(node.name).to.equal('Text alignment');
        });

        for (const orientation of ['horizontal', 'vertical'] as const) {
          it(`should not set aria-orientation on a ${orientation} group`, async () => {
            const el = await fixture<CsButtonGroup>(html`
              <cs-button-group label="Actions" orientation=${orientation}>
                <cs-button>Button 1</cs-button>
              </cs-button-group>
            `);
            expect(el.hasAttribute('aria-orientation')).to.be.false;
            expect(el.shadowRoot!.querySelector('[aria-orientation]')).to.be.null;
          });
        }
      });

      describe('properties', () => {
        it('should have an empty label by default', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group>
              <cs-button>Button 1</cs-button>
            </cs-button-group>
          `);
          expect(el.label).to.equal('');
        });

        it('should default orientation to "horizontal"', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group>
              <cs-button>Button 1</cs-button>
            </cs-button-group>
          `);
          expect(el.orientation).to.equal('horizontal');
          expect(el.getAttribute('orientation')).to.equal('horizontal');
        });

        it('should reflect orientation to the attribute', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group orientation="vertical">
              <cs-button>Button 1</cs-button>
            </cs-button-group>
          `);
          expect(el.orientation).to.equal('vertical');
          expect(el.getAttribute('orientation')).to.equal('vertical');
        });
      });

      describe('slots', () => {
        it('should render slotted buttons', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group>
              <cs-button>Button 1</cs-button>
              <cs-button>Button 2</cs-button>
              <cs-button>Button 3</cs-button>
            </cs-button-group>
          `);
          const buttons = el.querySelectorAll('cs-button');
          expect(buttons.length).to.equal(3);
        });

        for (const appearance of ['accent', 'filled', 'filled-outlined', 'outlined', 'plain'] as const) {
          it(`should not offset the first ${appearance} button`, async () => {
            const el = await fixture<CsButtonGroup>(html`
              <cs-button-group>
                <cs-button appearance=${appearance}>Button 1</cs-button>
                <cs-button appearance=${appearance}>Button 2</cs-button>
              </cs-button-group>
            `);
            const firstButton = el.querySelector('cs-button')!;

            expect(getComputedStyle(firstButton).marginInlineStart).to.equal('0px');
          });

          it(`should not offset the first vertical ${appearance} button`, async () => {
            const el = await fixture<CsButtonGroup>(html`
              <cs-button-group orientation="vertical">
                <cs-button appearance=${appearance}>Button 1</cs-button>
                <cs-button appearance=${appearance}>Button 2</cs-button>
              </cs-button-group>
            `);
            const firstButton = el.querySelector('cs-button')!;

            expect(getComputedStyle(firstButton).marginBlockStart).to.equal('0px');
          });
        }
      });

      describe('height', () => {
        it('should give one-row, stacked and icon-only buttons in a horizontal group the same height', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group label="Tools">
              <cs-button orientation="vertical">
                <cs-icon slot="start" library="system" name="settings"></cs-icon>
                Settings
              </cs-button>
              <cs-button>Search</cs-button>
              <cs-button><cs-icon library="system" name="settings" label="More"></cs-icon></cs-button>
            </cs-button-group>
          `);
          const [stacked, oneRow, iconOnly] = [...el.querySelectorAll('cs-button')].map(buttonPart);
          await waitUntil(() => iconOnly.classList.contains('is-icon-button'));
          const control = formControlHeight(oneRow);
          const [stackedRect, oneRowRect, iconOnlyRect] = [stacked, oneRow, iconOnly].map((button) =>
            button.getBoundingClientRect(),
          );

          // The stacked button is taller than one row, so matching it means the other two grew to fill the row.
          expect(stackedRect.height).to.be.above(control + 1);
          for (const rect of [oneRowRect, iconOnlyRect]) {
            expect(Math.abs(rect.height - stackedRect.height)).to.be.below(0.5);
            expect(Math.abs(rect.top - stackedRect.top)).to.be.below(0.5);
          }
          // The icon-only button keeps its square's width and grows only in height.
          expect(Math.abs(iconOnlyRect.width - control)).to.be.below(0.5);
        });

        for (const size of ['xs', 's', 'm', 'l', 'xl']) {
          it(`should keep a group of one-row ${size} buttons exactly one control tall`, async () => {
            const el = await fixture<CsButtonGroup>(html`
              <cs-button-group label="Actions">
                <cs-button size=${size}>One</cs-button>
                <cs-button size=${size}>Two</cs-button>
                <cs-button size=${size}>Three</cs-button>
              </cs-button-group>
            `);

            // The host is an inline-block line box around the button, so check both: the line box must add nothing.
            for (const host of el.querySelectorAll('cs-button')) {
              const button = buttonPart(host);
              const control = formControlHeight(button);
              expect(host.getBoundingClientRect().height).to.equal(control);
              expect(button.getBoundingClientRect().height).to.equal(control);
            }
          });
        }
      });

      describe('native buttons', () => {
        // The grouping styles are driven by custom properties that native.css consumes, so a button group should set
        // the same radius overrides on slotted native `<button>` elements.
        it('should apply radius custom properties to slotted native buttons', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group label="Alignment">
              <button class="cs-filled">Left</button>
              <button class="cs-filled">Center</button>
              <button class="cs-filled">Right</button>
            </cs-button-group>
          `);

          const [first, middle, last] = [...el.querySelectorAll('button')];

          // The middle button has all four corners squared off
          const middleStyles = getComputedStyle(middle);
          expect(middleStyles.getPropertyValue('--_button-start-start-radius').trim()).to.equal('0');
          expect(middleStyles.getPropertyValue('--_button-start-end-radius').trim()).to.equal('0');
          expect(middleStyles.getPropertyValue('--_button-end-start-radius').trim()).to.equal('0');
          expect(middleStyles.getPropertyValue('--_button-end-end-radius').trim()).to.equal('0');

          // The first button keeps its leading corners but squares off the trailing ones
          const firstStyles = getComputedStyle(first);
          expect(firstStyles.getPropertyValue('--_button-start-end-radius').trim()).to.equal('0');
          expect(firstStyles.getPropertyValue('--_button-end-end-radius').trim()).to.equal('0');

          // The last button keeps its trailing corners but squares off the leading ones
          const lastStyles = getComputedStyle(last);
          expect(lastStyles.getPropertyValue('--_button-start-start-radius').trim()).to.equal('0');
          expect(lastStyles.getPropertyValue('--_button-end-start-radius').trim()).to.equal('0');
        });
      });

      describe('focus and hover behavior', () => {
        it('should add button-focus class on focusin and remove on focusout', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group>
              <cs-button>Button 1</cs-button>
              <cs-button>Button 2</cs-button>
            </cs-button-group>
          `);

          const button = el.querySelector('cs-button')!;
          button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
          await elementUpdated(button);
          expect(button.classList.contains('button-focus')).to.be.true;

          button.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
          await elementUpdated(button);
          expect(button.classList.contains('button-focus')).to.be.false;
        });

        it('should add button-hover class on mouseover and remove on mouseout', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group>
              <cs-button>Button 1</cs-button>
              <cs-button>Button 2</cs-button>
            </cs-button-group>
          `);

          const button = el.querySelector('cs-button')!;
          button.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          await elementUpdated(button);
          expect(button.classList.contains('button-hover')).to.be.true;

          button.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
          await elementUpdated(button);
          expect(button.classList.contains('button-hover')).to.be.false;
        });
      });

      describe('stacking', () => {
        // Joined buttons overlap by a border, so the active one has to sit above the button after it. Hover is not
        // covered here, because `:hover` needs a real pointer.
        it('should stack a button with the checked attribute above an idle one', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group label="Alignment">
              <cs-button checked>Left</cs-button>
              <cs-button>Right</cs-button>
            </cs-button-group>
          `);
          const [checked, idle] = el.querySelectorAll('cs-button');

          expect(getComputedStyle(checked).zIndex).to.equal('2');
          expect(getComputedStyle(idle).zIndex).to.equal('auto');
        });

        it('should stack a button with aria-checked="true" above one with aria-checked="false"', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group label="Alignment">
              <button role="switch" aria-checked="true">Left</button>
              <button role="switch" aria-checked="false">Right</button>
            </cs-button-group>
          `);
          const [checked, idle] = el.querySelectorAll('button');

          expect(getComputedStyle(checked).zIndex).to.equal('2');
          expect(getComputedStyle(idle).zIndex).to.equal('auto');
        });

        it('should stack a focused button above an idle one', async () => {
          const el = await fixture<CsButtonGroup>(html`
            <cs-button-group label="Alignment">
              <button>Left</button>
              <button>Right</button>
            </cs-button-group>
          `);
          const [focused, idle] = el.querySelectorAll('button');
          focused.focus();

          expect(getComputedStyle(focused).zIndex).to.equal('2');
          expect(getComputedStyle(idle).zIndex).to.equal('auto');
        });
      });
    });
  }
});
