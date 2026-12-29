import { html, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { CsCopyEvent } from '../../events/copy.js';
import { CsErrorEvent } from '../../events/error.js';
import { animateWithClass } from '../../internal/animate.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { waitForEvent } from '../../internal/event.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { announce } from '../../internal/live-announcer.js';
import { uniqueId } from '../../internal/math.js';
import { watch } from '../../internal/watch.js';
import hostStyles from '../../styles/component/host.styles.js';
import visuallyHidden from '../../styles/component/visually-hidden.styles.js';
import { LocalizeController } from '../../utilities/localize.js';
import '../icon/icon.js';
import '../tooltip/tooltip.js';
import type CsTooltip from '../tooltip/tooltip.js';
import styles from './copy-button.styles.js';

const INTERNAL_TOOLTIP_SLOT = 'cs-internal-tooltip';
const ASSIGNED_ID_PROP = '__waCopyButtonAssignedId';

/**
 * @summary Copy buttons copy text to the clipboard when the user activates them. They provide built-in success and
 *  error feedback so users know the copy worked.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/copy
 * @status stable
 * @since 0.1
 *
 * @dependency cs-icon
 * @dependency cs-tooltip
 *
 * @event cs-copy - Emitted when the data has been copied.
 * @event cs-error - Emitted when the data could not be copied.
 *
 * @slot - The trigger element. By default, a copy icon button is rendered so this is optional. If desired, you can slot
 *  in a custom element such as `<cs-button>` or `<button>`.
 * @slot copy-icon - The icon to show in the default copy state. Works best with `<cs-icon>`.
 * @slot success-icon - The icon to show when the content is copied. Works best with `<cs-icon>`.
 * @slot error-icon - The icon to show when a copy error occurs. Works best with `<cs-icon>`.
 *
 * @cssstate success - Applied when the copy operation succeeds.
 * @cssstate error - Applied when the copy operation fails.
 *
 * @csspart button - The internal `<button>` element.
 * @csspart copy-icon - The container that holds the copy icon.
 * @csspart success-icon - The container that holds the success icon.
 * @csspart error-icon - The container that holds the error icon.
 * @csspart feedback - The internal `<cs-tooltip>` element.
 */
@customElement('cs-copy-button')
@warnsOnHostAria('Use the copy-label attribute.')
export default class CsCopyButton extends CornerstoneElement {
  static css = [hostStyles, visuallyHidden, styles];

  private readonly localize = new LocalizeController(this);

  @query('slot[name="copy-icon"]') copyIcon: HTMLSlotElement;
  @query('slot[name="success-icon"]') successIcon: HTMLSlotElement;
  @query('slot[name="error-icon"]') errorIcon: HTMLSlotElement;
  @query('slot:not([name])') defaultSlot: HTMLSlotElement;
  @query('cs-tooltip[part="feedback"]') shadowTooltip: CsTooltip;

  @state() isCopying = false;
  @state() status: 'rest' | 'success' | 'error' = 'rest';
  @state() hasCustomTrigger = false;

  private customTriggerEl: HTMLElement | null = null;
  private lightTooltip: CsTooltip | null = null;
  private feedbackTimeout: number | null = null;

  private get activeTooltip(): CsTooltip | null {
    return this.lightTooltip ?? this.shadowTooltip ?? null;
  }

  private get currentLabel() {
    if (this.status === 'success') {
      return this.successLabel || this.localize.term('copied');
    }

    if (this.status === 'error') {
      return this.errorLabel || this.localize.term('error');
    }

    return this.copyLabel || this.localize.term('copy');
  }

  /** The text value to copy. */
  @property() value = '';

  /**
   * An id that references an element in the same document from which data will be copied. If both this and `value` are
   * present, this value will take precedence. By default, the target element's `textContent` will be copied. To copy an
   * attribute, append the attribute name wrapped in square brackets, e.g. `from="el[value]"`. To copy a property,
   * append a dot and the property name, e.g. `from="el.value"`.
   */
  @property() from = '';

  /** Disables the copy button. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** A custom label to use as the accessible name and tooltip text in the default copy state. */
  @property({ attribute: 'copy-label' }) copyLabel = '';

  /** A custom label to show in the tooltip after copying. */
  @property({ attribute: 'success-label' }) successLabel = '';

  /** A custom label to show in the tooltip when a copy error occurs. */
  @property({ attribute: 'error-label' }) errorLabel = '';

  /** The length of time to show feedback before restoring the default trigger. */
  @property({ attribute: 'feedback-duration', type: Number }) feedbackDuration = 1000;

  /** The preferred placement of the tooltip. */
  @property({ attribute: 'tooltip-placement', reflect: true }) tooltipPlacement: 'top' | 'right' | 'bottom' | 'left' =
    'top';

  /**
   * Controls the built-in tooltip. `full` (default) shows the tooltip on hover and focus and during copy feedback.
   * `copy` keeps the tooltip silent on hover/focus and only shows it briefly to confirm a successful or failed copy.
   * `none` disables the tooltip entirely. Applies to both the default and custom triggers.
   */
  @property({ reflect: true }) tooltip: 'full' | 'copy' | 'none' = 'full';

  firstUpdated(changedProperties: PropertyValues<typeof this>) {
    super.firstUpdated(changedProperties);
    if (this.didSSR) {
      this.updateComplete.then(() => {
        this.handleDefaultSlotChange();
      });
    } else {
      this.handleDefaultSlotChange();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeLightTooltip();
  }

  @watch('status')
  handleStatusChange() {
    this.customStates.set('success', this.status === 'success');
    this.customStates.set('error', this.status === 'error');
    this.syncTooltipText();

    // Announce success/error to screen readers via a light-DOM live region. A live region inside the shadow root isn't
    // reliably announced (notably JAWS + Firefox ignores it), so we use the shared announcer instead.
    if (this.status === 'success' || this.status === 'error') {
      announce(this.currentLabel, 'polite');
    }
  }

  @watch(['copyLabel', 'successLabel', 'errorLabel'])
  handleLabelChange() {
    this.syncTooltipText();
  }

  @watch(['tooltipPlacement', 'disabled'], { waitUntilFirstUpdate: true })
  handleTooltipOptionsChange() {
    if (this.lightTooltip) {
      this.lightTooltip.placement = this.tooltipPlacement;
      this.lightTooltip.disabled = this.disabled;
    }
  }

  @watch('tooltip', { waitUntilFirstUpdate: true })
  handleTooltipModeChange(oldValue?: 'full' | 'copy' | 'none') {
    if (this.tooltip === 'none') {
      this.removeLightTooltip();
    } else if (oldValue === 'none') {
      // Re-create the light tooltip if a custom trigger is present
      this.handleDefaultSlotChange();
    } else if (this.lightTooltip) {
      // Switching between 'full' and 'copy' — just update the trigger
      this.lightTooltip.setAttribute('trigger', this.tooltip === 'copy' ? 'manual' : 'hover focus');
    }
  }

  private handleDefaultSlotChange = () => {
    const assigned = this.defaultSlot?.assignedElements({ flatten: true }) ?? [];
    const trigger = assigned.find((el): el is HTMLElement => el instanceof HTMLElement) ?? null;

    // If the trigger changed, clean up any id we previously assigned to the old one
    if (trigger !== this.customTriggerEl) {
      this.releaseAssignedId(this.customTriggerEl);
      this.customTriggerEl = trigger;
    }

    this.hasCustomTrigger = trigger !== null;

    if (trigger && this.tooltip !== 'none') {
      if (!trigger.id) {
        trigger.id = uniqueId('cs-copy-button-trigger-');
        (trigger as HTMLElement & { [ASSIGNED_ID_PROP]?: boolean })[ASSIGNED_ID_PROP] = true;
      }
      this.ensureLightTooltip();
    } else {
      this.removeLightTooltip();
    }
  };

  private releaseAssignedId(el: HTMLElement | null) {
    if (el && (el as HTMLElement & { [ASSIGNED_ID_PROP]?: boolean })[ASSIGNED_ID_PROP]) {
      el.removeAttribute('id');
      delete (el as HTMLElement & { [ASSIGNED_ID_PROP]?: boolean })[ASSIGNED_ID_PROP];
    }
  }

  private ensureLightTooltip() {
    if (!this.customTriggerEl) {
      return;
    }

    const triggerValue = this.tooltip === 'copy' ? 'manual' : 'hover focus';

    if (!this.lightTooltip) {
      const tooltip = document.createElement('cs-tooltip');
      tooltip.setAttribute('slot', INTERNAL_TOOLTIP_SLOT);
      tooltip.setAttribute('part', 'feedback');
      tooltip.setAttribute('trigger', triggerValue);
      tooltip.dataset.copyButtonTooltip = '';
      tooltip.setAttribute('for', this.customTriggerEl.id);
      tooltip.placement = this.tooltipPlacement;
      tooltip.disabled = this.disabled;
      tooltip.textContent = this.currentLabel;
      this.appendChild(tooltip);
      this.lightTooltip = tooltip;
    } else {
      this.lightTooltip.setAttribute('for', this.customTriggerEl.id);
      this.lightTooltip.setAttribute('trigger', triggerValue);
      this.lightTooltip.placement = this.tooltipPlacement;
      this.lightTooltip.disabled = this.disabled;
      this.lightTooltip.textContent = this.currentLabel;
    }
  }

  private removeLightTooltip() {
    if (this.lightTooltip) {
      this.releaseAssignedId(this.customTriggerEl);
      this.lightTooltip.remove();
      this.lightTooltip = null;
    }
  }

  private syncTooltipText() {
    if (this.lightTooltip) {
      this.lightTooltip.textContent = this.currentLabel;
    }
  }

  private async handleCopy() {
    if (this.disabled || this.isCopying) {
      return;
    }
    this.isCopying = true;

    // Copy the value by default
    let valueToCopy = this.value;

    // If an element is specified, copy from that instead
    if (this.from) {
      const root = this.getRootNode() as ShadowRoot | Document;

      // Simple way to parse ids, properties, and attributes
      const isProperty = this.from.includes('.');
      const isAttribute = this.from.includes('[') && this.from.includes(']');
      let id = this.from;
      let field = '';

      if (isProperty) {
        // Split at the dot
        [id, field] = this.from.trim().split('.');
      } else if (isAttribute) {
        // Trim the ] and split at the [
        [id, field] = this.from.trim().replace(/\]$/, '').split('[');
      }

      // Locate the target element by id
      const target = 'getElementById' in root ? root.getElementById(id) : null;

      if (target) {
        if (isAttribute) {
          valueToCopy = target.getAttribute(field) || '';
        } else if (isProperty) {
          // @ts-expect-error - deal with it

          valueToCopy = target[field] || '';
        } else {
          valueToCopy = target.textContent || '';
        }
      } else {
        // No target
        this.showStatus('error');
        this.dispatchEvent(new CsErrorEvent());
      }
    }

    // No value
    if (!valueToCopy) {
      this.showStatus('error');
      this.dispatchEvent(new CsErrorEvent());
    } else {
      try {
        await navigator.clipboard.writeText(valueToCopy);
        this.showStatus('success');
        this.dispatchEvent(new CsCopyEvent({ value: valueToCopy }));
      } catch {
        // Rejected by browser
        this.showStatus('error');
        this.dispatchEvent(new CsErrorEvent());
      }
    }
  }

  private async showStatus(status: 'success' | 'error') {
    this.status = status;

    // Animate the icon swap when using the default trigger
    if (this.copyIcon) {
      const iconToShow = status === 'success' ? this.successIcon : this.errorIcon;

      await animateWithClass(this.copyIcon, 'hide');
      this.copyIcon.hidden = true;
      iconToShow.hidden = false;
      await animateWithClass(iconToShow, 'show');
    }

    // Show the tooltip with the new label (works whether or not it's already open via hover/focus).
    // Skipped entirely when the tooltip is disabled.
    await this.updateComplete;
    const tooltip = this.tooltip === 'none' ? null : this.activeTooltip;
    let tooltipDone: Promise<void> | null = null;
    if (tooltip) {
      tooltip.show();

      // If the user closes the tooltip themselves (e.g. by mousing away), cancel our pending hide
      // so it can't fire on top of a future hover-driven show.
      const afterHide = new Promise<void>((resolve) => {
        tooltip.addEventListener(
          'cs-after-hide',
          () => {
            if (this.feedbackTimeout !== null) {
              clearTimeout(this.feedbackTimeout);
              this.feedbackTimeout = null;
            }
            resolve();
          },
          { once: true },
        );
      });

      tooltipDone = afterHide;

      this.feedbackTimeout = window.setTimeout(() => {
        this.feedbackTimeout = null;
        // A tooltip that opens again while it hides, such as on hover, never fires cs-after-hide, so its cs-show ends
        // the wait too. waitForEvent() gives up after a while, for a tooltip that fires neither.
        tooltipDone = Promise.race([afterHide, waitForEvent(tooltip, 'cs-show')]);
        void tooltip.hide();
      }, this.feedbackDuration);
    }

    // Wait until the tooltip is fully hidden or has opened again (or the cleanup duration elapses, whichever comes
    // last) before flipping the status back. This prevents the label from changing to "Copy" while
    // the tooltip's hide animation is still running.
    setTimeout(async () => {
      if (tooltipDone) {
        await tooltipDone;
      }

      if (this.copyIcon) {
        const iconToShow = status === 'success' ? this.successIcon : this.errorIcon;
        await animateWithClass(iconToShow, 'hide');
        iconToShow.hidden = true;
        this.copyIcon.hidden = false;
        await animateWithClass(this.copyIcon, 'show');
      }

      this.status = 'rest';
      this.isCopying = false;
    }, this.feedbackDuration);
  }

  render() {
    const hasCustomTrigger = this.hasCustomTrigger;
    let showTooltip = !hasCustomTrigger && this.tooltip !== 'none';
    const triggerValue = this.tooltip === 'copy' ? 'manual' : 'hover focus';

    if (this.didSSR && !this.hasUpdated) {
      showTooltip = false;
    }

    // The default tooltip's text is the button's `aria-label`, so it does not describe the button too. A custom
    // trigger's tooltip still does, since its text is not that trigger's name.

    return html`
      <div class="copy-button__trigger" @click=${this.handleCopy}>
        <slot @slotchange=${this.handleDefaultSlotChange}></slot>
        <button
          class="button"
          part="button"
          type="button"
          id="copy-button"
          aria-label=${this.currentLabel}
          ?disabled=${this.disabled}
          ?hidden=${this.hasCustomTrigger}
        >
          <slot part="copy-icon" name="copy-icon">
            <cs-icon library="system" name="content_copy"></cs-icon>
          </slot>
          <slot part="success-icon" name="success-icon" hidden>
            <cs-icon library="system" name="check"></cs-icon>
          </slot>
          <slot part="error-icon" name="error-icon" hidden>
            <cs-icon library="system" name="close"></cs-icon>
          </slot>
        </button>

        ${
          showTooltip
            ? html`
                <cs-tooltip
                  part="feedback"
                  for="copy-button"
                  .describesAnchor=${false}
                  placement=${this.tooltipPlacement}
                  trigger=${triggerValue}
                  class=${classMap({
                    'copy-button-tooltip': true,
                    'copy-button-tooltip-success': this.status === 'success',
                    'copy-button-tooltip-error': this.status === 'error',
                  })}
                  ?disabled=${this.disabled}
                  >${this.currentLabel}</cs-tooltip
                >
              `
            : ''
        }
        <slot name="${INTERNAL_TOOLTIP_SLOT}"></slot>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-copy-button': CsCopyButton;
  }
}
