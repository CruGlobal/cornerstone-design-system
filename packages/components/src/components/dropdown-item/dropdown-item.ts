import type { PropertyValues } from 'lit';
import { html } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { animateWithClass } from '../../internal/animate.js';
import { type AriaContract, AriaContractController, type AriaState } from '../../internal/aria-contract.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { HasSlotController } from '../../internal/slot.js';
import '../icon/icon.js';
import styles from './dropdown-item.styles.js';

/**
 * @summary Dropdown items represent selectable entries within a dropdown menu, including standard actions, checkable
 *  items, and submenu triggers.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/dropdown-item
 * @status stable
 * @since 0.1
 *
 * @dependency cs-icon
 *
 * @event blur - Emitted when the dropdown item loses focus.
 * @event focus - Emitted when the dropdown item gains focus.
 *
 * @slot - The dropdown item's label.
 * @slot icon - An optional icon to display before the label.
 * @slot details - Additional content or details to display after the label.
 * @slot submenu - Submenu items, typically `<cs-dropdown-item>` elements, to create a nested menu.
 *
 * @csspart checkmark - The checkmark icon (a `<cs-icon>` element) when the item is a checkbox.
 * @csspart checkmark__svg - The checkmark icon's `svg` part.
 * @csspart icon - The container for the icon slot.
 * @csspart label - The container for the label slot.
 * @csspart details - The container for the details slot.
 * @csspart submenu-icon - The submenu indicator icon (a `<cs-icon>` element).
 * @csspart submenu-icon__svg - The submenu icon's `svg` part.
 * @csspart submenu - The submenu container.
 *
 * @cssstate active - Applied when the item is the one the keyboard or pointer is on.
 * @cssstate checked - Applied when a checkbox item is checked.
 * @cssstate disabled - Applied when the item is disabled.
 * @cssstate has-submenu - Applied when the item has a submenu.
 * @cssstate submenu-open - Applied when the item's submenu is open.
 *
 * @cssproperty [--cs-show-duration=var(--cs-transition-fast)] - The duration of the submenu's show animation.
 * @cssproperty [--cs-hide-duration=var(--cs-transition-fast)] - The duration of the submenu's hide animation.
 */
@customElement('cs-dropdown-item')
export default class CsDropdownItem extends CornerstoneElement implements Pick<AriaContract, 'setAriaState'> {
  static css = styles;

  private readonly hasSlotController = new HasSlotController(this, '[default]', 'start', 'end');
  // The host owns the menu item role today, so ARIA relationships land on it like on any element, and a tooltip takes
  // the plain `aria-describedby` path. Only the states its dropdown sets go through the contract, so a link item (#179)
  // can move them to an inner `<a>`.
  private readonly ariaContract = new AriaContractController(this, () => this);

  // The submenu's show or hide in progress, so `openSubmenu()` and `closeSubmenu()` can resolve once it settles.
  private submenuTransition: Promise<void> = Promise.resolve();

  @query('#submenu') submenuElement: HTMLDivElement;

  /** @internal The controller will set this property to true when the item is active. */
  @property({ type: Boolean }) active = false;

  /** The type of menu item to render. */
  @property({ reflect: true }) variant: 'danger' | 'neutral' = 'neutral';

  /**
   * @internal The dropdown item's size.
   */
  @property({ reflect: true }) size: 'xs' | 's' | 'm' | 'l' | 'xl' = 'm';

  /**
   * @internal The controller will set this property to true when at least one checkbox exists in the dropdown. This
   * allows non-checkbox items to draw additional space to align properly with checkbox items.
   */
  @property({ attribute: 'checkbox-adjacent', type: Boolean, reflect: true }) checkboxAdjacent = false;

  /**
   * @internal The controller will set this property to true when at least one item with a submenu exists in the
   * dropdown. This allows non-submenu items to draw additional space to align properly with items that have submenus.
   */
  @property({ attribute: 'submenu-adjacent', type: Boolean, reflect: true }) submenuAdjacent = false;

  /**
   * An optional value for the menu item. This is useful for determining which item was selected when listening to the
   * dropdown's `cs-select` event.
   */
  @property() value: string;

  /** Set to `checkbox` to make the item a checkbox. */
  @property({ reflect: true }) type: 'normal' | 'checkbox' = 'normal';

