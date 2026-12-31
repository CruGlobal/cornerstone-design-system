import { expect, nextFrame, oneEvent, waitUntil } from '@open-wc/testing';
import { resetMouse, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement } from '../../internal/test/pointer-utilities.js';
import type CsDropdownItem from '../dropdown-item/dropdown-item.js';
import type CsDropdown from './dropdown.js';

/*
 * A key pressed while the menu is still opening has to do what it does once the menu is open. Software that types for
 * someone, such as speech input or a switch, sends the next key within a few milliseconds.
 *
 * Each case slows the show animation to 10s, so the key always lands inside it, then ends the animation by hand.
 */
const openers = ['Enter', 'Space', 'click'] as const;

const cases = [
  { key: 'ArrowDown', focus: 'banana', open: true, selected: [] },
  { key: 'ArrowUp', focus: 'damson', open: true, selected: [] },
  { key: 'Home', focus: 'apple', open: true, selected: [] },
  { key: 'End', focus: 'damson', open: true, selected: [] },
  { key: 'c', focus: 'cherry', open: true, selected: [] },
  { key: 'Enter', focus: 'trigger', open: false, selected: ['apple'] },
  { key: 'Space', focus: 'trigger', open: false, selected: ['apple'] },
  { key: 'Escape', focus: 'trigger', open: false, selected: [] },
  { key: 'Tab', focus: 'after', open: false, selected: [] },
];

function focusedId() {
  return document.activeElement?.id || document.activeElement?.localName;
}

function menuOf(dropdown: CsDropdown) {
  return dropdown.shadowRoot!.querySelector<HTMLElement>('#menu')!;
}

