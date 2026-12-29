import { html, isServer } from 'lit';
import { eventOptions, property, query, state } from 'lit/decorators.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { LocalizeController } from '../../utilities/localize.js';
import styles from './scroller.styles.js';

/**
 * @summary Scrollers wrap overflowing content in an accessible container with visual cues that help users recognize and
 *  navigate scrollable regions.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/scroller
 * @status stable
 * @since 0.1
 *
 * @slot - The content to show inside the scroller.
 *
 * @cssproperty [--cs-scroller-shadow-color=var(--cs-color-surface-default)] - The base color of the shadow.
 * @cssproperty [--cs-scroller-shadow-size=2rem] - The size of the shadow.
 *
 * @csspart content - The container that wraps the slotted content.
 * @csspart start-shadow - The scroll shadow shown at the start edge when more content is available, unless `without-shadow` is set.
 * @csspart end-shadow - The scroll shadow shown at the end edge when more content is available, unless `without-shadow` is set.
 */
@customElement('cs-scroller')
@warnsOnHostAria('This component has no way to set that name yet, so open an issue if you need it.')
export default class CsScroller extends CornerstoneElement {
  static css = [styles];

  private readonly localize = new LocalizeController(this);
  private resizeObserver: ResizeObserver | null = null;

  @query('#content') content: HTMLElement;

  @state() canScroll = false;

  /** The scroller's orientation. */
  @property({ reflect: true }) orientation: 'horizontal' | 'vertical' = 'horizontal';

  /** Removes the visible scrollbar. */
  @property({ attribute: 'without-scrollbar', type: Boolean, reflect: true }) withoutScrollbar = false;

  /** Removes the shadows. */
  @property({ attribute: 'without-shadow', type: Boolean, reflect: true }) withoutShadow = false;

  connectedCallback() {
    super.connectedCallback();

    // SSR guard: ResizeObserver is not available during server-side rendering
    if (!isServer) {
      this.resizeObserver = new ResizeObserver(() => this.updateScroll());
      this.resizeObserver.observe(this);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.resizeObserver?.disconnect();
  }

  private handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Home') {
      event.preventDefault();
      this.content.scrollTo({
        left: this.orientation === 'horizontal' ? 0 : undefined,
        top: this.orientation === 'vertical' ? 0 : undefined,
      });
    }

    if (event.key === 'End') {
      event.preventDefault();
      this.content.scrollTo({
        left: this.orientation === 'horizontal' ? this.content.scrollWidth : undefined,
        top: this.orientation === 'vertical' ? this.content.scrollHeight : undefined,
      });
    }
  }

  private handleSlotChange() {
    this.updateScroll();
  }

  @eventOptions({ passive: true })
  private updateScroll() {
    if (this.orientation === 'horizontal') {
      const clientWidth = Math.ceil(this.content.clientWidth);
      const scrollLeft = Math.abs(Math.ceil(this.content.scrollLeft));
      const scrollWidth = Math.ceil(this.content.scrollWidth);

      // Calculate total scrollable width
      const maxScroll = scrollWidth - clientWidth;
      this.canScroll = maxScroll > 0;

      // Calculate shadow opacities based on first/last 2% of scroll
      const startShadowOpacity = Math.min(1, scrollLeft / (maxScroll * 0.05));
      const endShadowOpacity = Math.min(1, (maxScroll - scrollLeft) / (maxScroll * 0.05));

      // Update CSS custom properties
      this.style.setProperty('--_start-shadow-opacity', String(startShadowOpacity || 0));
      this.style.setProperty('--_end-shadow-opacity', String(endShadowOpacity || 0));
    } else {
      const clientHeight = Math.ceil(this.content.clientHeight);
      const scrollTop = Math.abs(Math.ceil(this.content.scrollTop));
      const scrollHeight = Math.ceil(this.content.scrollHeight);

      // Calculate total scrollable height
      const maxScroll = scrollHeight - clientHeight;
      this.canScroll = maxScroll > 0;

      // Calculate shadow opacities based on first/last 2% of scroll
      const startShadowOpacity = Math.min(1, scrollTop / (maxScroll * 0.05));
      const endShadowOpacity = Math.min(1, (maxScroll - scrollTop) / (maxScroll * 0.05));

      // Update CSS custom properties
      this.style.setProperty('--_start-shadow-opacity', String(startShadowOpacity || 0));
      this.style.setProperty('--_end-shadow-opacity', String(endShadowOpacity || 0));
    }
  }

  render() {
    return html`
      ${
        this.withoutShadow
          ? ''
          : html`
              <div id="start-shadow" part="start-shadow" aria-hidden="true"></div>
              <div id="end-shadow" part="end-shadow" aria-hidden="true"></div>
            `
      }

      <div
        id="content"
        part="content"
        role="region"
        aria-label=${this.localize.term('scrollableRegion')}
        tabindex=${this.canScroll ? '0' : '-1'}
        @keydown=${this.handleKeyDown}
        @scroll=${this.updateScroll}
      >
        <slot @slotchange=${this.handleSlotChange}></slot>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-scroller': CsScroller;
  }
}
