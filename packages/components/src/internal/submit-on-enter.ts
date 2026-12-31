import type CsButton from '../components/button/button.js';
import type { CornerstoneFormAssociatedElement } from './cornerstone-form-associated-element.js';

export function submitOnEnter<T extends HTMLElement>(event: KeyboardEvent, el: T) {
  // Not Shift: a native field sends the form on Shift+Enter in every browser. They disagree about the other three.
  const hasModifier = event.metaKey || event.ctrlKey || event.altKey;

  // Pressing enter when focused on an input should submit the form like a native input, but we wait a tick before
  // submitting to allow users to cancel the keydown event if they need to
  if (event.key === 'Enter' && !hasModifier) {
    // setTimeout in case the event is caught higher up in the tree and defaultPrevented
    setTimeout(() => {
      //
      // When using an Input Method Editor (IME), pressing enter will cause the form to submit unexpectedly. One way
      // to check for this is to look at event.isComposing, which will be true when the IME is open. Safari has already
      // set it back to false by the Enter that accepts a suggestion, but gives that key the code 229.
      //
      // See https://github.com/shoelace-style/shoelace/pull/988
      //
      if (!event.defaultPrevented && !event.isComposing && event.keyCode !== 229) {
        submitForm(el);
      }
    });
  }
}

export function submitForm(el: HTMLElement | CornerstoneFormAssociatedElement) {
  let form: HTMLFormElement | null = null;

  if ('form' in el) {
    form = el.form;
  }

  if (!form && 'getForm' in el) {
    form = el.getForm();
  }

  if (!form) {
    return;
  }

  // From the prototype, because a field named "elements" or "requestSubmit" hides the form's own.
  const { get: getElements } = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, 'elements')!;
  const formElements = [...(getElements!.call(form) as HTMLFormControlsCollection)];

  // `form.elements` leaves out image buttons, which submit too, and any `<cs-button>` that has not loaded yet.
  const root = form.getRootNode() as Document | ShadowRoot;
  const images = [...root.querySelectorAll<HTMLInputElement>('input[type="image"]')].filter((el) => el.form === form);
  const unloaded = form.querySelectorAll<CsButton>('cs-button[type="submit"]:not(:defined, [href])');

  // The first submit button, even a disabled one: the browser never moves on to the next, which may be "Delete". A
  // `<cs-button>` with an `href` is a link, whatever its type says.
  const submitButtons = formElements.filter((el: HTMLButtonElement & CsButton) => el.type === 'submit' && !el.href);
  const [button] = [...submitButtons, ...images, ...unloaded].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  ) as (HTMLButtonElement | HTMLInputElement | CsButton)[];

  if (button) {
    // A click, not requestSubmit(), so the button's click listeners run and can cancel it. One that has not loaded can't
    // be pressed, and sending later could surprise someone who has moved on.
    if (!button.matches(':disabled, :not(:defined)')) {
      button.click();
    }
    return;
  }

  // With no submit button, the browser sends the form only from its single text field, so never from a slider.
  const textFields = formElements.filter(isTextField);
  if (textFields.length === 1 && textFields[0] === el) {
    HTMLFormElement.prototype.requestSubmit.call(form, null);
  }
}

// The fields that keep a form with no submit button from being sent on Enter when there is more than one. See
// https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#implicit-submission
const nativeTextTypes = new Set(
  'text search tel url email password date month week time datetime-local number'.split(' '),
);
const csTextFields = new Set([
  'cs-combobox',
  'cs-date-input',
  'cs-input',
  'cs-known-date',
  'cs-number-input',
  'cs-otp-input',
  'cs-time-input',
]);

function isTextField(element: Element) {
  return element.localName === 'input'
    ? nativeTextTypes.has((element as HTMLInputElement).type)
    : csTextFields.has(element.localName);
}
