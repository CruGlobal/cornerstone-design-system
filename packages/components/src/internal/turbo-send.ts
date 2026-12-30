/**
 * Tells a submit button when Turbo starts sending its form, and when the page has caught up with the reply. A plain
 * submit has no event for "the send ended", so without Turbo, or when the submit is cancelled, the button hears nothing.
 *
 * The rule: once a send works, it runs until the page shows the reply. Whenever an event could mean two things, the
 * send keeps running, because ending it early lets the form be sent twice. The time limits cover what is left.
 *
 * The order of Turbo's events differs by browser. A visit can start before `turbo:submit-end`, or load before this file
 * has read the reply, so what happens to a send is worked out from what is known by then, not from the order.
 */
interface Send {
  form: HTMLFormElement;
  onChange: (isSending: boolean) => void;
  /** Turbo shows the reply as a page, not in a frame. */
  isForPage?: boolean;
  /** The send's own reply. Only `turbo:submit-end` says which one that is. */
  reply?: FetchResponse;
  /** The whole reply is here, or no more of it is coming. */
  hasArrived?: boolean;
  /** A visit may or may not follow, so wait only briefly for one. */
  isUnsure?: boolean;
  timeout?: ReturnType<typeof setTimeout>;
}

// The parts of Turbo's own objects that its events carry and this file reads.
interface FetchResponse {
  response: Response;
  responseHTML: Promise<string | undefined>;
}

interface TurboDetail {
  formSubmission?: { submitter?: HTMLElement; mustRedirect?: boolean };
  fetchResponse?: FetchResponse;
  response?: Response;
  success?: boolean;
}

// For a reply to finish arriving, or for a visit to load its page. Long, because a slow network is normal.
const LOAD_LIMIT = 60_000;
// For Turbo to do something with a reply that has arrived. It covers a visit that Turbo drops without an event, such as
// when an app's native shell takes it over.
const START_LIMIT = 10_000;
// For a visit that may not come. A stream's refresh waits 150 ms first.
const UNSURE_LIMIT = 300;

// By the native button that submitted the form, which is all Turbo knows about.
const followed = new WeakMap<HTMLElement, Send>();
const running = new Set<Send>();
// The events that say Turbo or the app handles a reply itself, by the reply. Read later, once every listener has run.
const replyEvents = new WeakMap<FetchResponse | Response, Event>();
/** Called whenever a send starts or ends, so other buttons for the form can show that they are blocked. */
export const sendWatchers = new Set<() => void>();
let isVisiting = false;
let isReloading = false;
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

function limit(send: Send, delay: number) {
  clearTimeout(send.timeout);
  send.timeout = setTimeout(() => setRunning(send, false), delay);
}

// A page loading has nothing to do with a reply that goes into a frame.
function followsVisits(send: Send) {
  return send.isForPage || send.isUnsure;
}

function waitForPage(send: Send) {
  if (isVisiting && followsVisits(send)) {
    limit(send, LOAD_LIMIT);
  } else {
    limit(send, send.isUnsure ? UNSURE_LIMIT : START_LIMIT);
  }
}

function makeUnsure(send: Send) {
  send.isUnsure = true;
  if (send.hasArrived) {
    waitForPage(send);
  }
}

function endVisit() {
  isVisiting = false;
  [...running].filter(followsVisits).forEach((send) => {
    if (send.hasArrived) {
      setRunning(send, false);
    } else {
      // It was some other visit, or Turbo has read the reply and shown it before this file has read it.
      makeUnsure(send);
    }
  });
}

async function followReply(send: Send, reply: FetchResponse) {
  send.reply = reply;
  limit(send, LOAD_LIMIT);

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
  const missingFrame = replyEvents.get(reply.response);
  send.isUnsure ||= replyEvents.get(reply)?.defaultPrevented || missingFrame?.defaultPrevented;
  const isNothingToShow = !html || missingFrame;

  if (isNothingToShow && !send.isUnsure && !(isVisiting && followsVisits(send))) {
    setRunning(send, false);
  } else {
    waitForPage(send);
  }
}

function handleTurboEvent(event: Event) {
  const { formSubmission, fetchResponse, response, success } = (event as CustomEvent<TurboDetail | null>).detail ?? {};
  const send = formSubmission?.submitter && followed.get(formSubmission.submitter);

  switch (event.type) {
    case 'turbo:submit-start':
      // A form that loads a page, not a frame, cancels the visit under way.
      if (isVisiting && formSubmission?.mustRedirect) {
        endVisit();
      }
      if (send) {
        send.isForPage = formSubmission.mustRedirect;
        setRunning(send, true);
      }
      break;
    case 'turbo:before-fetch-response':
      if (fetchResponse) {
        replyEvents.set(fetchResponse, event);
      }
      break;
    case 'turbo:submit-end':
      if (send && success && fetchResponse) {
        void followReply(send, fetchResponse);
      } else if (send) {
        setRunning(send, false);
      }
      break;
    case 'turbo:frame-render':
      running.forEach((other) => {
        if (other.reply && other.reply === fetchResponse) {
          setRunning(other, false);
        }
      });
      break;
    case 'turbo:frame-missing':
      if (response) {
        replyEvents.set(response, event);
        queueMicrotask(() => {
          running.forEach((other) => {
            if (other.reply?.response !== response) {
              return;
            }
            // An app that prevents this can visit the reply as a page instead.
            if (event.defaultPrevented) {
              makeUnsure(other);
            } else {
              setRunning(other, false);
            }
          });
        });
      }
      break;
    case 'turbo:before-visit':
      queueMicrotask(() => {
        if (event.defaultPrevented) {
          [...running].filter(followsVisits).forEach(makeUnsure);
        }
      });
      break;
    case 'turbo:visit':
      isVisiting = true;
      running.forEach((other) => {
        if (other.hasArrived) {
          waitForPage(other);
        }
      });
      break;
    case 'turbo:reload':
      // The browser is about to load the page itself, but `turbo:load` can still fire on this one first.
      isReloading = true;
      break;
    case 'turbo:load':
      if (!isReloading) {
        endVisit();
      }
      isReloading = false;
      break;
  }
}

// The browser kept this page and brought it back, so whatever took it away is over.
function handlePageShow(event: PageTransitionEvent) {
  if (event.persisted) {
    isReloading = false;
    isVisiting = false;
    [...running].filter(({ reply }) => reply).forEach((send) => setRunning(send, false));
  }
}

/** Whether this submit button would send a form that a followed button is already sending. */
export function wouldSendAgain(submitter: HTMLElement, form: HTMLFormElement) {
  const method = submitter.getAttribute('formmethod') ?? form.getAttribute('method');
  // This only closes a dialog.
  return method?.toLowerCase() !== 'dialog' && [...running].some((send) => send.form === form);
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
      'reload',
      'load',
    ]) {
      document.addEventListener(`turbo:${name}`, handleTurboEvent, true);
    }
    window.addEventListener('pageshow', handlePageShow);
  }
}