  /** Set to true to check the dropdown item. Only valid when `type` is `checkbox`. */
  @property({ type: Boolean }) checked = false;

  /** Disables the dropdown item. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Whether the submenu is currently open. */
  @property({ type: Boolean, reflect: true }) submenuOpen = false;

  /** @internal Store whether this item has a submenu */
  @state() hasSubmenu = false;

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener?.('click', this.handleHostClick);
    this.addEventListener?.('mouseenter', this.handleMouseEnter.bind(this));
    this.shadowRoot?.addEventListener?.('click', this.handleClick, { capture: true });
    this.shadowRoot?.addEventListener?.('slotchange', this.handleSlotChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.closeSubmenu();
    this.removeEventListener?.('click', this.handleHostClick);
    this.removeEventListener?.('mouseenter', this.handleMouseEnter);
    this.shadowRoot?.removeEventListener?.('click', this.handleClick, { capture: true });
    this.shadowRoot?.removeEventListener?.('slotchange', this.handleSlotChange);
  }

  firstUpdated(changedProperties: PropertyValues<typeof this>) {
    super.firstUpdated(changedProperties);
    this.setAttribute('tabindex', '-1');
    this.hasSubmenu = this.hasSlotController.test('submenu');
    this.updateHasSubmenuState();
  }

  updated(changedProperties: PropertyValues<this>) {
    if (changedProperties.has('active')) {
      this.setAttribute('tabindex', this.active ? '0' : '-1');
      this.customStates.set('active', this.active);
    }

    if (changedProperties.has('checked')) {
      if (this.type === 'checkbox') {
        this.setAttribute('aria-checked', this.checked ? 'true' : 'false');
      } else {
        this.removeAttribute('aria-checked');
      }
      this.customStates.set('checked', this.checked);
    }

    if (changedProperties.has('disabled')) {
      this.setAttribute('aria-disabled', this.disabled ? 'true' : 'false');
      this.customStates.set('disabled', this.disabled);
    }

    if (changedProperties.has('type')) {
      if (this.type === 'checkbox') {
        this.setAttribute('role', 'menuitemcheckbox');
        this.setAttribute('aria-checked', this.checked ? 'true' : 'false');
      } else {
        this.setAttribute('role', 'menuitem');
        this.removeAttribute('aria-checked');
      }
    }

    // The property alone runs the transition, so it runs once whichever way it changed; the methods only set it.
    if (changedProperties.has('submenuOpen')) {
      this.customStates.set('submenu-open', this.submenuOpen);
      this.submenuTransition = this.submenuOpen ? this.showSubmenu() : this.hideSubmenu();
    }
  }

  private handleSlotChange = () => {
    // Server-rendered slots fire before hydration, whose first render has to match the server's, with no submenu.
    // `firstUpdated()` looks again.
    if (!this.hasUpdated) {
      return;
    }

    this.hasSubmenu = this.hasSlotController.test('submenu');
    this.updateHasSubmenuState();

    if (this.hasSubmenu) {
      this.setAttribute('aria-haspopup', 'menu');
      this.setAttribute('aria-expanded', this.submenuOpen ? 'true' : 'false');
    } else {
      this.removeAttribute('aria-haspopup');
      this.removeAttribute('aria-expanded');
    }
  };

  /** Update the has-submenu custom state */
  private updateHasSubmenuState() {
    this.customStates.set('has-submenu', this.hasSubmenu);
  }

  /** @internal Part of `AriaContract`, for other Cornerstone components. */
  setAriaState(state: AriaState, value: string | null) {
    this.ariaContract.setState(state, value);
  }

  /** Opens the submenu, resolving once it has shown. */
  async openSubmenu() {
    if (!this.hasSubmenu || !this.submenuElement || !this.isConnected) {
      return;
    }

    this.submenuOpen = true;
    await this.updateComplete;
    await this.submenuTransition;
  }

  /** Closes the submenu, resolving once it has hidden. */
  async closeSubmenu() {
    this.submenuOpen = false;
    await this.updateComplete;
    await this.submenuTransition;
  }

