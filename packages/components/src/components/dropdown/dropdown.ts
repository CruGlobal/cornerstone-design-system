// dropdown.ts
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import type { PropertyValues } from 'lit';
import { html } from 'lit';
import { property, query } from 'lit/decorators.js';
import { CsAfterHideEvent } from '../../events/after-hide.js';
import { CsAfterShowEvent } from '../../events/after-show.js';
import { CsHideEvent } from '../../events/hide.js';
import { CsSelectEvent } from '../../events/select.js';
import { CsShowEvent } from '../../events/show.js';
import { activeElements, getDeepestActiveElement } from '../../internal/active-elements.js';
import { animateWithClass } from '../../internal/animate.js';
import { type AriaContract, ariaContractOf } from '../../internal/aria-contract.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { describeElement } from '../../internal/describe-element.js';
import { isTopDismissible, registerDismissible, unregisterDismissible } from '../../internal/dismissible-stack.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { uniqueId } from '../../internal/math.js';
import sizeStyles from '../../styles/component/size.styles.js';
import { LocalizeController } from '../../utilities/localize.js';
import type CsButton from '../button/button.js';
import '../dropdown-item/dropdown-item.js';
import type CsDropdownItem from '../dropdown-item/dropdown-item.js';
import '../popup/popup.js';
import type CsPopup from '../popup/popup.js';
import styles from './dropdown.styles.js';

const openDropdowns = new Set<CsDropdown>();

/**
 * @summary Dropdowns display a list of options triggered by a button. They support keyboard
 *  navigation, submenus, and checkable items for building menus and context actions.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/dropdown
 * @status stable
 * @since 0.1
 *
 * @dependency cs-dropdown-item
 * @dependency cs-popup
 *
 * @event cs-show - Emitted when the dropdown is about to show. Cancelable.
 * @event cs-after-show - Emitted after the dropdown has been shown. Not emitted when the dropdown closes before it
 *   finishes opening.
 * @event cs-hide - Emitted when the dropdown is about to hide. Cancelable.
 * @event cs-after-hide - Emitted after the dropdown has been hidden.
 * @event cs-select - Emitted when an item in the dropdown is selected. Cancelable: a cancel keeps the dropdown open. A
 *   checkbox item has already toggled by then.
 *
 * @slot - The dropdown's items, typically `<cs-dropdown-item>` elements.
 * @slot trigger - The element that triggers the dropdown: a `<cs-button>` or `<button>`. Anything else logs a console
 *  warning and gets no popup ARIA.
 *
 * @csspart menu - The dropdown menu container.
 *
 * @cssstate open - Applied when the dropdown is open.
 *
 * @cssproperty [--cs-show-duration=var(--cs-transition-fast)] - The duration of the show animation, for the menu and its
 *  submenus.
 * @cssproperty [--cs-hide-duration=var(--cs-transition-fast)] - The duration of the hide animation.
 */
@customElement('cs-dropdown')
@warnsOnHostAria('This component has no way to set that name yet, so open an issue if you need it.')
export default class CsDropdown extends CornerstoneElement {
  static css = [sizeStyles, styles];

  private submenuCleanups: Map<CsDropdownItem, ReturnType<typeof autoUpdate>> = new Map();
  private readonly localize = new LocalizeController(this);
  private userTypedQuery = '';
  private userTypedTimeout: ReturnType<typeof setTimeout>;
  private openSubmenuStack: CsDropdownItem[] = [];
  // The trigger that took the popup states through its ARIA contract. The contract keeps them, so they are cleared
  // when it leaves the slot or the dropdown leaves the page.
  private contractTrigger: AriaContract | null = null;
  private openedByTrigger = false;
  // Set when it leaves the page open, so that it takes its document listeners up again if it comes back.
  private leftWhileOpen = false;
  private readonly warnedTriggers = new WeakSet<Element>();

  @query('slot:not([name])') defaultSlot: HTMLSlotElement;
  @query('#menu') private menu: HTMLDivElement;
  @query('cs-popup') private popup: CsPopup;

  /** Opens or closes the dropdown. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** The dropdown's size. */
  @property({ reflect: true }) size: 'xs' | 's' | 'm' | 'l' | 'xl' = 'm';

