import { html } from 'lit';
import { property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { CsErrorEvent } from '../../events/error.js';
import CornerstoneElement from '../../internal/cornerstone-element.js';
import { customElement } from '../../internal/custom-element.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { watch } from '../../internal/watch.js';
import '../icon/icon.js';
import styles from './avatar.styles.js';

/**
 * @summary Avatars represent a person or object with an image, initials, or icon. Use them in lists, comments, and
 *  profiles to give users visual context at a glance.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/avatar
 * @status stable
 * @since 0.1
 *
 * @dependency cs-icon
 *
 * @slot icon - The default icon to use when no image or initials are present. Works best with `<cs-icon>`.
 *
 * @event cs-error - The image could not be loaded. This may because of an invalid URL, a temporary network condition, or some
 * unknown cause.
 *
 * @csspart icon - The container that wraps the avatar's icon.
 * @csspart initials - The container that wraps the avatar's initials.
 * @csspart image - The avatar image. Only shown when the `image` attribute is set.
 *
 * @cssproperty [--cs-avatar-size=3rem] - The size of the avatar, as a length such as `4rem` or `2em`. An `em` follows the
 *  text around the avatar. The value always needs a unit, even for zero (`0px`). Percentages are not supported.
 */
@customElement('cs-avatar')
@warnsOnHostAria()
export default class CsAvatar extends CornerstoneElement {
  static css = styles;

  @state() private hasError = false;

  /** The image source to use for the avatar. */
  @property() image = '';

  /**
   * A label to use to describe the avatar to assistive devices. Leave it out when nearby text already names the person
   * or object: an avatar with no label is hidden from assistive devices, though WebKit still exposes its text. An avatar
   * that is all a button or link holds needs a label, because it is the control's only name. A slotted icon's own
   * label does not count: it is hidden when the avatar has no label.
   */
  @property() label = '';

  /** Initials to use as a fallback when no image is available (1-2 characters max recommended). */
  @property() initials = '';

  /** Indicates how the browser should load the image. */
  @property() loading: 'eager' | 'lazy' = 'eager';

  /** The shape of the avatar. */
  @property({ reflect: true }) shape: 'circle' | 'square' | 'rounded' = 'circle';

  @watch('image')
  handleImageChange() {
    // Reset the error when a new image is provided
    this.hasError = false;
  }

  private handleImageLoadError() {
    this.hasError = true;
    this.dispatchEvent(new CsErrorEvent());
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.didSSR) {
      const img = this.shadowRoot?.querySelector?.('img');
      if (img && img.complete && img.naturalWidth <= 0) {
        // Assume the image errored
        this.updateComplete.then(() => {
          this.handleImageLoadError();
        });
      }
    }
  }

  render() {
    // Named by the label, or decorative without one, like cs-icon.
    const role = ifDefined(this.label ? 'img' : undefined);
    const ariaLabel = ifDefined(this.label || undefined);
    const ariaHidden = ifDefined(this.label ? undefined : 'true');

    const avatarWithImage = html`
      <img
        part="image"
        class="image"
        src="${this.image}"
        loading="${this.loading}"
        role=${role}
        aria-label=${ariaLabel}
        aria-hidden=${ariaHidden}
        @error="${this.handleImageLoadError}"
      />
    `;

    let avatarWithoutImage: ReturnType<typeof html>;

    if (this.initials) {
      // Kept on one line, because an inherited `white-space: pre` would show the line breaks Prettier adds.
      // prettier-ignore
      avatarWithoutImage = html`<div part="initials" class="initials" role=${role} aria-label=${ariaLabel} aria-hidden=${ariaHidden}>${this.initials}</div>`;
    } else {
      avatarWithoutImage = html`
        <div part="icon" class="icon" role=${role} aria-label=${ariaLabel} aria-hidden=${ariaHidden}>
          <slot name="icon"><cs-icon name="person" library="system"></cs-icon></slot>
        </div>
      `;
    }

    return html` ${this.image && !this.hasError ? avatarWithImage : avatarWithoutImage} `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cs-avatar': CsAvatar;
  }
}
