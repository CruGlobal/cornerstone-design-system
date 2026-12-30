import { html, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { CsAfterHideEvent } from '../../events/after-hide.js';
import { CsAfterShowEvent } from '../../events/after-show.js';
import { CsHideEvent } from '../../events/hide.js';
import { CsShowEvent } from '../../events/show.js';
import { animateWithClass } from '../../internal/animate.js';
import { ariaContractOf, hasAriaContract } from '../../internal/aria-contract.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { isTopDismissible, registerDismissible, unregisterDismissible } from '../../internal/dismissible-stack.js';
import { waitForEvent } from '../../internal/event.js';
import { allowLibraryAria } from '../../internal/host-aria-warning.js';
import { uniqueId } from '../../internal/math.js';
import { watch } from '../../internal/watch.js';
import CsPopup from '../popup/popup.js';
import styles from './tooltip.styles.js';

// Observed beside Lit's own attributes. Kept out of a literal in `observedAttributes`, which the manifest analyzer would
// list as an undocumented `cs-tooltip` attribute; `hidden` is the global attribute, documented under `trigger`.
const observedGlobalAttributes = ['hidden'];

/**
 * @summary Tooltips display brief contextual information when the user hovers, focuses, or taps a target element.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/tooltip
 * @status stable
 * @since 0.1
 *
 * @dependency cs-popup
 *
 * @slot - The tooltip's default slot where any content should live. Interactive content should be avoided.
 *
 * @event cs-show - Emitted when the tooltip begins to show. Canceling this event will stop the tooltip from showing.
 * @event cs-after-show - Emitted after the tooltip has shown and all animations are complete.
 * @event cs-hide - Emitted when the tooltip begins to hide. Canceling this event will stop the tooltip from hiding and keep it open.
 * @event cs-after-hide - Emitted after the tooltip has hidden and all animations are complete.
 *
 * @csspart tooltip - The component's outer wrapper.
 * @csspart tooltip__popup - The popup's exported `popup` part. Use this to target the tooltip's popup container.
 * @csspart tooltip__arrow - The popup's exported `arrow` part. Use this to target the tooltip's arrow.
 * @csspart body - The tooltip's body where its content is rendered.
 *
 * @cssstate visible - Applied while the tooltip is on screen, from the start of its show animation to the end of its
 *  hide animation. The tooltip is hidden at all other times, so it is out of the accessibility tree while its text
 *  still describes its anchor.
 *
 * @cssproperty [--cs-tooltip-max-width=30ch] - The maximum width of the tooltip before its content will wrap.
 * @cssproperty [--cs-tooltip-arrow-size=0.375rem] - The size of the arrow. Set it to `0` to remove the arrow.
 * @cssproperty [--cs-tooltip-background-color=var(--cs-color-text-normal)] - The tooltip's background color.
 * @cssproperty [--cs-tooltip-border-color=var(--cs-tooltip-background-color)] - The color of the tooltip's border.
 * @cssproperty [--cs-tooltip-border-style=var(--cs-border-style)] - The style of the tooltip's border.
 * @cssproperty [--cs-tooltip-border-width=var(--cs-border-width-s)] - The width of the tooltip's border.
 * @cssproperty [--cs-tooltip-border-radius=var(--cs-border-radius-s)] - The radius of the tooltip's corners.
 * @cssproperty [--cs-tooltip-content-color=var(--cs-color-surface-default)] - The color of the tooltip's text.
 * @cssproperty [--cs-tooltip-font-size=var(--cs-font-size-s)] - The tooltip's font size.
 * @cssproperty [--cs-tooltip-line-height=var(--cs-line-height-normal)] - The tooltip's line height.
 * @cssproperty [--cs-show-duration=var(--cs-transition-fast)] - The duration of the show animation.
 * @cssproperty [--cs-hide-duration=var(--cs-transition-fast)] - The duration of the hide animation.
 */
@customElement('cs-tooltip')
export default class CsTooltip extends CornerstoneElement {
  static css = styles;
  static dependencies = { 'cs-popup': CsPopup };

  private hoverTimeout: number;

  @query('slot:not([name])') defaultSlot: HTMLSlotElement;
  @query('.body') body: HTMLElement;
  @query('cs-popup') popup: CsPopup;

  /**
   * The preferred placement of the tooltip. Note that the actual placement may vary as needed to keep the tooltip
   * inside of the viewport.
   */
  @property() placement:
    | 'top'
    | 'top-start'
    | 'top-end'
    | 'right'
    | 'right-start'
    | 'right-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'left'
    | 'left-start'
    | 'left-end' = 'top';

  /** Disables the tooltip so it won't show when triggered. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The distance in pixels from which to offset the tooltip away from its target. */
  @property({ type: Number }) distance = 8;

  /**
   * Indicates whether or not the tooltip is open. You can use this in lieu of the show/hide methods. A tooltip with the
   * `hidden` attribute does not open, and `open` goes back to `false`.
   */
  @property({ type: Boolean, reflect: true }) open = false;

  /** The distance in pixels from which to offset the tooltip along its target. */
  @property({ type: Number }) skidding = 0;

  /** The amount of time to wait before showing the tooltip when the user mouses in. */
  @property({ attribute: 'show-delay', type: Number }) showDelay = 150;

  /** The amount of time to wait before hiding the tooltip when the user mouses out. */
  @property({ attribute: 'hide-delay', type: Number }) hideDelay = 0;

  /**
   * Controls how the tooltip is activated. Possible options include `click`, `hover`, `focus`, and `manual`. Multiple
   * options can be passed by separating them with a space. When manual is used, the tooltip must be activated
   * programmatically. A tooltip with the `hidden` attribute stays closed: its triggers, `show()` and `open` do not
   * show it, and setting `hidden` on an open tooltip closes it.
   */
  @property() trigger = 'hover focus';

  /** Removes the arrow from the tooltip. */
  @property({ attribute: 'without-arrow', type: Boolean, reflect: true }) withoutArrow = false;

  @property() for: string | null = null;

  /**
   * @internal Whether the tooltip adds itself to its anchor's description. A Cornerstone component turns it off for a
   * tooltip whose text only repeats what the anchor already exposes, such as `cs-copy-button`'s label or `cs-slider`'s
   * value, which would otherwise be read twice.
   */
  @property({ attribute: false }) describesAnchor = true;

  @state() anchor: null | Element = null;

  private eventController = new AbortController();

  /**
   * Whether the show branch has claimed the document Escape listener and a dismissible-stack entry. The reconnect
   * path restores only what was claimed, so an open that is still pending when the tooltip moves registers once,
   * from the show branch, and an open tooltip that never showed because it was disabled stays off the stack. A
   * tooltip that showed and whose later hide was cancelled keeps its claim and is restored on a move.
   */
  private holdsDismissible = false;

  static get observedAttributes() {
    return [...super.observedAttributes, ...observedGlobalAttributes];
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    super.attributeChangedCallback(name, oldValue, newValue);

    // An app that hides an open tooltip closes it, so nothing nobody can see keeps a place on the dismissible stack
    // and takes the next Escape.
    if (name === 'hidden' && newValue !== null && this.open) {
      void this.hide();
    }
  }

  connectedCallback() {
    super.connectedCallback();

    const isClient = typeof document !== 'undefined';

    if (isClient) {
      // Recreate event controller if it was aborted
      if (this.eventController.signal.aborted) {
        this.eventController = new AbortController();
      }

      this.addEventListener('mouseout', this.handleMouseOut);

      if (this.open) {
        if (this.hasUpdated) {
          // Moved in the DOM while shown: disconnectedCallback dropped the Escape listener and the
          // dismissible entry, so put them back without replaying the show or its events.
          if (this.holdsDismissible) {
            this.addOpenListeners();
          }
        } else {
          // First connect with `open` set: the watcher skips the first update, so trip it.
          this.open = false;
          this.updateComplete.then(() => {
            this.open = true;
          });
        }
      }

      // If the user doesn't give us an id, generate one.
      if (!this.id) {
        this.id = uniqueId('cs-tooltip-');
      }

      // Re-establish anchor connection after being disconnected
      if (this.for && this.anchor) {
        this.anchor = null; // force reattach
        this.handleForChange();
      } else if (this.for) {
        // Initial connection
        this.handleForChange();
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();

    // Cleanup this event in case the tooltip is removed while open
    this.removeOpenListeners();
    // Pass a reason: the default is a DOMException whose saved stack keeps whatever removed this element in memory.
    this.eventController.abort(null);

    if (this.anchor) {
      this.stopDescribingAnchor(this.anchor);
    }
  }

  firstUpdated(changedProperties: PropertyValues<typeof this>) {
    this.body.hidden = !this.open;

    // If the tooltip is visible on init, update its position
    if (this.open) {
      this.customStates.set('visible', true);
      this.popup.active = true;
      this.popup.reposition();
    }
    super.firstUpdated(changedProperties);
  }

  private handleBlur = () => {
    if (this.hasTrigger('focus')) {
      this.hide();
    }
  };

  private handleClick = () => {
    if (this.hasTrigger('click')) {
      if (this.open) {
        this.hide();
      } else {
        this.showFromTrigger();
      }
    }
  };

  private handleFocus = () => {
    if (this.hasTrigger('focus')) {
      this.showFromTrigger();
    }
  };

  private handleDocumentKeyDown = (event: KeyboardEvent) => {
    // Pressing escape when a tooltip is open should dismiss it
    if (event.key === 'Escape' && this.open && isTopDismissible(this)) {
      event.preventDefault();
      event.stopPropagation();
      this.hide();
    }
  };

  private handleMouseOver = () => {
    if (this.hasTrigger('hover')) {
      clearTimeout(this.hoverTimeout);

      this.hoverTimeout = window.setTimeout(() => this.showFromTrigger(), this.showDelay);
    }
  };

  private handleMouseOut = (event: MouseEvent) => {
    if (this.hasTrigger('hover')) {
      const relatedTarget = event.relatedTarget as Node | null;

      // Use the event's relatedTarget (the element the pointer moved to) to determine whether the
      // pointer is still within the anchor or the tooltip itself. Relying on `:hover` matching here is
      // unreliable in Chrome when the pointer moves onto a slotted child element of the tooltip, since
      // the host's `:hover` state can briefly report false during that transition.
      const movedIntoAnchor = Boolean(relatedTarget && this.anchor?.contains(relatedTarget));
      const movedIntoTooltip = Boolean(relatedTarget && this.contains(relatedTarget));

      if (movedIntoAnchor || movedIntoTooltip) {
        return;
      }

      clearTimeout(this.hoverTimeout);

      this.hoverTimeout = window.setTimeout(() => {
        this.hide();
      }, this.hideDelay);
    }
  };

  private hasTrigger(triggerType: string) {
    const triggers = this.trigger.split(' ');
    return triggers.includes(triggerType);
  }

  /**
   * Shows the tooltip for a hover, focus or click, unless the app hid it. The open watcher would refuse a hidden
   * tooltip anyway; skipping `show()` here also leaves `open` false and fires no `cs-hide` for a show that never was.
   */
  private showFromTrigger() {
    if (!this.hidden) {
      void this.show();
    }
  }

  /**
   * Adds the tooltip to its anchor's description, never its name, which would replace the anchor's visible label
   * (#230). A `cs-*` control that wraps the element owning its role takes it through its ARIA contract. A `cs-*` host
   * with neither a contract nor a role of its own wraps the element that owns its role, so ARIA written on the host
   * would describe only a generic wrapper, and the tooltip leaves it alone. Anything else, a native element or a `cs-*`
   * host that owns its role, takes the tooltip's id in `aria-describedby`.
   */
  private async describeAnchor(anchor: Element) {
    const isLibraryElement = anchor.localName.startsWith('cs-');
    const contract = await ariaContractOf(anchor);

    // A `cs-*` host's role is set during its update.
    if (!contract && isLibraryElement) {
      await (anchor as CornerstoneElement).updateComplete;
    }

    // Retargeted, removed or turned off while the anchor was being defined or updated.
    if (anchor !== this.anchor || !this.isConnected || !this.describesAnchor) {
      return;
    }

    if (contract) {
      contract.addAriaRelation('aria-describedby', this);
    } else if (!isLibraryElement || anchor.hasAttribute('role')) {
      const ids = (anchor.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      if (!ids.includes(this.id)) {
        const value = [...ids, this.id].join(' ');
        // A wrapper host the app gave a `role` gets here, and must not warn about the tooltip's own write.
        allowLibraryAria(anchor, 'aria-describedby', value);
        anchor.setAttribute('aria-describedby', value);
      }
    }
  }

  private stopDescribingAnchor(anchor: Element) {
    if (hasAriaContract(anchor)) {
      anchor.removeAriaRelation('aria-describedby', this);
      return;
    }

    const ids = (anchor.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    if (!ids.includes(this.id)) {
      return;
    }

    const others = ids.filter((id) => id !== this.id);
    if (others.length > 0) {
      const value = others.join(' ');
      allowLibraryAria(anchor, 'aria-describedby', value);
      anchor.setAttribute('aria-describedby', value);
    } else {
      anchor.removeAttribute('aria-describedby');
    }
  }

  private get isOpenAndEnabled() {
    return this.open && !this.disabled && !this.hidden;
  }

  private addOpenListeners() {
    document.addEventListener('keydown', this.handleDocumentKeyDown, { signal: this.eventController.signal });
    registerDismissible(this);
  }

  private removeOpenListeners() {
    document.removeEventListener('keydown', this.handleDocumentKeyDown);
    unregisterDismissible(this);
  }

  @watch('open', { waitUntilFirstUpdate: true })
  async handleOpenChange() {
    if (this.open) {
      // A tooltip the app hid stays closed, as a disabled one does, and `open` goes back to false so its triggers can
      // open it once the app removes `hidden`. Set during this update, like the cancelled show below, it closes
      // nothing and fires no cs-hide.
      if (this.hidden) {
        this.open = false;
        return;
      }

      if (this.disabled) {
        return;
      }

      // Show
      const csShowEvent = new CsShowEvent();
      this.dispatchEvent(csShowEvent);
      if (csShowEvent.defaultPrevented) {
        this.open = false;
        return;
      }

      // A detached tooltip can still show (a hover timer that fires after removal). Claim the listener and stack
      // entry but add them only while connected; connectedCallback restores the claim on the next connect.
      this.holdsDismissible = true;
      if (this.isConnected) {
        this.addOpenListeners();
      }

      this.customStates.set('visible', true);
      this.body.hidden = false;
      this.popup.active = true;
      await animateWithClass(this.popup.popup, 'show-with-scale');

      // Closed during the show animation: the hide that closed it owns the final state.
      if (!this.isOpenAndEnabled) {
        return;
      }

      this.popup.reposition();

      this.dispatchEvent(new CsAfterShowEvent());
    } else {
      // Hide
      const csHideEvent = new CsHideEvent();
      this.dispatchEvent(csHideEvent);
      if (csHideEvent.defaultPrevented) {
        this.open = true;
        return;
      }

      this.removeOpenListeners();
      this.holdsDismissible = false;

      await animateWithClass(this.popup.popup, 'hide-with-scale');

      // Reopened during the hide animation: the show branch has already made the body visible.
      if (this.isOpenAndEnabled) {
        return;
      }

      this.popup.active = false;
      this.body.hidden = true;
      this.customStates.set('visible', false);

      this.dispatchEvent(new CsAfterHideEvent());
    }
  }

  @watch('for')
  handleForChange() {
    const rootNode = this.getRootNode?.() as Document | ShadowRoot | null;

    if (!rootNode) {
      return;
    }

    const newAnchor = this.for ? rootNode.getElementById?.(this.for) : null;
    const oldAnchor = this.anchor;

    if (newAnchor === oldAnchor) {
      return;
    }

    const { signal } = this.eventController;

    if (newAnchor) {
      void this.describeAnchor(newAnchor);

      newAnchor.addEventListener('blur', this.handleBlur, { capture: true, signal });
      newAnchor.addEventListener('focus', this.handleFocus, { capture: true, signal });
      newAnchor.addEventListener('click', this.handleClick, { signal });
      newAnchor.addEventListener('mouseover', this.handleMouseOver, { signal });
      newAnchor.addEventListener('mouseout', this.handleMouseOut, { signal });
    }

    if (oldAnchor) {
      this.stopDescribingAnchor(oldAnchor);
      oldAnchor.removeEventListener('blur', this.handleBlur, { capture: true });
      oldAnchor.removeEventListener('focus', this.handleFocus, { capture: true });
      oldAnchor.removeEventListener('click', this.handleClick);
      oldAnchor.removeEventListener('mouseover', this.handleMouseOver);
      oldAnchor.removeEventListener('mouseout', this.handleMouseOut);
    }

    this.anchor = newAnchor;
  }

  // Not waiting for the first update: a server-rendered tooltip connects, and describes its anchor, before the parent
  // that turns this off hydrates and sets it.
  @watch('describesAnchor')
  handleDescribesAnchorChange() {
    if (!this.anchor) {
      return;
    }

    if (this.describesAnchor) {
      void this.describeAnchor(this.anchor);
    } else {
      this.stopDescribingAnchor(this.anchor);
    }
  }

  @watch(['distance', 'placement', 'skidding'])
  async handleOptionsChange() {
    if (this.hasUpdated) {
      await this.updateComplete;
      this.popup.reposition();
    }
  }

  @watch('disabled')
  handleDisabledChange() {
    if (this.disabled && this.open) {
      this.hide();
    }
  }

  /** Shows the tooltip. Does nothing while the tooltip has the `hidden` attribute. */
  async show() {
    if (this.open || this.hidden) {
      return undefined;
    }

    this.open = true;
    return waitForEvent(this, 'cs-after-show');
  }

  /** Hides the tooltip */
  async hide() {
    if (!this.open) {
      return undefined;
    }

    this.open = false;
    return waitForEvent(this, 'cs-after-hide');
  }

  render() {
    return html`
      <cs-popup
        part="tooltip"
        exportparts="
          popup:tooltip__popup,
          arrow:tooltip__arrow
        "
        class=${classMap({
          tooltip: true,
          'tooltip-open': this.open,
        })}
        placement=${this.placement}
        distance=${this.distance}
        skidding=${this.skidding}
        flip
        shift
        ?arrow=${!this.withoutArrow}
        hover-bridge
        .anchor=${this.anchor}
      >
        <div part="body" class="body">
          <slot></slot>
        </div>
      </cs-popup>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-tooltip': CsTooltip;
  }
}