  private async showSubmenu() {
    const submenu = this.submenuElement;
    if (!this.hasSubmenu || !submenu || !this.isConnected) {
      return;
    }

    // Notify parent dropdown to handle positioning
    this.notifyParentOfOpening();

    // Use Popover API to show the submenu
    submenu.showPopover?.();
    submenu.hidden = false;
    submenu.setAttribute('data-visible', '');
    this.setAttribute('aria-expanded', 'true');

    // Animate the submenu
    await animateWithClass(submenu, 'show');

    // Set focus to the first submenu item, unless the submenu closed during the animation or focus is already inside it
    setTimeout(() => {
      if (!this.submenuOpen) {
        return;
      }

      const items = this.getSubmenuItems();
      const hasFocus = [...this.children].some((el) => el.slot === 'submenu' && el.matches(':focus-within'));
      items.forEach((item, index) => (item.active = hasFocus ? item.matches(':focus-within') : index === 0));
      if (!hasFocus) {
        items[0]?.focus({ preventScroll: true });
      }
    }, 0);
  }

  /** Notifies the parent dropdown that this item is opening its submenu */
  private notifyParentOfOpening() {
    // First notify the parent that we're about to open
    const event = new CustomEvent('submenu-opening', {
      bubbles: true,
      composed: true,
      detail: { item: this },
    });
    this.dispatchEvent(event);

    // Find sibling items that have open submenus and close them
    const parent = this.parentElement;
    if (parent) {
      const siblings = [...parent.children].filter(
        (el) =>
          el !== this &&
          el.localName === 'cs-dropdown-item' &&
          el.getAttribute('slot') === this.getAttribute('slot') &&
          (el as CsDropdownItem).submenuOpen,
      ) as CsDropdownItem[];

      // Close each sibling submenu with animation
      siblings.forEach((sibling) => {
        sibling.submenuOpen = false;
      });
    }
  }

  private async hideSubmenu() {
    const submenu = this.submenuElement;
    if (!this.hasSubmenu || !submenu) {
      return;
    }

    this.setAttribute('aria-expanded', 'false');

    if (!submenu.hidden) {
      await animateWithClass(submenu, 'hide');

      // Reopened during the hide animation: the show owns the final state.
      if (this.submenuOpen) {
        return;
      }

      if (submenu.isConnected) {
        submenu.hidden = true;
        submenu.removeAttribute('data-visible');
        submenu.hidePopover?.();
      }
    }
  }

  /** Gets all dropdown items in the submenu. */
  private getSubmenuItems(): CsDropdownItem[] {
    // Only get direct children with slot="submenu", not nested ones
    return [...this.children].filter(
      (el) =>
        el.localName === 'cs-dropdown-item' && el.getAttribute('slot') === 'submenu' && !el.hasAttribute('disabled'),
    ) as CsDropdownItem[];
  }

  /** Prevents click events from firing on the host when the item is disabled (e.g. programmatic .click() calls). */
  private handleHostClick = (event: MouseEvent) => {
    if (this.disabled) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };

  /** Prevents click events from firing when the item is disabled. */
  private handleClick = (event: MouseEvent) => {
    if (this.disabled) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };

  /** Handles mouse enter to open the submenu */
  private handleMouseEnter() {
    if (this.hasSubmenu && !this.disabled) {
      this.notifyParentOfOpening();
      this.submenuOpen = true;
    }
  }

  render() {
    return html`
      ${
        this.type === 'checkbox'
          ? html`
              <cs-icon
                id="check"
                part="checkmark"
                exportparts="svg:checkmark__svg"
                library="system"
                name="check"
              ></cs-icon>
            `
          : ''
      }

      <span id="icon" part="icon">
        <slot name="icon"></slot>
      </span>

      <span id="label" part="label">
        <slot></slot>
      </span>

      <span id="details" part="details">
        <slot name="details"></slot>
      </span>

      ${
        this.hasSubmenu
          ? html`
              <cs-icon
                id="submenu-indicator"
                part="submenu-icon"
                exportparts="svg:submenu-icon__svg"
                library="system"
                name="keyboard_arrow_right"
              ></cs-icon>
            `
          : ''
      }
      ${
        this.hasSubmenu
          ? html`
              <div
                id="submenu"
                part="submenu"
                popover="manual"
                role="menu"
                tabindex="-1"
                aria-orientation="vertical"
                hidden
              >
                <slot name="submenu"></slot>
              </div>
            `
          : ''
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-dropdown-item': CsDropdownItem;
  }
}
