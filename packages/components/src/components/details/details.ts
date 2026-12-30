import type { PropertyValues } from 'lit';
import { html } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { CsAfterHideEvent } from '../../events/after-hide.js';
import { CsAfterShowEvent } from '../../events/after-show.js';
import { CsHideEvent } from '../../events/hide.js';
import { CsShowEvent } from '../../events/show.js';
import { animate, getCustomProperty, parseDuration, prefersReducedMotion } from '../../internal/animate.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { CornerstoneFormAssociatedElement } from '../../internal/cornerstone-form-associated-element.js';
import { customElement } from '../../internal/custom-element.js';
import { waitForEvent } from '../../internal/event.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { watch } from '../../internal/watch.js';
import { LocalizeController } from '../../utilities/localize.js';
import '../icon/icon.js';
import styles from './details.styles.js';

/**
 * @summary Details display a brief summary and expand to reveal additional content. Use them to progressively disclose
 *  information, group related FAQs, or hide advanced options.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/details
 * @status stable
 * @since 0.1
 *
 * @dependency cs-icon
 *
 * @slot - The details' main content.
 * @slot summary - The details' summary. Alternatively, you can use the `summary` attribute.
 * @slot expand-icon - Optional expand icon to use instead of the default. Works best with `<cs-icon>`.
 * @slot collapse-icon - Optional collapse icon to use instead of the default. Works best with `<cs-icon>`.
 *
 * @event cs-show - Emitted when the details opens. Cancelable.
 * @event cs-after-show - Emitted after the details opens and all animations are complete.
 * @event cs-hide - Emitted when the details closes. Cancelable.
 * @event cs-after-hide - Emitted after the details closes and all animations are complete.
 *
 * @csspart details - The component's outer wrapper.
 *                    Styles you apply to the component are automatically applied to this part, so you usually don't need to deal with it unless you need to set the `display` property.
 * @csspart header - The header that wraps both the summary and the expand/collapse icon.
 * @csspart summary - The container that wraps the summary.
 * @csspart icon - The container that wraps the expand/collapse icons.
 * @csspart content - The details content.
 *
 * @cssproperty [--cs-details-spacing=var(--cs-space-m)] - The amount of space around and between the details' content. Expects a single value.
 * @cssproperty [--cs-show-duration=var(--cs-transition-normal)] - The show duration to use when applying built-in animation classes.
 * @cssproperty [--cs-hide-duration=var(--cs-transition-normal)] - The hide duration to use when applying built-in animation classes.
 *
 * @cssstate animating - Applied when the details is animating expand/collapse.
 */
@customElement('cs-details')
@warnsOnHostAria('Use the summary attribute or slot.')
export default class CsDetails extends CornerstoneElement {
  static css = styles;

  private detailsObserver: MutationObserver;
  private readonly localize = new LocalizeController(this);

  @query('details') details: HTMLDetailsElement;
  @query('summary') header: HTMLElement;
  @query('.body') body: HTMLElement;
  @query('.expand-icon-slot') expandIconSlot: HTMLSlotElement;

  private animationGeneration = 0;

  @state() isAnimating = false;

  /**
   * Indicates whether or not the details is open. You can toggle this attribute to show and hide the details, or you
   * can use the `show()` and `hide()` methods and this attribute will reflect the details' open state.
   */
  @property({ type: Boolean, reflect: true }) open = false;

  /** The summary to show in the header. If you need to display HTML, use the `summary` slot instead. */
  @property() summary: string;

  /** Groups related details elements. When one opens, others with the same name will close. */
  @property({ reflect: true }) name: string;

  /** Disables the details so it can't be toggled. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The element's visual appearance. */
  @property({ reflect: true }) appearance: 'filled' | 'outlined' | 'filled-outlined' | 'plain' = 'outlined';

  /** The location of the expand/collapse icon. */
  @property({ attribute: 'icon-placement', reflect: true }) iconPlacement: 'start' | 'end' = 'end';

  disconnectedCallback() {
    super.disconnectedCallback();
    this.detailsObserver?.disconnect();
  }

