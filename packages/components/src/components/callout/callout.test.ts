import { expect, waitUntil } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import { axNodeInTree } from '../../internal/test/ax-node.js';
import { fixtures } from '../../internal/test/fixture.js';
import { isWebkit } from '../../internal/test/pointer-utilities.js';
import type CsCallout from './callout.js';

describe('<cs-callout>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should be accessible with default properties', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>This is a callout</cs-callout>`);
          await expect(el).to.be.accessible();
        });

        // One test per variant, so each server render, hydration and axe pass has its own timeout and retry
        // rather than all seven sharing one.
        const variants = ['brand', 'neutral', 'highlight', 'information', 'success', 'warning', 'danger'] as const;

        for (const variant of variants) {
          it(`should be accessible with the ${variant} variant`, async () => {
            const el = await fixture<CsCallout>(html`<cs-callout variant="${variant}">Callout</cs-callout>`);
            await expect(el).to.be.accessible();
          });
        }
      });

      describe('properties', () => {
        it('should have default property values', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Test</cs-callout>`);

          expect(el.variant).to.equal('brand');
          expect(el.size).to.equal('m');
          expect(el.appearance).to.be.undefined;
        });

        it('should reflect the variant attribute', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout variant="danger">Test</cs-callout>`);
          expect(el.getAttribute('variant')).to.equal('danger');
          expect(el.variant).to.equal('danger');
        });

        it('should reflect the size attribute', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout size="s">Test</cs-callout>`);
          expect(el.getAttribute('size')).to.equal('s');
          expect(el.size).to.equal('s');
        });

        it('should reflect the appearance attribute', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout appearance="filled">Test</cs-callout>`);
          expect(el.getAttribute('appearance')).to.equal('filled');
          expect(el.appearance).to.equal('filled');
        });

        it('should accept all valid variants', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Test</cs-callout>`);
          const variants = ['brand', 'neutral', 'highlight', 'information', 'success', 'warning', 'danger'] as const;

          for (const variant of variants) {
            el.variant = variant;
            await el.updateComplete;
            expect(el.variant).to.equal(variant);
            expect(el.getAttribute('variant')).to.equal(variant);
          }
        });

        it('should accept all valid appearances', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Test</cs-callout>`);

          for (const appearance of ['accent', 'filled', 'outlined', 'plain', 'filled-outlined'] as const) {
            el.appearance = appearance;
            await el.updateComplete;
            expect(el.appearance).to.equal(appearance);
            expect(el.getAttribute('appearance')).to.equal(appearance);
          }
        });

        it('should accept all valid sizes', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Test</cs-callout>`);

          for (const size of ['xs', 's', 'm', 'l', 'xl'] as const) {
            el.size = size;
            await el.updateComplete;
            expect(el.size).to.equal(size);
            expect(el.getAttribute('size')).to.equal(size);
          }
        });
      });

      describe('slots', () => {
        it('should render the default slot content', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Hello World</cs-callout>`);
          const defaultSlot = el.shadowRoot!.querySelector('slot:not([name])');
          expect(defaultSlot).to.exist;
        });

        it('should render the icon slot', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout><span slot="icon">Icon</span>Content</cs-callout>`);
          const iconSlot = el.shadowRoot!.querySelector('slot[name="icon"]');
          expect(iconSlot).to.exist;
        });
      });

      describe('icon spacing', () => {
        /**
         * A document-level universal margin reset used to defeat the icon gap: a slotted element belongs to the
         * outer tree, and a normal declaration from the outer tree beats one from the inner tree whatever the
         * specificity. The reset written here is what every one of the classic resets does, and it is what
         * collapsed the gap to zero on a real page.
         */
        it('should keep the icon gap under a document margin reset', async () => {
          // The gap's value comes from a theme token and no theme is loaded here, so the token is set here too.
          // What is under test is the cascade, not the number.
          const reset = document.createElement('style');
          reset.textContent = ':root { --cs-form-control-padding-inline: 20px } *, *::before, *::after { margin: 0 }';
          document.head.append(reset);

          try {
            const el = await fixture<CsCallout>(html`<cs-callout><span slot="icon">Icon</span>Content</cs-callout>`);
            await el.updateComplete;

            const icon = el.querySelector('[slot="icon"]')!;

            expect(getComputedStyle(icon).marginInlineEnd).to.equal('20px');
          } finally {
            reset.remove();
          }
        });

        it('should not reserve the gap when no icon is slotted', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Content</cs-callout>`);
          await el.updateComplete;

          const container = el.shadowRoot!.querySelector('[part~="icon"]')!;
          const message = el.shadowRoot!.querySelector('[part~="message"]')!;

          // The gap belongs to the icon, so with nothing slotted the message starts where the container does.
          expect(container.getBoundingClientRect().right).to.equal(message.getBoundingClientRect().left);
        });
      });

      describe('focus', () => {
        it('should never take focus by default', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div>
              <input aria-label="Email" />
              <cs-callout variant="danger" hidden>Enter an email address</cs-callout>
            </div>
          `);
          const input = wrapper.querySelector('input')!;
          const el = wrapper.querySelector<CsCallout>('cs-callout')!;
          input.focus();
          expect(document.activeElement).to.equal(input);

          // The moments an app might expect it to: when it shows, when its content changes, and when asked to.
          el.hidden = false;
          await el.updateComplete;
          expect(document.activeElement, 'after it shows').to.equal(input);

          el.append(' and a name');
          await el.updateComplete;
          expect(document.activeElement, 'after its content changes').to.equal(input);

          el.focus();
          expect(document.activeElement, 'after focus()').to.equal(input);
          expect(el.hasAttribute('tabindex')).to.be.false;
        });

        it('should take the role, name and description an app gives it', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div>
              <cs-callout
                id="named"
                tabindex="-1"
                role="group"
                aria-labelledby="named-title"
                aria-describedby="named-text"
              >
                <strong id="named-title">Your changes weren't saved</strong>
                <span id="named-text">Enter an email address</span>
              </cs-callout>
            </div>
          `);
          const el = wrapper.querySelector('cs-callout')!;

          if (isWebkit) {
            // Linux WebKit reads a cs-* host as missing from its tree, so check what the names point at instead.
            expect(el.getAttribute('role')).to.equal('group');
            expect(document.getElementById(el.getAttribute('aria-labelledby')!)).to.exist;
            expect(document.getElementById(el.getAttribute('aria-describedby')!)).to.exist;
          } else {
            const node = await axNodeInTree('#named');
            expect(node.role).to.equal('group');
            expect(node.name).to.equal("Your changes weren't saved");
            expect(node.description).to.equal('Enter an email address');
          }

          await expect(wrapper).to.be.accessible();
        });

        it('should show the focus ring when the app makes it focusable and moves focus to it', async () => {
          const el = await fixture<CsCallout>(html`
            <cs-callout tabindex="-1" style="--cs-focus-ring: solid 5px rgb(1, 2, 3); --cs-focus-ring-offset: 7px">
              Enter an email address
            </cs-callout>
          `);
          expect(getComputedStyle(el).outlineStyle).to.equal('none');

          // A key press puts the page in keyboard mode so :focus-visible matches, whatever ran before.
          await sendKeys({ press: 'Shift' });
          el.focus();
          await waitUntil(() => el.matches(':focus-visible'), 'the callout never matched :focus-visible');
          const style = getComputedStyle(el);

          expect(style.outlineStyle).to.equal('solid');
          expect(style.outlineWidth).to.equal('5px');
          expect(style.outlineColor).to.equal('rgb(1, 2, 3)');
          expect(style.outlineOffset).to.equal('7px');
        });

        it('should take its scroll margin from --cs-callout-scroll-margin-block-start', async () => {
          const wrapper = await fixture<HTMLDivElement>(html`
            <div>
              <cs-callout>Default</cs-callout>
              <div style="--cs-callout-scroll-margin-block-start: 48px"><cs-callout>Set</cs-callout></div>
            </div>
          `);
          const [plain, set] = wrapper.querySelectorAll<CsCallout>('cs-callout');

          expect(getComputedStyle(plain).scrollMarginBlockStart).to.equal('0px');
          expect(getComputedStyle(set).scrollMarginBlockStart).to.equal('48px');
        });

        it('should leave the scroll margin to cs-page inside one', async () => {
          const page = await fixture<HTMLElement>(html`
            <cs-page>
              <cs-callout style="--cs-callout-scroll-margin-block-start: 48px">In a page</cs-callout>
              <p>Beside it</p>
            </cs-page>
          `);
          const own = getComputedStyle(page.querySelector('cs-callout')!).scrollMarginBlockStart;

          expect(own).to.not.equal('48px');
          expect(own).to.equal(getComputedStyle(page.querySelector('p')!).scrollMarginBlockStart);
        });

        // The two steps the docs give. focus() alone leaves a callout that is already on screen under the header.
        for (const [name, height] of [
          ['short', '60px'],
          ['taller than its scroller', '500px'],
        ]) {
          it(`should clear a sticky header when a ${name} callout is focused, then scrolled into view`, async () => {
            const scroller = await fixture<HTMLDivElement>(html`
              <div style="height: 300px; overflow: auto">
                <div class="header" style="position: sticky; top: 0; height: 64px; z-index: 1"></div>
                <div style="height: 200px"></div>
                <cs-callout
                  tabindex="-1"
                  style="height: ${height}; box-sizing: border-box; --cs-callout-scroll-margin-block-start: 72px"
                >
                  Enter an email address
                </cs-callout>
                <div style="height: 2000px"></div>
              </div>
            `);
            const el = scroller.querySelector<CsCallout>('cs-callout')!;
            const gap = () =>
              el.getBoundingClientRect().top - scroller.querySelector('.header')!.getBoundingClientRect().bottom;
            scroller.scrollTop = 240;
            expect(gap(), 'the header should start over the callout').to.equal(-40);

            el.focus({ preventScroll: true });
            el.scrollIntoView();

            expect(document.activeElement).to.equal(el);
            // The 72px margin less the 64px header.
            expect(gap()).to.be.closeTo(8, 1);
          });
        }
      });

      describe('CSS parts', () => {
        it('should have an icon part', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Test</cs-callout>`);
          expect(el.shadowRoot!.querySelector('[part~="icon"]')).to.exist;
        });

        it('should have a message part', async () => {
          const el = await fixture<CsCallout>(html`<cs-callout>Test</cs-callout>`);
          expect(el.shadowRoot!.querySelector('[part~="message"]')).to.exist;
        });
      });
    });
  }
});