  /**
   * The placement of the dropdown menu in reference to the trigger. The menu will shift to a more optimal location if
   * the preferred placement doesn't have enough room.
   */
  @property({ reflect: true }) placement:
    | 'top'
    | 'top-start'
    | 'top-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'right'
    | 'right-start'
    | 'right-end'
    | 'left'
    | 'left-start'
    | 'left-end' = 'bottom-start';

  /** The distance of the dropdown menu from its trigger. */
  @property({ type: Number }) distance = 0;

  /** The offset of the dropdown menu along its trigger. */
  @property({ type: Number }) skidding = 0;

  connectedCallback() {
    super.connectedCallback();

    // Moved in the DOM: give the trigger back the states disconnecting took away. No slot changes on a move.
    if (this.hasUpdated) {
      void this.syncAriaAttributes();
    }

    // Put back while still open.
    if (this.leftWhileOpen && this.open) {
      this.addOpenListeners();
    }
    this.leftWhileOpen = false;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.releaseContractTrigger();
    clearInterval(this.userTypedTimeout);
    this.userTypedQuery = '';
    this.closeAllSubmenus();

    // Clean up all submenu positioning
    this.submenuCleanups.forEach((cleanup) => cleanup());
    this.submenuCleanups.clear();

    // A move connects again before this runs, so a moved dropdown keeps its listeners and its place in the Escape order.
    queueMicrotask(() => {
      if (!this.isConnected && openDropdowns.has(this)) {
        this.removeOpenListeners();
        this.leftWhileOpen = true;
      }
    });
  }

  firstUpdated(changedProperties: PropertyValues<typeof this>) {
    super.firstUpdated(changedProperties);
    this.syncAriaAttributes();
  }

  async updated(changedProperties: PropertyValues<typeof this>) {
    if (changedProperties.has('open')) {
      const previousOpen = changedProperties.get('open');
      // check if the previous value is the same
      // (if they are, do not trigger menu showing / hiding)
      if (previousOpen === this.open) {
        return;
      }
      // check if we are changing from undefined to false
      // (if we are, we can skip menu hiding)
      if (previousOpen === undefined && this.open === false) {
        return;
      }

      this.customStates.set('open', this.open);

      if (this.open) {
        await this.showMenu();
      } else {
        await this.hideMenu();
      }
    }

    if (changedProperties.has('size')) {
      this.syncItemSizes();
    }
  }

  /** Gets all dropdown items slotted in the menu. */
  private getItems(includeDisabled = false): CsDropdownItem[] {
    const items = (this.defaultSlot?.assignedElements({ flatten: true }) ?? []).filter(
      (el) => el.localName === 'cs-dropdown-item',
    ) as CsDropdownItem[];

    return includeDisabled ? items : items.filter((item) => !item.disabled);
  }

  /** Gets all dropdown items in a specific submenu. */
  private getSubmenuItems(parentItem: CsDropdownItem, includeDisabled = false): CsDropdownItem[] {
    // Find the submenu slot within the parent item
    const submenuSlot =
      parentItem.shadowRoot?.querySelector<HTMLSlotElement>('slot[name="submenu"]') ||
      parentItem.querySelector<HTMLSlotElement>('slot[name="submenu"]');
    if (!submenuSlot) {
      return [];
    }

    // Get the items from the submenu slot
    const items = submenuSlot
      .assignedElements({ flatten: true })
      .filter((el) => el.localName === 'cs-dropdown-item') as CsDropdownItem[];

    return includeDisabled ? items : items.filter((item) => !item.disabled);
  }

  /** Syncs item sizes with the dropdown's size property. */
  private syncItemSizes() {
    const items = (this.defaultSlot?.assignedElements({ flatten: true }) ?? []).filter(
      (el) => el.localName === 'cs-dropdown-item',
    ) as CsDropdownItem[];
    items.forEach((item) => (item.size = this.size));
  }

  /** Handles the submenu navigation stack */
  private addToSubmenuStack(item: CsDropdownItem) {
    const index = this.openSubmenuStack.indexOf(item);
    if (index !== -1) {
      this.openSubmenuStack = this.openSubmenuStack.slice(0, index + 1);
    } else {
      this.openSubmenuStack.push(item);
    }
  }

  /** Removes the last item from the submenu stack */
  private removeFromSubmenuStack() {
    return this.openSubmenuStack.pop();
  }

