/**
 * Keeps a submit button loading while Turbo sends its form. A plain submit has no event for "the send ended", so only
 * Turbo's events start it: without Turbo, or when the submit is cancelled, nothing is ever set.
 */
interface Sender {
  loading: boolean;
}

type TurboSubmitEvent = CustomEvent<{ formSubmission: { submitter?: HTMLElement } }>;

// From the native button that submitted the form, which is all Turbo knows about, back to the button that made it.
const senders = new WeakMap<HTMLElement, Sender>();
// The buttons we set `loading` on, or are about to, each with the submitter of its latest send.
const sending = new Map<Sender, HTMLElement>();
let isListening = false;

function handleSubmitStart(event: Event) {
  const { submitter } = (event as TurboSubmitEvent).detail.formSubmission;
  const sender = submitter && senders.get(submitter);

  if (!sender) {
    return;
  }

  if (sending.has(sender)) {
    sending.set(sender, submitter);
  } else if (!sender.loading) {
    sending.set(sender, submitter);
    // Wait until every listener for this event has run, wherever it sits, so a value the app sets in one is seen as the
    // app's. This still runs before the next click. The send may already be over, if `fetch` failed at once.
    queueMicrotask(() => {
      if (sender.loading) {
        sending.delete(sender);
      } else if (sending.has(sender)) {
        sender.loading = true;
      }
    });
  }
}

function handleSubmitEnd(event: Event) {
  const { submitter } = (event as TurboSubmitEvent).detail.formSubmission;
  const sender = submitter && senders.get(submitter);

  // Turbo ends a send it replaced after the newer one starts, so only the latest send counts.
  if (sender && sending.get(sender) === submitter) {
    sending.delete(sender);
    sender.loading = false;
  }
}

// Turbo copies the page for the back button, and the copy would stay loading for good.
function handleBeforeCache() {
  sending.forEach((_submitter, sender) => (sender.loading = false));
  sending.clear();
}

export function followTurboSend(submitter: HTMLElement, sender: Sender) {
  senders.set(submitter, sender);

  if (!isListening) {
    isListening = true;
    // Turbo dispatches on the document when the form is gone, so listening on the form could miss the end.
    document.addEventListener('turbo:submit-start', handleSubmitStart);
    // Capture, so an app's own `turbo:submit-end` listener runs after this and has the last word on `loading`.
    document.addEventListener('turbo:submit-end', handleSubmitEnd, true);
    document.addEventListener('turbo:before-cache', handleBeforeCache);
  }
}
