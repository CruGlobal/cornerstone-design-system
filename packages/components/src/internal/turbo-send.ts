/**
 * Tells a submit button when Turbo starts sending its form, and when the page has caught up with the reply. A plain
 * submit has no event for "the send ended", so without Turbo, or when the submit is cancelled, the button hears nothing.
 */
interface Send {
  form: HTMLFormElement;
  onChange: (isSending: boolean) => void;
  /** Set once the send has worked and Turbo is about to show the reply. */
  reply?: FetchResponse;
  /** Turbo is on its way to the page in the reply, so `turbo:load` follows. */
  isVisiting?: boolean;
  timeout?: ReturnType<typeof setTimeout>;
}

// The parts of Turbo's own objects that its events carry and this file reads.
interface FetchResponse {
  location: URL;
  response: Response;
  responseHTML: Promise<string | undefined>;
}

interface TurboDetail {
  formSubmission?: { submitter?: HTMLElement; mustRedirect?: boolean };
  fetchResponse?: FetchResponse;
  response?: Response;
  success?: boolean;
  url?: string;
}

// Only for a reply that Turbo drops without an event, such as when an app's native shell takes over the visit.
const REPLY_TIMEOUT = 10_000;

// By the native button that submitted the form, which is all Turbo knows about.
const followed = new WeakMap<HTMLElement, Send>();
const running = new Set<Send>();
// Turbo prevents this event for a stream, and an app can do it to handle the reply itself. No page or frame follows then.
const responseEvents = new WeakMap<FetchResponse, Event>();
let isListening = false;

function endSend(send: Send) {
  clearTimeout(send.timeout);
  running.delete(send);
  send.onChange(false);
}

function endSendsWhere(isOver: (send: Send) => boolean) {
  [...running].filter(isOver).forEach(endSend);
}

// Turbo ends the send before it has read the reply, and a click until the next page shows would send the form again.
async function followReply(send: Send, reply: FetchResponse) {
  send.reply = reply;
  let html: string | undefined;
  try {
    html = await reply.responseHTML;
  } catch {
    // The reply was cut off, or the app has already read it. Turbo shows nothing in either case.
  }

  if (!html || responseEvents.get(reply)?.defaultPrevented) {
    endSend(send);
  } else if (running.has(send)) {
    send.timeout = setTimeout(() => endSend(send), REPLY_TIMEOUT);
  }
}

function handleTurboEvent(event: Event) {
  const detail = (event as CustomEvent<TurboDetail | null>).detail ?? {};
  const { formSubmission, fetchResponse } = detail;
  const send = formSubmission?.submitter && followed.get(formSubmission.submitter);

  switch (event.type) {
    case 'turbo:submit-start':
      // A form that loads a page, not a frame, cancels the visit under way.
      if (formSubmission?.mustRedirect) {
        endSendsWhere(({ isVisiting }) => Boolean(isVisiting));
      }
      if (send) {
        running.add(send);
        send.onChange(true);
      }
      break;
    case 'turbo:before-fetch-response':
      if (fetchResponse) {
        responseEvents.set(fetchResponse, event);
      }
      break;
    case 'turbo:submit-end':
      if (send && detail.success && fetchResponse) {
        void followReply(send, fetchResponse);
      } else if (send) {
        endSend(send);
      }
      break;
    case 'turbo:frame-render':
      endSendsWhere(({ reply }) => Boolean(reply) && reply === fetchResponse);
      break;
    case 'turbo:frame-missing':
      // Wait for the app's listeners. One that prevents this event can visit the reply as a page instead.
      queueMicrotask(() => {
        if (!event.defaultPrevented) {
          endSendsWhere(({ reply }) => Boolean(reply) && reply?.response === detail.response);
        }
      });
      break;
    case 'turbo:before-visit':
      queueMicrotask(() => {
        if (event.defaultPrevented) {
          endSendsWhere(({ reply }) => reply?.location.href === detail.url);
        }
      });
      break;
    case 'turbo:visit':
      running.forEach((other) => {
        other.isVisiting ||= other.reply?.location.href === detail.url;
      });
      break;
    case 'turbo:load':
      endSendsWhere(({ isVisiting }) => Boolean(isVisiting));
      break;
    case 'turbo:reload':
      // The browser is about to load the page itself, but `turbo:load` still fires on this one first.
      running.forEach((other) => (other.isVisiting = false));
      break;
  }
}

// The browser kept this page and brought it back, so whatever took it away is over.
function handlePageShow(event: PageTransitionEvent) {
  if (event.persisted) {
    endSendsWhere(({ reply }) => Boolean(reply));
  }
}

/** Whether a followed button is sending this form. */
export function isFormSending(form: HTMLFormElement) {
  return [...running].some((send) => send.form === form);
}

export function followTurboSend(submitter: HTMLElement, form: HTMLFormElement, onChange: (isSending: boolean) => void) {
  followed.set(submitter, { form, onChange });

  if (!isListening) {
    isListening = true;
    // On the document, where Turbo dispatches when the form is gone. Capture, so a listener on the form can't stop it first.
    for (const name of [
      'submit-start',
      'before-fetch-response',
      'submit-end',
      'frame-render',
      'frame-missing',
      'before-visit',
      'visit',
      'load',
      'reload',
    ]) {
      document.addEventListener(`turbo:${name}`, handleTurboEvent, true);
    }
    window.addEventListener('pageshow', handlePageShow);
  }
}