  /** Gets the current active submenu item */
  private getCurrentSubmenuItem(): CsDropdownItem | undefined {
    return this.openSubmenuStack.length > 0 ? this.openSubmenuStack[this.openSubmenuStack.length - 1] : undefined;
  }

  /** Closes all submenus in the dropdown. */
  private closeAllSubmenus() {
    const items = this.getItems(true);
    items.forEach((item) => {
      item.submenuOpen = false;
    });
    this.openSubmenuStack = [];
  }

  /** Closes sibling submenus at the same level as the specified item. */
  private closeSiblingSubmenus(item: CsDropdownItem) {
    const parentDropdownItem = item.closest<CsDropdownItem>('cs-dropdown-item:not([slot="submenu"])');
    let siblingItems: CsDropdownItem[];

    if (parentDropdownItem) {
      siblingItems = this.getSubmenuItems(parentDropdownItem, true);
    } else {
      siblingItems = this.getItems(true);
    }

    siblingItems.forEach((siblingItem) => {
      if (siblingItem !== item && siblingItem.submenuOpen) {
        siblingItem.submenuOpen = false;
      }
    });

    if (!this.openSubmenuStack.includes(item)) {
      this.openSubmenuStack.push(item);
    }
  }

  /**
   * Get the slotted trigger button, a <cs-button> or <button> element. Only a child can fill the slot, so a nested
   * dropdown's trigger is never taken for this one's.
   */
  private getTrigger(): HTMLButtonElement | CsButton | null {
    return this.querySelector<CsButton | HTMLButtonElement>(':scope > [slot="trigger"]');
  }

  /** Closes any other open dropdown and starts listening on the document for what closes this one. */
  private addOpenListeners() {
    openDropdowns.forEach((dropdown) => {
      // One removed a moment ago can still be in the list, and is to be left alone.
      if (dropdown.isConnected) {
        dropdown.open = false;
      }
    });
    openDropdowns.add(this);
    registerDismissible(this);
    document.addEventListener('keydown', this.handleDocumentKeyDown);
    document.addEventListener('pointerdown', this.handleDocumentPointerDown);
    document.addEventListener('mousemove', this.handleGlobalMouseMove);
  }

  private removeOpenListeners() {
    openDropdowns.delete(this);
    unregisterDismissible(this);
    document.removeEventListener('keydown', this.handleDocumentKeyDown);
    document.removeEventListener('pointerdown', this.handleDocumentPointerDown);
    document.removeEventListener('mousemove', this.handleGlobalMouseMove);
  }

  /** Shows the dropdown menu. This should only be called from within updated(). */
  private async showMenu() {
    const anchor = this.getTrigger();
    if (!anchor || !this.popup || !this.menu) {
      return;
    }

    const { openedByTrigger } = this;
    this.openedByTrigger = false;

    // Already open, as after a cancelled cs-hide: nothing to do. Mid-hide the popup is still active but the hide has
    // already dropped this entry, along with the document listeners and the dismissible entry, so a reopen must put
    // them all back.
    if (openDropdowns.has(this)) {
      return;
    }

    const focused = getDeepestActiveElement();
    const showEvent = new CsShowEvent();
    this.dispatchEvent(showEvent);
    if (showEvent.defaultPrevented) {
      this.open = false;
      return;
    }

    this.popup.active = true; // Use cs-popup's active property instead of showPopover
    this.open = true;
    // Removed before it opened, or by a `cs-show` listener: `connectedCallback()` adds them if it comes back.
    if (this.isConnected) {
      this.addOpenListeners();
    } else {
      this.leftWhileOpen = true;
    }
    this.syncAriaAttributes();

    // In case its still trying to hide, remove the class to cancel the hide animation.
    this.menu.classList.remove('hide');
    const animation = animateWithClass(this.menu, 'show'); // Animate the menu div
    // Focus moves as soon as the popup renders, before the browser can deliver another key. A key that still reached the
    // trigger would click it again and close the menu.
    await this.popup.updateComplete;
    if (!this.open || !this.isConnected) {
      return;
    }
    // With nothing focused, the browser applies `autofocus` on the next frame, unless something takes focus first. After
    // a click on the trigger, only `autofocus` in the menu counts: in Safari a click focuses no button, and waiting for a
    // field elsewhere would lose an early key.
    const awaitsAutofocus =
      focused === document.body &&
      [this, ...(openedByTrigger ? [] : this.getRoots())].some((root) => root.querySelector('[autofocus]') !== null);
    const placed = awaitsAutofocus ? null : this.focusInitialItem(focused);

    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    if (!this.open || !this.isConnected) {
      // Closed within that frame by something that left focus alone: give it back before the menu hides.
      if (placed && [...this.children].some((el) => el.slot !== 'trigger' && el.matches(':focus-within'))) {
        (focused as HTMLElement).focus({ preventScroll: true });
      }
      return;
    }
    // Check again after that frame: an app that fills the menu on cs-show can put another item first or replace them all,
    // and a popup whose anchor was just slotted is only usable now.
    this.focusInitialItem(focused, placed);

    await animation;
    if (!this.open || !this.isConnected) {
      return;
    }
    this.dispatchEvent(new CsAfterShowEvent());
  }