  firstUpdated(changedProperties: PropertyValues<typeof this>) {
    super.firstUpdated(changedProperties);
    this.body.style.height = this.open ? 'auto' : '0';
    if (this.open) {
      this.details.open = true;
    }

    this.detailsObserver = new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === 'attributes' && change.attributeName === 'open') {
          if (this.details.open) {
            this.show();
          } else {
            this.hide();
          }
        }
      }
    });
    this.detailsObserver.observe(this.details, { attributes: true });
  }

  updated(changedProperties: PropertyValues<this>) {
    if (changedProperties.has('isAnimating')) {
      this.customStates.set('animating', this.isAnimating);
    }
  }

  private handleSummaryClick(event: MouseEvent) {
    const eventPath = event.composedPath() as HTMLElement[];

    // Check if any element in the path is interactive
    const hasInteractiveElement = eventPath.some((element) => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }

      // Check native interactive elements
      const tagName = element.tagName.toLowerCase();
      if (['a', 'button', 'input', 'textarea', 'select'].includes(tagName)) {
        return true;
      }

      // Check for Cornerstone form controls
      if (element instanceof CornerstoneFormAssociatedElement) {
        return !('disabled' in element) || !element.disabled;
      }

      return false;
    });

    if (hasInteractiveElement) {
      // Let interactive elements handle their own clicks, fixes #309
      return;
    }

    event.preventDefault();

    if (!this.disabled) {
      if (this.open) {
        this.hide();
      } else {
        this.show();
      }
      this.header.focus();
    }
  }

  private handleSummaryKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();

      if (this.open) {
        this.hide();
      } else {
        this.show();
      }
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.hide();
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.show();
    }
  }

  /** Closes other <cs-details> elements in the same document when they have the same name. */
  private closeOthersWithSameName() {
    if (!this.name) {
      return;
    }

    const root = this.getRootNode() as Document | ShadowRoot;
    const otherDetails = root.querySelectorAll<CsDetails>(`cs-details[name="${this.name}"]`);

    otherDetails.forEach((detail) => {
      if (detail !== this && detail.open) {
        detail.open = false;
      }
    });
  }

  @watch('open', { waitUntilFirstUpdate: true })
  async handleOpenChange() {
    if (this.open) {
      this.details.open = true;
      // Show
      const csShow = new CsShowEvent();
      this.dispatchEvent(csShow);
      if (csShow.defaultPrevented) {
        this.open = false;
        this.details.open = false;
        return;
      }

      // Claim the animation only once the show is going ahead. A cancelled show must leave a running hide to finish.
      const generation = ++this.animationGeneration;

      // Close other details with the same name
      this.closeOthersWithSameName();

      this.isAnimating = true;
      const duration = prefersReducedMotion()
        ? 0
        : parseDuration(getCustomProperty(this.body, '--cs-show-duration', '--cs-transition-normal'));
      // We can't animate to 'auto', so use the scroll height for now
      await animate(
        this.body,
        [
          { height: '0', opacity: '0' },
          { height: `${this.body.scrollHeight}px`, opacity: '1' },
        ],
        {
          duration,
          easing: 'linear',
        },
      );

      // If a newer animation has started, handle the final state
      if (this.animationGeneration !== generation) {
        return;
      }

      this.body.style.height = 'auto';
      this.isAnimating = false;

      this.dispatchEvent(new CsAfterShowEvent());
    } else {
      // Hide
      const csHide = new CsHideEvent();
      this.dispatchEvent(csHide);
      if (csHide.defaultPrevented) {
        this.details.open = true;
        this.open = true;
        return;
      }

      // Claim the animation only once the hide is going ahead. A cancelled hide must leave a running show to finish.
      const generation = ++this.animationGeneration;

      this.isAnimating = true;
      const duration = prefersReducedMotion()
        ? 0
        : parseDuration(getCustomProperty(this.body, '--cs-hide-duration', '--cs-transition-normal'));
      // We can't animate from 'auto', so use the scroll height for now
      await animate(
        this.body,
        [
          { height: `${this.body.scrollHeight}px`, opacity: '1' },
          { height: '0', opacity: '0' },
        ],
        { duration, easing: 'linear' },
      );

      // If a newer animation has started, handle the final state
      if (this.animationGeneration !== generation) {
        return;
      }

      this.body.style.height = '0';
      this.isAnimating = false;
      this.details.open = false;
      this.dispatchEvent(new CsAfterHideEvent());
    }
  }

  /** Shows the details. */
  async show() {
    if (this.open || this.disabled) {
      return undefined;
    }

    this.open = true;
    return waitForEvent(this, 'cs-after-show');
  }

  /** Hides the details */
  async hide() {
    if (!this.open || this.disabled) {
      return undefined;
    }

    this.open = false;
    return waitForEvent(this, 'cs-after-hide');
  }

  render() {
    const isRtl = !this.hasUpdated ? this.dir === 'rtl' : this.localize.dir() === 'rtl';

    return html`
      <details part="details">
        <summary
          part="header"
          role="button"
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls="content"
          aria-disabled=${this.disabled ? 'true' : 'false'}
          tabindex=${this.disabled ? '-1' : '0'}
          @click=${this.handleSummaryClick}
          @keydown=${this.handleSummaryKeyDown}
        >
          <slot name="summary" part="summary">${this.summary}</slot>

          <span part="icon">
            <slot name="expand-icon">
              <cs-icon library="system" name=${isRtl ? 'keyboard_arrow_left' : 'keyboard_arrow_right'}></cs-icon>
            </slot>
            <slot name="collapse-icon">
              <cs-icon library="system" name=${isRtl ? 'keyboard_arrow_left' : 'keyboard_arrow_right'}></cs-icon>
            </slot>
          </span>
        </summary>

        <div
          class=${classMap({
            body: true,
            animating: this.isAnimating,
          })}
          role="region"
          aria-labelledby="header"
        >
          <slot part="content" id="content" class="content"></slot>
        </div>
      </details>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-details': CsDetails;
  }
}