describe('<cs-dropdown> keys pressed while the menu is opening', () => {
  afterEach(async () => {
    await resetMouse();
  });

  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      async function startOpening(opener: (typeof openers)[number]) {
        const host = await fixture<HTMLDivElement>(html`
          <div>
            <cs-dropdown style="--cs-show-duration: 10s">
              <cs-button slot="trigger" id="trigger">Fruit</cs-button>
              <cs-dropdown-item id="apple">Apple</cs-dropdown-item>
              <cs-dropdown-item id="banana">Banana</cs-dropdown-item>
              <cs-dropdown-item id="cherry">Cherry</cs-dropdown-item>
              <cs-dropdown-item id="damson">Damson</cs-dropdown-item>
            </cs-dropdown>
            <input id="after" aria-label="After" />
          </div>
        `);
        const dropdown = host.querySelector('cs-dropdown')!;
        const trigger = host.querySelector<HTMLElement>('#trigger')!;
        await waitUntil(() => host.querySelector<CsDropdownItem>('#apple')!.active);

        if (opener === 'click') {
          await clickOnElement(trigger);
        } else {
          trigger.focus();
          await sendKeys({ press: opener });
        }

        await waitUntil(() => menuOf(dropdown).getAnimations().length > 0, 'the menu should start its show animation');
        return dropdown;
      }

      for (const opener of openers) {
        for (const { key, focus, open, selected } of cases) {
          it(`should handle ${key} as it does once open, when opened by ${opener}`, async () => {
            const dropdown = await startOpening(opener);
            const selections: string[] = [];
            dropdown.addEventListener('cs-select', (event) => selections.push(event.detail.item.id));

            expect(menuOf(dropdown).classList.contains('show'), 'the key should land mid-animation').to.be.true;
            await sendKeys({ press: key });
            // Twice: once for the animation the key left running, once for a hide that took its place.
            await settleAnimations(dropdown);
            await settleAnimations(dropdown);
            await waitUntil(() => menuOf(dropdown).getAnimations().length === 0);
            await nextFrame();

            expect(selections).to.deep.equal(selected);
            expect(dropdown.open).to.equal(open);
            expect(focusedId()).to.equal(focus);
          });
        }
      }
    });
  }

  for (const fixture of fixtures) {
    for (const press of ['Enter', 'Space']) {
      it(`should not act on an item with the ${press} an app opened the menu with, with "${fixture.type}" rendering`, async () => {
        const dropdown = await fixture<CsDropdown>(html`
          <cs-dropdown>
            <cs-button slot="trigger" id="trigger">Fruit</cs-button>
            <cs-dropdown-item id="apple">Apple</cs-dropdown-item>
            <cs-dropdown-item id="banana">Banana</cs-dropdown-item>
          </cs-dropdown>
        `);
        const trigger = dropdown.querySelector<HTMLElement>('#trigger')!;
        const selections: string[] = [];
        dropdown.addEventListener('cs-select', (event) => selections.push(event.detail.item.id));
        trigger.addEventListener('keydown', (event) => {
          event.preventDefault();
          dropdown.open = true;
        });
        await waitUntil(() => dropdown.querySelector<CsDropdownItem>('#apple')!.active);

        trigger.focus();
        const shown = oneEvent(dropdown, 'cs-after-show');
        try {
          await sendKeys({ down: press });
          await shown;

          expect(selections).to.deep.equal([]);
          expect(dropdown.open).to.be.true;
          expect(focusedId()).to.equal('apple');
        } finally {
          await sendKeys({ up: press });
        }
      });
    }
  }

  for (const fixture of fixtures) {
    it(`should start from the first enabled item with the ArrowDown an app opened the menu with, with "${fixture.type}" rendering`, async () => {
      const dropdown = await fixture<CsDropdown>(html`
        <cs-dropdown>
          <cs-button slot="trigger" id="trigger">Fruit</cs-button>
          <cs-dropdown-item id="apple" disabled>Apple</cs-dropdown-item>
          <cs-dropdown-item id="banana">Banana</cs-dropdown-item>
          <cs-dropdown-item id="cherry">Cherry</cs-dropdown-item>
        </cs-dropdown>
      `);
      const trigger = dropdown.querySelector<HTMLElement>('#trigger')!;
      trigger.addEventListener('keydown', () => {
        dropdown.open = true;
      });
      await waitUntil(() => dropdown.querySelector('#cherry')!.hasAttribute('aria-posinset'));

      trigger.focus();
      const shown = oneEvent(dropdown, 'cs-after-show');
      await sendKeys({ press: 'ArrowDown' });
      await shown;

      expect(focusedId()).to.equal('banana');
    });
  }

  for (const fixture of fixtures) {
    describe(`submenu with "${fixture.type}" rendering`, () => {
      async function startOpeningSubmenu() {
        const dropdown = await fixture<CsDropdown>(html`
          <cs-dropdown>
            <cs-button slot="trigger" id="trigger">Fruit</cs-button>
            <cs-dropdown-item id="more" style="--cs-show-duration: 10s">
              More
              <cs-dropdown-item slot="submenu" id="grape">Grape</cs-dropdown-item>
              <cs-dropdown-item slot="submenu" id="lemon">Lemon</cs-dropdown-item>
              <cs-dropdown-item slot="submenu" id="mango">Mango</cs-dropdown-item>
            </cs-dropdown-item>
            <cs-dropdown-item id="banana">Banana</cs-dropdown-item>
          </cs-dropdown>
        `);
        const more = dropdown.querySelector<CsDropdownItem>('#more')!;
        await waitUntil(() => more.active && more.hasSubmenu);
        dropdown.querySelector<HTMLElement>('#trigger')!.focus();
        await sendKeys({ press: 'Enter' });
        await waitUntil(() => focusedId() === 'more');
        await sendKeys({ press: 'ArrowRight' });
        await waitUntil(() => focusedId() === 'grape');
        expect(more.submenuElement.classList.contains('show'), 'the key should land mid-animation').to.be.true;
        return { dropdown, more };
      }

      async function settleSubmenu(more: CsDropdownItem) {
        await settleAnimations(more);
        // The submenu's own focus move is a timer set when its animation ends.
        await new Promise((resolve) => setTimeout(resolve));
        await nextFrame();
      }

      it('should not open a submenu with the ArrowRight an app opened the menu with', async () => {
        const dropdown = await fixture<CsDropdown>(html`
          <cs-dropdown>
            <cs-button slot="trigger" id="trigger">Fruit</cs-button>
            <cs-dropdown-item id="more">
              More
              <cs-dropdown-item slot="submenu" id="grape">Grape</cs-dropdown-item>
            </cs-dropdown-item>
          </cs-dropdown>
        `);
        const trigger = dropdown.querySelector<HTMLElement>('#trigger')!;
        const more = dropdown.querySelector<CsDropdownItem>('#more')!;
        trigger.addEventListener('keydown', () => {
          dropdown.open = true;
        });
        await waitUntil(() => more.active && more.hasSubmenu);

        trigger.focus();
        const shown = oneEvent(dropdown, 'cs-after-show');
        await sendKeys({ press: 'ArrowRight' });
        await shown;

        expect(more.submenuOpen).to.be.false;
        expect(focusedId()).to.equal('more');
      });

      it('should keep the item an arrow key moved to when the submenu finishes opening', async () => {
        const { dropdown, more } = await startOpeningSubmenu();
        await sendKeys({ press: 'ArrowDown' });
        expect(focusedId()).to.equal('lemon');
        await settleSubmenu(more);

        expect(focusedId()).to.equal('lemon');
        expect(
          [...dropdown.querySelectorAll('cs-dropdown-item')].filter((item) => item.active && item.slot),
        ).to.have.lengthOf(1);
        expect(dropdown.querySelector<CsDropdownItem>('#lemon')!.active).to.be.true;
      });

      it('should mark the row active that holds the focused control when the submenu finishes opening', async () => {
        const { dropdown, more } = await startOpeningSubmenu();
        const lemon = dropdown.querySelector<CsDropdownItem>('#lemon')!;
        const input = document.createElement('input');
        lemon.append(input);
        input.focus();
        await settleSubmenu(more);

        expect(document.activeElement === input).to.be.true;
        expect(lemon.active).to.be.true;
        expect(dropdown.querySelector<CsDropdownItem>('#grape')!.active).to.be.false;
      });

      it('should leave focus on the parent item when the submenu is closed before it finishes opening', async () => {
        const { more } = await startOpeningSubmenu();
        await sendKeys({ press: 'ArrowLeft' });
        await waitUntil(() => focusedId() === 'more');
        await settleSubmenu(more);

        expect(more.submenuOpen).to.be.false;
        expect(focusedId()).to.equal('more');
      });
    });
  }
});
