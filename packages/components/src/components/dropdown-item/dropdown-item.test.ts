import { expect, oneEvent, waitUntil } from '@open-wc/testing';
import { html } from 'lit';
import sinon from 'sinon';
import { axNodeInTree } from '../../internal/test/ax-node.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement, isWebkit } from '../../internal/test/pointer-utilities.js';
import type CsDropdown from '../dropdown/dropdown.js';
import type CsTooltip from '../tooltip/tooltip.js';
import type CsDropdownItem from './dropdown-item.js';

describe('<cs-dropdown-item>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          // `role="menuitem"` requires a menu ancestor. Checked inside a role-correct container rather
          // than standalone, which reports a false `aria-required-parent` — and rather than inside a real
          // `<cs-dropdown>`, which would make this an integration test of the parent's semantics instead.
          const el = await fixture(html`<div role="menu"><cs-dropdown-item>Item</cs-dropdown-item></div>`);
          await expect(el).to.be.accessible();
        });
      });

      describe('accessibility', () => {
        it('should keep the aria-describedby an app gives it while a tooltip comes and goes', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown>
                <cs-button slot="trigger">Actions</cs-button>
                <cs-dropdown-item id="delete" aria-describedby="delete-note">Delete</cs-dropdown-item>
              </cs-dropdown>
              <p id="delete-note">This cannot be undone</p>
              <cs-tooltip id="delete-tip" for="delete">Removes it for everyone</cs-tooltip>
            </div>
          `);
          const dropdown = el.querySelector<CsDropdown>('cs-dropdown')!;
          const item = el.querySelector<CsDropdownItem>('cs-dropdown-item')!;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;
          const shown = oneEvent(dropdown, 'cs-after-show');
          dropdown.open = true;
          await shown;

          /** The host owns the menu item role, so the ids sit in its own attribute, in the app's order first. */
          const expectDescribedBy = async (ids: string[], description: string) => {
            await waitUntil(() => item.getAttribute('aria-describedby') === ids.join(' '));
            // WebKit's snapshot has no ARIA description, so there the attribute alone is checked.
            if (!isWebkit) {
              expect((await axNodeInTree('#delete')).description).to.equal(description);
            }
            expect(item.getAttribute('aria-describedby')).to.equal(ids.join(' '));
          };
          // Hovering an item makes it active, and that update must leave the app's id alone.
          const hover = async () => {
            item.active = !item.active;
            await item.updateComplete;
            item.active = !item.active;
            await item.updateComplete;
          };

          await expectDescribedBy(['delete-note', 'delete-tip'], 'This cannot be undone Removes it for everyone');
          await hover();
          expect(item.getAttribute('aria-describedby')).to.equal('delete-note delete-tip');

          tooltip.remove();
          await expectDescribedBy(['delete-note'], 'This cannot be undone');
          await hover();
          expect(item.getAttribute('aria-describedby')).to.equal('delete-note');
          await expectDescribedBy(['delete-note'], 'This cannot be undone');
          // The dropdown's own states still reach the item.
          expect(item.getAttribute('aria-posinset')).to.equal('1');
          expect(item.getAttribute('aria-setsize')).to.equal('1');
        });

        it('should have role="menuitem" by default', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.getAttribute('role')).to.equal('menuitem');
        });

        it('should have role="menuitemcheckbox" when type is checkbox', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item type="checkbox">Item</cs-dropdown-item>`);
          expect(el.getAttribute('role')).to.equal('menuitemcheckbox');
        });

        it('should not have aria-checked when type is normal', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.hasAttribute('aria-checked')).to.be.false;
        });

        it('should have aria-checked="false" when type is checkbox and not checked', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item type="checkbox">Item</cs-dropdown-item>`);
          expect(el.getAttribute('aria-checked')).to.equal('false');
        });

        it('should have aria-checked="true" when type is checkbox and checked', async () => {
          const el = await fixture<CsDropdownItem>(
            html`<cs-dropdown-item type="checkbox" checked>Item</cs-dropdown-item>`,
          );
          expect(el.getAttribute('aria-checked')).to.equal('true');
        });

        it('should remove aria-checked when type changes from checkbox to normal', async () => {
          const el = await fixture<CsDropdownItem>(
            html`<cs-dropdown-item type="checkbox" checked>Item</cs-dropdown-item>`,
          );
          expect(el.getAttribute('aria-checked')).to.equal('true');

          el.type = 'normal';
          await el.updateComplete;
          expect(el.hasAttribute('aria-checked')).to.be.false;
          expect(el.getAttribute('role')).to.equal('menuitem');
        });

        it('should set aria-disabled when disabled', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item disabled>Item</cs-dropdown-item>`);
          expect(el.getAttribute('aria-disabled')).to.equal('true');
        });

        it('should set aria-disabled to false when not disabled', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.getAttribute('aria-disabled')).to.equal('false');
        });

        it('should set tabindex to -1 by default', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.getAttribute('tabindex')).to.equal('-1');
        });

        it('should set tabindex to 0 when active', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          el.active = true;
          await el.updateComplete;
          expect(el.getAttribute('tabindex')).to.equal('0');
        });
      });

      describe('properties', () => {
        it('should have correct default property values', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.active).to.equal(false);
          expect(el.variant).to.equal('neutral');
          expect(el.type).to.equal('normal');
          expect(el.checked).to.equal(false);
          expect(el.disabled).to.equal(false);
          expect(el.submenuOpen).to.equal(false);
        });

        it('should reflect the variant property to an attribute', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item variant="danger">Item</cs-dropdown-item>`);
          expect(el.getAttribute('variant')).to.equal('danger');
        });

        it('should reflect the type property to an attribute', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item type="checkbox">Item</cs-dropdown-item>`);
          expect(el.getAttribute('type')).to.equal('checkbox');
        });

        it('should reflect the disabled property to an attribute', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item disabled>Item</cs-dropdown-item>`);
          expect(el.hasAttribute('disabled')).to.equal(true);
        });

        it('should render a checkmark when type is checkbox', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item type="checkbox">Item</cs-dropdown-item>`);
          const checkmark = el.shadowRoot!.querySelector('[part~="checkmark"]');
          expect(checkmark).to.exist;
        });

        it('should not render a checkmark when type is normal', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          const checkmark = el.shadowRoot!.querySelector('[part~="checkmark"]');
          expect(checkmark).to.not.exist;
        });
      });

      describe('events', () => {
        it('should not fire click event when disabled', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item disabled>Item</cs-dropdown-item>`);
          const clickHandler = sinon.spy();
          el.addEventListener('click', clickHandler);
          await clickOnElement(el);
          expect(clickHandler).not.to.have.been.called;
        });

        it('should not fire click event when disabled and .click() is called', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item disabled>Item</cs-dropdown-item>`);
          const clickHandler = sinon.spy();
          el.addEventListener('click', clickHandler);
          el.click();
          expect(clickHandler).not.to.have.been.called;
        });

        it('should fire click event when not disabled', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          const clickHandler = sinon.spy();
          el.addEventListener('click', clickHandler);
          await clickOnElement(el);
          expect(clickHandler).to.have.been.calledOnce;
        });
      });

      describe('slots', () => {
        it('should render slotted content in the default slot', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>My Item</cs-dropdown-item>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot:not([name])')!;
          const assignedNodes = slot.assignedNodes({ flatten: true });
          const textContent = assignedNodes.map((n) => n.textContent).join('');
          expect(textContent).to.include('My Item');
        });

        it('should accept content in the icon slot', async () => {
          const el = await fixture<CsDropdownItem>(html`
            <cs-dropdown-item>
              <cs-icon slot="icon" name="settings"></cs-icon>
              Settings
            </cs-dropdown-item>
          `);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="icon"]')!;
          const assignedNodes = slot.assignedNodes({ flatten: true });
          expect(assignedNodes.length).to.equal(1);
        });

        for (const [size, pixels] of [
          ['3rem', 48],
          ['1.5rem', 24],
        ] as const) {
          it(`should draw a ${size} avatar in the icon slot at that size, with text at the icon size`, async () => {
            const el = await fixture<CsDropdownItem>(html`
              <cs-dropdown-item style="--cs-avatar-size: ${size}">
                <cs-avatar slot="icon" initials="AB" label="Avatar"></cs-avatar>
                <cs-icon slot="icon" name="settings"></cs-icon>
                Profile
              </cs-dropdown-item>
            `);
            const avatar = el.querySelector('cs-avatar')!;
            const box = avatar.getBoundingClientRect();
            const initials = avatar.shadowRoot!.querySelector('[part~="initials"]')!;
            expect(box.width).to.be.closeTo(pixels, 0.5);
            expect(box.height).to.be.closeTo(pixels, 0.5);
            expect(getComputedStyle(initials).fontSize).to.equal(
              getComputedStyle(el.querySelector('cs-icon')!).fontSize,
            );
          });
        }

        it('should render a submenu, and say it has one, for content in the submenu slot', async () => {
          const el = await fixture<CsDropdownItem>(html`
            <cs-dropdown-item>
              Parent
              <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
            </cs-dropdown-item>
          `);
          await el.updateComplete;

          expect(el.hasSubmenu).to.be.true;
          expect(el.shadowRoot!.querySelectorAll('[part="submenu"]').length).to.equal(1);
          expect(el.shadowRoot!.querySelectorAll('[part="submenu-icon"]').length).to.equal(1);
          expect(el.getAttribute('aria-haspopup')).to.equal('menu');
          expect(el.getAttribute('aria-expanded')).to.equal('false');
          expect(el.matches(':state(has-submenu)')).to.be.true;
        });

        it('should open its submenu once for each hover after it is moved', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown-item>
                Parent
                <cs-dropdown-item slot="submenu">Child</cs-dropdown-item>
              </cs-dropdown-item>
              <section></section>
            </div>
          `);
          const item = el.querySelector('cs-dropdown-item')!;
          await item.updateComplete;
          const hovers = sinon.spy();
          el.querySelector('section')!.append(item);
          item.addEventListener('submenu-opening', hovers);
          item.dispatchEvent(new MouseEvent('mouseenter'));

          expect(hovers.callCount).to.equal(1);
        });

        it('should accept content in the details slot', async () => {
          const el = await fixture<CsDropdownItem>(html`
            <cs-dropdown-item>
              Item
              <span slot="details">Ctrl+S</span>
            </cs-dropdown-item>
          `);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="details"]')!;
          const assignedNodes = slot.assignedNodes({ flatten: true });
          expect(assignedNodes.length).to.equal(1);
        });
      });

      describe('CSS parts and states', () => {
        it('should have an icon part', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.shadowRoot!.querySelector('[part~="icon"]')).to.exist;
        });

        it('should have a label part', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.shadowRoot!.querySelector('[part~="label"]')).to.exist;
        });

        it('should have a details part', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.shadowRoot!.querySelector('[part~="details"]')).to.exist;
        });

        it('should have a checkmark part when type is checkbox', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item type="checkbox">Item</cs-dropdown-item>`);
          expect(el.shadowRoot!.querySelector('[part~="checkmark"]')).to.exist;
        });

        it('should expose the active custom state', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.matches(':state(active)')).to.be.false;

          el.active = true;
          await el.updateComplete;
          expect(el.matches(':state(active)')).to.be.true;
        });

        it('should expose the checked custom state', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item type="checkbox">Item</cs-dropdown-item>`);
          expect(el.matches(':state(checked)')).to.be.false;

          el.checked = true;
          await el.updateComplete;
          expect(el.matches(':state(checked)')).to.be.true;
        });

        it('should expose the disabled custom state', async () => {
          const el = await fixture<CsDropdownItem>(html`<cs-dropdown-item>Item</cs-dropdown-item>`);
          expect(el.matches(':state(disabled)')).to.be.false;

          el.disabled = true;
          await el.updateComplete;
          expect(el.matches(':state(disabled)')).to.be.true;
        });
      });
    });
  }
});
