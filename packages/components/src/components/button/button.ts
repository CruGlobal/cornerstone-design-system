import { isServer } from 'lit';
import type { PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { html, literal } from 'lit/static-html.js';
import { CsInvalidEvent } from '../../events/invalid.js';
import {
  type AriaContract,
  AriaContractController,
  type AriaRelation,
  type AriaState,
} from '../../internal/aria-contract.js';
import { CornerstoneFormAssociatedElement } from '../../internal/cornerstone-form-associated-element.js';
import { customElement } from '../../internal/custom-element.js';
import { describeElement } from '../../internal/describe-element.js';
import { warnsOnHostAria } from '../../internal/host-aria-warning.js';
import { followTurboSend } from '../../internal/turbo-send.js';
import { MirrorValidator } from '../../internal/validators/mirror-validator.js';
import { watch } from '../../internal/watch.js';
import sizeStyles from '../../styles/component/size.styles.js';
import variantStyles from '../../styles/component/variants.styles.js';
import { LocalizeController } from '../../utilities/localize.js';
import '../icon/icon.js';
import type CsIcon from '../icon/icon.js';
import '../spinner/spinner.js';
import styles from './button.styles.js';

const hiddenStyles = {
  position: 'absolute',
  width: '0',
  height: '0',
  'clip-path': 'inset(50%)',
  overflow: 'hidden',
  'white-space': 'nowrap',
};

// htmx 2 puts this property on every form on its page, even one with no `hx-*` attribute. It never reads
// `event.submitter`, and learns which button was used last, submit or reset, from a click on a native one. htmx 4 has no
// such mark and needs no help, because it reads `event.submitter`.
const htmx2Mark = 'htmx-internal-data';

/**
 * @summary Buttons represent actions the user can take, such as submitting a form, opening a dialog, or navigating to
 *  another page.
 * @documentation https://cruglobal.github.io/cornerstone-design-system/components/button
 * @status stable
 * @since 0.1
 *
 * @dependency cs-icon
 * @dependency cs-spinner
 *
 * @event blur - Emitted when the button loses focus.
 * @event focus - Emitted when the button gains focus.
 * @event cs-invalid - Emitted when the form control has been checked for validity and its constraints aren't satisfied.
 *
 * @slot - The button's label.
 * @slot start - An element, such as `<cs-icon>`, placed before the label.
 * @slot end - An element, such as `<cs-icon>`, placed after the label.
 *
 * @csspart button - The component's outer wrapper.
 * @csspart start - The container that wraps the `start` slot.
 * @csspart label - The button's label.
 * @csspart end - The container that wraps the `end` slot.
 * @csspart caret - The button's caret icon, a `<cs-icon>` element.
 * @csspart spinner - The spinner that shows when the button is in the loading state.
 *
 * @cssstate disabled - Applied when the button is disabled.
 * @cssstate icon-button - Applied when the button contains only a `<cs-icon>` with no other content.
 * @cssstate link - Applied when the button is rendered as a link (i.e. `href` is set).
 * @cssstate loading - Applied when the button is in the loading state.
 *
 * @cssproperty [--cs-button-justify-content=center] - Where a one-row button places its content along the row, as a
 *  `justify-content` value. Icon-only and vertical buttons ignore it.
 * @cssproperty [--cs-button-stacked-gap=0.25em] - The space between `start`, the label, and `end` or the caret in a
 *  stacked button. Applies only to a vertical button that isn't icon-only.
 * @cssproperty [--cs-button-stacked-padding-block=var(--cs-form-control-padding-block)] - A stacked button's block
 *  padding. Applies only to a vertical button that isn't icon-only.
 * @cssproperty [--cs-button-stacked-padding-inline=var(--cs-form-control-padding-inline)] - A stacked button's inline
 *  padding. Applies only to a vertical button that isn't icon-only.
 */
@customElement('cs-button')
@warnsOnHostAria()
export default class CsButton extends CornerstoneFormAssociatedElement implements AriaContract {
  static shadowRootOptions = { ...CornerstoneFormAssociatedElement.shadowRootOptions, delegatesFocus: true };
  static css = [styles, variantStyles, sizeStyles];

  static get validators() {
    return [...super.validators, MirrorValidator()];
  }

  assumeInteractionOn = ['click'];
  private readonly localize = new LocalizeController(this);
  private readonly ariaContract = new AriaContractController(this, () => this.button);
  // A second click can start a send before the first one ends, so busy lasts until all of them have ended.
  private readonly sends = new Set<HTMLElement>();
  private acceptedClick?: Event;
  // What the button was when that click ended, which is what a native button acts on. One that is disabled or a link by
  // then does nothing, so it counts as "button".
  private clickType: 'button' | 'submit' | 'reset' = 'button';

  @query('.button') button: HTMLButtonElement | HTMLLinkElement;
  @query('slot:not([name])') labelSlot: HTMLSlotElement;
  @query('slot[name="end"]') private endSlot: HTMLSlotElement;

  @state() invalid = false;
  @state() isIconButton = false;
  // Not `loading`, which reflects: Turbo's copy of the page would keep it, and a morph would take it away mid-send.
  @state() private isSending = false;

  @property() title = ''; // make reactive to pass through

  /** The button's theme variant. Defaults to `neutral` if not within another element with a variant. */
  @property({ reflect: true }) variant:
    'neutral' | 'brand' | 'highlight' | 'information' | 'success' | 'warning' | 'danger' = 'neutral';

  /** The button's visual appearance. */
  @property({ reflect: true }) appearance: 'accent' | 'filled' | 'outlined' | 'filled-outlined' | 'plain' = 'accent';

  /** The button's size. */
  @property({ reflect: true }) size: 'xs' | 's' | 'm' | 'l' | 'xl' = 'm';

  /**
   * Lays the button's content out in a row, or stacks it in a column: `start` above the label, `end` and the caret
   * below it. An icon-only button ignores it. When vertical, only a `<cs-badge>` belongs in `end`.
   */
  @property({ reflect: true }) orientation: 'horizontal' | 'vertical' = 'horizontal';

  /**
   * Draws the button with a caret. Used to indicate that the button triggers a dropdown menu or similar behavior. The
   * caret hides anything in `end` except a `<cs-badge>`.
   */
  @property({ attribute: 'with-caret', type: Boolean, reflect: true }) withCaret = false;

  /**
   * Makes the button a toggle and says whether it is on: `"true"` is pressed and `"false"` is not pressed. Leave it
   * unset for any other button. It takes a string, so a bare `pressed` attribute does nothing. Rendered as
   * `aria-pressed` on the inner `<button>`, and ignored when `href` is set. The button looks the same either way, so
   * show the state yourself, with more than color, and keep the label the same.
   */
  @property({ reflect: true }) pressed?: 'true' | 'false';

  /** Disables the button. */
  @property({ type: Boolean }) disabled = false;

  /**
   * Draws the button in a loading state, and clicking it does nothing, though a middle click still opens a link button.
   * When a click on a `type="submit"` button makes Turbo send its form, that button does the same on its own until the
   * send ends, and this property doesn't change. For other sends, set it in the form's `submit` listener, not in a
   * `click` listener: a form with an invalid field isn't sent, and the button would stay loading.
   */
  @property({ type: Boolean, reflect: true }) loading = false;

  /** Draws a pill-style button with rounded edges. */
  @property({ type: Boolean, reflect: true }) pill = false;

  /**
   * The type of button. Note that the default value is `button` instead of `submit`, which is opposite of how native
   * `<button>` elements behave. When the type is `submit`, the button will submit the surrounding form.
   * As with a native button, `event.preventDefault()` in a `click` listener stops the submit or reset, and disabling the
   * button there does too. To show that a form is being sent, set `loading` in the form's `submit` listener. This
   * attribute is ignored when `href` is present.
   */
  @property() type: 'button' | 'submit' | 'reset' = 'button';

  /**
   * The name of the button, submitted as a name/value pair with form data, but only when this button is the submitter.
   * This attribute is ignored when `href` is present.
   */
  @property({ reflect: true }) name: string;

  /**
   * The value of the button, submitted as a pair with the button's name as part of the form data, but only when this
   * button is the submitter. This attribute is ignored when `href` is present.
   */
  @property({ reflect: true }) value: string;

  /**
   * When set, the underlying button will be rendered as an `<a>` with this `href` instead of a `<button>`. While the
   * button is disabled, the `<a>` has no `href`, so the link can't be opened. To cancel a click,
   * call `event.preventDefault()`: disabling the button in its own `click` listener doesn't always stop the link. To
   * follow a link once, disable the button in a `setTimeout()` inside the listener.
   */
  @property({ reflect: true }) href: string;

  /** Tells the browser where to open the link. Only used when `href` is present. */
  @property() target: '_blank' | '_parent' | '_self' | '_top';

  /** When using `href`, this attribute will map to the underlying link's `rel` attribute. */
  @property() rel?: string;

  /** Tells the browser to download the linked file as this filename. Only used when `href` is present. */
  @property() download?: string;

  /**
   * The "form owner" to associate the button with. If omitted, the closest containing form will be used instead. The
   * value of this attribute must be an id of a form in the same document or shadow root as the button.
   */

  /**
   * Used to override the form owner's `action` attribute. It takes a URL. A function, as in React 19, is ignored with a
   * console warning, and the form's own action runs instead.
   */
  @property({ attribute: 'formaction' }) formAction: string;

  /** Used to override the form owner's `enctype` attribute. */
  @property({ attribute: 'formenctype' })
  formEnctype: 'application/x-www-form-urlencoded' | 'multipart/form-data' | 'text/plain';

  /**
   * Used to override the form owner's `method` attribute. `dialog` closes the native `<dialog>` around the form and sends
   * nothing.
   */
  @property({ attribute: 'formmethod' }) formMethod: 'post' | 'get' | 'dialog';

  /** Used to override the form owner's `novalidate` attribute. */
  @property({ attribute: 'formnovalidate', type: Boolean }) formNoValidate: boolean;

  /** Used to override the form owner's `target` attribute. */
  @property({ attribute: 'formtarget' }) formTarget: '_self' | '_blank' | '_parent' | '_top' | string;

  protected willUpdate(changedProperties: PropertyValues<this>) {
    // The base class puts back a reflected property's first value when it is cleared, but unset is a real state here.
    this.initialReflectedProperties.delete('pressed');
    super.willUpdate(changedProperties);
  }

  requestUpdate(...args: Parameters<CornerstoneFormAssociatedElement['requestUpdate']>) {
    super.requestUpdate(...args);
    // Lit calls this as soon as a property is set.
    if (args[0] === 'type' && this.hasUpdated) {
      this.syncInnerType();
    }
    // An event has a phase only while its listeners run.
    if (this.acceptedClick?.eventPhase) {
      this.clickType = this.actingType();
    }
  }

  firstUpdated(changedProperties: PropertyValues<this>) {
    super.firstUpdated(changedProperties);
    this.syncInnerType();
    const staleLink = this.isLink() && this.button.hasAttribute('aria-disabled') !== this.disabled;
    const stalePressed = this.button.getAttribute('aria-pressed') !== (this.pressedState() ?? null);
    if (staleLink || stalePressed) {
      this.requestUpdate();
    }
  }

  // The browser acts on the inner button's type at the end of the click, so it can't wait for the next render: a script or
  // a click listener may have just changed it. Hydration doesn't correct the server's type either.
  private syncInnerType() {
    if (this.button.localName === 'button') {
      this.button.setAttribute('type', this.innerType());
    }
  }

  // A native button with no type, or one it doesn't know, submits. This one does nothing, like its default.
  private innerType() {
    return this.type === 'submit' || this.type === 'reset' ? this.type : 'button';
  }

  private actingType() {
    return this.disabled || this.isLink() ? 'button' : this.innerType();
  }

  // The form is sent with a native button beside this one, so `event.submitter`, its data and Turbo see a real button.
  private constructLightDOMButton(type: 'submit' | 'reset') {
    const button = document.createElement('button');

    for (const attribute of this.attributes) {
      // Inline handlers belong to this button, not to its stand-in. Each is also a property, unlike an app's own `on*` name.
      const isHandler = attribute.name.startsWith('on') && attribute.name in button;
      if (attribute.name === 'style' || isHandler) {
        continue;
      }
      // Not setAttribute(), which throws on names that only the HTML parser takes, such as Alpine's `@click`.
      button.setAttributeNode(attribute.cloneNode() as Attr);
    }

    // The properties, because React sets those and not the attributes. Setting an attribute sets its property too.
    const values: Record<string, unknown> = {
      name: this.name === '' ? undefined : this.name,
      value: this.value,
      formaction: this.formAction,
      formenctype: this.formEnctype,
      formmethod: this.formMethod,
      formtarget: this.formTarget,
    };
    for (const [name, value] of Object.entries(values)) {
      // React sets false for `value={isDraft && 'yes'}`, and 19 takes a function as `formAction`.
      if (value === undefined || value === null || value === false || typeof value === 'function') {
        button.removeAttribute(name);
      } else {
        button.setAttribute(name, String(value));
      }
    }
    if (typeof this.formAction === 'function') {
      console.warn(
        `The formAction of a <cs-button> takes a URL, not a function, so the form's own action runs instead. Handle ` +
          `this button in the form's submit listener. Found on: ${describeElement(this)}`,
      );
    }
    button.formNoValidate = Boolean(this.formNoValidate);

    button.type = type;
    // The button may have been disabled since the click, and a disabled one adds no name and value.
    button.disabled = false;
    for (const [name, value] of Object.entries(hiddenStyles)) {
      button.style.setProperty(name, value, 'important');
    }

    return button;
  }

  private handleClick(event: PointerEvent) {
    // Prevent disabled and loading buttons from being clicked
    if (this.disabled || this.isBusy()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    // The browser follows the link, even if a listener clears `href` during the click.
    if ((event.currentTarget as Element).localName === 'a') {
      return;
    }

    this.acceptedClick = event;
    const clicked = event.composedPath()[0] as Node;
    this.clickType = this.actingType();
    // By now the browser has acted on the click, if it is going to.
    setTimeout(() => {
      if (this.acceptedClick !== event) {
        return;
      }
      this.acceptedClick = undefined;

      // WebKit does nothing when a listener or a render replaced the clicked child, as `<b>Saving</b>` for
      // `<span>Save</span>` does. Any other click it skips, a native button skips too.
      const type = this.clickType;
      if (type !== 'button' && !event.defaultPrevented && !clicked.isConnected && this.isConnected) {
        this.actOnForm(type);
      }
    });
  }

  // The browser submits or resets the inner form once a click has reached every listener and none canceled it, which is
  // when a native button would act on the real form.
  private handleInnerFormAction(event: Event) {
    event.preventDefault();

    // A listener may set `loading` during a click that should still send. But when one above the button stops a click
    // on a busy button, handleClick() never sees it, so only a click it accepted counts.
    const isAccepted = this.acceptedClick?.defaultPrevented === false;
    this.acceptedClick = undefined;
    if (this.actingType() !== 'button' && (!this.isBusy() || isAccepted)) {
      this.actOnForm(event.type as 'submit' | 'reset');
    }
  }

  private actOnForm(type: 'submit' | 'reset') {
    const form = this.getForm();
    if (!form) {
      return;
    }

    if (type === 'reset' && !(htmx2Mark in form)) {
      // From the prototype, because a field named "reset" hides the form's own method.
      HTMLFormElement.prototype.reset.call(form);
    } else {
      this.useLightDOMButton(type);
    }
  }

  private useLightDOMButton(type: 'submit' | 'reset') {
    const lightDOMButton = this.constructLightDOMButton(type);
    followTurboSend(lightDOMButton, (isSending) => {
      if (isSending) {
        this.sends.add(lightDOMButton);
      } else {
        this.sends.delete(lightDOMButton);
      }
      this.isSending = this.sends.size > 0;
    });

    // From the prototype, because a field named "appendChild" hides the form's own method.
    Node.prototype.appendChild.call(this.parentNode!, lightDOMButton);
    const { form } = lightDOMButton;
    if (type === 'reset' || (form && htmx2Mark in form)) {
      lightDOMButton.click();
    } else if (form) {
      // Not click(), which every click listener above this button would hear a second time.
      HTMLFormElement.prototype.requestSubmit.call(form, lightDOMButton);
    }
    lightDOMButton.remove();
  }

  private handleInvalid() {
    this.dispatchEvent(new CsInvalidEvent());
  }

  private handleLabelSlotChange() {
    const nodes = this.labelSlot.assignedNodes({ flatten: true });
    let hasIconLabel = false;
    let hasIcon = false;
    let hasText = false;
    let hasOtherElements = false;

    // Check all slotted nodes
    [...nodes].forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const element = node as HTMLElement;

        if (element.localName === 'cs-icon') {
          hasIcon = true;
          if (!hasIconLabel) {
            const iconLabel = (element as CsIcon).label;
            hasIconLabel = typeof iconLabel === 'string' && iconLabel.length > 0;
          }
        } else {
          // Any other element type means it's not an icon button
          hasOtherElements = true;
        }
      } else if (node.nodeType === Node.TEXT_NODE) {
        // Check if text node has actual content
        const text = node.textContent?.trim() || '';
        if (text.length > 0) {
          hasText = true;
        }
      }
    });

    // It's only an icon button if there's an icon and nothing else
    this.isIconButton = hasIcon && !hasText && !hasOtherElements;
    this.customStates.set('icon-button', this.isIconButton);

    if (this.isIconButton && !hasIconLabel) {
      console.warn(
        'Icon buttons must have a label for screen readers. Add <cs-icon label="..."> to remove this warning.',
        this,
      );
    }
  }

  private handleEndSlotChange() {
    this.warnOfStackedEnd();
  }

  // A badge escapes the stack by pinning to the corner; anything else in `end` lands under the label.
  private warnOfStackedEnd() {
    // A caret hides everything in `end` but a badge, so nothing lands under the label.
    if (this.orientation !== 'vertical' || this.isIconButton || this.withCaret) {
      return;
    }

    const elements = this.endSlot.assignedElements({ flatten: true });
    if (elements.some((element) => element.localName !== 'cs-badge')) {
      console.warn(
        'Only a <cs-badge> belongs in the end slot of a vertical button, so move other elements out of it or set orientation="horizontal".',
        this,
      );
    }
  }

  private isBusy() {
    // Only while it is still a submit button: a morph can turn this element into another button or a link mid-send.
    return this.loading || (this.isSending && this.type === 'submit' && !this.isLink());
  }

  private isButton() {
    return this.href ? false : true;
  }

  private isLink() {
    return this.href ? true : false;
  }

  // Hydration never rewrites the server's attributes, so the first render repeats them and firstUpdated() catches up.
  private serverRendered() {
    return !isServer && this.didSSR && !this.hasUpdated ? this.button : null;
  }

  private isLinkDisabled() {
    const serverLink = this.serverRendered();
    return serverLink ? serverLink.hasAttribute('aria-disabled') : this.disabled;
  }

  // A bare `pressed` attribute is an empty string, which is not an ARIA token.
  private pressedState() {
    const pressed = this.pressed as string | undefined;
    return this.isLink() || pressed === '' ? undefined : pressed;
  }

  @watch('disabled', { waitUntilFirstUpdate: true })
  handleDisabledChange() {
    this.customStates.set('disabled', this.disabled);
    this.updateValidity();
  }

  @watch('href')
  handleHrefChange() {
    this.customStates.set('link', this.isLink());
  }

  @watch(['loading', 'isSending', 'type', 'href'])
  handleLoadingChange() {
    this.customStates.set('loading', this.isBusy());
  }

  // The first render is covered by the end slot's slotchange, so this only catches a later change.
  @watch(['orientation', 'withCaret'], { waitUntilFirstUpdate: true })
  handleEndLayoutChange() {
    this.warnOfStackedEnd();
  }

  setValue(..._args: Parameters<CornerstoneFormAssociatedElement['setValue']>) {
    // This is just a stub. We don't ever actually want to set a value on the form. That happens when the button is clicked and added
    // via the light dom button.
  }

  /** @internal Part of `AriaContract`, for other Cornerstone components. */
  addAriaRelation(relation: AriaRelation, element: Element) {
    this.ariaContract.addRelation(relation, element);
  }

  /** @internal Part of `AriaContract`, for other Cornerstone components. */
  removeAriaRelation(relation: AriaRelation, element: Element) {
    this.ariaContract.removeRelation(relation, element);
  }

  /** @internal Part of `AriaContract`, for other Cornerstone components. */
  setAriaState(state: AriaState, value: string | null) {
    this.ariaContract.setState(state, value);
  }

  /** Simulates a click on the button. */
  click() {
    this.button.click();
  }

  /** Sets focus on the button. */
  focus(options?: FocusOptions) {
    this.button.focus(options);
  }

  /** Removes focus from the button. */
  blur() {
    this.button.blur();
  }

  render() {
    const isLink = this.isLink();
    const serverButton = this.serverRendered();
    const pressed = serverButton ? serverButton.getAttribute('aria-pressed') : this.pressedState();
    const isDisabled = isLink ? this.isLinkDisabled() : this.disabled;
    // Inside a disabled fieldset the link still takes the pointer, so an href would open from a middle click.
    const isDisabledLink = isLink && isDisabled;
    const isEnabledLink = isLink && !isDisabled;
    // Firefox reads `rel` after the click, so dropping it from a link disabled right after one would lose `noreferrer`.
    const tag = isLink ? literal`a` : literal`button`;
    return html`
      <${tag}
        part="button"
        class=${classMap({
          button: true,
          caret: this.withCaret,
          disabled: isDisabled,
          loading: this.isBusy(),
          rtl: this.localize.dir() === 'rtl',
          'is-icon-button': this.isIconButton,
        })}
        ?disabled=${ifDefined(isLink ? undefined : this.disabled)}
        type=${ifDefined(isLink ? undefined : this.innerType())}
        form=${ifDefined(isLink ? undefined : 'form')}
        title=${this.title /* An empty title prevents browser validation tooltips from appearing on hover */}
        name=${ifDefined(isLink ? undefined : this.name)}
        value=${ifDefined(isLink ? undefined : this.value)}
        href=${ifDefined(isEnabledLink ? this.href : undefined)}
        target=${ifDefined(isEnabledLink ? this.target : undefined)}
        download=${ifDefined(isEnabledLink ? this.download : undefined)}
        rel=${ifDefined(isLink && this.rel ? this.rel : undefined)}
        role=${ifDefined(isLink ? (isDisabledLink ? 'link' : undefined) : 'button')}
        aria-disabled=${ifDefined(isDisabledLink ? 'true' : undefined)}
        aria-busy=${this.isBusy() ? 'true' : 'false'}
        aria-pressed=${ifDefined(pressed)}
        tabindex=${isDisabled ? '-1' : '0'}
        @invalid=${this.isButton() ? this.handleInvalid : null}
        @click=${this.handleClick}
      >
        <slot name="start" part="start" class="start"></slot>
        <slot part="label" class="label" @slotchange=${this.handleLabelSlotChange}></slot>
        <slot name="end" part="end" class="end" @slotchange=${this.handleEndSlotChange}></slot>
        ${
          this.withCaret
            ? html` <cs-icon part="caret" class="caret" library="system" name="keyboard_arrow_down"></cs-icon> `
            : ''
        }
        ${this.isBusy() ? html`<cs-spinner part="spinner"></cs-spinner>` : ''}
      </${tag}>
      ${
        // Turns the inner button's own submit or reset into a call to handleInnerFormAction(). "dialog" sends nothing if
        // someone clicks before this script runs.
        isLink
          ? ''
          : html`<form
              id="form"
              method="dialog"
              hidden
              novalidate
              @submit=${this.handleInnerFormAction}
              @reset=${this.handleInnerFormAction}
            ></form>`
      }
    `;
  }
}

// The change-in-update warning is required for this component because the form-associated base class calls
// updateValidity() in firstUpdated(), which triggers requestUpdate('validity') to sync the validation state after the
// first render when the validation target is available. Additionally, the label slot's slotchange handler sets the
// isIconButton state property to detect icon-only buttons after slot content is available. See https://lit.dev/docs/tools/development/#development-build-runtime-warnings
CsButton.disableWarning?.('change-in-update');

declare global {
  interface HTMLElementTagNameMap {
    'cs-button': CsButton;
  }
}
