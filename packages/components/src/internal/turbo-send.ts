/**
 * Tells a submit button when Turbo starts sending its form, and when the page has caught up with the reply. A plain
 * submit has no event for "the send ended", so without Turbo, or when the submit is cancelled, the button hears nothing.
 *
 * The rule: once a send works, it runs until the page shows the reply. Whenever an event could mean two things, the
 * send keeps running, because ending it early lets the form be sent twice. The time limits cover what is left.
 */
interface Send {
  form: HTMLFormElement;
  onChange: (isSending: boolean) => void;
  /** Turbo shows the reply as a page, not in a frame. */
  isForPage?: boolean;
  reply?: FetchResponse;
  /** The whole reply is here, or no more of it is coming. */
  hasArrived?: boolean;
  /** The next visit belongs to this send, wherever it goes. */
  takesAnyVisit?: boolean;
  /** A visit for this send is under way, so `turbo:load` follows. */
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

// For the rest of the reply to arrive, once it has started. Long, because a slow network is normal.
const ARRIVE_LIMIT = 60_000;
// For the page to show a reply that has arrived. It covers a visit Turbo drops without an event, such as when an app's
// native shell takes it over.
const SHOW_LIMIT = 10_000;
// For a visit that may follow a stream, or a missing frame the app handles. A stream's refresh waits 150 ms first.
const MAYBE_VISIT_LIMIT = 300;

// By the native button that submitted the form, which is all Turbo knows about.
const followed = new WeakMap<HTMLElement, Send>();
const running = new Set<Send>();
// Replies that Turbo won't show, because it is a stream or the app handles it.
const handledReplies = new WeakSet<FetchResponse>();
/** Called whenever a send starts or ends, so other buttons for the form can show that they are blocked. */
export const sendWatchers = new Set<() => void>();
let isListening = false;

function setRunning(send: Send, isRunning: boolean) {
  clearTimeout(send.timeout);
  if (isRunning) {
    running.add(send);
  } else {
    running.delete(send);
  }
  send.onChange(isRunning);
  sendWatchers.forEach((watcher) => watcher());
}

function endSendsWhere(isOver: (send: Send) => unknown) {
  [...running].filter(isOver).forEach((send) => setRunning(send, false));
}

function limit(send: Send, delay: number) {
  clearTimeout(send.timeout);
  send.timeout = setTimeout(() => setRunning(send, false), delay);
}

function waitForMaybeVisit(send: Send) {
  send.takesAnyVisit = true;
  limit(send, MAYBE_VISIT_LIMIT);
}

function isVisitFor(send: Send, url?: string) {
  return send.takesAnyVisit || (send.isForPage && send.reply && send.reply.location.href === url);
}

async function followReply(send: Send, reply: FetchResponse) {
  send.reply = reply;
  limit(send, ARRIVE_LIMIT);

  let html: string | undefined;
  try {
    html = await reply.responseHTML;
  } catch {
    // The reply was cut off, the app has already read it, or Turbo's visit has stopped the request it came from.
  }

  if (!running.has(send)) {
    return;
  }

  send.hasArrived = true;
  if (send.isVisiting) {
    limit(send, SHOW_LIMIT);
  } else if (!html) {
    setRunning(send, false);
  } else if (send.takesAnyVisit || handledReplies.has(reply)) {
    waitForMaybeVisit(send);
  } else {
    limit(send, SHOW_LIMIT);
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
        endSendsWhere(({ isVisiting }) => isVisiting);
      }
      if (send) {
        send.isForPage = formSubmission.mustRedirect;
        setRunning(send, true);
      }
      break;
    case 'turbo:before-fetch-response':
      // Not at `turbo:submit-end`: in WebKit, Turbo can start to show a fast reply before it fires that. It dispatches
      // on the document when the form is gone.
      running.forEach((other) => {
        if (event.target === (other.form.isConnected ? other.form : document.documentElement)) {
          other.reply ??= fetchResponse;
        }
      });
      // Wait for every listener, because this one runs first.
      queueMicrotask(() => {
        if (event.defaultPrevented && fetchResponse) {
          handledReplies.add(fetchResponse);
        }
      });
      break;
    case 'turbo:submit-end':
      if (!send || !running.has(send)) {
        break;
      }
      if (detail.success && fetchResponse) {
        void followReply(send, fetchResponse);
      } else {
        setRunning(send, false);
      }
      break;
    case 'turbo:frame-render':
      endSendsWhere(({ reply }) => reply && reply === fetchResponse);
      break;
    case 'turbo:frame-missing':
      // An app that prevents this can visit the reply as a page instead.
      queueMicrotask(() => {
        const missing = [...running].filter(({ reply }) => reply && reply.response === detail.response);
        missing.forEach((other) => (event.defaultPrevented ? waitForMaybeVisit(other) : setRunning(other, false)));
      });
      break;
    case 'turbo:before-visit':
      queueMicrotask(() => {
        if (event.defaultPrevented) {
          endSendsWhere((other) => isVisitFor(other, detail.url));
        }
      });
      break;
    case 'turbo:visit':
      running.forEach((other) => {
        if (isVisitFor(other, detail.url)) {
          other.isVisiting = true;
          other.takesAnyVisit = false;
          limit(other, other.hasArrived ? SHOW_LIMIT : ARRIVE_LIMIT);
        }
      });
      break;
    case 'turbo:load':
      // Before the reply is here, this is some other visit to the same address.
      endSendsWhere(({ isVisiting, hasArrived }) => isVisiting && hasArrived);
      running.forEach((other) => (other.isVisiting = false));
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
    endSendsWhere(({ reply }) => reply);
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