  /** Whether `element` is in a submenu that is closed, or closing and about to hide what it holds. */
  private isInClosedSubmenu(element: Element) {
    for (let item = element.closest('cs-dropdown-item > [slot="submenu"]'); item;) {
      const parent = item.parentElement as CsDropdownItem | null;
      if (!parent?.submenuOpen) {
        return true;
      }
      item = parent.closest('cs-dropdown-item > [slot="submenu"]');
    }
    return false;
  }

  /** The root this dropdown is in, and every root above it. */
  private getRoots() {
    const roots = [this.getRootNode() as Document | ShadowRoot];
    for (let root = roots[0]; root instanceof ShadowRoot;) {
      root = root.host.getRootNode() as Document | ShadowRoot;
      roots.push(root);
    }
    return roots;
  }

  /**
   * Moves focus to the first item of the open menu from `focused`, the element that had it when the menu opened. Focus
   * anywhere else was put there by the user or the app, and stays. The item an earlier call placed focus on doesn't
   * count, nor does the body, which is where focus goes when that item is removed. Returns the item it focused, or null.
   */
  private focusInitialItem(focused: Element | undefined, placed: CsDropdownItem | null = null) {
    const submenu = this.getCurrentSubmenuItem();
    const items = submenu ? this.getSubmenuItems(submenu) : this.getItems();
    const content = this.defaultSlot.assignedElements({ flatten: true });
    const activeEls = [...activeElements()];
    const focusedContent = activeEls.find(
      (element) =>
        element instanceof HTMLElement &&
        element !== placed &&
        !this.isInClosedSubmenu(element) &&
        element.closest('cs-dropdown') === this &&
        !element.matches(':disabled, [disabled]') &&
        content.some((root) => root.contains(element)),
    );
    const origins = placed ? [focused, placed, document.body] : [focused];
    const movesFocus = !focusedContent && origins.includes(activeEls.at(-1));

    // A focused control inside a row keeps that row active. With focus outside the menu, no row stays active from the
    // last time it was open.
    const activeItem = movesFocus ? items[0] : items.find((item) => focusedContent && item.contains(focusedContent));
    items.forEach((item) => (item.active = item === activeItem));
    if (!movesFocus) {
      return null;
    }

    activeItem?.focus({ preventScroll: true });
    return activeItem ?? null;
  }

  /** Hides the dropdown menu. This should only be called from within updated(). */
  private async hideMenu() {
    if (!this.popup || !this.menu) {
      return;
    }

    const hideEvent = new CsHideEvent({ source: this });
    this.dispatchEvent(hideEvent);
    if (hideEvent.defaultPrevented) {
      this.open = true;
      return;
    }

    this.open = false;
    this.leftWhileOpen = false;
    this.closeAllSubmenus();
    this.removeOpenListeners();
    this.syncAriaAttributes();

    this.menu.classList.remove('show');
    await animateWithClass(this.menu, 'hide'); // Animate before hiding

    // Reopened during the hide animation: the show branch owns the final state.
    if (this.open) {
      return;
    }

    this.popup.active = false; // Hide using cs-popup
    this.dispatchEvent(new CsAfterHideEvent());
  }

