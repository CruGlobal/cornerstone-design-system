import { html, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { CsErrorEvent } from '../../events/error.js';
import { CsLoadEvent } from '../../events/load.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { watch } from '../../internal/watch.js';
import { LocalizeController } from '../../utilities/localize.js';
import '../icon/icon.js';
import styles from './animated-image.styles.js';

/**
 * @summary Animated images display GIFs and WEBPs with controls to play and pause them on demand. Use them when you
 *  want motion but need to give users control over when it plays.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/animated-image
 * @status stable
 * @since 0.1
 *
 * @dependency cs-icon
 *
 * @event cs-load - Emitted when the image loads successfully.
 * @event cs-error - Emitted when the image fails to load.
 *
 * @slot play-icon - Optional play icon to use instead of the default. Works best with `<cs-icon>`.
 * @slot pause-icon - Optional pause icon to use instead of the default. Works best with `<cs-icon>`.
 *
 * @csspart control-box - The container that surrounds the pause/play icons and provides their background.
 *
 * @cssproperty [--cs-animated-image-control-box-size=3rem] - The size of the icon box.
 * @cssproperty [--cs-animated-image-icon-size=calc(var(--cs-animated-image-control-box-size) * 0.625)] - The size of the play/pause icons.
 *
 * @ssr - Due to browser limitations, `<cs-animated-image>` can't render during SSR. As a fallback you can use a `<video>` tag, but its controls won't work, and the gif or webp will always auto-play.
 */
@customElement('cs-animated-image')
@warnsOnHostAria('Use the alt attribute.')
export default class CsAnimatedImage extends CornerstoneElement {
  static css = styles;

  private readonly localize = new LocalizeController(this);

  @query('.animated') animatedImage: HTMLImageElement;

  @state() frozenFrame: string;
  @state() isLoaded = false;

  /** The path to the image to load. */
  @property() src: string;

  /** A description of the image used by assistive devices. */
  @property() alt: string;

  /** Plays the animation. When this attribute is remove, the animation will pause. */
  @property({ type: Boolean, reflect: true }) play: boolean;

  private handleClick() {
    this.play = !this.play;
  }

  private handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.play = !this.play;
    }
  }

  firstUpdated(changedProperties: PropertyValues<this>) {
    if (this.didSSR) {
      const img = this.animatedImage;
      if (img && img.complete) {
        // The image has loaded prior to this element connecting, so we need to simulate error / load events respectively.
        if (img.naturalWidth > 0) {
          img.dispatchEvent(new Event('load'));
        } else {
          img.dispatchEvent(new Event('error'));
        }
      }
    }
    super.firstUpdated(changedProperties);
  }

  private handleLoad() {
    const canvas = document.createElement('canvas');
    const { width, height } = this.animatedImage;
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(this.animatedImage, 0, 0, width, height);
    this.frozenFrame = canvas.toDataURL('image/gif');

    if (!this.isLoaded) {
      this.dispatchEvent(new CsLoadEvent());
      this.isLoaded = true;
    }
  }

  private handleError() {
    this.dispatchEvent(new CsErrorEvent());
  }

  @watch('play', { waitUntilFirstUpdate: true })
  handlePlayChange() {
    // When the animation starts playing, reset the src so it plays from the beginning. Since the src is cached, this
    // won't trigger another request.
    if (this.play) {
      this.animatedImage.src = '';
      this.animatedImage.src = this.src;
    }
  }

  @watch('src')
  handleSrcChange() {
    this.isLoaded = false;
  }

  render() {
    const verb = this.localize.term(this.play ? 'pauseAnimation' : 'playAnimation');
    const label = `${verb} ${this.alt}`;

    // when SSR'ed and the component has not updated, render the frozen still image, but its invisible so it only prevents layout shifting.
    const shouldShow = (this.didSSR && !this.hasUpdated) || this.play;

    return html`
      <div
        class="animated-image"
        tabindex="0"
        role="button"
        aria-pressed=${this.play ? 'true' : 'false'}
        aria-label=${label}
        @click=${this.handleClick}
        @keydown=${this.handleKeyDown}
      >
        <img
          class="animated"
          src=${this.src}
          alt=${this.alt}
          crossorigin="anonymous"
          aria-hidden=${shouldShow ? 'false' : 'true'}
          style="visibility: hidden;"
          role="presentation"
          @load=${this.handleLoad}
          @error=${this.handleError}
        />

        ${
          this.isLoaded
            ? html`
                <img
                  class="frozen"
                  src=${this.frozenFrame}
                  alt=${this.alt}
                  aria-hidden=${this.play ? 'true' : 'false'}
                  role="presentation"
                />

                <div part="control-box" class="control-box" aria-hidden="true">
                  <slot name="play-icon">
                    <cs-icon
                      name="play_arrow"
                      library="system"
                      class="default"
                      style=${styleMap({ 'margin-inline-start': '3px' })}
                    ></cs-icon>
                  </slot>
                  <slot name="pause-icon">
                    <cs-icon name="pause" library="system" variant="fill" class="default"></cs-icon>
                  </slot>
                </div>
              `
            : ''
        }
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-animated-image': CsAnimatedImage;
  }
}
