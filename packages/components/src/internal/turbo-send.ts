/**
 * Tells a submit button when Turbo starts and ends sending its form. A plain submit has no event for "the send ended",
 * so without Turbo, or when the submit is cancelled, the button hears nothing.
 */
type TurboSubmitEvent = CustomEvent<{ formSubmission?: { submitter?: HTMLElement } } | null>;

// By the native button that submitted the form, which is all Turbo knows about.
const listeners = new WeakMap<HTMLElement, (isSending: boolean) => void>();
let isListening = false;

function handleTurboSubmit(event: Event) {
  const submitter = (event as TurboSubmitEvent).detail?.formSubmission?.submitter;
  if (submitter) {
    listeners.get(submitter)?.(event.type === 'turbo:submit-start');
  }
}

export function followTurboSend(submitter: HTMLElement, onChange: (isSending: boolean) => void) {
  listeners.set(submitter, onChange);

  if (!isListening) {
    isListening = true;
    // On the document, where Turbo dispatches when the form is gone. Capture, so a listener on the form can't stop it first.
    document.addEventListener('turbo:submit-start', handleTurboSubmit, true);
    document.addEventListener('turbo:submit-end', handleTurboSubmit, true);
  }
}