  /** Handles key down events when the menu is open */
  private handleDocumentKeyDown = async (event: KeyboardEvent) => {
    const isRtl = this.localize.dir() === 'rtl';

    if (event.key === 'Escape' && this.open && isTopDismissible(this)) {
      const trigger = this.getTrigger();

      event.preventDefault();
      event.stopPropagation();

      this.open = false;
      trigger?.focus({ preventScroll: true });
      return;
    }

    const activeElement = [...activeElements()].find((el) => el.localName === 'cs-dropdown-item');
    // A key an app used to open the menu is still on its way here when the first item takes focus. It wasn't pressed on
    // that item, so it must not select it.
    const isFocusedOnItem = activeElement !== undefined && event.composedPath().includes(activeElement);
    const currentSubmenuItem = this.getCurrentSubmenuItem();
    const isInSubmenu = !!currentSubmenuItem;

    const items = isInSubmenu ? this.getSubmenuItems(currentSubmenuItem) : this.getItems();
    const activeItem = items.find((item) => item === activeElement) ?? items.find((item) => item.active);
    // That key starts from outside the items too, so an arrow goes to the first or the last one.
    const startsOutside = activeElement !== undefined && !isFocusedOnItem;
    const activeItemIndex = activeItem && !startsOutside ? items.indexOf(activeItem) : -1;

    let itemToSelect: CsDropdownItem | undefined;

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      if (activeItemIndex > 0) {
        itemToSelect = items[activeItemIndex - 1];
      } else {
        itemToSelect = items[items.length - 1];
      }
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      if (activeItemIndex !== -1 && activeItemIndex < items.length - 1) {
        itemToSelect = items[activeItemIndex + 1];
      } else {
        itemToSelect = items[0];
      }
    }

    if (event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight') && isFocusedOnItem && activeItem) {
      if (activeItem.hasSubmenu) {
        event.preventDefault();
        event.stopPropagation();

        activeItem.submenuOpen = true;
        this.addToSubmenuStack(activeItem);

        setTimeout(() => {
          const submenuItems = this.getSubmenuItems(activeItem);
          if (submenuItems.length > 0) {
            submenuItems.forEach((item, index) => (item.active = index === 0));
            submenuItems[0].focus({ preventScroll: true });
          }
        }, 0);

        return;
      }
    }

