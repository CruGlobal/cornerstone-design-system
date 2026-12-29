import { html } from 'lit';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import styles from './carousel-item.styles.js';

/**
 * @summary Carousel items represent individual slides within a carousel.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/carousel-item
 *
 * @since 0.1
 * @status experimental
 *
 * @slot - The carousel item's content..
 *
 * @cssproperty [--cs-carousel-aspect-ratio=16 / 9] - The slide's aspect ratio. The carousel's property, so a value set
 *  on the carousel reaches every slide; set it on one item to change only that slide.
 *
 */
@customElement('cs-carousel-item')
export default class CsCarouselItem extends CornerstoneElement {
  static css = styles;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('role', 'group');
  }

  render() {
    return html` <slot></slot> `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-carousel-item': CsCarouselItem;
  }
}
