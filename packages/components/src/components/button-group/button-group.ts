import { html } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import type CsButton from '../button/button.js';
import styles from './button-group.styles.js';

/**
 * @summary Button groups combine related buttons into a single visual unit. Use them for toolbars, segmented controls,
 *  or any set of actions that belong together.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/button-group
 * @status stable
 * @since 0.1
 *
 * @slot - One or more `<cs-button>` elements to display in the button group.
 *
 */
@customElement('cs-button-group')
@warnsOnHostAria()
export default class CsButtonGroup extends CornerstoneElement {
  static css = [styles];

  @query('slot') defaultSlot: HTMLSlotElement;

  @state() disableRole = false;
  @state() hasOutlined = false;

  /**
   * A label to use for the button group. This won't be displayed on the screen, but it will be announced by assistive
   * devices when interacting with the control and is strongly recommended.
   */
  @property() label = '';

  /** The button group's orientation. */
  @property({ reflect: true }) orientation: 'horizontal' | 'vertical' = 'horizontal';

  private handleFocus(event: Event) {
    const button = findButton(event.target as HTMLElement);
    button?.classList.add('button-focus');
  }

  private handleBlur(event: Event) {
    const button = findButton(event.target as HTMLElement);
    button?.classList.remove('button-focus');
  }

  private handleMouseOver(event: Event) {
    const button = findButton(event.target as HTMLElement);
    button?.classList.add('button-hover');
  }

  private handleMouseOut(event: Event) {
    const button = findButton(event.target as HTMLElement);
    button?.classList.remove('button-hover');
  }

  render() {
    // The role and name go on a div, not the slot: Chromium and Firefox give a named slot an empty name
    return html`
      <div class="button-group" role="${this.disableRole ? 'presentation' : 'group'}" aria-label=${this.label}>
        <slot
          @focusout=${this.handleBlur}
          @focusin=${this.handleFocus}
          @mouseover=${this.handleMouseOver}
          @mouseout=${this.handleMouseOut}
        ></slot>
      </div>
    `;
  }
}

function findButton(el: HTMLElement) {
  const selector = 'cs-button';

  // The button could be the target element or a child of it (e.g. a dropdown or tooltip anchor)
  return (el.closest(selector) ?? el.querySelector(selector)) as CsButton;
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-button-group': CsButtonGroup;
  }
}
