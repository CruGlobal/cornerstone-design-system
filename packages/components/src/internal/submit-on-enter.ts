import type CsButton from '../components/button/button.js';
import type { CornerstoneFormAssociatedElement } from './cornerstone-form-associated-element.js';

export function submitOnEnter<T extends HTMLElement>(event: KeyboardEvent, el: T) {
  const hasModifier = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

  // Pressing enter when focused on an input should submit the form like a native input, but we wait a tick before
  // submitting to allow users to cancel the keydown event if they need to
  if (event.key === 'Enter' && !hasModifier) {
    // setTimeout in case the event is caught higher up in the tree and defaultPrevented
    setTimeout(() => {
      //
      // When using an Input Method Editor (IME), pressing enter will cause the form to submit unexpectedly. One way
      // to check for this is to look at event.isComposing, which will be true when the IME is open.
      //
      // See https://github.com/shoelace-style/shoelace/pull/988
      //
      if (!event.defaultPrevented && !event.isComposing) {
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

  // The first submit button, even a disabled one: the browser never moves on to the next, which may be "Delete". A
  // `<cs-button>` with an `href` is a link, whatever its type says.
  const button = formElements.find((el: HTMLButtonElement & CsButton) => el.type === 'submit' && !el.href) as
    undefined | HTMLButtonElement | CsButton;

  if (button) {
    // A click, not requestSubmit(), so the button's click listeners run and can cancel it.
    if (!button.matches(':disabled')) {
      button.click();
    }
    return;
  }

  // With no submit button, the browser sends the form only when it has a single text field.
  if (formElements.filter(isTextField).length <= 1) {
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
