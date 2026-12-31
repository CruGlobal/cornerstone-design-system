import { aTimeout, expect, nextFrame, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { axNodeInTree } from '../../internal/test/ax-node.js';
import { expectAnimationDuration, expectNoMotion } from '../../internal/test/expect-animation-duration.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { expectReleased } from '../../internal/test/expect-released.js';
import { useFakeFrameClock } from '../../internal/test/fake-frame-clock.js';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { clientFixture, fixtures } from '../../internal/test/fixture.js';
import { isChromium, isWebkit, moveMouseOnElement } from '../../internal/test/pointer-utilities.js';
import type CsButton from '../button/button.js';
import type CsDropdownItem from '../dropdown-item/dropdown-item.js';
import type CsDropdown from './dropdown.js';

/**
 * Holds back the next `whenDefined('cs-button')`, so a dropdown that finds a new `<cs-button>` trigger waits for it as
 * it would for one that is not defined yet. Every later call goes through. `define()` ends the wait, and `isHeld()`
 * tells whether a wait has started, without which a test here would prove nothing.
 */
function holdButtonDefinition() {
  const whenDefined = customElements.whenDefined.bind(customElements);
  let define!: () => void;
  const held = new Promise<CustomElementConstructor>((resolve) => {
    define = () => resolve(customElements.get('cs-button')!);
  });
  let holding = true;
  const stub = sinon.stub(customElements, 'whenDefined').callsFake((name) => {
    if (holding && name === 'cs-button') {
      holding = false;
      return held;
    }

    return whenDefined(name);
  });

  const element = document.createElement('cs-button');
  element.slot = 'trigger';
  element.textContent = 'Later';

  return { element, define, isHeld: () => !holding, restore: () => stub.restore() };
}

/** Runs `action` with `console.warn` stubbed and returns the trigger warnings it logged. */
async function triggerWarnings(action: () => Promise<unknown>) {
  const warn = sinon.stub(console, 'warn');

  try {
    await action();
    await aTimeout(0);
    return warn.getCalls().filter((call) => String(call.args[0]).includes('trigger of a <cs-dropdown>'));
  } finally {
    warn.restore();
  }
}

describe('<cs-dropdown>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsDropdown>(
            html`<cs-dropdown
              ><cs-button slot="trigger">Dropdown</cs-button><cs-dropdown-item>One</cs-dropdown-item></cs-dropdown
            >`,
          );
          await expect(el).to.be.accessible();
        });

        // Closed, the menu is not displayed and axe skips it.
        it('should pass accessibility tests with the menu open', async () => {
          const el = await fixture<CsDropdown>(
            html`<cs-dropdown
              ><cs-button slot="trigger">Dropdown</cs-button><cs-dropdown-item>One</cs-dropdown-item
              ><cs-dropdown-item type="checkbox" checked>Two</cs-dropdown-item></cs-dropdown
            >`,
          );
          const shown = oneEvent(el, 'cs-after-show');
          el.open = true;
          await shown;
          await expect(el).to.be.accessible();
        });

        it('should leave aria-expanded to the trigger, not the menu', async () => {
          const el = await fixture<CsDropdown>(
            html`<cs-dropdown
              ><cs-button slot="trigger">Dropdown</cs-button><cs-dropdown-item>One</cs-dropdown-item></cs-dropdown
            >`,
          );
          const shown = oneEvent(el, 'cs-after-show');
          el.open = true;
          await shown;
          expect(el.shadowRoot!.querySelector('[role="menu"]')!.hasAttribute('aria-expanded')).to.be.false;
        });
      });

      describe('accessibility', () => {
        it('should set aria-haspopup on the trigger button', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const dropdown = el.querySelector<CsDropdown>('cs-dropdown') ?? (el as unknown as CsDropdown);
          const dd = dropdown.tagName === 'CS-DROPDOWN' ? dropdown : el.querySelector<CsDropdown>('cs-dropdown')!;
          await dd.updateComplete;

          const trigger = dd.querySelector<HTMLElement>('[slot="trigger"]')!;
          await customElements.whenDefined('cs-button');
          const csButton = trigger as any;
          await csButton.updateComplete;
          const nativeButton = csButton.shadowRoot!.querySelector('[part~="button"]')!;

          expect(nativeButton.getAttribute('aria-haspopup')).to.equal('menu');
        });

        it('should set aria-expanded to true when open', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await aTimeout(200);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')! as any;
          await trigger.updateComplete;
          const nativeButton = trigger.shadowRoot!.querySelector('[part~="button"]')!;

          expect(nativeButton.getAttribute('aria-expanded')).to.equal('true');
        });

        it('should put its state on a cs-button trigger, open and closed, and write nothing on the trigger host', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger" id="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const trigger = el.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('#trigger')!;
          const hostAria = () => [...trigger.attributes].filter((attribute) => attribute.name.startsWith('aria-'));
          await trigger.updateComplete;

          let node = await axNodeInTree('#trigger [part~="button"]');
          const roleElement = trigger.shadowRoot!.querySelector('[part~="button"]')!;
          expect(node).to.include({ role: 'button', name: 'Dropdown', haspopup: 'menu' });
          expect(roleElement.getAttribute('aria-expanded')).to.equal('false');
          expect(hostAria()).to.be.empty;

          const shown = oneEvent(el, 'cs-after-show');
          el.open = true;
          await shown;

          node = await axNodeInTree('#trigger [part~="button"]');
          // WebKit's snapshot never reports `expanded`, so there the attribute alone is checked.
          if (!isWebkit) {
            expect(node.expanded).to.be.true;
          }
          expect(roleElement.getAttribute('aria-expanded')).to.equal('true');
          expect(hostAria()).to.be.empty;
        });

        it('should take its popup state back from a cs-button that leaves the trigger slot', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown>
                <cs-button slot="trigger" id="trigger">Actions</cs-button>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            </div>
          `);
          const trigger = el.querySelector<CsButton>('#trigger')!;
          const roleElement = () => trigger.shadowRoot!.querySelector('[part~="button"]')!;
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');

          el.append(trigger);
          await waitUntil(() => !roleElement().hasAttribute('aria-haspopup'));

          // A later render must not put them back.
          trigger.requestUpdate();
          await trigger.updateComplete;
          expect(roleElement().hasAttribute('aria-haspopup')).to.be.false;
          expect(roleElement().hasAttribute('aria-expanded')).to.be.false;
          expect(await axNodeInTree('#trigger [part~="button"]')).to.not.have.property('haspopup');
        });

        it('should take its popup state back when it leaves the page, and give it again when it returns', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown>
                <cs-button slot="trigger" id="trigger">Actions</cs-button>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            </div>
          `);
          const dropdown = el.querySelector<CsDropdown>('cs-dropdown')!;
          const trigger = el.querySelector<CsButton>('#trigger')!;
          const roleElement = () => trigger.shadowRoot!.querySelector('[part~="button"]')!;
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');

          dropdown.remove();
          await waitUntil(() => !roleElement().hasAttribute('aria-haspopup'));
          trigger.requestUpdate();
          await trigger.updateComplete;
          expect(roleElement().hasAttribute('aria-haspopup')).to.be.false;
          expect(roleElement().hasAttribute('aria-expanded')).to.be.false;

          el.append(dropdown);
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');
          expect(roleElement().getAttribute('aria-expanded')).to.equal('false');
        });

        it('should not give popup state to a trigger that left the slot while it was being defined', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            </div>
          `);
          const dropdown = el.querySelector<CsDropdown>('cs-dropdown')!;
          const late = holdButtonDefinition();

          try {
            // The dropdown finds the trigger and waits for its definition, which arrives after it has left.
            dropdown.prepend(late.element);
            await nextFrame();
            expect(late.isHeld()).to.be.true;
            el.append(late.element);
            await nextFrame();
            late.define();
            await nextFrame();
            await late.element.updateComplete;

            const roleElement = late.element.shadowRoot!.querySelector('[part~="button"]')!;
            expect(roleElement.hasAttribute('aria-haspopup')).to.be.false;
            expect(roleElement.hasAttribute('aria-expanded')).to.be.false;
          } finally {
            late.restore();
          }
        });

        it('should leave popup state on a cs-button that moved to another dropdown', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown id="first">
                <cs-button slot="trigger" id="trigger">Actions</cs-button>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
              <cs-dropdown id="second">
                <cs-dropdown-item>Two</cs-dropdown-item>
              </cs-dropdown>
            </div>
          `);
          const first = el.querySelector<CsDropdown>('#first')!;
          const second = el.querySelector<CsDropdown>('#second')!;
          const trigger = el.querySelector<CsButton>('#trigger')!;
          const roleElement = () => trigger.shadowRoot!.querySelector('[part~="button"]')!;
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');

          // The first dropdown is still waiting on its next trigger's definition when the button moves on. A dropdown
          // that took its state back from the button only after that wait would clear what the second one gave it.
          const late = holdButtonDefinition();
          try {
            first.prepend(late.element);
            await waitUntil(() => !roleElement().hasAttribute('aria-haspopup'));
            expect(late.isHeld()).to.be.true;
            second.prepend(trigger);
            await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');
            late.define();
            await waitUntil(
              () =>
                late.element.shadowRoot!.querySelector('[part~="button"]')!.getAttribute('aria-haspopup') === 'menu',
            );

            trigger.requestUpdate();
            await trigger.updateComplete;
            expect(roleElement().getAttribute('aria-haspopup')).to.equal('menu');
            expect(roleElement().getAttribute('aria-expanded')).to.equal('false');
            expect(await axNodeInTree('#trigger [part~="button"]')).to.include({ haspopup: 'menu' });
          } finally {
            late.restore();
          }
        });

        it('should take its popup state back from a cs-button replaced by a trigger that is never defined', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown>
                <cs-button slot="trigger" id="trigger">Actions</cs-button>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            </div>
          `);
          const dropdown = el.querySelector<CsDropdown>('cs-dropdown')!;
          const trigger = el.querySelector<CsButton>('#trigger')!;
          const roleElement = () => trigger.shadowRoot!.querySelector('[part~="button"]')!;
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');

          // A dropdown that waited for the new trigger's definition before releasing the button would wait forever.
          const late = holdButtonDefinition();
          try {
            dropdown.prepend(late.element);
            el.append(trigger);
            await waitUntil(() => !roleElement().hasAttribute('aria-haspopup'));
            expect(late.isHeld()).to.be.true;
            expect(roleElement().hasAttribute('aria-expanded')).to.be.false;
          } finally {
            late.restore();
          }
        });

        it('should leave the trigger of a nested dropdown to that dropdown', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown id="outer">
                <cs-dropdown id="inner">
                  <cs-button slot="trigger" id="trigger">Actions</cs-button>
                  <cs-dropdown-item>One</cs-dropdown-item>
                </cs-dropdown>
              </cs-dropdown>
            </div>
          `);
          const outer = el.querySelector<CsDropdown>('#outer')!;
          const inner = el.querySelector<CsDropdown>('#inner')!;
          const trigger = el.querySelector<CsButton>('#trigger')!;
          const roleElement = () => trigger.shadowRoot!.querySelector('[part~="button"]')!;
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');

          // An outer dropdown that had taken the inner trigger for its own would clear it on leaving the page. The inner
          // dropdown finishes giving the trigger its state back after its own move first, so that clear would stick.
          el.append(inner);
          await waitUntil(() => roleElement().getAttribute('aria-haspopup') === 'menu');
          await nextFrame();
          await nextFrame();
          outer.remove();
          await nextFrame();
          trigger.requestUpdate();
          await trigger.updateComplete;
          expect(roleElement().getAttribute('aria-haspopup')).to.equal('menu');
          expect(roleElement().getAttribute('aria-expanded')).to.equal('false');
        });

        it('should warn once about a trigger that is not a button, and put no popup state on it', async () => {
          let el!: CsDropdown;
          let trigger!: HTMLElement;

          const warnings = await triggerWarnings(async () => {
            el = await fixture<CsDropdown>(html`
              <cs-dropdown>
                <cs-avatar class="account" slot="trigger" label="Account"></cs-avatar>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            `);
            trigger = el.querySelector<HTMLElement>('cs-avatar')!;

            // Opening, closing and a slot change each sync the ARIA again.
            const shown = oneEvent(el, 'cs-after-show');
            trigger.click();
            await shown;
            const hidden = oneEvent(el, 'cs-after-hide');
            el.open = false;
            await hidden;
            const second = document.createElement('span');
            second.slot = 'trigger';
            el.append(second);
            await nextFrame();
          });

          expect(warnings.length).to.equal(1);
          expect(warnings[0].args[0])
            .to.include('not a <cs-avatar>')
            .and.include('Use a <cs-button slot="trigger"> as the trigger')
            .and.include('only non-interactive content inside it');
          // Text only: a browser keeps every element it logs alive.
          expect(warnings[0].args.length).to.equal(1);
          expect(warnings[0].args[0]).to.match(/ Found on: <cs-avatar class="account">$/);
          for (const attribute of ['aria-haspopup', 'aria-expanded', 'id']) {
            expect(trigger.hasAttribute(attribute), attribute).to.be.false;
          }
        });

        // Skipped outside Chromium for the reasons in `host-aria-warning.test.ts`.
        (isChromium ? it : it.skip)(
          'should let go of a dropdown and its trigger after warning about them',
          async () => {
            await expectReleased(() =>
              fixture<CsDropdown>(html`
                <cs-dropdown>
                  <span slot="trigger">Actions</span>
                  <cs-dropdown-item>One</cs-dropdown-item>
                </cs-dropdown>
              `),
            );
          },
        );

        it('should put no popup state inside a cs-* trigger that is not a cs-button', async () => {
          let el!: CsDropdown;

          const warnings = await triggerWarnings(async () => {
            el = await fixture<CsDropdown>(html`
              <cs-dropdown>
                <cs-input slot="trigger" label="Search"></cs-input>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            `);
          });
          const trigger = el.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('cs-input')!;
          await trigger.updateComplete;
          const roleElement = trigger.shadowRoot!.querySelector('input')!;

          expect(warnings.length).to.equal(1);
          // An input inside a button is invalid, so the advice must not be to wrap it.
          expect(warnings[0].args[0]).to.include('not a <cs-input>').and.not.match(/wrap/i);
          expect(roleElement.hasAttribute('aria-haspopup')).to.be.false;
          expect(roleElement.hasAttribute('aria-expanded')).to.be.false;
        });

        it('should warn about each new trigger that is not a button', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Actions</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const first = document.createElement('span');
          const second = document.createElement('div');
          first.slot = second.slot = 'trigger';

          const warnings = await triggerWarnings(async () => {
            el.querySelector('cs-button')!.replaceWith(first);
            await nextFrame();
            first.replaceWith(second);
            await nextFrame();
            second.replaceWith(first);
            await nextFrame();
          });

          expect(warnings.map((call) => /not a <(\w+)>/.exec(call.args[0])?.[1])).to.deep.equal(['span', 'div']);
        });

        it('should not warn about a button trigger, and put popup state on a native one', async () => {
          let el!: HTMLDivElement;

          const warnings = await triggerWarnings(async () => {
            el = await fixture<HTMLDivElement>(html`
              <div>
                <cs-dropdown>
                  <cs-button slot="trigger">Actions</cs-button>
                  <cs-dropdown-item>One</cs-dropdown-item>
                </cs-dropdown>
                <cs-dropdown>
                  <button slot="trigger">Menu</button>
                  <cs-dropdown-item>One</cs-dropdown-item>
                </cs-dropdown>
              </div>
            `);
          });
          const trigger = el.querySelector('button')!;

          expect(warnings.length).to.equal(0);
          expect(trigger.getAttribute('aria-haspopup')).to.equal('menu');
          expect(trigger.getAttribute('aria-expanded')).to.equal('false');
        });

        it('should have role="menu" on the menu container', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;

          const menu = el.shadowRoot!.querySelector('#menu')!;
          expect(menu.getAttribute('role')).to.equal('menu');
        });

        it('should exclude labels and dividers from the reported menu item count', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <h3>Type</h3>
              <cs-dropdown-item>Phone</cs-dropdown-item>
              <cs-dropdown-item>Tablet</cs-dropdown-item>
              <cs-dropdown-item>Desktop</cs-dropdown-item>
              <cs-divider></cs-divider>
              <cs-dropdown-item>More options</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;

          const items = [...el.querySelectorAll('cs-dropdown-item')];
          await waitUntil(() => items.every((item) => item.hasAttribute('aria-posinset')));
          expect(items.map((item) => item.getAttribute('aria-posinset'))).to.deep.equal(['1', '2', '3', '4']);
          expect(items.map((item) => item.getAttribute('aria-setsize'))).to.deep.equal(['4', '4', '4', '4']);
        });
      });

      describe('properties', () => {
        it('should render a component', async () => {
          const el = await fixture(html`<cs-dropdown></cs-dropdown>`);
          expect(el).to.exist;
        });

        it('should default to closed', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          expect(el.open).to.be.false;
        });

        it('should respect the open attribute when included', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await aTimeout(200);
          expect(el.open).to.be.true;
        });

        it('should default placement to bottom-start', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          expect(el.placement).to.equal('bottom-start');
        });

        it('should accept a custom placement', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown placement="top-end">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          expect(el.placement).to.equal('top-end');
        });

        it('should default size to medium', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          expect(el.size).to.equal('m');
        });

        it('should accept distance property', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown distance="20">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          expect(el.distance).to.equal(20);
        });

        it('should accept skidding property', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown skidding="10">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          expect(el.skidding).to.equal(10);
        });
      });

      describe('animation', () => {
        it('should run the show and hide animations for --cs-transition-fast', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const menu = el.shadowRoot!.querySelector('#menu')!;

          el.open = true;
          await expectAnimationDuration(menu, '--cs-transition-fast');
          await settleAnimations(el);

          el.open = false;
          await expectAnimationDuration(menu, '--cs-transition-fast');
          await settleAnimations(el);
        });

        it('should open and close without motion when the user prefers reduced motion', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const menu = el.shadowRoot!.querySelector('#menu')!;
          await emulateMedia({ reducedMotion: 'reduce' });
          try {
            el.open = true;
            await expectNoMotion(menu, 'show');
            await settleAnimations(el);

            el.open = false;
            await expectNoMotion(menu, 'hide');
            await settleAnimations(el);
          } finally {
            await emulateMedia({ reducedMotion: 'no-preference' });
          }
        });
      });

      describe('events', () => {
        it('should fire cs-show and cs-after-show when opening', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;

          await expectEvent(el, ['cs-show', 'cs-after-show'], async () => {
            trigger.click();
            await el.updateComplete;
            await settleAnimations(el);
          });

          expect(el.open).to.be.true;
        });

        it('should fire cs-hide and cs-after-hide when closing', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await settleAnimations(el);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;

          await expectEvent(el, ['cs-hide', 'cs-after-hide'], async () => {
            trigger.click();
            await el.updateComplete;
            await settleAnimations(el);
          });

          expect(el.open).to.be.false;
        });

        it('should not fire cs-after-hide when cs-hide is prevented', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;

          // Open first
          trigger.click();
          await waitUntil(() => el.open);
          await aTimeout(200);

          const afterHideSpy = sinon.spy();
          el.addEventListener('cs-hide', (event) => event.preventDefault());
          el.addEventListener('cs-after-hide', afterHideSpy);

          // Try to close. A hide that went ahead anyway would only report once its animation ended, so end it first.
          trigger.click();
          await el.updateComplete;
          await settleAnimations(el);

          expect(afterHideSpy.callCount).to.equal(0);
          expect(el.open).to.be.true;
        });

        it('should fire cs-select when an item is clicked', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item value="one">One</cs-dropdown-item>
              <cs-dropdown-item value="two">Two</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await aTimeout(200);

          const item = el.querySelector<HTMLElement>('cs-dropdown-item[value="two"]')!;
          const events = await expectEvent(el, 'cs-select', () => {
            item.click();
          });

          expect((events[0] as CustomEvent).detail.item.value).to.equal('two');
        });

        it('should close after selection by default', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item value="one">One</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await aTimeout(200);

          const item = el.querySelector<HTMLElement>('cs-dropdown-item')!;
          item.click();

          await waitUntil(() => !el.open);
          expect(el.open).to.be.false;
        });

        it('should not close after selection when cs-select is prevented', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item value="one">One</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await aTimeout(200);

          el.addEventListener('cs-select', (event) => event.preventDefault());

          const item = el.querySelector<HTMLElement>('cs-dropdown-item')!;
          item.click();
          await aTimeout(200);

          expect(el.open).to.be.true;
        });

        it('should toggle checkbox items on selection', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown open>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item type="checkbox" value="check-me">Check Me</cs-dropdown-item>
            </cs-dropdown>
          `);
          await el.updateComplete;
          await aTimeout(200);

          const item = el.querySelector<any>('cs-dropdown-item[value="check-me"]')!;
          expect(item.checked).to.be.false;

          item.click();
          await aTimeout(100);

          expect(item.checked).to.be.true;
        });
      });

      describe('rendered open', () => {
        it('should fire cs-after-show and move focus to the first item', async () => {
          const afterShowSpy = sinon.spy();
          document.addEventListener('cs-after-show', afterShowSpy);

          try {
            const el = await fixture<CsDropdown>(html`
              <cs-dropdown open>
                <cs-button slot="trigger">Dropdown</cs-button>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
            `);
            await waitUntil(() => afterShowSpy.called);

            expect(afterShowSpy.callCount).to.equal(1);
            expect(document.activeElement).to.equal(el.querySelector('cs-dropdown-item'));
          } finally {
            document.removeEventListener('cs-after-show', afterShowSpy);
          }
        });
      });

      describe('closing with Tab', () => {
        async function openMenu() {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item id="parent">
                One
                <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
              </cs-dropdown-item>
            </cs-dropdown>
          `);
          el.open = true;
          await el.updateComplete;
          await settleAnimations(el);
          return el;
        }

        it('should fire cs-hide and cs-after-hide once', async () => {
          const el = await openMenu();
          const hideSpy = sinon.spy();
          const afterHideSpy = sinon.spy();
          el.addEventListener('cs-hide', hideSpy);
          el.addEventListener('cs-after-hide', afterHideSpy);

          await sendKeys({ press: 'Tab' });
          await waitUntil(() => afterHideSpy.called);
          await settleAnimations(el);

          expect(el.open).to.be.false;
          expect(hideSpy.callCount).to.equal(1);
          expect(afterHideSpy.callCount).to.equal(1);
        });

        it('should stay open, submenu and all, when cs-hide is prevented', async () => {
          const el = await openMenu();
          const parent = el.querySelector<CsDropdownItem>('#parent')!;
          await parent.openSubmenu();
          const showSpy = sinon.spy();
          const hideSpy = sinon.spy((event: Event) => event.preventDefault());
          el.addEventListener('cs-show', showSpy);
          el.addEventListener('cs-hide', hideSpy);

          await sendKeys({ press: 'Tab' });
          await el.updateComplete;
          await settleAnimations(el);

          expect(hideSpy.callCount).to.equal(1);
          expect(showSpy.callCount, 'cs-show for a menu that never closed').to.equal(0);
          expect(el.open).to.be.true;
          expect(el.shadowRoot!.querySelector('cs-popup')!.active).to.be.true;
          expect(parent.submenuOpen).to.be.true;
        });

        it('should stay open when cs-show and cs-hide are both prevented', async () => {
          const el = await openMenu();
          let events = 0;
          // Past a few turns it is a loop that would hang the page, so let it end and fail below.
          const prevent = (event: Event) => {
            events += 1;
            if (events < 5) {
              event.preventDefault();
            }
          };
          el.addEventListener('cs-show', prevent);
          el.addEventListener('cs-hide', prevent);

          await sendKeys({ press: 'Tab' });
          await el.updateComplete;

          expect(events).to.equal(1);
          expect(el.open).to.be.true;
        });
      });

      describe('leaving the page while open', () => {
        async function openFirstOfTwo() {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown id="first">
                <cs-button slot="trigger">First</cs-button>
                <cs-dropdown-item>One</cs-dropdown-item>
              </cs-dropdown>
              <cs-dropdown id="second">
                <cs-button slot="trigger">Second</cs-button>
                <cs-dropdown-item>Two</cs-dropdown-item>
              </cs-dropdown>
              <section></section>
            </div>
          `);
          const first = el.querySelector<CsDropdown>('#first')!;
          const second = el.querySelector<CsDropdown>('#second')!;
          const shown = oneEvent(first, 'cs-after-show');
          first.open = true;
          await first.updateComplete;
          await settleAnimations(first);
          await shown;
          return { el, first, second, section: el.querySelector('section')! };
        }

        it('should get no events from a dropdown opened after it is removed', async () => {
          const { first, second } = await openFirstOfTwo();
          const hideSpy = sinon.spy();
          first.addEventListener('cs-hide', hideSpy);

          first.remove();
          second.open = true;
          await second.updateComplete;
          await settleAnimations(second);
          await first.updateComplete;

          expect(second.open).to.be.true;
          expect(hideSpy.callCount).to.equal(0);
        });

        it('should still close on Escape, and for another dropdown, after it is moved', async () => {
          const { first, second, section } = await openFirstOfTwo();

          section.append(first);
          await first.updateComplete;
          await sendKeys({ press: 'Escape' });
          await first.updateComplete;
          expect(first.open, 'open after Escape').to.be.false;
          await settleAnimations(first);

          first.open = true;
          await first.updateComplete;
          await settleAnimations(first);
          section.before(first);
          second.open = true;
          await second.updateComplete;
          await first.updateComplete;
          expect(second.open).to.be.true;
          expect(first.open, 'open after another dropdown opened').to.be.false;
        });

        it('should get no events from a dropdown that was opening when it is removed', async () => {
          const { first, second } = await openFirstOfTwo();
          const hideSpy = sinon.spy();
          first.addEventListener('cs-hide', hideSpy);

          second.open = true;
          first.remove();
          await second.updateComplete;
          await settleAnimations(second);
          await first.updateComplete;

          expect(second.open).to.be.true;
          expect(hideSpy.callCount).to.equal(0);
        });

        for (const when of ['before it opens', 'while cs-show fires']) {
          it(`should get no events when removed ${when}, and close on Escape when put back`, async () => {
            const { first, second, section } = await openFirstOfTwo();
            first.open = false;
            await first.updateComplete;
            await settleAnimations(first);

            first.open = true;
            if (when === 'before it opens') {
              first.remove();
            } else {
              first.addEventListener('cs-show', () => first.remove(), { once: true });
            }
            await first.updateComplete;
            await aTimeout(0);
            const hideSpy = sinon.spy();
            first.addEventListener('cs-hide', hideSpy);
            second.open = true;
            await second.updateComplete;
            await settleAnimations(second);
            expect(second.open).to.be.true;
            expect(hideSpy.callCount).to.equal(0);

            section.append(first);
            await first.updateComplete;
            await sendKeys({ press: 'Escape' });
            await first.updateComplete;
            expect(first.open).to.be.false;
          });
        }

        it('should select with Space after it is moved while a typed letter is remembered', async () => {
          const { first, section } = await openFirstOfTwo();
          const item = first.querySelector('cs-dropdown-item')!;
          const selectSpy = sinon.spy();
          first.addEventListener('cs-select', selectSpy);
          await sendKeys({ press: 'o' });

          section.append(first);
          await first.updateComplete;
          item.focus();
          await sendKeys({ press: 'Space' });

          expect(selectSpy.callCount).to.equal(1);
        });

        it('should finish opening when reopened and moved during the hide animation', async () => {
          const { first, section } = await openFirstOfTwo();
          first.open = false;
          await first.updateComplete;

          const shown = oneEvent(first, 'cs-after-show');
          first.open = true;
          section.append(first);
          await shown;

          expect(first.open).to.be.true;
          expect(document.activeElement).to.equal(first.querySelector('cs-dropdown-item'));
        });

        it('should close the open dropdown when it is put back open', async () => {
          const { first, second, section } = await openFirstOfTwo();

          first.remove();
          second.open = true;
          await second.updateComplete;
          await settleAnimations(second);
          section.append(first);
          await first.updateComplete;
          await second.updateComplete;

          expect(first.open).to.be.true;
          expect(second.open).to.be.false;
        });
      });

      describe('rapid toggling', () => {
        it('should keep its document listeners when reopened during the hide animation', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const afterHideSpy = sinon.spy();
          el.open = true;
          await el.updateComplete;
          await settleAnimations(el);
          el.addEventListener('cs-after-hide', afterHideSpy);

          // Start closing, then reopen before the hide animation ends.
          el.open = false;
          await el.updateComplete;
          const afterShow = oneEvent(el, 'cs-after-show');
          el.open = true;
          await afterShow;

          expect(el.open).to.be.true;
          expect(afterHideSpy.callCount).to.equal(0);

          // Escape only closes the menu through the document listener the reopen has to put back.
          await sendKeys({ press: 'Escape' });
          await el.updateComplete;
          expect(el.open).to.be.false;
        });
      });

      describe('slots', () => {
        it('should accept items in the default slot', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
              <cs-dropdown-item>Two</cs-dropdown-item>
            </cs-dropdown>
          `);
          const items = el.querySelectorAll('cs-dropdown-item');
          expect(items.length).to.equal(2);
        });

        it('should accept a trigger in the trigger slot', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const trigger = el.querySelector('[slot="trigger"]');
          expect(trigger).to.exist;
        });
      });

      describe('keyboard navigation', () => {
        it('should close on Escape and focus the trigger', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
              <cs-dropdown-item>Two</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await aTimeout(200);

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !el.open);

          expect(el.open).to.be.false;
        });

        it('should navigate items with ArrowDown', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
              <cs-dropdown-item>Two</cs-dropdown-item>
              <cs-dropdown-item>Three</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          // The first item is activated and focused when the show animation ends, not when open flips.
          await el.updateComplete;
          await settleAnimations(el);

          // First item should be focused on open
          const items = el.querySelectorAll('cs-dropdown-item');
          expect((items[0] as any).active).to.be.true;

          // ArrowDown should move to next item
          await sendKeys({ press: 'ArrowDown' });
          await aTimeout(50);

          expect((items[1] as any).active).to.be.true;
          expect((items[0] as any).active).to.be.false;
        });

        it('should navigate items with ArrowUp', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
              <cs-dropdown-item>Two</cs-dropdown-item>
              <cs-dropdown-item>Three</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await el.updateComplete;
          await settleAnimations(el);

          // ArrowUp from first item should wrap to last
          await sendKeys({ press: 'ArrowUp' });
          await aTimeout(50);

          const items = el.querySelectorAll('cs-dropdown-item');
          expect((items[2] as any).active).to.be.true;
        });

        it('should select an item with Enter', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item value="one">One</cs-dropdown-item>
              <cs-dropdown-item value="two">Two</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await el.updateComplete;
          await settleAnimations(el);

          const selectSpy = sinon.spy();
          el.addEventListener('cs-select', selectSpy);

          await sendKeys({ press: 'Enter' });
          await waitUntil(() => selectSpy.calledOnce);

          expect(selectSpy.calledOnce).to.be.true;
          expect(selectSpy.firstCall.args[0].detail.item.value).to.equal('one');
        });

        it('should select an item with Space', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item value="one">One</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await el.updateComplete;
          await settleAnimations(el);

          const selectSpy = sinon.spy();
          el.addEventListener('cs-select', selectSpy);

          await sendKeys({ press: ' ' });
          await waitUntil(() => selectSpy.calledOnce);

          expect(selectSpy.calledOnce).to.be.true;
        });

        it('should navigate to Home and End keys', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
              <cs-dropdown-item>Two</cs-dropdown-item>
              <cs-dropdown-item>Three</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await el.updateComplete;
          await settleAnimations(el);

          const items = el.querySelectorAll('cs-dropdown-item');

          // End should go to last item
          await sendKeys({ press: 'End' });
          await aTimeout(50);
          expect((items[2] as any).active).to.be.true;

          // Home should go to first item
          await sendKeys({ press: 'Home' });
          await aTimeout(50);
          expect((items[0] as any).active).to.be.true;
        });

        it('should support type-ahead to find items', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>Apple</cs-dropdown-item>
              <cs-dropdown-item>Banana</cs-dropdown-item>
              <cs-dropdown-item>Cherry</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await el.updateComplete;
          await settleAnimations(el);

          const items = el.querySelectorAll('cs-dropdown-item');

          // Type "b" to jump to Banana
          await sendKeys({ press: 'b' });
          await aTimeout(50);
          expect((items[1] as any).active).to.be.true;
        });

        it('should skip disabled items during navigation', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
              <cs-dropdown-item disabled>Two</cs-dropdown-item>
              <cs-dropdown-item>Three</cs-dropdown-item>
            </cs-dropdown>
          `);

          const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
          trigger.click();
          await waitUntil(() => el.open);
          await el.updateComplete;
          await settleAnimations(el);

          const items = el.querySelectorAll('cs-dropdown-item');

          // First non-disabled item should be active
          expect((items[0] as any).active).to.be.true;

          // ArrowDown should skip disabled item and go to Three
          await sendKeys({ press: 'ArrowDown' });
          await aTimeout(50);

          expect((items[2] as any).active).to.be.true;
        });
      });

      describe('CSS parts and states', () => {
        it('should expose the menu CSS part', async () => {
          const el = await fixture<CsDropdown>(html`
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
          `);
          const menu = el.shadowRoot!.querySelector('[part~="menu"]');
          expect(menu).to.exist;
        });
      });
    });
  }

  // Client-only: these tests pause the show animation a click starts and watch where focus lands while it runs.
  // Hydration plays no part in that.
  describe('opening focus (client-only)', () => {
    async function createDropdown() {
      return clientFixture<HTMLDivElement>(html`
        <div>
          <cs-dropdown style="--cs-show-duration: 1s">
            <button slot="trigger">Menu</button>
            <cs-dropdown-item value="one">One</cs-dropdown-item>
            <cs-dropdown-item value="two">Two</cs-dropdown-item>
            <cs-dropdown-item value="three">Three</cs-dropdown-item>
            <input aria-label="Search" />
          </cs-dropdown>
          <button id="outside">Outside</button>
        </div>
      `);
    }

    // Opens the dropdown with its show animation paused, so the test controls when "shown" happens
    async function startOpening(dropdown: CsDropdown, focusTarget?: HTMLElement) {
      const menu = dropdown.shadowRoot!.querySelector<HTMLElement>('[part="menu"]')!;
      menu.style.animationPlayState = 'paused';
      dropdown.querySelector<HTMLButtonElement>('[slot="trigger"]')!.click();
      await dropdown.updateComplete;
      await dropdown.shadowRoot!.querySelector('cs-popup')!.updateComplete;
      focusTarget?.focus();
      await nextFrame();
      const animation = menu.getAnimations().find((candidate) => candidate instanceof CSSAnimation)!;
      expect(animation).to.exist;
      await animation.ready;
      return animation;
    }

    it('should preserve keyboard navigation made before the opening animation finishes', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const items = dropdown.querySelectorAll('cs-dropdown-item');
      const animation = await startOpening(dropdown);
      try {
        expect(document.activeElement === items[0]).to.be.true;
        await sendKeys({ press: 'ArrowDown' });
        expect(document.activeElement === items[1]).to.be.true;
        const shown = oneEvent(dropdown, 'cs-after-show');
        animation.finish();
        await shown;
        expect(document.activeElement === items[1]).to.be.true;
        const selected = oneEvent(dropdown, 'cs-select');
        await sendKeys({ press: 'Enter' });
        expect((await selected).detail.item === items[1]).to.be.true;
      } finally {
        animation.cancel();
      }
    });

    for (const target of ['cs-dropdown-item[value="two"]', 'input', '#outside']) {
      it(`should preserve focus on ${target} when the opening animation finishes`, async () => {
        const host = await createDropdown();
        const dropdown = host.querySelector('cs-dropdown')!;
        const focused = host.querySelector<HTMLElement>(target)!;
        if (target === '#outside') {
          dropdown.addEventListener('cs-show', () => focused.focus(), { once: true });
        }
        const animation = await startOpening(dropdown, target === '#outside' ? undefined : focused);
        try {
          expect(document.activeElement === focused).to.be.true;
          const shown = oneEvent(dropdown, 'cs-after-show');
          animation.finish();
          await shown;
          expect(document.activeElement === focused).to.be.true;
        } finally {
          animation.cancel();
        }
      });
    }

    it('should keep the row active when a control inside it has focus', async () => {
      const dropdown = await clientFixture<CsDropdown>(html`
        <cs-dropdown style="--cs-show-duration: 1s">
          <button slot="trigger">Menu</button>
          <cs-dropdown-item>One</cs-dropdown-item>
          <cs-dropdown-item>Two <input aria-label="Amount" /></cs-dropdown-item>
        </cs-dropdown>
      `);
      const items = dropdown.querySelectorAll('cs-dropdown-item');
      const input = dropdown.querySelector('input')!;
      const animation = await startOpening(dropdown, input);
      try {
        expect(document.activeElement === input).to.be.true;
        expect(items[0].active).to.be.false;
        expect(items[1].active).to.be.true;
      } finally {
        animation.cancel();
      }
    });

    it('should not fire cs-after-show or move focus when closed before it finishes opening', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const outside = host.querySelector<HTMLElement>('#outside')!;
      const afterShow = sinon.spy();
      dropdown.addEventListener('cs-after-show', afterShow);
      outside.focus();
      dropdown.querySelector<HTMLButtonElement>('[slot="trigger"]')!.click();
      await dropdown.updateComplete;
      dropdown.open = false;
      await oneEvent(dropdown, 'cs-after-hide');
      await nextFrame();
      expect(afterShow.called).to.be.false;
      expect(document.activeElement === outside).to.be.true;
    });

    it('should not keep a row active from the last open when focus moved outside', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const menu = dropdown.shadowRoot!.querySelector<HTMLElement>('[part="menu"]')!;
      const items = dropdown.querySelectorAll('cs-dropdown-item');
      const outside = host.querySelector<HTMLElement>('#outside')!;
      let animation = await startOpening(dropdown);
      await sendKeys({ press: 'ArrowDown' });
      expect(items[1].active).to.be.true;
      animation.finish();
      await oneEvent(dropdown, 'cs-after-show');
      menu.style.animationPlayState = '';
      dropdown.open = false;
      await oneEvent(dropdown, 'cs-after-hide');

      dropdown.addEventListener('cs-show', () => outside.focus(), { once: true });
      animation = await startOpening(dropdown);
      try {
        expect(document.activeElement === outside).to.be.true;
        expect([...items].some((item) => item.active)).to.be.false;
        await sendKeys({ press: 'ArrowDown' });
        expect(document.activeElement === items[0]).to.be.true;
      } finally {
        animation.cancel();
      }
    });

    it('should preserve native autofocus on an input in grouped content', async () => {
      const dropdown = await clientFixture<CsDropdown>(html`
        <cs-dropdown style="--cs-show-duration: 1s">
          <button slot="trigger">Menu</button>
          <cs-dropdown-item>One</cs-dropdown-item>
          <div><input autofocus aria-label="Search" /></div>
        </cs-dropdown>
      `);
      const animation = await startOpening(dropdown);
      try {
        const input = dropdown.querySelector('input')!;
        expect(document.activeElement === input).to.be.true;
        const shown = oneEvent(dropdown, 'cs-after-show');
        animation.finish();
        await shown;
        expect(document.activeElement === input).to.be.true;
      } finally {
        animation.cancel();
      }
    });

    // Opens the dropdown and runs `action` before any animation frame, which a busy page can hold back for a while.
    async function beforeFirstFrame(dropdown: CsDropdown, action: () => unknown) {
      const clock = useFakeFrameClock();
      try {
        const trigger = dropdown.querySelector<HTMLElement>('[slot="trigger"]')!;
        trigger.focus();
        trigger.click();
        await dropdown.updateComplete;
        await dropdown.shadowRoot!.querySelector('cs-popup')!.updateComplete;
        await aTimeout(0);
        await action();
        await aTimeout(0);
        clock.runToFrame();
        await aTimeout(0);
      } finally {
        clock.restore();
      }
    }

    it('should focus the first item before the browser can deliver another key', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      await beforeFirstFrame(dropdown, () => {
        expect(document.activeElement === dropdown.querySelector('cs-dropdown-item')).to.be.true;
      });
    });

    it('should return focus to the trigger when closed by code before the first frame', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      await beforeFirstFrame(dropdown, () => {
        dropdown.open = false;
      });
      expect(document.activeElement === dropdown.querySelector('[slot="trigger"]')).to.be.true;
    });

    it('should focus the item an app puts first while the menu opens', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const added = document.createElement('cs-dropdown-item');
      added.textContent = 'Zero';
      await beforeFirstFrame(dropdown, async () => {
        dropdown.querySelector('cs-dropdown-item')!.before(added);
        await added.updateComplete;
      });
      expect(document.activeElement === added).to.be.true;
    });

    it('should focus the first item when an app replaces the items while the menu opens', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const added = document.createElement('cs-dropdown-item');
      added.textContent = 'Zero';
      await beforeFirstFrame(dropdown, async () => {
        dropdown.querySelectorAll('cs-dropdown-item').forEach((item) => item.remove());
        dropdown.append(added);
        await added.updateComplete;
      });
      expect(document.activeElement === added).to.be.true;
    });

    it('should leave focus on a control in the menu when reopened during the hide animation', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const input = dropdown.querySelector('input')!;
      const animation = await startOpening(dropdown);
      const shown = oneEvent(dropdown, 'cs-after-show');
      animation.finish();
      await shown;
      input.focus();
      const hiding = oneEvent(dropdown, 'cs-hide');
      dropdown.open = false;
      await hiding;
      dropdown.open = true;
      await dropdown.updateComplete;
      await nextFrame();
      await nextFrame();

      expect(document.activeElement === input).to.be.true;
    });

    for (const fixture of fixtures) {
      it(`should move focus out of a submenu that is closing when reopened during the hide animation, with "${fixture.type}" rendering`, async () => {
        const dropdown = await fixture<CsDropdown>(html`
          <cs-dropdown>
            <button slot="trigger">Menu</button>
            <cs-dropdown-item id="parent">
              Parent
              <cs-dropdown-item slot="submenu" id="child">Child</cs-dropdown-item>
            </cs-dropdown-item>
          </cs-dropdown>
        `);
        const parent = dropdown.querySelector<CsDropdownItem>('#parent')!;
        const child = dropdown.querySelector<CsDropdownItem>('#child')!;
        const shown = oneEvent(dropdown, 'cs-after-show');
        dropdown.open = true;
        await shown;
        await parent.openSubmenu();
        await waitUntil(() => document.activeElement === child);

        const hiding = oneEvent(dropdown, 'cs-hide');
        dropdown.open = false;
        await hiding;
        dropdown.open = true;
        await waitUntil(() => parent.submenuElement.hidden);
        await nextFrame();

        expect(dropdown.open).to.be.true;
        expect(document.activeElement === parent).to.be.true;
      });
    }

    // The browser applies `autofocus` on the next frame, so the frame is held back to see who has focus before it.
    for (const opener of ['the app', 'its trigger']) {
      it(`should ${opener === 'the app' ? 'leave the next frame to' : 'not wait for'} autofocus beside it when opened by ${opener}`, async () => {
        const host = await clientFixture<HTMLDivElement>(html`<div></div>`);
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `
          <cs-dropdown><button slot="trigger">Menu</button><cs-dropdown-item>One</cs-dropdown-item></cs-dropdown>
          <input autofocus aria-label="Search" />
        `;
        const dropdown = root.querySelector('cs-dropdown')!;
        const item = root.querySelector('cs-dropdown-item')!;
        await waitUntil(() => item.active);
        (root.activeElement as HTMLElement | null)?.blur();
        const clock = useFakeFrameClock();
        try {
          if (opener === 'the app') {
            dropdown.open = true;
          } else {
            dropdown.querySelector('button')!.click();
          }
          await dropdown.updateComplete;
          await dropdown.shadowRoot!.querySelector('cs-popup')!.updateComplete;
          await aTimeout(0);
          expect(root.activeElement === item).to.equal(opener === 'its trigger');
        } finally {
          clock.restore();
        }
      });
    }

    it('should focus the first item of a dropdown added already open while another control has focus', async () => {
      const host = await clientFixture<HTMLDivElement>(html`<div><button>Add a menu</button></div>`);
      host.querySelector('button')!.focus();
      const dropdown = document.createElement('cs-dropdown');
      dropdown.open = true;
      dropdown.innerHTML = '<button slot="trigger">Menu</button><cs-dropdown-item>One</cs-dropdown-item>';
      const shown = oneEvent(dropdown, 'cs-after-show');
      host.append(dropdown);
      await shown;

      expect(document.activeElement === dropdown.querySelector('cs-dropdown-item')).to.be.true;
    });

    it('should select the focused row instead of a previously active row', async () => {
      const host = await createDropdown();
      const dropdown = host.querySelector('cs-dropdown')!;
      const items = dropdown.querySelectorAll('cs-dropdown-item');
      const animation = await startOpening(dropdown);
      const shown = oneEvent(dropdown, 'cs-after-show');
      animation.finish();
      await shown;
      items[1].focus();
      const selected = oneEvent(dropdown, 'cs-select');
      await sendKeys({ press: 'Enter' });
      expect((await selected).detail.item === items[1]).to.be.true;
    });
  });

  describe('trigger interaction', () => {
    it('should toggle open when the trigger is clicked', async () => {
      const el = await fixtures[0]<CsDropdown>(html`
        <cs-dropdown>
          <cs-button slot="trigger">Dropdown</cs-button>
          <cs-dropdown-item>One</cs-dropdown-item>
        </cs-dropdown>
      `);

      const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
      trigger.click();
      await waitUntil(() => el.open);
      expect(el.open).to.be.true;

      await aTimeout(200);
      trigger.click();
      await waitUntil(() => !el.open);
      expect(el.open).to.be.false;
    });
  });

  for (const fixture of fixtures) {
    describe(`submenu with "${fixture.type}" rendering`, () => {
      async function openSubmenu() {
        const el = await fixture<HTMLDivElement>(html`
          <div style="padding: 50px;">
            <cs-dropdown id="dropdown">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item id="parent">
                Parent
                <cs-dropdown-item slot="submenu" id="child">Child</cs-dropdown-item>
              </cs-dropdown-item>
              <cs-dropdown-item id="sibling">Sibling</cs-dropdown-item>
            </cs-dropdown>
          </div>
        `);

        const dropdown = el.querySelector<CsDropdown>('#dropdown')!;
        const parent = el.querySelector<CsDropdownItem>('#parent')!;
        const child = el.querySelector<CsDropdownItem>('#child')!;
        const sibling = el.querySelector<CsDropdownItem>('#sibling')!;

        // Settle each scale-in before pointing at it, so the pointer lands where the item finally sits.
        dropdown.open = true;
        await dropdown.updateComplete;
        await settleAnimations(dropdown);

        await moveMouseOnElement(parent);
        await waitUntil(() => parent.submenuOpen);
        await settleAnimations(dropdown);

        return { dropdown, parent, child, sibling };
      }

      it('should keep the submenu open when the pointer travels into it', async () => {
        const { parent, child, sibling } = await openSubmenu();

        await moveMouseOnElement(sibling);
        await moveMouseOnElement(child);
        await aTimeout(300);

        expect(parent.submenuOpen).to.be.true;
      });

      // The submenu's hide animation once read the show duration.
      it('should run the submenu show and hide animations for the durations set above it', async () => {
        const el = await fixture<HTMLDivElement>(html`
          <div style="padding: 50px; --cs-show-duration: 120ms; --cs-hide-duration: 60ms;">
            <cs-dropdown id="dropdown">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item id="parent">
                Parent
                <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
              </cs-dropdown-item>
            </cs-dropdown>
          </div>
        `);
        const dropdown = el.querySelector<CsDropdown>('#dropdown')!;
        const parent = el.querySelector<CsDropdownItem>('#parent')!;
        dropdown.open = true;
        await dropdown.updateComplete;
        await settleAnimations(dropdown);

        const submenu = parent.submenuElement;

        // Through `submenuOpen`, the way the dropdown opens and closes submenus.
        parent.submenuOpen = true;
        await expectAnimationDuration(submenu, '--cs-show-duration');
        await waitUntil(() => !submenu.classList.contains('show'));
        // Show and hide share one keyframes rule, so a frame has to pass between them for hide to start afresh.
        await nextFrame();

        parent.submenuOpen = false;
        await expectAnimationDuration(submenu, '--cs-hide-duration');
        await waitUntil(() => submenu.hidden);
      });

      // Each method set `submenuOpen`, whose update ran the method a second time. A second
      // close hid the popover at once, so the close never animated.
      it('should open and close once, animating the close, when the methods are called directly', async () => {
        const el = await fixture<HTMLDivElement>(html`
          <div style="padding: 50px; --cs-hide-duration: 60ms;">
            <cs-dropdown id="dropdown">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item id="parent">
                Parent
                <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
              </cs-dropdown-item>
            </cs-dropdown>
          </div>
        `);
        const dropdown = el.querySelector<CsDropdown>('#dropdown')!;
        const parent = el.querySelector<CsDropdownItem>('#parent')!;
        dropdown.open = true;
        await dropdown.updateComplete;
        await settleAnimations(dropdown);

        const submenu = parent.submenuElement;
        const showPopover = sinon.spy(submenu, 'showPopover');
        const hidePopover = sinon.spy(submenu, 'hidePopover');

        await parent.openSubmenu();
        expect(showPopover.callCount).to.equal(1);
        expect(parent.submenuOpen).to.be.true;
        await nextFrame();

        const closed = parent.closeSubmenu();
        await expectAnimationDuration(submenu, '--cs-hide-duration');
        await closed;

        expect(hidePopover.callCount).to.equal(1);
        expect(submenu.hidden).to.be.true;
        expect(parent.submenuOpen).to.be.false;
      });

      // The close hid the submenu once its animation ended even when the submenu had reopened
      // in the meantime, leaving `submenuOpen` true with nothing on screen.
      it('should keep the submenu open when it is reopened during the close animation', async () => {
        const el = await fixture<HTMLDivElement>(html`
          <div style="padding: 50px; --cs-hide-duration: 60ms;">
            <cs-dropdown id="dropdown">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item id="parent">
                Parent
                <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
              </cs-dropdown-item>
            </cs-dropdown>
          </div>
        `);
        const dropdown = el.querySelector<CsDropdown>('#dropdown')!;
        const parent = el.querySelector<CsDropdownItem>('#parent')!;
        dropdown.open = true;
        await dropdown.updateComplete;
        await settleAnimations(dropdown);

        const submenu = parent.submenuElement;
        const hidePopover = sinon.spy(submenu, 'hidePopover');

        await parent.openSubmenu();
        await nextFrame();

        const closed = parent.closeSubmenu();
        await expectAnimationDuration(submenu, '--cs-hide-duration');
        const reopened = parent.openSubmenu();
        await closed;
        await reopened;

        expect(parent.submenuOpen).to.be.true;
        expect(submenu.hidden).to.be.false;
        expect(submenu.hasAttribute('data-visible')).to.be.true;
        expect(parent.getAttribute('aria-expanded')).to.equal('true');
        expect(hidePopover.callCount).to.equal(0);
      });

      it('should open and close the submenu without motion when the user prefers reduced motion', async () => {
        const el = await fixture<HTMLDivElement>(html`
          <div style="padding: 50px; --cs-show-duration: 400ms; --cs-hide-duration: 400ms;">
            <cs-dropdown id="dropdown">
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item id="parent">
                Parent
                <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
              </cs-dropdown-item>
            </cs-dropdown>
          </div>
        `);
        const dropdown = el.querySelector<CsDropdown>('#dropdown')!;
        const parent = el.querySelector<CsDropdownItem>('#parent')!;
        const submenu = parent.submenuElement;
        await emulateMedia({ reducedMotion: 'reduce' });
        try {
          dropdown.open = true;
          await dropdown.updateComplete;
          await settleAnimations(dropdown);

          parent.submenuOpen = true;
          await expectNoMotion(submenu, 'show');
          await waitUntil(() => !submenu.classList.contains('show'));
          await nextFrame();

          parent.submenuOpen = false;
          await expectNoMotion(submenu, 'hide');
          await waitUntil(() => submenu.hidden);
        } finally {
          await emulateMedia({ reducedMotion: 'no-preference' });
        }
      });

      it('should close the submenu when the pointer moves away and stays away', async () => {
        const { parent, sibling } = await openSubmenu();

        await moveMouseOnElement(sibling);
        await aTimeout(300);

        expect(parent.submenuOpen).to.be.false;
      });
    });
  }

  describe('dismissible stack', () => {
    // Last in the file: a modal dialog uses up the page's one native `autofocus`, which a test above needs.
    for (const fixture of fixtures) {
      it(`should leave Escape to a dialog opened over a dropdown that is then moved, with "${fixture.type}" rendering`, async () => {
        const el = await fixture<HTMLDivElement>(html`
          <div>
            <cs-dropdown>
              <cs-button slot="trigger">Dropdown</cs-button>
              <cs-dropdown-item>One</cs-dropdown-item>
            </cs-dropdown>
            <section></section>
            <cs-dialog label="Over it"></cs-dialog>
          </div>
        `);
        const dropdown = el.querySelector('cs-dropdown')!;
        const dialog = el.querySelector('cs-dialog')!;
        dropdown.open = true;
        await dropdown.updateComplete;
        await settleAnimations(dropdown);
        const shown = oneEvent(dialog, 'cs-after-show');
        dialog.open = true;
        await shown;

        el.querySelector('section')!.append(dropdown);
        await dropdown.updateComplete;
        const hidden = oneEvent(dialog, 'cs-after-hide');
        await sendKeys({ press: 'Escape' });
        await hidden;

        expect(dialog.open).to.be.false;
        expect(dropdown.open).to.be.true;
      });
    }

    it('should only close the dropdown when pressing Escape on a dropdown with a popover inside', async () => {
      const el = await fixtures[0]<HTMLDivElement>(html`
        <div>
          <cs-dropdown id="test-dropdown">
            <cs-button slot="trigger">Dropdown</cs-button>
            <cs-dropdown-item>Item 1</cs-dropdown-item>
            <cs-dropdown-item id="popover-trigger">Item 2</cs-dropdown-item>
          </cs-dropdown>
          <cs-popover id="test-popover" for="popover-trigger">
            <div style="padding: 1rem;">Popover inside dropdown</div>
          </cs-popover>
        </div>
      `);

      const dropdown = el.querySelector<CsDropdown>('#test-dropdown')!;
      const popover = el.querySelector<any>('#test-popover')!;

      dropdown.open = true;
      await waitUntil(() => dropdown.open);
      await aTimeout(200);

      popover.open = true;
      await waitUntil(() => popover.open);
      await aTimeout(200);

      await sendKeys({ press: 'Escape' });
      await aTimeout(200);

      expect(popover.open).to.be.false;
      expect(dropdown.open).to.be.true;

      await sendKeys({ press: 'Escape' });
      await aTimeout(200);

      expect(dropdown.open).to.be.false;
    });
  });
});
