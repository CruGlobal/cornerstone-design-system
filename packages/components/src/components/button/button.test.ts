import { ssrNonHydratedFixture } from '@lit-labs/testing/fixtures.js';
import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { a11ySnapshot, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { axNode, axNodeInTree } from '../../internal/test/ax-node.js';
import { clientFixture, fixtures, serverModulesFor } from '../../internal/test/fixture.js';
import { runFormControlBaseTests } from '../../internal/test/form-control-base-tests.js';
import { formControlHeight } from '../../internal/test/form-control-height.js';
import { clickOnElement, isWebkit } from '../../internal/test/pointer-utilities.js';
import type CsDropdown from '../dropdown/dropdown.js';
import type CsTooltip from '../tooltip/tooltip.js';
import type CsButton from './button.js';

const isFirefox = navigator.userAgent.includes('Firefox');

const variants = ['brand', 'highlight', 'information', 'success', 'neutral', 'warning', 'danger'];

interface AccessibilityNode {
  role: string;
  name: string;
}

function partOf(el: CsButton, name: string) {
  return el.shadowRoot!.querySelector<HTMLElement>(`[part~="${name}"]`)!;
}

/** The box a button's label text paints in. A `<slot>` reports no box of its own, so measure the text node. */
function labelTextRect(el: CsButton) {
  const text = [...el.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim())!;
  const range = document.createRange();
  range.selectNodeContents(text);
  return range.getBoundingClientRect();
}

function centerX(rect: DOMRect) {
  return rect.left + rect.width / 2;
}

/** Runs `action` with `console.warn` stubbed and returns the vertical end slot warnings it logged. */
async function endSlotWarnings(action: () => Promise<unknown>) {
  const warn = sinon.stub(console, 'warn');

  try {
    await action();
    await aTimeout(0);
    return warn.getCalls().filter((call) => String(call.args[0]).includes('end slot of a vertical button'));
  } finally {
    warn.restore();
  }
}

/** The computed pixel value `length` resolves to at `element`'s font size, such as `0.25em` or a theme token. */
function lengthAt(element: Element, length: string) {
  const probe = document.createElement('div');
  probe.style.fontSize = getComputedStyle(element).fontSize;
  probe.style.paddingTop = length;
  document.body.append(probe);
  const value = getComputedStyle(probe).paddingTop;
  probe.remove();
  return value;
}

/** The padding of a button's `button` part and the margins on its `start` element and caret, as computed strings. */
function spacingOf(el: CsButton) {
  const button = getComputedStyle(partOf(el, 'button'));
  const start = el.querySelector('[slot="start"]');
  const startStyle = start ? getComputedStyle(start) : null;
  const caret = getComputedStyle(partOf(el, 'caret'));
  return {
    padding: [button.paddingTop, button.paddingRight, button.paddingBottom, button.paddingLeft].join(' '),
    start: startStyle ? `${startStyle.marginRight} ${startStyle.marginBottom}` : null,
    caret: `${caret.marginLeft} ${caret.marginTop}`,
  };
}

/** Whether `inner` lies inside `outer`, allowing half a pixel for subpixel rounding. */
function isInside(inner: DOMRect, outer: DOMRect) {
  return (
    inner.left >= outer.left - 0.5 &&
    inner.right <= outer.right + 0.5 &&
    inner.top >= outer.top - 0.5 &&
    inner.bottom <= outer.bottom + 0.5
  );
}

describe('<cs-button>', () => {
  runFormControlBaseTests({
    tagName: 'cs-button',
    variantName: 'type="button"',
    init: (control: CsButton) => {
      control.type = 'button';
    },
  });

  runFormControlBaseTests({
    tagName: 'cs-button',
    variantName: 'type="submit"',
    init: (control: CsButton) => {
      control.type = 'submit';
    },
  });

  runFormControlBaseTests({
    tagName: 'cs-button',
    variantName: 'href="xyz"',
    init: (control: CsButton) => {
      control.href = 'some-url';
    },
  });

  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        variants.forEach((variant) => {
          it(`should be accessible when variant is "${variant}"`, async () => {
            const el = await fixture<CsButton>(html` <cs-button variant="${variant}"> Button Label </cs-button> `);
            await expect(el).to.be.accessible();
          });
        });

        it('should be accessible when disabled', async () => {
          const el = await fixture<CsButton>(html` <cs-button disabled>Button Label</cs-button> `);
          await expect(el).to.be.accessible();
        });

        it('should be accessible when loading', async () => {
          const el = await fixture<CsButton>(html` <cs-button loading><span>Button Label</span></cs-button> `);
          await expect(el).to.be.accessible();
        });

        it('should keep the label in the accessibility tree when loading', async () => {
          const el = await fixture<CsButton>(html` <cs-button loading><span>Button Label</span></cs-button> `);
          const label = el.querySelector('span')!;
          expect(getComputedStyle(label).visibility).to.not.equal('hidden');
        });

        it('should not let clicks reach the hidden label when loading', async () => {
          const el = await fixture<CsButton>(html` <cs-button loading><span>Button Label</span></cs-button> `);
          const label = el.querySelector('span')!;
          const labelHandler = sinon.spy();
          label.addEventListener('click', labelHandler);

          // Away from the centre, where the spinner sits
          await clickOnElement(label, 'left');

          expect(labelHandler).not.to.have.been.called;
        });

        it('should set aria-busy when loading', async () => {
          const el = await fixture<CsButton>(html` <cs-button loading>Button Label</cs-button> `);
          const button = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="button"]')!;
          expect(button.getAttribute('aria-busy')).to.equal('true');
        });
      });

      describe('properties', () => {
        it('should have title if title attribute is set', async () => {
          const el = await fixture<CsButton>(html` <cs-button title="Test"></cs-button> `);
          const button = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="button"]')!;
          expect(button.title).to.equal('Test');
        });

        it('should render a spinner when loading', async () => {
          const el = await fixture<CsButton>(html` <cs-button loading>Button Label</cs-button> `);
          expect(el.shadowRoot!.querySelector('cs-spinner')).to.exist;
        });

        it('should render a caret when with-caret is set', async () => {
          const el = await fixture<CsButton>(html` <cs-button with-caret>Button Label</cs-button> `);
          expect(el.shadowRoot!.querySelector('[part~="caret"]')).to.exist;
        });

        it('should have correct default size', async () => {
          const el = await fixture<CsButton>(html` <cs-button>Button</cs-button> `);
          expect(el.size).to.equal('m');
        });

        it('should reflect the size attribute', async () => {
          const el = await fixture<CsButton>(html` <cs-button size="s">Button</cs-button> `);
          expect(el.size).to.equal('s');
        });

        it('should have correct default variant', async () => {
          const el = await fixture<CsButton>(html` <cs-button>Button</cs-button> `);
          expect(el.variant).to.equal('neutral');
        });

        it('should have correct default type', async () => {
          const el = await fixture<CsButton>(html` <cs-button>Button</cs-button> `);
          expect(el.type).to.equal('button');
        });
      });

      describe('when disabled', () => {
        it('should disable the native <button> when rendering a <button>', async () => {
          const el = await fixture<CsButton>(html` <cs-button disabled>Button Label</cs-button> `);
          expect(el.shadowRoot!.querySelector('button[disabled]')).to.exist;
        });

        it('should not disable the native <a> when rendering an <a>', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="some/path" disabled>Button Label</cs-button> `);
          expect(el.shadowRoot!.querySelector('a[disabled]')).not.to.exist;
        });

        it('should prevent clicks when disabled and rendering an <a>', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="some/path" disabled>Button Label</cs-button> `);
          const clickHandler = sinon.spy();
          el.addEventListener('click', clickHandler);
          el.click();
          expect(clickHandler).not.to.have.been.called;
        });

        it('should render an <a> with no href, exposed as a disabled link, when disabled', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="some/path" disabled>Button Label</cs-button> `);
          const link = el.shadowRoot!.querySelector('a')!;
          expect(link.hasAttribute('href')).to.equal(false);
          expect(link.getAttribute('role')).to.equal('link');
          expect(link.getAttribute('aria-disabled')).to.equal('true');
          expect(link.getAttribute('tabindex')).to.equal('-1');
          await expect(el).to.be.accessible();

          const node = (await a11ySnapshot({ selector: 'cs-button a' })) as unknown as AccessibilityNode;
          expect(node).to.include({ role: 'link', name: 'Button Label', disabled: true });
        });

        // The disabled styles don't reach this link, so it still takes the pointer and only the missing href stops it.
        it('should render an <a> with no href inside a disabled fieldset', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="some/path">Button Label</cs-button> `);
          const link = el.shadowRoot!.querySelector('a')!;
          const fieldset = document.createElement('fieldset');
          el.replaceWith(fieldset);
          fieldset.append(el);
          expect(link.getAttribute('href')).to.equal('some/path');

          fieldset.disabled = true;
          await el.updateComplete;
          expect(link.hasAttribute('href')).to.equal(false);
          expect(link.getAttribute('role')).to.equal('link');
          expect(link.getAttribute('aria-disabled')).to.equal('true');

          fieldset.disabled = false;
          await el.updateComplete;
          expect(link.getAttribute('href')).to.equal('some/path');
        });

        it('should drop the link attributes except rel when a link is disabled and restore them when it is enabled', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button href="some/path" target="_blank" rel="noreferrer" download="file.txt">Button Label</cs-button>
          `);
          const link = el.shadowRoot!.querySelector('a')!;
          const linkAttributes = () =>
            ['href', 'target', 'rel', 'download', 'role', 'aria-disabled'].map((name) => link.getAttribute(name));
          const enabled = ['some/path', '_blank', 'noreferrer', 'file.txt', null, null];
          expect(linkAttributes()).to.deep.equal(enabled);

          el.disabled = true;
          await el.updateComplete;
          expect(linkAttributes()).to.deep.equal([null, null, 'noreferrer', null, 'link', 'true']);

          el.disabled = false;
          await el.updateComplete;
          expect(linkAttributes()).to.deep.equal(enabled);
          expect(el.shadowRoot!.querySelector('a')).to.equal(link);
        });

        // Real clicks, because a scripted one doesn't run microtasks, and so doesn't re-render, before the link is followed.
        it('should not follow a link that is disabled in its own click listener on a mouse click', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="#self-disabled">Button Label</cs-button> `);
          const originalUrl = location.href;
          el.addEventListener('click', () => (el.disabled = true));

          try {
            await clickOnElement(el);
            await waitUntil(() => el.disabled, 'the click should reach the listener');
            await aTimeout(100);
            expect(location.href).to.equal(originalUrl);
          } finally {
            history.replaceState(null, '', originalUrl);
          }
        });

        it('should follow a link that is disabled in a timeout set by its click listener', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="#followed-once">Button Label</cs-button> `);
          const link = el.shadowRoot!.querySelector('a')!;
          const originalUrl = location.href;
          el.addEventListener('click', () => setTimeout(() => (el.disabled = true)));

          try {
            await clickOnElement(el);
            await waitUntil(() => location.hash === '#followed-once', 'the link should be followed');
            await waitUntil(() => !link.hasAttribute('href'), 'the href should be dropped after the click');
          } finally {
            history.replaceState(null, '', originalUrl);
          }
        });
      });

      describe('when href is present', () => {
        it('should render as an <a>', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="some/path">Button Label</cs-button> `);
          expect(el.shadowRoot!.querySelector('a')).to.exist;
          expect(el.shadowRoot!.querySelector('button')).not.to.exist;
        });

        it('should render a link with a custom rel when provided', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button href="https://example.com/" target="_blank" rel="1">Link</cs-button>
          `);
          const link = el.shadowRoot!.querySelector('a')!;
          expect(link?.getAttribute('rel')).to.equal('1');
        });

        it('should keep the ARIA other components give it on whichever element it renders as href toggles', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-dropdown>
                <cs-button slot="trigger" id="actions">Actions</cs-button>
                <cs-dropdown-item>Archive</cs-dropdown-item>
              </cs-dropdown>
              <cs-tooltip for="actions">More actions</cs-tooltip>
            </div>
          `);
          const button = el.querySelector<CsButton>('cs-button')!;
          const dropdown = el.querySelector<CsDropdown>('cs-dropdown')!;
          const tooltip = el.querySelector<CsTooltip>('cs-tooltip')!;

          /** The tooltip, the dropdown's state and nothing on the host, on the element `selector` finds. */
          const expectWired = async (selector: string, role: string, expanded: string) => {
            await button.updateComplete;
            const roleElement = button.shadowRoot!.querySelector<HTMLElement>(selector)!;
            const node = await axNodeInTree(`#actions ${selector}`);

            expect(node).to.include({ role, name: 'Actions' });
            if (!isWebkit) {
              expect(node.description).to.equal('More actions');
            }
            expect(roleElement.ariaDescribedByElements ?? []).to.have.members([tooltip]);
            expect(roleElement.getAttribute('aria-haspopup')).to.equal('menu');
            expect(roleElement.getAttribute('aria-expanded')).to.equal(expanded);
            expect([...button.attributes].filter((attribute) => attribute.name.startsWith('aria-'))).to.be.empty;
          };

          await expectWired('button', 'button', 'false');

          button.href = '#archive';
          await expectWired('a', 'link', 'false');

          const shown = oneEvent(dropdown, 'cs-after-show');
          dropdown.open = true;
          await shown;
          await expectWired('a', 'link', 'true');

          button.removeAttribute('href');
          await expectWired('button', 'button', 'true');
        });
      });

      describe('pressed', () => {
        const innerOf = (el: CsButton) => el.shadowRoot!.querySelector<HTMLElement>('[part~="button"]')!;

        it('should have no aria-pressed when pressed is unset', async () => {
          const el = await fixture<CsButton>(html` <cs-button>Subscribe</cs-button> `);
          expect(innerOf(el).hasAttribute('aria-pressed')).to.equal(false);
          expect((await axNodeInTree('cs-button button')).pressed).to.equal(undefined);
        });

        for (const value of ['true', 'false'] as const) {
          it(`should be a toggle button when pressed is "${value}"`, async () => {
            const el = await fixture<CsButton>(html` <cs-button pressed=${value}>Subscribe</cs-button> `);
            await expect(el).to.be.accessible();
            expect(innerOf(el).getAttribute('aria-pressed')).to.equal(value);
            expect(el.hasAttribute('aria-pressed')).to.equal(false);

            const node = await axNodeInTree('cs-button button');
            // Only Firefox gives a button with `aria-pressed` its own role.
            expect(node.role).to.equal(isFirefox ? 'toggle button' : 'button');
            expect(node.name).to.equal('Subscribe');
            // WebKit's snapshot shows nothing about the pressed state, so there only the attribute check above covers it.
            // The others may leave `false` out.
            if (!isWebkit) {
              expect(node.pressed ?? false).to.equal(value === 'true');
            }
          });
        }

        // A bare attribute is an empty string, which is not an ARIA token.
        it('should have no aria-pressed for a bare pressed attribute', async () => {
          const el = await fixture<CsButton>(html` <cs-button pressed>Subscribe</cs-button> `);
          expect(innerOf(el).hasAttribute('aria-pressed')).to.equal(false);
        });

        it('should update aria-pressed and the host attribute when pressed changes', async () => {
          const el = await fixture<CsButton>(html` <cs-button>Subscribe</cs-button> `);

          for (const value of ['true', 'false', undefined, 'true'] as const) {
            el.pressed = value;
            await el.updateComplete;
            expect(innerOf(el).getAttribute('aria-pressed')).to.equal(value ?? null);
            expect(el.getAttribute('pressed')).to.equal(value ?? null);
          }

          el.removeAttribute('pressed');
          await el.updateComplete;
          expect(innerOf(el).hasAttribute('aria-pressed')).to.equal(false);
        });

        it('should ignore pressed on a link and apply it again when href is removed', async () => {
          const el = await fixture<CsButton>(html` <cs-button href="some/path" pressed="true">Subscribe</cs-button> `);
          expect(innerOf(el).localName).to.equal('a');
          expect(innerOf(el).hasAttribute('aria-pressed')).to.equal(false);
          await expect(el).to.be.accessible();

          el.removeAttribute('href');
          await el.updateComplete;
          expect(innerOf(el).localName).to.equal('button');
          expect(innerOf(el).getAttribute('aria-pressed')).to.equal('true');

          el.href = 'some/path';
          await el.updateComplete;
          expect(innerOf(el).hasAttribute('aria-pressed')).to.equal(false);
        });
      });

      describe('events', () => {
        it('should emit focus and blur when the button is focused and blurred', async () => {
          const el = await fixture<CsButton>(html` <cs-button>Button</cs-button> `);
          const focusHandler = sinon.spy();
          const blurHandler = sinon.spy();

          el.addEventListener('focus', focusHandler);
          el.addEventListener('blur', blurHandler);

          el.focus();
          await waitUntil(() => focusHandler.calledOnce);

          el.blur();
          await waitUntil(() => blurHandler.calledOnce);

          expect(focusHandler).to.have.been.calledOnce;
          expect(blurHandler).to.have.been.calledOnce;
        });

        it('should emit a click event when calling click()', async () => {
          const el = await fixture<CsButton>(html` <cs-button></cs-button> `);
          const clickHandler = sinon.spy();

          el.addEventListener('click', clickHandler);
          el.click();
          await waitUntil(() => clickHandler.calledOnce);

          expect(clickHandler).to.have.been.calledOnce;
        });
      });

      describe('form integration', () => {
        it('should submit when the button is inside the form', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form action="" method="post">
              <cs-button type="submit">Submit</cs-button>
            </form>
          `);
          const button = form.querySelector<CsButton>('cs-button')!;
          const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());

          form.addEventListener('submit', handleSubmit);
          button.click();

          expect(handleSubmit).to.have.been.calledOnce;
        });

        // Stands in for Turbo, which takes over the submit and later dispatches its events, on the document element
        // when the form is gone.
        const fakeTurbo = (form: HTMLFormElement) => {
          const submitters: HTMLElement[] = [];
          form.addEventListener('submit', (event) => {
            event.preventDefault();
            submitters.push(event.submitter!);
          });
          const dispatch = async (name: string, send = 0, target: Element = form) => {
            target.dispatchEvent(
              new CustomEvent(name, {
                bubbles: true,
                composed: true,
                detail: { formSubmission: { submitter: submitters[send] } },
              }),
            );
            // Turbo waits for the network here.
            await aTimeout(0);
          };
          return { submitters, dispatch };
        };

        const turboForm = async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-button type="submit">Submit</cs-button>
            </form>
          `);
          return { form, button: form.querySelector<CsButton>('cs-button')!, ...fakeTurbo(form) };
        };

        const looksBusy = async (button: CsButton) => {
          await button.updateComplete;
          const isBusy = button.button.getAttribute('aria-busy') === 'true';
          expect(Boolean(button.shadowRoot!.querySelector('cs-spinner'))).to.equal(isBusy);
          expect(button.matches(':state(loading)')).to.equal(isBusy);
          return isBusy;
        };

        it('should not send again while Turbo is sending, and should come back when the send ends', async () => {
          const { button, submitters, dispatch } = await turboForm();

          button.click();
          // Nothing says the form is being sent yet, and a cancelled submit never does.
          expect(await looksBusy(button)).to.equal(false);

          await dispatch('turbo:submit-start');
          button.click();
          expect(submitters.length).to.equal(1);
          expect(await looksBusy(button)).to.equal(true);

          await dispatch('turbo:submit-end');
          expect(await looksBusy(button)).to.equal(false);
          button.click();
          expect(submitters.length).to.equal(2);
        });

        it('should not be busy in a copy of the page made while Turbo is sending', async () => {
          const { form, button, dispatch } = await turboForm();

          button.click();
          await dispatch('turbo:submit-start');
          expect(await looksBusy(button)).to.equal(true);

          // Turbo keeps a copy like this one for the back button.
          const copy = form.cloneNode(true) as HTMLFormElement;
          form.after(copy);
          const copiedButton = copy.querySelector<CsButton>('cs-button')!;
          const { submitters } = fakeTurbo(copy);
          await copiedButton.updateComplete;
          copiedButton.click();

          expect(submitters.length).to.equal(1);
          expect(await looksBusy(copiedButton)).to.equal(false);
          copy.remove();
        });

        it('should stay busy when a morph resets its attributes while Turbo is sending', async () => {
          const { button, submitters, dispatch } = await turboForm();
          const fromServer = button.cloneNode() as CsButton;

          button.click();
          await dispatch('turbo:submit-start');
          await button.updateComplete;
          for (const name of button.getAttributeNames()) {
            if (!fromServer.hasAttribute(name)) {
              button.removeAttribute(name);
            }
          }
          button.click();

          expect(submitters.length).to.equal(1);
          expect(await looksBusy(button)).to.equal(true);
        });

        it("should never change the app's own loading value", async () => {
          const { button, dispatch } = await turboForm();

          button.click();
          await dispatch('turbo:submit-start');
          await button.updateComplete;
          expect(button.loading).to.equal(false);

          button.loading = true;
          await dispatch('turbo:submit-end');
          expect(button.loading).to.equal(true);
          expect(await looksBusy(button)).to.equal(true);

          button.loading = false;
          expect(await looksBusy(button)).to.equal(false);
        });

        it('should go busy when the app stops the submit-start event', async () => {
          const { form, button, dispatch } = await turboForm();
          form.addEventListener('turbo:submit-start', (event) => event.stopPropagation());

          button.click();
          await dispatch('turbo:submit-start');

          expect(await looksBusy(button)).to.equal(true);
        });

        // Two clicks before Turbo starts either send. It cancels the first, which can still start last.
        for (const [first, second] of [
          [0, 1],
          [1, 0],
        ]) {
          it(`should stay busy until both sends end when send ${first + 1} starts first`, async () => {
            const { button, dispatch } = await turboForm();

            button.click();
            button.click();
            await dispatch('turbo:submit-start', first);
            await dispatch('turbo:submit-start', second);
            await dispatch('turbo:submit-end', 0);
            expect(await looksBusy(button)).to.equal(true);

            await dispatch('turbo:submit-end', 1);
            expect(await looksBusy(button)).to.equal(false);
          });
        }

        it('should ignore a Turbo event that names no submitter', async () => {
          const { form, button } = await turboForm();
          const handleError = sinon.spy((event: ErrorEvent) => event.preventDefault());

          button.click();
          window.addEventListener('error', handleError);
          form.dispatchEvent(new CustomEvent('turbo:submit-start', { bubbles: true }));
          form.dispatchEvent(new CustomEvent('turbo:submit-end', { bubbles: true, detail: {} }));
          window.removeEventListener('error', handleError);

          expect(handleError.callCount).to.equal(0);
          expect(await looksBusy(button)).to.equal(false);
        });

        // The time limits run on a fake clock, so a slow machine can't change what a test sees.
        let clock: sinon.SinonFakeTimers | undefined;
        const realSetTimeout = window.setTimeout.bind(window);
        const nextTask = () => new Promise((resolve) => realSetTimeout(resolve));
        afterEach(() => clock?.restore());

        // A form that Turbo is sending, with a reply that hasn't started to arrive.
        const sendingForm = async (isForPage = true) => {
          const { form, button, submitters } = await turboForm();
          clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          let settle!: { arrive: (html?: string) => Promise<unknown>; cutOff: () => Promise<unknown> };
          const responseHTML = new Promise<string | undefined>((resolve, reject) => {
            settle = {
              arrive: (html) => (resolve(html), nextTask()),
              cutOff: () => (reject(new Error('The reply was cut off')), nextTask()),
            };
          });
          // Turbo reads the reply too, and reports the error.
          responseHTML.catch(() => {});
          const location = new URL('/next', window.location.href);
          const reply = { location, response: new Response(), responseHTML };

          const announce = async (name: string, detail: object = {}, handle?: (event: Event) => unknown) => {
            const event = new CustomEvent(`turbo:${name}`, {
              bubbles: true,
              cancelable: true,
              detail: { url: location.href, ...detail },
            });
            if (handle) {
              form.addEventListener(event.type, handle, { once: true });
            }
            form.dispatchEvent(event);
            await nextTask();
          };

          button.click();
          // Turbo sets `mustRedirect` when the reply is a page, not a frame.
          const formSubmission = { submitter: submitters[0], mustRedirect: isForPage };
          await announce('submit-start', { formSubmission });

          const end = (success = true) => announce('submit-end', { formSubmission, success, fetchResponse: reply });
          const isBusyAfter = async (ms: number) => {
            await clock!.tickAsync(ms);
            return looksBusy(button);
          };
          return { form, button, submitters, reply, announce, end, isBusyAfter, ...settle };
        };
        type Sending = Awaited<ReturnType<typeof sendingForm>>;
        const prevent = (event: Event) => event.preventDefault();
        const page = '<html></html>';

        it('should not send again after a send works until the next page loads', async () => {
          const { button, submitters, arrive, announce, end } = await sendingForm();

          await end();
          button.click();
          await arrive(page);
          button.click();
          await announce('visit');
          button.click();
          expect(submitters.length).to.equal(1);
          expect(await looksBusy(button)).to.equal(true);

          await announce('load');
          expect(await looksBusy(button)).to.equal(false);
          button.click();
          expect(submitters.length).to.equal(2);
        });

        it('should come back at once when the reply says the send failed', async () => {
          const { button, end } = await sendingForm();

          // Such as a 422 with the form's errors. This reply never finishes arriving.
          await end(false);

          expect(await looksBusy(button)).to.equal(false);
        });

        // Each way a send that worked can finish, in the orders that browsers were seen to use.
        for (const [name, isForPage, finish] of [
          ['the reply is empty', true, async ({ end, arrive }) => (await end(), arrive(''))],
          ['the reply is cut off', true, async ({ end, cutOff }) => (await end(), cutOff())],
          [
            'the reply is shown in a frame',
            false,
            async ({ end, announce, reply }) => (await end(), announce('frame-render', { fetchResponse: reply })),
          ],
          [
            'the reply does not have the frame',
            false,
            async ({ end, announce, reply }) => (await end(), announce('frame-missing', { response: reply.response })),
          ],
          [
            'the reply does not have the frame, and Turbo says so before the send ends',
            false,
            async ({ end, arrive, announce, reply }) => {
              await announce('frame-missing', { response: reply.response });
              await end();
              await arrive(page);
            },
          ],
          [
            'another form that loads a page cancels the visit',
            true,
            async ({ end, arrive, announce }) => {
              await end();
              await arrive(page);
              await announce('visit');
              await announce('submit-start', { formSubmission: { mustRedirect: true } });
            },
          ],
          [
            'the browser brings the page back',
            true,
            async ({ end }) => {
              await end();
              window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
            },
          ],
        ] as [string, boolean, (sending: Sending) => Promise<unknown>][]) {
          it(`should come back when ${name}`, async () => {
            const sending = await sendingForm(isForPage);
            await finish(sending);

            expect(await looksBusy(sending.button)).to.equal(false);
          });
        }

        // The app or a stream decides what happens next, or this file finds out late, so a visit may or may not follow.
        for (const [name, isForPage, getReady] of [
          [
            'a stream reply',
            true,
            async ({ announce, reply, end, arrive }) => {
              await announce('before-fetch-response', { fetchResponse: reply }, prevent);
              await end();
              await arrive('<turbo-stream></turbo-stream>');
            },
          ],
          [
            'a stream reply for a frame',
            false,
            async ({ announce, reply, end, arrive }) => {
              await announce('before-fetch-response', { fetchResponse: reply }, prevent);
              await end();
              await arrive('<turbo-stream></turbo-stream>');
            },
          ],
          [
            'a reply that is not HTML and that the app handles',
            true,
            async ({ announce, reply, end, arrive }) => {
              await announce('before-fetch-response', { fetchResponse: reply }, prevent);
              await end();
              await arrive(undefined);
            },
          ],
          [
            'a missing frame that the app handles',
            false,
            async ({ announce, reply, end, arrive }) => {
              await end();
              await arrive(page);
              await announce('frame-missing', { response: reply.response }, prevent);
            },
          ],
          [
            'a missing frame that the app handles before the send ends',
            false,
            async ({ announce, reply, end, arrive }) => {
              await announce('frame-missing', { response: reply.response }, prevent);
              await end();
              await arrive(page);
            },
          ],
          [
            'a visit that the app prevents',
            true,
            async ({ announce, end, arrive }) => {
              await end();
              await arrive(page);
              await announce('before-visit', {}, prevent);
            },
          ],
          [
            'a page that loads before the reply has been read',
            true,
            async ({ announce, end, arrive }) => {
              await end();
              await announce('visit');
              await announce('load');
              await arrive(page);
            },
          ],
        ] as [string, boolean, (sending: Sending) => Promise<unknown>][]) {
          it(`should come back after 0.3 seconds when no visit follows ${name}`, async () => {
            const sending = await sendingForm(isForPage);
            await getReady(sending);

            expect(await sending.isBusyAfter(299)).to.equal(true);
            expect(await sending.isBusyAfter(1)).to.equal(false);
          });

          it(`should stay busy through a visit that follows ${name}`, async () => {
            const sending = await sendingForm(isForPage);
            await getReady(sending);
            // Turbo waits this long before a stream refreshes the page.
            await clock!.tickAsync(150);

            await sending.announce('visit');
            expect(await sending.isBusyAfter(59_000)).to.equal(true);
            await sending.announce('load');
            expect(await looksBusy(sending.button)).to.equal(false);
          });
        }

        it('should stay busy when Turbo starts to show a fast reply before it ends the send', async () => {
          const { button, cutOff, announce, end } = await sendingForm();

          await announce('visit');
          await end();
          // The visit stops the request, so the rest of the reply can't be read.
          await cutOff();
          expect(await looksBusy(button)).to.equal(true);

          await announce('load');
          expect(await looksBusy(button)).to.equal(false);
        });

        for (const [name, isForPage, prepare] of [
          [
            'a stream',
            true,
            ({ announce, reply }) => announce('before-fetch-response', { fetchResponse: reply }, prevent),
          ],
          [
            'an app that handles a missing frame',
            false,
            ({ announce, reply }) => announce('frame-missing', { response: reply.response }, prevent),
          ],
        ] as [string, boolean, (sending: Sending) => Promise<void>][]) {
          it(`should stay busy when the visit from ${name} starts before the reply has been read`, async () => {
            const sending = await sendingForm(isForPage);
            await prepare(sending);
            await sending.end();
            await sending.announce('visit');
            await sending.arrive(page);

            expect(await sending.isBusyAfter(1000)).to.equal(true);
            await sending.announce('load');
            expect(await looksBusy(sending.button)).to.equal(false);
          });
        }

        it('should stay busy when the app starts a visit inside its missing frame listener', async () => {
          const { form, button, reply, arrive, announce, end, isBusyAfter } = await sendingForm(false);
          await end();
          await arrive(page);

          await announce('frame-missing', { response: reply.response }, (event) => {
            event.preventDefault();
            form.dispatchEvent(new CustomEvent('turbo:visit', { bubbles: true, detail: {} }));
          });

          expect(await isBusyAfter(1000)).to.equal(true);
          await announce('load');
          expect(await looksBusy(button)).to.equal(false);
        });

        // Events that look like the end of the send but are not.
        for (const [name, isForPage, happen] of [
          [
            'another send from the same form gets its reply in a frame',
            true,
            async ({ announce, end }) => {
              const preview = { response: new Response() };
              await announce('before-fetch-response', { fetchResponse: preview });
              await announce('frame-render', { fetchResponse: preview });
              await announce('frame-missing', { response: preview.response });
              await end();
            },
          ],
          ['another page loads first', true, async ({ announce, end }) => (await end(), announce('load'))],
          [
            'a page loads during a send whose reply goes into a frame',
            false,
            async ({ announce, end, arrive }) => {
              await end();
              await arrive(page);
              await announce('visit');
              await announce('load');
            },
          ],
          [
            'the app prevents another visit before the reply arrives',
            true,
            async ({ announce, end }) => (await end(), announce('before-visit', {}, prevent)),
          ],
          [
            'a form in a frame starts sending during the visit',
            true,
            async ({ announce, end, arrive }) => {
              await end();
              await arrive(page);
              await announce('visit');
              await announce('submit-start', { formSubmission: { mustRedirect: false } });
            },
          ],
          [
            'the browser is about to load the page itself',
            true,
            async ({ announce, end, arrive }) => {
              await end();
              await arrive(page);
              await announce('visit');
              await announce('reload');
              await announce('load');
            },
          ],
        ] as [string, boolean, (sending: Sending) => Promise<unknown>][]) {
          it(`should stay busy when ${name}`, async () => {
            const sending = await sendingForm(isForPage);
            await happen(sending);

            expect(await sending.isBusyAfter(1000)).to.equal(true);
          });
        }

        for (const [name, seconds, happen] of [
          ['nothing happens after the reply arrives', 10, ({ arrive }) => arrive(page)],
          ['the reply starts but never finishes', 60, () => Promise.resolve()],
          ['a visit never loads its page', 60, async ({ arrive, announce }) => (await arrive(page), announce('visit'))],
          ['a visit starts but the reply never finishes', 60, ({ announce }) => announce('visit')],
        ] as [string, number, (sending: Sending) => Promise<unknown>][]) {
          it(`should come back after ${seconds} seconds when ${name}`, async () => {
            const sending = await sendingForm();
            await sending.end();
            await happen(sending);

            expect(await sending.isBusyAfter(seconds * 1000 - 1)).to.equal(true);
            expect(await sending.isBusyAfter(1)).to.equal(false);
          });
        }

        it('should block the other submit buttons for a form that is being sent', async () => {
          const container = await fixture<HTMLDivElement>(html`
            <div>
              <form id="many-buttons">
                <input value="first" />
                <cs-button type="submit">Save</cs-button>
                <cs-button type="submit" formaction="/draft">Save a draft</cs-button>
                <cs-button type="reset">Reset</cs-button>
                <cs-button type="submit" formmethod="dialog">Close</cs-button>
              </form>
              <cs-button type="submit" form="many-buttons">Save from outside</cs-button>
              <form>
                <cs-button type="submit">Other form</cs-button>
              </form>
            </div>
          `);
          const [form, otherForm] = container.querySelectorAll('form');
          const input = container.querySelector('input')!;
          const [button, draft, reset, close, outside, other] = container.querySelectorAll<CsButton>('cs-button');
          const { submitters, dispatch } = fakeTurbo(form);
          const { submitters: otherSubmitters } = fakeTurbo(otherForm);
          const blocked = async () => {
            await Promise.all([button, draft, reset, close, outside, other].map((el) => el.updateComplete));
            return [button, draft, reset, close, outside, other].filter(
              (el) => el.button.getAttribute('aria-disabled') === 'true',
            );
          };
          expect(await blocked()).to.deep.equal([]);

          button.click();
          await dispatch('turbo:submit-start');
          expect(await blocked()).to.deep.equal([draft, outside]);
          expect(await looksBusy(draft)).to.equal(false);
          expect(draft.hasAttribute('aria-disabled')).to.equal(false);
          await waitUntil(() => getComputedStyle(draft.button).opacity === '0.5', 'It should look disabled');
          // The focus ring is drawn on the button, so the button goes back to full strength and its content stays dim.
          input.focus();
          await sendKeys({ press: 'Tab' });
          await sendKeys({ press: 'Tab' });
          await waitUntil(() => getComputedStyle(draft.button).opacity === '1', 'It should keep its focus ring');
          expect(document.activeElement).to.equal(draft);
          expect(getComputedStyle(partOf(draft, 'label')).opacity).to.equal('0.5');

          draft.click();
          outside.click();
          expect(submitters.length).to.equal(1);
          input.value = 'changed';
          reset.click();
          expect(input.value).to.equal('first');
          close.click();
          expect(submitters.length).to.equal(2);
          other.click();
          expect(otherSubmitters.length).to.equal(1);

          await dispatch('turbo:submit-end');
          expect(await blocked()).to.deep.equal([]);
          draft.click();
          expect(submitters.length).to.equal(3);
        });

        for (const name of ['disabled', 'loading']) {
          it(`should not also dim a ${name} button while another button sends its form`, async () => {
            const form = await fixture<HTMLFormElement>(html`
              <form>
                <cs-button type="submit">Save</cs-button>
                <cs-button type="submit" ?disabled=${name === 'disabled'} ?loading=${name === 'loading'}>
                  Save and close
                </cs-button>
              </form>
            `);
            const [save, other] = form.querySelectorAll('cs-button');
            const { dispatch } = fakeTurbo(form);

            save.click();
            await dispatch('turbo:submit-start');
            await other.updateComplete;

            expect(other.button.classList.contains('blocked')).to.equal(false);
            expect(other.button.hasAttribute('aria-disabled')).to.equal(false);
          });
        }

        it('should stay accessible while another button sends its form', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-button type="submit">Save</cs-button>
              <cs-button id="blocked" type="submit">Save and close</cs-button>
            </form>
          `);
          const [save, other] = form.querySelectorAll('cs-button');
          const { dispatch } = fakeTurbo(form);

          save.click();
          await dispatch('turbo:submit-start');
          await other.updateComplete;

          await expect(form).to.be.accessible();
          const node = await axNode('#blocked [part~="button"]');
          if (node) {
            expect(node).to.include({ role: 'button', name: 'Save and close', disabled: true });
          } else {
            // Only Linux WebKit may leave it out.
            expect(isWebkit).to.equal(true);
          }
        });

        it('should not send with Enter in a cs-input while a cs-button is sending the form', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <button type="submit">Save</button>
              <cs-input label="Name"></cs-input>
              <cs-button type="submit">Save and close</cs-button>
            </form>
          `);
          const button = form.querySelector('cs-button')!;
          const { submitters, dispatch } = fakeTurbo(form);
          const pressEnter = async () => {
            await sendKeys({ press: 'Enter' });
            await aTimeout(50);
          };

          button.click();
          await dispatch('turbo:submit-start');
          form.querySelector('cs-input')!.focus();
          await pressEnter();
          expect(submitters.length).to.equal(1);

          await dispatch('turbo:submit-end');
          await pressEnter();
          expect(submitters.length).to.equal(2);
        });

        it('should come back when the form is removed during the send', async () => {
          const container = await fixture<HTMLDivElement>(html`
            <div>
              <form id="removed-mid-send"></form>
              <cs-button type="submit" form="removed-mid-send">Submit</cs-button>
            </div>
          `);
          const form = container.querySelector('form')!;
          const button = container.querySelector<CsButton>('cs-button')!;
          const { dispatch } = fakeTurbo(form);

          button.click();
          await dispatch('turbo:submit-start');
          expect(await looksBusy(button)).to.equal(true);
          form.remove();
          await dispatch('turbo:submit-end', 0, document.documentElement);

          expect(await looksBusy(button)).to.equal(false);
        });

        it('should submit when the button is outside the form and has a form attribute', async () => {
          const el = await fixture(html`
            <div>
              <form id="a" action="" method="post"></form>
              <cs-button type="submit" form="a">Submit</cs-button>
            </div>
          `);
          const form = el.querySelector<HTMLFormElement>('form')!;
          const button = el.querySelector<CsButton>('cs-button')!;
          const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());

          form.addEventListener('submit', handleSubmit);
          button.click();

          expect(handleSubmit).to.have.been.calledOnce;
        });

        it('should override form attributes when formaction, formmethod, formnovalidate, and formtarget are used inside a form', async () => {
          const form = await fixture(html`
            <form id="a" action="foo" method="post" target="_self">
              <cs-button type="submit" form="a" formaction="bar" formmethod="get" formtarget="_blank" formnovalidate>
                Submit
              </cs-button>
            </form>
          `);
          const button = form.querySelector<CsButton>('cs-button')!;
          const handleSubmit = sinon.spy((event: SubmitEvent) => {
            submitter = event.submitter as HTMLButtonElement;
            event.preventDefault();
          });
          let submitter!: HTMLButtonElement;

          form.addEventListener('submit', handleSubmit);
          button.click();

          expect(handleSubmit).to.have.been.calledOnce;
          expect(submitter.formAction.endsWith('/bar')).to.be.true;
          expect(submitter.formMethod).to.equal('get');
          expect(submitter.formTarget).to.equal('_blank');
          expect(submitter.formNoValidate).to.be.true;
        });

        it('should override form attributes when formaction, formmethod, formnovalidate, and formtarget are used outside a form', async () => {
          const el = await fixture(html`
            <div>
              <form id="a" action="foo" method="post" target="_self"></form>
              <cs-button type="submit" form="a" formaction="bar" formmethod="get" formtarget="_blank" formnovalidate>
                Submit
              </cs-button>
            </div>
          `);
          const form = el.querySelector<HTMLFormElement>('form')!;
          const button = el.querySelector<CsButton>('cs-button')!;
          const handleSubmit = sinon.spy((event: SubmitEvent) => {
            submitter = event.submitter as HTMLButtonElement;
            event.preventDefault();
          });
          let submitter!: HTMLButtonElement;

          form.addEventListener('submit', handleSubmit);
          button.click();

          expect(handleSubmit).to.have.been.calledOnce;
          expect(submitter.formAction.endsWith('/bar')).to.be.true;
          expect(submitter.formMethod).to.equal('get');
          expect(submitter.formTarget).to.equal('_blank');
          expect(submitter.formNoValidate).to.be.true;
        });

        it('should only submit button name / value pair when the form is submitted', async () => {
          const form = await fixture<HTMLFormElement>(
            html`<form>
              <cs-button type="submit" name="btn-1" value="value-1">Button 1</cs-button>
              <cs-button type="submit" name="btn-2" value="value-2">Button 2</cs-button>
            </form>`,
          );

          let formData = new FormData(form);
          let submitter: null | HTMLButtonElement = document.createElement('button');

          form.addEventListener('submit', (event) => {
            event.preventDefault();
            formData = new FormData(form);
            submitter = event.submitter as HTMLButtonElement;
          });

          expect(formData.get('btn-1')).to.be.null;
          expect(formData.get('btn-2')).to.be.null;

          form.querySelector('cs-button')?.click();
          await aTimeout(0);

          expect(formData.get('btn-1')).to.be.null;
          expect(formData.get('btn-2')).to.be.null;

          expect(submitter.name).to.equal('btn-1');
          expect(submitter.value).to.equal('value-1');

          form.querySelectorAll('cs-button')[1]?.click();
          await aTimeout(0);

          expect(formData.get('btn-1')).to.be.null;
          expect(formData.get('btn-2')).to.be.null;

          expect(submitter.name).to.equal('btn-2');
          expect(submitter.value).to.equal('value-2');
        });
      });

      describe('icon button focus ring', () => {
        // The default theme's offset token is 1px. The second case moves it, so a typed-in 2px cannot pass.
        for (const { title, style, offset } of [
          { title: 'should sit 2px off the button in the default theme', style: '', offset: '2px' },
          { title: 'should follow the focus offset token', style: '--cs-focus-ring-offset: 3px', offset: '6px' },
        ]) {
          it(title, async () => {
            const el = await fixture<CsButton>(html`
              <cs-button style=${style}>
                <cs-icon library="system" name="settings" label="Settings"></cs-icon>
              </cs-button>
            `);
            await waitUntil(() => partOf(el, 'button').classList.contains('is-icon-button'));
            const button = partOf(el, 'button');

            await sendKeys({ press: 'Tab' });
            await waitUntil(() => button.matches(':focus-visible'), 'the button never showed its focus ring');

            expect(getComputedStyle(button).outlineOffset).to.equal(offset);
          });
        }
      });

      describe('orientation', () => {
        it('should default to horizontal and reflect a change', async () => {
          const el = await fixture<CsButton>(html`<cs-button>Settings</cs-button>`);
          expect(el.orientation).to.equal('horizontal');
          expect(el.getAttribute('orientation')).to.equal('horizontal');

          el.orientation = 'vertical';
          await el.updateComplete;
          expect(el.getAttribute('orientation')).to.equal('vertical');
        });

        it('should be accessible and named by its label when vertical with a decorative start icon', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button orientation="vertical">
              <cs-icon slot="start" library="system" name="settings"></cs-icon>
              Settings
            </cs-button>
          `);
          await expect(el).to.be.accessible();

          const button = (await a11ySnapshot({ selector: 'cs-button button' })) as unknown as AccessibilityNode;
          expect(button).to.include({ role: 'button', name: 'Settings' });
        });

        it('should be accessible and named by its label when a vertical link has a decorative start icon', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button orientation="vertical" href="#settings">
              <cs-icon slot="start" library="system" name="settings"></cs-icon>
              Settings
            </cs-button>
          `);
          await expect(el).to.be.accessible();

          const link = (await a11ySnapshot({ selector: 'cs-button a' })) as unknown as AccessibilityNode;
          expect(link).to.include({ role: 'link', name: 'Settings' });
        });

        it('should stack start above the label and end below it, centered, in DOM order and with no added ARIA', async () => {
          let el!: CsButton;
          // Still laid out, though it warns; the stub keeps the warning out of the test output.
          const warnings = await endSlotWarnings(async () => {
            el = await fixture<CsButton>(html`
              <cs-button orientation="vertical">
                <cs-icon slot="start" library="system" name="settings"></cs-icon>
                Settings
                <cs-icon slot="end" library="system" name="keyboard_arrow_down"></cs-icon>
              </cs-button>
            `);
          });
          expect(warnings).to.have.lengthOf(1);
          const button = partOf(el, 'button');
          const buttonRect = button.getBoundingClientRect();
          const start = el.querySelector('[slot="start"]')!.getBoundingClientRect();
          const end = el.querySelector('[slot="end"]')!.getBoundingClientRect();
          const label = labelTextRect(el);

          expect(getComputedStyle(button).flexDirection).to.equal('column');
          expect(start.bottom).to.be.at.most(label.top + 0.5);
          expect(label.bottom).to.be.at.most(end.top + 0.5);
          for (const rect of [start, label, end]) {
            expect(Math.abs(centerX(rect) - centerX(buttonRect))).to.be.below(1);
          }

          for (const name of ['start', 'label', 'end']) {
            expect(getComputedStyle(partOf(el, name)).order).to.equal('0');
          }
          expect(el.hasAttribute('aria-orientation')).to.be.false;
          expect(button.hasAttribute('aria-orientation')).to.be.false;
        });

        it('should keep the one-row height fixed and use it as the stacked minimum', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button>Settings</cs-button>
              <cs-button orientation="vertical">
                <cs-icon slot="start" library="system" name="settings"></cs-icon>
                Settings
              </cs-button>
            </div>
          `);
          const [row, stacked] = [...el.querySelectorAll<CsButton>('cs-button')].map((button) =>
            partOf(button, 'button'),
          );
          const rowStyle = getComputedStyle(row);
          const stackedStyle = getComputedStyle(stacked);

          expect(rowStyle.whiteSpace).to.equal('nowrap');
          expect(stackedStyle.minHeight).to.equal(rowStyle.height);
          expect(stackedStyle.minWidth).to.equal(rowStyle.height);
          expect(stacked.getBoundingClientRect().height).to.be.above(row.getBoundingClientRect().height);
        });

        it('should keep a one-row button one control tall beside a labelled input in a stretching row', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div style="display: flex">
              <cs-input label="Name"></cs-input>
              <cs-button>Save</cs-button>
            </div>
          `);
          const host = el.querySelector<CsButton>('cs-button')!;
          const button = partOf(host, 'button');
          const control = formControlHeight(button);

          // The row stretches the host to the labelled input's height; the button inside must not follow it.
          expect(host.getBoundingClientRect().height).to.be.above(control + 1);
          expect(button.getBoundingClientRect().height).to.equal(control);
        });

        it('should keep the focus ring outside the box when vertical', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button orientation="vertical" appearance="filled" variant="brand">
              <cs-icon slot="start" library="system" name="settings"></cs-icon>
              Settings
            </cs-button>
          `);
          const button = partOf(el, 'button');

          // Focus from the keyboard: after a pointer click earlier in the run, a programmatic focus() no longer
          // counts as keyboard focus, and the ring only shows for :focus-visible.
          await sendKeys({ press: 'Tab' });
          await waitUntil(() => button.matches(':focus-visible'), 'the button never showed its focus ring');
          const style = getComputedStyle(button);

          expect(style.outlineStyle).to.equal('solid');
          expect(style.outlineOffset).to.equal('1px');
        });

        it('should be ignored by an icon-only button', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button orientation="vertical">
              <cs-icon library="system" name="settings" label="Settings"></cs-icon>
            </cs-button>
          `);
          await waitUntil(() => partOf(el, 'button').classList.contains('is-icon-button'));
          const button = partOf(el, 'button');
          const rect = button.getBoundingClientRect();

          expect(getComputedStyle(button).flexDirection).to.equal('row');
          expect(Math.abs(rect.width - rect.height)).to.be.below(1);
        });

        it('should give every stacked button in a horizontal group the same height', async () => {
          const el = await fixture<HTMLElement>(html`
            <cs-button-group label="Sections">
              <cs-button orientation="vertical">
                <cs-icon slot="start" library="system" name="settings"></cs-icon>
                Settings
              </cs-button>
              <cs-button orientation="vertical">Search</cs-button>
              <cs-button orientation="vertical" with-caret>
                <cs-icon slot="start" library="system" name="person"></cs-icon>
                Profile
              </cs-button>
            </cs-button-group>
          `);
          const buttons = [...el.querySelectorAll<CsButton>('cs-button')].map((button) => partOf(button, 'button'));
          const heights = buttons.map((button) => button.getBoundingClientRect().height);
          const textOnlyMinimum = parseFloat(getComputedStyle(buttons[1]).minHeight);

          // The text-only button needs only the minimum; matching the others means it was stretched.
          expect(heights[1]).to.be.above(textOnlyMinimum + 1);
          for (const height of heights) {
            expect(Math.abs(height - heights[0])).to.be.below(1);
          }
        });

        for (const [name, textSpacing] of [
          ['default text spacing', ''],
          ['WCAG 1.4.12 text spacing', 'letter-spacing: 0.12em; word-spacing: 0.16em; line-height: 1.5;'],
        ]) {
          it(`should keep five small stacked items inside a 320px bar with ${name}`, async () => {
            // Written out rather than mapped: the SSR fixture cannot serialize nested templates.
            const el = await fixture<HTMLElement>(html`
              <nav aria-label="Main" style="display: flex; gap: 4px; width: 320px; ${textSpacing}">
                <cs-button orientation="vertical" size="s" href="#" style="flex: 1 1 0">
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Home
                </cs-button>
                <cs-button orientation="vertical" size="s" href="#" style="flex: 1 1 0">
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Search
                </cs-button>
                <cs-button orientation="vertical" size="s" href="#" style="flex: 1 1 0">
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Notifications
                </cs-button>
                <cs-button orientation="vertical" size="s" href="#" style="flex: 1 1 0">
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Messages
                </cs-button>
                <cs-button orientation="vertical" size="s" href="#" style="flex: 1 1 0">
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Settings
                </cs-button>
              </nav>
            `);
            const bar = el.getBoundingClientRect();

            for (const item of el.querySelectorAll<CsButton>('cs-button')) {
              const button = partOf(item, 'button').getBoundingClientRect();
              const icon = item.querySelector('cs-icon')!.getBoundingClientRect();
              const label = item.textContent.trim();

              expect(isInside(button, bar), `"${label}" button spills out of the bar`).to.be.true;
              expect(isInside(labelTextRect(item), button), `"${label}" text spills out of its button`).to.be.true;
              expect(isInside(icon, button), `"${label}" icon spills out of its button`).to.be.true;
            }
          });
        }
      });

      describe('content alignment', () => {
        it('should center by default and follow --cs-button-justify-content set on an ancestor', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button>Settings</cs-button>
              <div style="--cs-button-justify-content: start">
                <cs-button>Settings</cs-button>
              </div>
            </div>
          `);
          const [plain, aligned] = [...el.querySelectorAll<CsButton>('cs-button')];

          expect(getComputedStyle(partOf(plain, 'button')).justifyContent).to.equal('center');
          expect(getComputedStyle(partOf(aligned, 'button')).justifyContent).to.equal('start');
        });

        it('should be ignored by icon-only and vertical buttons', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div style="--cs-button-justify-content: start">
              <cs-button><cs-icon library="system" name="settings" label="Settings"></cs-icon></cs-button>
              <cs-button orientation="vertical">
                <cs-icon slot="start" library="system" name="settings"></cs-icon>
                Settings
              </cs-button>
            </div>
          `);
          const [iconOnly, stacked] = [...el.querySelectorAll<CsButton>('cs-button')];
          await waitUntil(() => partOf(iconOnly, 'button').classList.contains('is-icon-button'));

          expect(getComputedStyle(partOf(iconOnly, 'button')).justifyContent).to.equal('center');
          expect(getComputedStyle(partOf(stacked, 'button')).justifyContent).to.equal('center');
        });
      });

      describe('stacked spacing properties', () => {
        it('should keep the stacked gap and padding at their defaults when nothing is set', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button orientation="vertical" with-caret>
              <cs-icon slot="start" library="system" name="settings"></cs-icon>
              Settings
            </cs-button>
          `);
          const button = partOf(el, 'button');
          const style = getComputedStyle(button);
          const start = getComputedStyle(el.querySelector('[slot="start"]')!);
          const caret = getComputedStyle(partOf(el, 'caret'));
          const paddingBlock = lengthAt(button, 'var(--cs-form-control-padding-block)');
          const paddingInline = lengthAt(button, 'var(--cs-form-control-padding-inline)');

          expect([style.paddingTop, style.paddingBottom]).to.deep.equal([paddingBlock, paddingBlock]);
          expect([style.paddingLeft, style.paddingRight]).to.deep.equal([paddingInline, paddingInline]);
          expect(start.marginBottom).to.equal(lengthAt(el.querySelector('[slot="start"]')!, '0.25em'));
          expect(caret.marginTop).to.equal(lengthAt(partOf(el, 'caret'), '0.25em'));
        });

        it('should follow the stacked gap and padding set on an ancestor', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button orientation="vertical" with-caret>
                <cs-icon slot="start" library="system" name="settings"></cs-icon>
                Settings
              </cs-button>
              <div
                style="--cs-button-stacked-gap: 7px; --cs-button-stacked-padding-block: 5px; --cs-button-stacked-padding-inline: 9px"
              >
                <cs-button orientation="vertical" with-caret>
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Settings
                </cs-button>
              </div>
            </div>
          `);
          const [plain, set] = [...el.querySelectorAll<CsButton>('cs-button')];
          const style = getComputedStyle(partOf(set, 'button'));

          expect([style.paddingTop, style.paddingBottom]).to.deep.equal(['5px', '5px']);
          expect([style.paddingLeft, style.paddingRight]).to.deep.equal(['9px', '9px']);

          // Measured: the space from the start icon to the label, and from the label to the caret.
          const gaps = (item: CsButton) => {
            const start = item.querySelector('[slot="start"]')!.getBoundingClientRect();
            const label = labelTextRect(item);
            const caret = partOf(item, 'caret').getBoundingClientRect();
            return [label.top - start.bottom, caret.top - label.bottom];
          };
          const defaults = [
            parseFloat(getComputedStyle(plain.querySelector('[slot="start"]')!).marginBottom),
            parseFloat(getComputedStyle(partOf(plain, 'caret')).marginTop),
          ];
          const [plainGaps, setGaps] = [gaps(plain), gaps(set)];
          for (const index of [0, 1]) {
            expect(Math.abs(setGaps[index] - plainGaps[index] - (7 - defaults[index]))).to.be.below(0.5);
          }
        });

        it('should be ignored by one-row and icon-only buttons', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <div>
                <cs-button with-caret>
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Settings
                </cs-button>
                <cs-button orientation="vertical" with-caret>
                  <cs-icon library="system" name="settings" label="Settings"></cs-icon>
                </cs-button>
              </div>
              <div
                style="--cs-button-stacked-gap: 7px; --cs-button-stacked-padding-block: 5px; --cs-button-stacked-padding-inline: 9px"
              >
                <cs-button with-caret>
                  <cs-icon slot="start" library="system" name="settings"></cs-icon>
                  Settings
                </cs-button>
                <cs-button orientation="vertical" with-caret>
                  <cs-icon library="system" name="settings" label="Settings"></cs-icon>
                </cs-button>
              </div>
            </div>
          `);
          const [rowPlain, iconPlain, rowSet, iconSet] = [...el.querySelectorAll<CsButton>('cs-button')];
          await waitUntil(() =>
            [iconPlain, iconSet].every((item) => partOf(item, 'button').classList.contains('is-icon-button')),
          );
          const sizeOf = (item: CsButton) => {
            const rect = partOf(item, 'button').getBoundingClientRect();
            return `${rect.width.toFixed(2)}x${rect.height.toFixed(2)}`;
          };

          expect(spacingOf(rowSet)).to.deep.equal(spacingOf(rowPlain));
          expect(spacingOf(iconSet)).to.deep.equal(spacingOf(iconPlain));
          expect(sizeOf(rowSet)).to.equal(sizeOf(rowPlain));
          expect(sizeOf(iconSet)).to.equal(sizeOf(iconPlain));
        });
      });

      describe('caret and the end slot', () => {
        for (const orientation of ['horizontal', 'vertical']) {
          it(`should hide an end icon behind the caret when ${orientation}`, async () => {
            const el = await fixture<CsButton>(html`
              <cs-button orientation=${orientation} with-caret>
                Options
                <cs-icon slot="end" library="system" name="settings"></cs-icon>
              </cs-button>
            `);
            const icon = el.querySelector('[slot="end"]')!.getBoundingClientRect();

            expect(icon.width).to.equal(0);
            expect(icon.height).to.equal(0);
          });

          it(`should keep an end badge pinned to the same corner with a caret when ${orientation}`, async () => {
            const el = await fixture<HTMLDivElement>(html`
              <div>
                <cs-button orientation=${orientation}>
                  Inbox
                  <cs-badge slot="end" pill aria-hidden="true">3</cs-badge>
                </cs-button>
                <cs-button orientation=${orientation} with-caret>
                  Inbox
                  <cs-badge slot="end" pill aria-hidden="true">3</cs-badge>
                </cs-button>
              </div>
            `);
            // Where the badge's center sits relative to the button's top end corner.
            const [plain, caret] = [...el.querySelectorAll<CsButton>('cs-button')].map((item) => {
              const button = partOf(item, 'button').getBoundingClientRect();
              const badge = item.querySelector('cs-badge')!.getBoundingClientRect();
              return { badge, x: centerX(badge) - button.right, y: badge.top + badge.height / 2 - button.top };
            });

            expect(caret.badge.width).to.be.above(0);
            expect(caret.badge.height).to.be.above(0);
            expect(Math.abs(caret.x - plain.x)).to.be.below(0.5);
            expect(Math.abs(caret.y - plain.y)).to.be.below(0.5);
          });

          it(`should add no size for an end holding only a badge, with or without a caret, when ${orientation}`, async () => {
            const el = await fixture<HTMLDivElement>(html`
              <div>
                <cs-button orientation=${orientation}>Inbox</cs-button>
                <cs-button orientation=${orientation}>
                  Inbox
                  <cs-badge slot="end" pill aria-hidden="true">3</cs-badge>
                </cs-button>
                <cs-button orientation=${orientation} with-caret>Inbox</cs-button>
                <cs-button orientation=${orientation} with-caret>
                  Inbox
                  <cs-badge slot="end" pill aria-hidden="true">3</cs-badge>
                </cs-button>
              </div>
            `);
            const [bare, badged, caret, caretBadged] = [...el.querySelectorAll<CsButton>('cs-button')].map((item) =>
              partOf(item, 'button').getBoundingClientRect(),
            );

            for (const [without, withBadge] of [
              [bare, badged],
              [caret, caretBadged],
            ]) {
              expect(Math.abs(withBadge.width - without.width)).to.be.below(0.5);
              expect(Math.abs(withBadge.height - without.height)).to.be.below(0.5);
            }
          });
        }

        it('should be accessible and add an end badge to its name when it has a caret', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button with-caret>Notifications <cs-badge slot="end" pill>3</cs-badge></cs-button>
          `);
          await expect(el).to.be.accessible();

          const button = (await a11ySnapshot({ selector: 'cs-button button' })) as unknown as AccessibilityNode;
          expect(button).to.include({ role: 'button', name: 'Notifications 3' });
        });

        it('should leave a hidden end badge out of its name when it has a caret', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button with-caret>Notifications <cs-badge slot="end" pill aria-hidden="true">3</cs-badge></cs-button>
          `);
          await expect(el).to.be.accessible();

          const button = (await a11ySnapshot({ selector: 'cs-button button' })) as unknown as AccessibilityNode;
          expect(button).to.include({ role: 'button', name: 'Notifications' });
        });

        it('should keep the size of an icon-only button with a caret when it gains a badge', async () => {
          const el = await fixture<HTMLDivElement>(html`
            <div>
              <cs-button with-caret><cs-icon library="system" name="settings" label="Settings"></cs-icon></cs-button>
              <cs-button with-caret>
                <cs-icon library="system" name="settings" label="Settings, 3 unread"></cs-icon>
                <cs-badge slot="end" pill aria-hidden="true">3</cs-badge>
              </cs-button>
            </div>
          `);
          const [plain, badged] = [...el.querySelectorAll<CsButton>('cs-button')].map((item) => partOf(item, 'button'));
          await waitUntil(
            () => plain.classList.contains('is-icon-button') && badged.classList.contains('is-icon-button'),
          );
          const control = formControlHeight(plain);
          const [plainRect, badgedRect] = [plain, badged].map((button) => button.getBoundingClientRect());

          // Wider than the square, since an icon-only button with a caret grows to fit both.
          expect(plainRect.width).to.be.above(control + 1);
          expect(plainRect.height).to.equal(control);
          expect(Math.abs(badgedRect.width - plainRect.width)).to.be.below(0.5);
          expect(badgedRect.height).to.equal(plainRect.height);
        });
      });
    });
  }

  describe('icon button label', () => {
    async function warningsFor(template: ReturnType<typeof html>) {
      const warn = sinon.stub(console, 'warn');

      try {
        const el = await fixtures[0]<CsButton>(template);
        await el.updateComplete;
        await aTimeout(0);
        return warn.getCalls().filter((call) => String(call.args[0]).includes('Icon buttons must have a label'));
      } finally {
        warn.restore();
      }
    }

    it('should warn when an icon-only button has no icon label', async () => {
      const calls = await warningsFor(html`<cs-button><cs-icon library="system" name="check"></cs-icon></cs-button>`);
      expect(calls).to.have.lengthOf(1);
    });

    it('should warn when an icon-only button has an empty icon label', async () => {
      const calls = await warningsFor(
        html`<cs-button><cs-icon library="system" name="check" label=""></cs-icon></cs-button>`,
      );
      expect(calls).to.have.lengthOf(1);
    });

    it('should not warn when the icon has a label', async () => {
      const calls = await warningsFor(
        html`<cs-button><cs-icon library="system" name="check" label="Confirm"></cs-icon></cs-button>`,
      );
      expect(calls).to.have.lengthOf(0);
    });

    it('should not warn when the button also has text', async () => {
      const calls = await warningsFor(
        html`<cs-button><cs-icon library="system" name="check"></cs-icon> Confirm</cs-button>`,
      );
      expect(calls).to.have.lengthOf(0);
    });

    it('should give an icon-only button an accessible name from the icon label', async () => {
      const el = await fixtures[0]<CsButton>(
        html`<cs-button><cs-icon library="system" name="check" label="Confirm"></cs-icon></cs-button>`,
      );
      await el.updateComplete;
      await aTimeout(0);

      await expect(el).to.be.accessible();
      expect(el.querySelector('cs-icon')!.getAttribute('aria-label')).to.equal('Confirm');
    });
  });

  describe('vertical end slot warning', () => {
    for (const fixture of fixtures) {
      describe(`with "${fixture.type}" rendering`, () => {
        it('should warn when a vertical button has an element other than a badge in end', async () => {
          let el!: CsButton;
          const calls = await endSlotWarnings(async () => {
            el = await fixture<CsButton>(html`
              <cs-button orientation="vertical">
                Settings
                <cs-icon slot="end" library="system" name="keyboard_arrow_down"></cs-icon>
              </cs-button>
            `);
          });

          expect(calls).to.have.lengthOf(1);
          expect(calls[0].args[1]).to.equal(el);
        });

        it('should not warn when the only element in end of a vertical button is a badge', async () => {
          const calls = await endSlotWarnings(() =>
            fixture<CsButton>(html`
              <cs-button orientation="vertical">
                Messages
                <cs-badge slot="end" variant="danger" pill>3</cs-badge>
              </cs-button>
            `),
          );
          expect(calls).to.have.lengthOf(0);
        });

        it('should not warn when a horizontal button has an element in end', async () => {
          const calls = await endSlotWarnings(() =>
            fixture<CsButton>(html`
              <cs-button>
                Settings
                <cs-icon slot="end" library="system" name="keyboard_arrow_down"></cs-icon>
              </cs-button>
            `),
          );
          expect(calls).to.have.lengthOf(0);
        });

        it('should not warn when a vertical icon-only button has an element in end', async () => {
          const calls = await endSlotWarnings(() =>
            fixture<CsButton>(html`
              <cs-button orientation="vertical">
                <cs-icon library="system" name="settings" label="Settings"></cs-icon>
                <cs-icon slot="end" library="system" name="keyboard_arrow_down"></cs-icon>
              </cs-button>
            `),
          );
          expect(calls).to.have.lengthOf(0);
        });

        it('should warn when orientation changes to vertical after render', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button>
              Settings
              <cs-icon slot="end" library="system" name="keyboard_arrow_down"></cs-icon>
            </cs-button>
          `);
          const calls = await endSlotWarnings(async () => {
            el.orientation = 'vertical';
            await el.updateComplete;
          });

          expect(calls).to.have.lengthOf(1);
          expect(calls[0].args[1]).to.equal(el);
        });

        it('should not warn when a vertical button with a caret has an element in end', async () => {
          const calls = await endSlotWarnings(() =>
            fixture<CsButton>(html`
              <cs-button orientation="vertical" with-caret>
                Settings
                <cs-icon slot="end" library="system" name="settings"></cs-icon>
              </cs-button>
            `),
          );
          expect(calls).to.have.lengthOf(0);
        });

        it('should warn when with-caret is removed from a vertical button with an element in end', async () => {
          const el = await fixture<CsButton>(html`
            <cs-button orientation="vertical" with-caret>
              Settings
              <cs-icon slot="end" library="system" name="settings"></cs-icon>
            </cs-button>
          `);
          const calls = await endSlotWarnings(async () => {
            el.withCaret = false;
            await el.updateComplete;
          });

          expect(calls).to.have.lengthOf(1);
          expect(calls[0].args[1]).to.equal(el);
        });
      });
    }
  });

  // Not in the fixtures loop: a script has to set the property before the button is connected.
  it('should clear a pressed that a script set before adding the button to the page', async () => {
    const container = await clientFixture<HTMLDivElement>(html`<div></div>`);
    const el = document.createElement('cs-button');
    el.textContent = 'Subscribe';
    el.pressed = 'true';
    container.append(el);
    await el.updateComplete;
    const button = el.shadowRoot!.querySelector('button')!;
    expect(button.getAttribute('aria-pressed')).to.equal('true');

    el.pressed = undefined;
    await el.updateComplete;
    expect(button.getAttribute('aria-pressed')).to.equal(null);
    expect(el.getAttribute('pressed')).to.equal(null);
  });

  // Not in the fixtures loop: a script has to change the button after the server renders it and before it hydrates.
  describe('when pressed changes between the server render and hydration', () => {
    for (const [server, client] of [
      [undefined, 'true'],
      ['false', 'true'],
      ['true', 'false'],
      ['true', undefined],
    ] as const) {
      it(`should go from a server rendered "${server}" to "${client}"`, async () => {
        // Two templates, because the server can't be sent lit's `nothing` for an unset value.
        const template =
          server === undefined
            ? html` <cs-button defer-hydration>Subscribe</cs-button> `
            : html` <cs-button defer-hydration pressed=${server}>Subscribe</cs-button> `;
        const el = await ssrNonHydratedFixture<CsButton>(template, {
          base: import.meta.url,
          modules: serverModulesFor(template),
        });
        const button = el.shadowRoot!.querySelector('button')!;
        expect(el.hasUpdated).to.equal(false);
        expect(button.getAttribute('aria-pressed')).to.equal(server ?? null);

        // The class has to be defined before a script's `pressed` reaches its setter.
        await customElements.whenDefined('cs-button');
        el.pressed = client;
        el.removeAttribute('defer-hydration');
        await waitUntil(() => el.hasUpdated);
        await el.updateComplete;

        expect(el.shadowRoot!.querySelector('button')).to.equal(button);
        expect(button.getAttribute('aria-pressed')).to.equal(client ?? null);
      });
    }
  });

  // Not in the fixtures loop: the send has to start after the server renders the button and before it hydrates.
  it('should look blocked when it hydrates while another button sends its form', async () => {
    const template = html`
      <form>
        <cs-button type="submit">Save</cs-button>
        <cs-button type="submit" defer-hydration>Save and close</cs-button>
      </form>
    `;
    const form = await ssrNonHydratedFixture<HTMLFormElement>(template, {
      base: import.meta.url,
      modules: serverModulesFor(template),
    });
    const [save, other] = form.querySelectorAll('cs-button');
    let submitter: HTMLElement | null = null;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      submitter = event.submitter;
    });
    save.removeAttribute('defer-hydration');
    await waitUntil(() => save.hasUpdated);
    save.click();
    form.dispatchEvent(
      new CustomEvent('turbo:submit-start', { bubbles: true, detail: { formSubmission: { submitter } } }),
    );

    other.removeAttribute('defer-hydration');
    await waitUntil(() => other.button?.getAttribute('aria-disabled') === 'true', 'It should look blocked');
    expect(other.button.classList.contains('blocked')).to.equal(true);

    form.dispatchEvent(
      new CustomEvent('turbo:submit-end', { bubbles: true, detail: { formSubmission: { submitter } } }),
    );
    await other.updateComplete;
    expect(other.button.hasAttribute('aria-disabled')).to.equal(false);
  });

  // Not in the fixtures loop: a script has to change the button after the server renders it and before it hydrates.
  describe('when disabled changes between the server render and hydration', () => {
    for (const disabled of [true, false]) {
      it(`should match the link attributes to a link the server rendered as ${disabled ? 'disabled' : 'enabled'}`, async () => {
        const template = html`
          <cs-button defer-hydration href="some/path" target="_blank" ?disabled=${disabled}>Button Label</cs-button>
        `;
        const el = await ssrNonHydratedFixture<CsButton>(template, {
          base: import.meta.url,
          modules: serverModulesFor(template),
        });
        const link = el.shadowRoot!.querySelector('a')!;
        const linkAttributes = () =>
          ['href', 'target', 'role', 'aria-disabled', 'tabindex'].map((name) => link.getAttribute(name));
        const enabledAttributes = ['some/path', '_blank', null, null, '0'];
        const disabledAttributes = [null, null, 'link', 'true', '-1'];
        expect(el.hasUpdated).to.equal(false);
        expect(linkAttributes()).to.deep.equal(disabled ? disabledAttributes : enabledAttributes);

        el.toggleAttribute('disabled', !disabled);
        el.removeAttribute('defer-hydration');
        await waitUntil(() => el.hasUpdated);
        await el.updateComplete;

        expect(el.shadowRoot!.querySelector('a')).to.equal(link);
        expect(linkAttributes()).to.deep.equal(disabled ? enabledAttributes : disabledAttributes);
      });
    }
  });
});