    if (event.key === (isRtl ? 'ArrowRight' : 'ArrowLeft') && isInSubmenu) {
      event.preventDefault();
      event.stopPropagation();

      const removedItem = this.removeFromSubmenuStack();
      if (removedItem) {
        removedItem.submenuOpen = false;

        setTimeout(() => {
          removedItem.focus({ preventScroll: true });
          removedItem.active = true;

          const parentItems =
            removedItem.slot === 'submenu'
              ? this.getSubmenuItems(removedItem.parentElement as CsDropdownItem)
              : this.getItems();

          parentItems.forEach((item) => {
            if (item !== removedItem) {
              item.active = false;
            }
          });
        }, 0);
      }

      return;
    }

    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      itemToSelect = event.key === 'Home' ? items[0] : items[items.length - 1];
    }

    if (event.key === 'Tab') {
      this.open = false;
    }

    if (
      event.key.length === 1 &&
      !(event.metaKey || event.ctrlKey || event.altKey) &&
      !(event.key === ' ' && this.userTypedQuery === '')
    ) {
      clearTimeout(this.userTypedTimeout);
      this.userTypedTimeout = setTimeout(() => {
        this.userTypedQuery = '';
      }, 1000);

      this.userTypedQuery += event.key;

      items.some((item) => {
        const label = (item.textContent || '').trim().toLowerCase();
        const selectionQuery = this.userTypedQuery.trim().toLowerCase();

        if (label.startsWith(selectionQuery)) {
          itemToSelect = item;
          return true;
        }

        return false;
      });
    }

    if (itemToSelect) {
      event.preventDefault();
      event.stopPropagation();
      items.forEach((item) => (item.active = item === itemToSelect));
      itemToSelect.focus({ preventScroll: true });
      itemToSelect.scrollIntoView({ block: 'nearest' });
      return;
    }

    if ((event.key === 'Enter' || (event.key === ' ' && this.userTypedQuery === '')) && isFocusedOnItem && activeItem) {
      event.preventDefault();
      event.stopPropagation();

      if (activeItem.hasSubmenu) {
        activeItem.submenuOpen = true;
        this.addToSubmenuStack(activeItem);

        setTimeout(() => {
          const submenuItems = this.getSubmenuItems(activeItem);
          if (submenuItems.length > 0) {
            submenuItems.forEach((item, index) => (item.active = index === 0));
            submenuItems[0].focus({ preventScroll: true });
          }
        }, 0);
      } else {
        this.makeSelection(activeItem);
      }
    }
  };

  /** Handles pointer down events when the dropdown is open. */
  private handleDocumentPointerDown = (event: PointerEvent) => {
    const path = event.composedPath();
    const isInDropdownHierarchy = path.some((el) => {
      if (el instanceof HTMLElement) {
        return el === this || el.closest('cs-dropdown, [part="submenu"]');
      }
      return false;
    });

    if (!isInDropdownHierarchy) {
      this.open = false;
    }
  };

  /** Handles clicks on the menu. */
  private handleMenuClick(event: MouseEvent) {
    const item = (event.target as Element).closest('cs-dropdown-item');

    if (!item || item.disabled) {
      return;
    }

    if (item.hasSubmenu) {
      if (!item.submenuOpen) {
        this.closeSiblingSubmenus(item);
        this.addToSubmenuStack(item);
        item.submenuOpen = true;
      }

      event.stopPropagation();
      return;
    }

    this.makeSelection(item);
  }

  /** Prepares dropdown items when they get added or removed */
  private async handleMenuSlotChange() {
    const items = this.getItems(true);
    await Promise.all(items.map((item) => item.updateComplete));

    this.syncItemSizes();

    const hasCheckbox = items.some((item) => item.type === 'checkbox');
    const hasSubmenu = items.some((item) => item.hasSubmenu);

    items.forEach((item, index) => {
      item.setAriaState('aria-posinset', String(index + 1));
      item.setAriaState('aria-setsize', String(items.length));
      item.active = index === 0;
      item.checkboxAdjacent = hasCheckbox;
      item.submenuAdjacent = hasSubmenu;
    });
  }

  /** Toggles the dropdown menu */
  private handleTriggerClick() {
    this.open = !this.open;
    this.openedByTrigger = this.open;
  }

  /** Handles submenu opening events */
  private handleSubmenuOpening(event: CustomEvent) {
    const openingItem = event.detail.item as CsDropdownItem;
    this.closeSiblingSubmenus(openingItem);
    this.addToSubmenuStack(openingItem);

    this.setupSubmenuPosition(openingItem);
    this.processSubmenuItems(openingItem);
  }

  /** Sets up submenu positioning with autoUpdate */
  private setupSubmenuPosition(item: CsDropdownItem) {
    if (!item.submenuElement) {
      return;
    }

    this.cleanupSubmenuPosition(item);

    const cleanup = autoUpdate(item, item.submenuElement, () => {
      this.positionSubmenu(item);
      this.updateSafeTriangleCoordinates(item);
    });

    this.submenuCleanups.set(item, cleanup);

    const submenuSlot = item.submenuElement.querySelector('slot[name="submenu"]');
    if (submenuSlot) {
      submenuSlot.removeEventListener('slotchange', CsDropdown.handleSubmenuSlotChange);
      submenuSlot.addEventListener('slotchange', CsDropdown.handleSubmenuSlotChange);
      CsDropdown.handleSubmenuSlotChange({ target: submenuSlot } as unknown as Event);
    }
  }

  private static handleSubmenuSlotChange(event: Event) {
    const slot = event.target as HTMLSlotElement;
    if (!slot) {
      return;
    }

    const items = slot.assignedElements().filter((el) => el.localName === 'cs-dropdown-item') as CsDropdownItem[];

    if (items.length === 0) {
      return;
    }

    const hasSubmenuItems = items.some((item) => item.hasSubmenu);
    const hasCheckboxItems = items.some((item) => item.type === 'checkbox');

    items.forEach((item) => {
      item.submenuAdjacent = hasSubmenuItems;
      item.checkboxAdjacent = hasCheckboxItems;
    });
  }

  private processSubmenuItems(item: CsDropdownItem) {
    if (!item.submenuElement) {
      return;
    }

    const submenuItems = this.getSubmenuItems(item, true);
    const hasSubmenuItems = submenuItems.some((subItem) => subItem.hasSubmenu);

    submenuItems.forEach((subItem) => {
      subItem.submenuAdjacent = hasSubmenuItems;
    });
  }

  /** Cleans up submenu positioning */
  private cleanupSubmenuPosition(item: CsDropdownItem) {
    const cleanup = this.submenuCleanups.get(item);
    if (cleanup) {
      cleanup();
      this.submenuCleanups.delete(item);
    }
  }

  /** Positions a submenu relative to its parent item */
  private positionSubmenu(item: CsDropdownItem) {
    if (!item.submenuElement) {
      return;
    }

    const isRtl = this.localize.dir() === 'rtl';
    const placement = isRtl ? 'left-start' : 'right-start';

    computePosition(item, item.submenuElement, {
      placement: placement,
      middleware: [
        offset({
          mainAxis: 0,
          crossAxis: -5,
        }),
        flip({
          fallbackStrategy: 'bestFit',
        }),
        shift({
          padding: 8,
        }),
      ],
    }).then(({ x, y, placement }) => {
      item.submenuElement.setAttribute('data-placement', placement);

      Object.assign(item.submenuElement.style, {
        left: `${x}px`,
        top: `${y}px`,
      });
    });
  }

  /** Updates the safe triangle coordinates for a submenu */
  private updateSafeTriangleCoordinates(item: CsDropdownItem) {
    if (!item.submenuElement || !item.submenuOpen) {
      return;
    }

    const isKeyboardNavigation = document.activeElement?.matches(':focus-visible');

    if (isKeyboardNavigation) {
      item.submenuElement.style.setProperty('--_safe-triangle-visible', 'none');
      return;
    }

    item.submenuElement.style.setProperty('--_safe-triangle-visible', 'block');

    const submenuRect = item.submenuElement.getBoundingClientRect();
    const isRtl = this.localize.dir() === 'rtl';

    item.submenuElement.style.setProperty(
      '--_safe-triangle-submenu-start-x',
      `${isRtl ? submenuRect.right : submenuRect.left}px`,
    );
    item.submenuElement.style.setProperty('--_safe-triangle-submenu-start-y', `${submenuRect.top}px`);
    item.submenuElement.style.setProperty(
      '--_safe-triangle-submenu-end-x',
      `${isRtl ? submenuRect.right : submenuRect.left}px`,
    );
    item.submenuElement.style.setProperty('--_safe-triangle-submenu-end-y', `${submenuRect.bottom}px`);
  }

  /** Handle global mouse movement for safe triangle logic */
  private handleGlobalMouseMove = (event: MouseEvent) => {
    const currentSubmenuItem = this.getCurrentSubmenuItem();
    if (!currentSubmenuItem?.submenuOpen || !currentSubmenuItem.submenuElement) {
      return;
    }

    const submenuRect = currentSubmenuItem.submenuElement.getBoundingClientRect();
    const isRtl = this.localize.dir() === 'rtl';
    const submenuEdgeX = isRtl ? submenuRect.right : submenuRect.left;

    const constrainedX = isRtl ? Math.max(event.clientX, submenuEdgeX) : Math.min(event.clientX, submenuEdgeX);
    const constrainedY = Math.max(submenuRect.top, Math.min(event.clientY, submenuRect.bottom));

    currentSubmenuItem.submenuElement.style.setProperty('--_safe-triangle-cursor-x', `${constrainedX}px`);
    currentSubmenuItem.submenuElement.style.setProperty('--_safe-triangle-cursor-y', `${constrainedY}px`);

    // Calculate these up front since this event cant fire a lot.
    const composedPath = event.composedPath();
    const submenuItemHovered = currentSubmenuItem.matches(':hover');
    const submenuElementHovered = Boolean(currentSubmenuItem.submenuElement?.matches(':hover'));

    const isOverItem = submenuItemHovered || !!composedPath.find((el) => el === currentSubmenuItem);

    const isOverSubmenu =
      submenuElementHovered ||
      !!composedPath.find(
        (el) => el instanceof HTMLElement && el.closest('[part="submenu"]') === currentSubmenuItem.submenuElement,
      );

    if (!isOverItem && !isOverSubmenu) {
      setTimeout(() => {
        // Re-read hover state: the delay is what lets the pointer cross the gap into the submenu.
        const stillOverItem = currentSubmenuItem.matches(':hover');
        const stillOverSubmenu = Boolean(currentSubmenuItem.submenuElement?.matches(':hover'));

        if (!stillOverItem && !stillOverSubmenu) {
          currentSubmenuItem.submenuOpen = false;
        }
      }, 100);
    }
  };

  /** Makes a selection, emits the cs-select event, and closes the dropdown. */
  private makeSelection(item: CsDropdownItem) {
    const trigger = this.getTrigger();

    if (item.disabled) {
      return;
    }

    if (item.type === 'checkbox') {
      item.checked = !item.checked;
    }

    const selectEvent = new CsSelectEvent({ item });
    this.dispatchEvent(selectEvent);

    if (!selectEvent.defaultPrevented) {
      this.open = false;
      trigger?.focus({ preventScroll: true });
    }
  }

  /**
   * Syncs aria attributes on the slotted trigger element based on the dropdown's current state. A
   * `<cs-button>` takes them through its ARIA contract and a `<button>` takes them on itself. Any other trigger gets a
   * warning and no popup states, since they would land on an element that is not a button.
   */
  private async syncAriaAttributes() {
    const trigger = this.getTrigger();

    if (trigger) {
      this.warnOfNonButtonTrigger(trigger);
    }

    // The last trigger left the slot. Take its states back now, not after a new trigger is defined, which may never be.
    if (this.contractTrigger && this.contractTrigger !== trigger) {
      this.releaseContractTrigger();
    }

    const contract = trigger?.localName === 'cs-button' ? await ariaContractOf(trigger) : null;

    // Replaced or removed while it was being defined. The slot change that did it started a call for the new trigger.
    if (trigger !== this.getTrigger()) {
      return;
    }

    // The trigger was replaced or removed.
    if (this.contractTrigger !== contract) {
      this.releaseContractTrigger();
    }

    if (!trigger || !this.isConnected) {
      return;
    }

    const expanded = this.open ? 'true' : 'false';

    if (contract) {
      contract.setAriaState('aria-haspopup', 'menu');
      contract.setAriaState('aria-expanded', expanded);
      this.contractTrigger = contract;
    } else if (trigger.localName === 'button') {
      if (!trigger.hasAttribute('id')) {
        trigger.setAttribute('id', uniqueId('cs-dropdown-trigger-'));
      }

      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-expanded', expanded);
    }
  }

  /** Warns once for each trigger that is not a button, which a keyboard user may have no way to open. */
  private warnOfNonButtonTrigger(trigger: Element) {
    const { localName } = trigger;
    if (localName === 'cs-button' || localName === 'button' || this.warnedTriggers.has(trigger)) {
      return;
    }

    this.warnedTriggers.add(trigger);
    console.warn(
      `The trigger of a <cs-dropdown> must be a <cs-button> or a <button>, not a <${localName}>, or keyboard users ` +
        `may not be able to open it. Use a <cs-button slot="trigger"> as the trigger, and put only non-interactive ` +
        `content inside it, such as text, or an icon or an avatar with a label. Found on: ${describeElement(trigger)}`,
    );
  }

  /**
   * Clears the popup states from the last trigger that took them through its ARIA contract. A trigger moved to another
   * dropdown loses them here before that dropdown sets its own: this runs in the slot change, and the other dropdown
   * sets them only after awaiting the trigger's contract.
   */
  private releaseContractTrigger() {
    this.contractTrigger?.setAriaState('aria-haspopup', null);
    this.contractTrigger?.setAriaState('aria-expanded', null);
    this.contractTrigger = null;
  }

  render() {
    // On initial render, we want to use this.open, for everything else, we sync off of this.popup.active to get animations working.
    const active = this.didSSR && !this.hasUpdated ? this.open : this.popup?.active;

    return html`
      <cs-popup
        placement=${this.placement}
        distance=${this.distance}
        skidding=${this.skidding}
        ?active=${active}
        flip
        flip-fallback-strategy="best-fit"
        shift
        shift-padding="10"
        auto-size="vertical"
        auto-size-padding="10"
      >
        <slot
          name="trigger"
          slot="anchor"
          @click=${this.handleTriggerClick}
          @slotchange=${this.syncAriaAttributes}
        ></slot>
        <div
          id="menu"
          part="menu"
          role="menu"
          tabindex="-1"
          aria-orientation="vertical"
          @click=${this.handleMenuClick}
          @submenu-opening=${this.handleSubmenuOpening}
        >
          <slot @slotchange=${this.handleMenuSlotChange}></slot>
        </div>
      </cs-popup>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-dropdown': CsDropdown;
  }
}
