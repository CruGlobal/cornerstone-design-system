import { html, isServer } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { CsRemoveEvent } from '../../events/remove.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import getText from '../../internal/get-text.js';
import sizeStyles from '../../styles/component/size.styles.js';
import variantStyles from '../../styles/component/variants.styles.js';
import { LocalizeController } from '../../utilities/localize.js';
import '../button/button.js';
import styles from './tag.styles.js';

/**
 * @summary Tags label, categorize, or represent selections with a compact visual marker. Use them for status
 *  indicators, filters, or removable chips.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/tag
 * @status stable
 * @since 0.1
 *
 * @dependency cs-button
 *
 * @slot - The tag's content. Its text is part of the remove button's accessible name, such as "Remove Marketing".
 * @slot start - An icon or avatar, such as `<cs-icon>` or `<cs-avatar>`, placed before the content and sized to the
 *  tag. The tag's text already names it, so keep it decorative.
 *
 * @event cs-remove - Emitted when the remove button is activated.
 *
 * @csspart content - The tag's content.
 * @csspart remove-button - The tag's remove button, a `<cs-button>`.
 * @csspart remove-button__button - The remove button's exported `button` part.
 */
@customElement('cs-tag')
export default class CsTag extends CornerstoneElement {
  static css = [styles, variantStyles, sizeStyles];

  private readonly localize = new LocalizeController(this);

  // A change to the text of slotted content fires no `slotchange`
  private readonly contentObserver = !isServer ? new MutationObserver(() => this.updateContentText()) : null;

  @query('slot:not([name])') private contentSlot: HTMLSlotElement;

  /** The text of the tag's content, which names the remove button */
  @state() private contentText = '';

  /** The tag's theme variant. Defaults to `neutral` if not within another element with a variant. */
  @property({ reflect: true }) variant:
    'brand' | 'neutral' | 'highlight' | 'information' | 'success' | 'warning' | 'danger' = 'neutral';

  /** The tag's visual appearance. */
  @property({ reflect: true }) appearance: 'accent' | 'filled' | 'outlined' | 'filled-outlined' = 'filled-outlined';

  /** The tag's size. */
  @property({ reflect: true }) size: 'xs' | 's' | 'm' | 'l' | 'xl' = 'm';

  /** Draws a pill-style tag with rounded edges. */
  @property({ type: Boolean, reflect: true }) pill = false;

  /** Makes the tag removable and shows a remove button. */
  @property({ attribute: 'with-remove', type: Boolean }) withRemove = false;

  connectedCallback() {
    super.connectedCallback();
    this.contentObserver?.observe(this, { characterData: true, childList: true, subtree: true });

    // Picks up changes made while the tag was out of the document
    if (this.hasUpdated) {
      this.updateContentText();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.contentObserver?.disconnect();
  }

  // Not read during the first render, so it matches the server's, which cannot see the content
  firstUpdated() {
    this.updateContentText();
  }

  private updateContentText() {
    this.contentText = getText(this.contentSlot).replace(/\s+/g, ' ').trim();
  }

  private handleRemoveClick() {
    this.dispatchEvent(new CsRemoveEvent());
  }

  render() {
    const removeLabel = this.contentText
      ? this.localize.term('removeItem', this.contentText)
      : this.localize.term('remove');

    return html`
      <slot name="start" class="start"></slot>
      <slot part="content" class="content" @slotchange=${this.updateContentText}></slot>

      ${
        this.withRemove
          ? html`
              <cs-button
                part="remove-button"
                exportparts="button:remove-button__button"
                class="remove"
                appearance="plain"
                size=${this.size}
                @click=${this.handleRemoveClick}
                tabindex="-1"
              >
                <cs-icon name="close" library="system" label=${removeLabel}></cs-icon>
              </cs-button>
            `
          : ''
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-tag': CsTag;
  }
}
