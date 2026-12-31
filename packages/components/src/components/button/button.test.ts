import { ssrNonHydratedFixture } from '@lit-labs/testing/fixtures.js';
import { aTimeout, expect, oneEvent, waitUntil } from '@open-wc/testing';
import { a11ySnapshot, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
import { axNodeInTree } from '../../internal/test/ax-node.js';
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

        it('should not be busy once a morph makes it another kind of button during the send', async () => {
          const { button, dispatch } = await turboForm();
          button.click();
          await dispatch('turbo:submit-start');
          await button.updateComplete;
          expect(button.customStates.has('loading')).to.equal(true);

          const handleClick = sinon.spy();
          button.addEventListener('click', handleClick);
          button.type = 'button';
          await button.updateComplete;
          button.click();

          expect(handleClick.callCount).to.equal(1);
          expect(button.customStates.has('loading')).to.equal(false);
          expect(button.shadowRoot!.querySelector('cs-spinner')).to.equal(null);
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

        describe('acting on a click like a native button', () => {
          // Counts the submits and resets that reach the form, and lets none of them leave the page.
          const actionForm = async (type: 'submit' | 'reset') => {
            const form = await fixture<HTMLFormElement>(html`
              <form action="/sent" method="post">
                <input name="note" value="first" />
                <cs-button type=${type}>Go</cs-button>
              </form>
            `);
            const button = form.querySelector<CsButton>('cs-button')!;
            await button.updateComplete;
            const handleAction = sinon.spy((event: Event) => event.preventDefault());
            form.addEventListener(type, handleAction);
            return { form, button, handleAction };
          };

          const withListener = async (
            target: EventTarget,
            capture: boolean,
            listener: (event: Event) => void,
            action: () => unknown,
          ) => {
            target.addEventListener('click', listener, { capture });
            try {
              await action();
            } finally {
              target.removeEventListener('click', listener, { capture });
            }
          };

          for (const type of ['submit', 'reset'] as const) {
            for (const place of ['button', 'form', 'document', 'window'] as const) {
              const targetIn = (form: HTMLFormElement, button: CsButton) =>
                ({ button, form, document, window })[place] as EventTarget;

              it(`should not ${type} when a listener on the ${place} cancels the click`, async () => {
                const { form, button, handleAction } = await actionForm(type);

                for (const capture of [false, true]) {
                  await withListener(
                    targetIn(form, button),
                    capture,
                    (event) => event.preventDefault(),
                    async () => {
                      button.click();
                      expect(handleAction.callCount).to.equal(0);
                      // A person's click runs microtasks between listeners, and click() does not.
                      await clickOnElement(button);
                      expect(handleAction.callCount).to.equal(0);
                    },
                  );
                }

                button.click();
                expect(handleAction.callCount).to.equal(1);
              });

              it(`should still ${type} when a listener on the ${place} only stops the click`, async () => {
                const { form, button, handleAction } = await actionForm(type);

                await withListener(
                  targetIn(form, button),
                  true,
                  (event) => event.stopImmediatePropagation(),
                  async () => {
                    button.click();
                    expect(handleAction.callCount).to.equal(1);
                    await clickOnElement(button);
                    expect(handleAction.callCount).to.equal(2);
                  },
                );
              });
            }

            it(`should ${type} after every click listener and before click() returns`, async () => {
              const { form, button } = await actionForm(type);
              const order: string[] = [];
              form.addEventListener(type, () => order.push(type));

              await withListener(
                window,
                false,
                () => order.push('click'),
                () => {
                  button.click();
                  order.push('returned');
                },
              );

              expect(order).to.deep.equal(['click', type, 'returned']);
            });

            it(`should let one click on a ${type} button reach each listener once`, async () => {
              const { form, button, handleAction } = await actionForm(type);
              const inline = sinon.spy();
              const counter = window as unknown as { countInlineClick?: () => void };
              counter.countInlineClick = inline;
              button.setAttribute('onclick', 'window.countInlineClick()');
              const spies = [button, form, document, window].map((target) => {
                const spy = sinon.spy();
                target.addEventListener('click', spy);
                return { target, spy };
              });

              await clickOnElement(button);
              for (const { target, spy } of spies) {
                target.removeEventListener('click', spy);
              }
              delete counter.countInlineClick;

              expect(handleAction.callCount).to.equal(1);
              expect(inline.callCount).to.equal(1);
              expect(spies.map(({ spy }) => spy.callCount)).to.deep.equal([1, 1, 1, 1]);
            });

            it(`should ${type} nothing when its own click listener disables it`, async () => {
              const { button, handleAction } = await actionForm(type);
              button.addEventListener('click', () => (button.disabled = true));

              button.click();
              expect(handleAction.callCount).to.equal(0);

              button.disabled = false;
              await button.updateComplete;
              await clickOnElement(button);
              expect(handleAction.callCount).to.equal(0);
            });
          }

          describe('when its type changes', () => {
            // Records the submits and resets that reach the form.
            const typeForm = async (type: CsButton['type']) => {
              const { form, button } = await actionForm('submit');
              button.type = type;
              await button.updateComplete;
              const actions: string[] = [];
              form.addEventListener('submit', () => actions.push('submit'));
              form.addEventListener('reset', () => actions.push('reset'));
              return { button, actions };
            };
            const types = ['button', 'submit', 'reset'] as const;
            const pairs = types.flatMap((from) => types.filter((to) => to !== from).map((to) => [from, to] as const));

            for (const [from, to] of pairs) {
              const expected = to === 'button' ? [] : [to];

              it(`should act as "${to}" when set from "${from}" right before click()`, async () => {
                const { button, actions } = await typeForm(from);

                button.type = to;
                button.click();

                expect(actions).to.deep.equal(expected);
              });

              it(`should act as "${to}" when a click listener sets it from "${from}"`, async () => {
                const { button, actions } = await typeForm(from);
                button.addEventListener('click', () => (button.type = to));
                const clicks = {
                  'click()': () => button.click(),
                  mouse: () => clickOnElement(button),
                  Enter: () => sendKeys({ press: 'Enter' }),
                  Space: () => sendKeys({ press: 'Space' }),
                };

                for (const [name, click] of Object.entries(clicks)) {
                  actions.length = 0;
                  button.type = from;
                  await button.updateComplete;
                  button.focus();
                  await click();
                  expect(actions, name).to.deep.equal(expected);
                }
              });
            }

            // React sets the property to undefined for `type={condition ? 'submit' : undefined}`.
            for (const [name, setType] of [
              ['undefined', (button: CsButton) => Object.assign(button, { type: undefined })],
              ['null', (button: CsButton) => Object.assign(button, { type: null })],
              ['an empty string', (button: CsButton) => button.setAttribute('type', '')],
              ['a word it does not know', (button: CsButton) => button.setAttribute('type', 'link')],
              ['a removed attribute', (button: CsButton) => button.removeAttribute('type')],
            ] as const) {
              it(`should do nothing when its type is ${name}`, async () => {
                const { button, actions } = await typeForm('submit');
                button.setAttribute('type', 'submit');
                await button.updateComplete;

                setType(button);
                button.click();
                await button.updateComplete;
                await clickOnElement(button);

                expect(actions).to.deep.equal([]);
                expect(button.shadowRoot!.querySelector('button')!.type).to.equal('button');
              });
            }

            it('should send nothing when a click listener makes it a link', async () => {
              const { button, actions } = await typeForm('submit');
              button.addEventListener('click', () => (button.href = '#'));

              button.click();

              expect(actions).to.deep.equal([]);
            });
          });

          it('should send nothing when a click listener disables it a moment later, as a framework does', async () => {
            const { button, handleAction } = await actionForm('submit');
            button.addEventListener('click', () => void Promise.resolve().then(() => (button.disabled = true)));

            await clickOnElement(button);

            expect(handleAction.callCount).to.equal(0);
          });

          it('should still submit when a click listener sets loading a moment later', async () => {
            const { button, handleAction } = await actionForm('submit');
            button.addEventListener('click', () => void Promise.resolve().then(() => (button.loading = true)));

            await clickOnElement(button);
            expect(handleAction.callCount).to.equal(1);

            await clickOnElement(button);
            expect(handleAction.callCount).to.equal(1);
          });

          it('should put the fields back when a reset button is clicked, even with a field named reset', async () => {
            const form = await fixture<HTMLFormElement>(html`
              <form>
                <input name="reset" value="first" />
                <cs-button type="reset">Reset</cs-button>
              </form>
            `);
            const input = form.querySelector('input')!;
            input.value = 'changed';

            form.querySelector<CsButton>('cs-button')!.click();

            expect(input.value).to.equal('first');
          });

          it('should submit when its own click listener sets loading, and not again while loading', async () => {
            const { button, handleAction } = await actionForm('submit');
            button.addEventListener('click', () => (button.loading = true));

            await clickOnElement(button);
            expect(handleAction.callCount).to.equal(1);

            await clickOnElement(button);
            button.click();
            expect(handleAction.callCount).to.equal(1);
          });

          it('should not submit while loading when a listener above stops the click', async () => {
            const { button, handleAction } = await actionForm('submit');
            const cancel = (event: Event) => event.preventDefault();
            // Leaves behind a click the button accepted and the app canceled.
            await withListener(window, false, cancel, () => button.click());
            button.loading = true;
            await button.updateComplete;

            await withListener(
              window,
              true,
              (event) => event.stopImmediatePropagation(),
              async () => {
                button.click();
                await clickOnElement(button);
              },
            );

            expect(handleAction.callCount).to.equal(0);
          });

          it('should not count a click it did nothing with as a later click that it never saw', async () => {
            const { button, handleAction } = await actionForm('submit');
            button.type = 'button';
            await button.updateComplete;
            await clickOnElement(button);
            await aTimeout(0);

            button.type = 'submit';
            button.loading = true;
            await button.updateComplete;
            await withListener(
              window,
              true,
              (event) => event.stopImmediatePropagation(),
              () => button.click(),
            );

            expect(handleAction.callCount).to.equal(0);
          });

          describe('when a click listener replaces the clicked label', () => {
            // WebKit does nothing with such a click, on a native button too.
            const replaceLabel = async (
              type: 'submit' | 'reset',
              listener: (event: Event, button: CsButton) => void,
            ) => {
              const { form, button, handleAction } = await actionForm(type);
              button.innerHTML = '<span>Save the draft</span>';
              await button.updateComplete;
              button.addEventListener('click', (event) => {
                button.innerHTML = '<b>Saving</b>';
                listener(event, button);
              });
              await clickOnElement(button.querySelector('span')!);
              await aTimeout(50);
              return { form, button, handleAction };
            };

            for (const type of ['submit', 'reset'] as const) {
              it(`should ${type} once`, async () => {
                const { handleAction } = await replaceLabel(type, () => {});
                expect(handleAction.callCount).to.equal(1);
              });
            }

            it('should submit once when it also sets loading', async () => {
              const { handleAction } = await replaceLabel('submit', (_event, button) => (button.loading = true));
              expect(handleAction.callCount).to.equal(1);
            });

            for (const [name, listener] of [
              ['cancels the click', (event: Event) => event.preventDefault()],
              ['disables the button', (_event: Event, button: CsButton) => (button.disabled = true)],
              ['removes the button', (_event: Event, button: CsButton) => button.remove()],
              ['makes it a plain button', (_event: Event, button: CsButton) => (button.type = 'button')],
            ] as const) {
              it(`should send nothing when it also ${name}`, async () => {
                const { handleAction } = await replaceLabel('submit', listener);
                expect(handleAction.callCount).to.equal(0);
              });
            }
          });

          it('should not go busy after a canceled click', async () => {
            const { form, button } = await actionForm('submit');
            const { submitters } = fakeTurbo(form);

            await withListener(
              form,
              false,
              (event) => event.preventDefault(),
              () => button.click(),
            );
            expect(submitters.length).to.equal(0);
            expect(await looksBusy(button)).to.equal(false);

            button.click();
            expect(submitters.length).to.equal(1);
          });
        });

        describe('with htmx 2', () => {
          // The real one, so an update that changes how it marks a form or learns the clicked button fails here.
          let htmx: { process: (element: Element) => void };
          before(async () => {
            // Its types say the default export is the whole module, which is not so in a browser.
            htmx = (await import('htmx.org')).default as unknown as typeof htmx;
          });

          // A form that htmx runs, and the requests it would have sent.
          const htmxForm = async () => {
            const form = await fixture<HTMLFormElement>(html`
              <form hx-post="/save" hx-swap="none" hx-trigger="submit, change">
                <input name="note" value="first" />
                <cs-button type="submit" name="do" value="approve">Approve</cs-button>
                <cs-button type="submit" name="do" value="reject" formaction="/no" formmethod="get">Reject</cs-button>
                <cs-button type="reset">Reset</cs-button>
              </form>
            `);
            htmx.process(form);
            const requests: unknown[] = [];
            form.addEventListener('htmx:beforeRequest', (event) => {
              event.preventDefault();
              const { verb, path, formData } = (event as CustomEvent).detail.requestConfig;
              requests.push([verb, path, formData.get('note'), formData.get('do')]);
            });
            const [approve, reject, reset] = form.querySelectorAll<CsButton>('cs-button');
            return { form, approve, reject, reset, requests };
          };

          it('should send one request per click, with the name, value, action and method of the clicked button', async () => {
            const { approve, reject, requests } = await htmxForm();

            await clickOnElement(reject);
            expect(requests).to.deep.equal([['get', '/no', 'first', 'reject']]);

            await clickOnElement(approve);
            expect(requests.slice(1)).to.deep.equal([['post', '/save', 'first', 'approve']]);
          });

          it('should send nothing when a click listener cancels the click', async () => {
            const { reject, requests } = await htmxForm();
            reject.addEventListener('click', (event) => event.preventDefault(), { once: true });

            await clickOnElement(reject);
            expect(requests).to.deep.equal([]);

            await clickOnElement(reject);
            expect(requests.length).to.equal(1);
          });

          it('should make htmx forget the last submit button when it resets the form', async () => {
            const { form, reject, reset, requests } = await htmxForm();
            const note = form.querySelector('input')!;

            await clickOnElement(reject);
            note.value = 'edited';
            await clickOnElement(reset);
            expect(note.value).to.equal('first');

            // A send that no button starts, so it goes to the form's own address.
            note.dispatchEvent(new Event('change', { bubbles: true }));
            expect(requests).to.deep.equal([
              ['get', '/no', 'first', 'reject'],
              ['post', '/save', 'first', null],
            ]);
          });
        });

        it('should not submit when a click listener clears the href of a link', async () => {
          for (const isEarly of [false, true]) {
            const form = await fixture<HTMLFormElement>(html`
              <form><cs-button type="submit" href="javascript:void 0">Export</cs-button></form>
            `);
            const button = form.querySelector<CsButton>('cs-button')!;
            const handleSubmit = sinon.spy((event: Event) => event.preventDefault());
            form.addEventListener('submit', handleSubmit);
            form.addEventListener('click', () => button.removeAttribute('href'), isEarly);

            button.click();
            await aTimeout(50);

            expect(button.button.localName).to.equal('button');
            expect(handleSubmit.callCount).to.equal(0);
          }
        });

        it('should do what a native button does to the returnValue of a dialog when it has no value', async () => {
          const dialog = await fixture<HTMLDialogElement>(html`
            <dialog>
              <form>
                <cs-button type="submit" formmethod="dialog">Close</cs-button>
                <cs-button type="submit" formmethod="dialog" value="yes">Yes</cs-button>
                <button formmethod="dialog">Close</button>
              </form>
            </dialog>
          `);
          const [close, yes] = dialog.querySelectorAll<CsButton>('cs-button');
          const returnValueAfter = (button: HTMLElement) => {
            dialog.returnValue = 'kept';
            dialog.show();
            button.click();
            expect(dialog.open).to.equal(false);
            return dialog.returnValue;
          };

          // Firefox clears it, and the others leave it alone.
          expect(returnValueAfter(close)).to.equal(returnValueAfter(dialog.querySelector('button')!));
          expect(returnValueAfter(yes)).to.equal('yes');
        });

        it('should submit with an attribute whose name only the HTML parser takes, such as "@click"', async () => {
          const form = await fixture<HTMLFormElement>(html`<form></form>`);
          form.innerHTML = '<cs-button type="submit" @click="count++" x-on:click="count++">Save</cs-button>';
          const button = form.querySelector('cs-button')!;
          await button.updateComplete;

          expect(submitterFor(form, button, (submitter) => submitter.getAttribute('@click'))).to.equal('count++');
        });

        for (const field of ['append', 'appendChild', 'requestSubmit']) {
          it(`should submit from a form with a field named "${field}"`, async () => {
            const form = await fixture<HTMLFormElement>(html`
              <form><input name=${field} /><cs-button type="submit" name="go" value="yes">Go</cs-button></form>
            `);
            const button = form.querySelector<CsButton>('cs-button')!;

            expect(submitterFor(form, button, (submitter) => submitter.name)).to.equal('go');
          });
        }

        it('should not send when a plain button becomes a submit button after its click', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-button><span>Edit</span></cs-button>
            </form>
          `);
          const button = form.querySelector<CsButton>('cs-button')!;
          const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
          form.addEventListener('submit', handleSubmit);
          const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          try {
            button.querySelector('span')!.click();
            button.type = 'submit';
            button.innerHTML = '<b>Save</b>';
            clock.tick(1);
          } finally {
            clock.restore();
          }

          expect(handleSubmit.callCount).to.equal(0);
        });

        // WebKit skips a click whose label is gone, so there the button has to act on its own.
        for (const [from, to, later, expected] of [
          ['button', 'submit', undefined, 'submit'],
          ['submit', 'button', undefined, undefined],
          ['submit', 'reset', undefined, 'reset'],
          ['submit', undefined, 'reset', 'submit'],
          ['reset', undefined, 'submit', 'reset'],
        ] as const) {
          const change = to ? `a listener makes it "${to}"` : `it becomes "${later}" right after`;

          it(`should ${expected ?? 'do nothing'} when "${from}" is clicked, its label is replaced and ${change}`, async () => {
            const form = await fixture<HTMLFormElement>(html`
              <form>
                <cs-button type=${from}><span>Go</span></cs-button>
              </form>
            `);
            const button = form.querySelector<CsButton>('cs-button')!;
            const actions: string[] = [];
            for (const name of ['submit', 'reset']) {
              form.addEventListener(name, (event) => {
                event.preventDefault();
                actions.push(name);
              });
            }
            button.addEventListener('click', () => {
              if (to) {
                button.type = to;
              }
              button.innerHTML = '<b>Working</b>';
            });

            button.querySelector('span')!.click();
            if (later) {
              button.type = later;
            }
            await aTimeout(10);

            expect(actions).to.deep.equal(expected ? [expected] : []);
          });
        }

        for (const [name, change] of [
          ['disabled', (button: CsButton) => button.setAttribute('disabled', '')],
          ['a link', (button: CsButton) => (button.href = '#next')],
        ] as const) {
          for (const isDuring of [false, true]) {
            const when = isDuring ? 'during the click' : 'right after the click';

            it(`should ${isDuring ? 'send nothing' : 'send its value'} when its label is replaced and it becomes ${name} ${when}`, async () => {
              const form = await fixture<HTMLFormElement>(html`
                <form>
                  <cs-button type="submit" name="do" value="save"><span>Save</span></cs-button>
                </form>
              `);
              const button = form.querySelector<CsButton>('cs-button')!;
              const sent: unknown[] = [];
              form.addEventListener('submit', (event) => {
                event.preventDefault();
                sent.push(new FormData(form, event.submitter).get('do'));
              });
              button.addEventListener('click', () => {
                button.innerHTML = '<b>Saving</b>';
                if (isDuring) {
                  change(button);
                }
              });

              button.querySelector('span')!.click();
              if (!isDuring) {
                change(button);
              }
              await aTimeout(10);

              expect(sent).to.deep.equal(isDuring ? [] : ['save']);
            });
          }
        }

        it('should send a name of 0', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form><cs-button type="submit" value="yes">Go</cs-button></form>
          `);
          const button = form.querySelector<CsButton>('cs-button')!;
          Object.assign(button, { name: 0 });

          expect(submitterFor(form, button, (submitter) => submitter.name)).to.equal('0');
        });

        it('should copy what a submit listener reads, with the current name', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form><cs-button type="submit" name="old" onboarding-step="2" onclick="void 0">Go</cs-button></form>
          `);
          const button = form.querySelector<CsButton>('cs-button')!;
          let submitter: HTMLElement | null = null;
          form.addEventListener('submit', (event) => {
            event.preventDefault();
            submitter = event.submitter;
          });

          button.name = '';
          button.click();

          expect(submitter!.getAttribute('onboarding-step')).to.equal('2');
          expect(submitter!.hasAttribute('onclick')).to.equal(false);
          expect(submitter!.hasAttribute('name')).to.equal(false);
        });

        it('should send a value of 0', async () => {
          const { form, button } = await turboForm();
          // A framework can set a number.
          Object.assign(button, { name: 'row', value: 0 });

          expect(submitterFor(form, button, (submitter) => new FormData(form, submitter).get('row'))).to.equal('0');
        });

        it('should send an empty value when its value is false or not set', async () => {
          for (const value of [false, undefined]) {
            const { form, button } = await turboForm();
            // React sets false for `value={isDraft && 'yes'}`.
            Object.assign(button, { name: 'draft', value });
            await button.updateComplete;

            expect(submitterFor(form, button, (submitter) => new FormData(form, submitter).get('draft'))).to.equal('');
          }
        });

        it('should not use a function set as formAction as a URL, and should warn about it', async () => {
          const { form, button } = await turboForm();
          button.id = 'delete';
          Object.assign(button, { formAction: () => {} });
          const warn = sinon.stub(console, 'warn');

          try {
            expect(submitterFor(form, button, (submitter) => submitter.getAttribute('formaction'))).to.equal(null);
            expect(warn.callCount).to.equal(1);
            // Text only: a browser keeps every element it logs alive.
            expect(warn.firstCall.args.length).to.equal(1);
            expect(warn.firstCall.args[0]).to.match(/function.* Found on: <cs-button id="delete">$/);
          } finally {
            warn.restore();
          }
        });

        it('should submit when the button is right under a shadow root', async () => {
          const host = await fixture<HTMLDivElement>(html`<div></div>`);
          const root = host.attachShadow({ mode: 'open' });
          const form = document.createElement('form');
          form.id = 'in-shadow';
          const button = document.createElement('cs-button');
          button.type = 'submit';
          button.setAttribute('form', 'in-shadow');
          root.append(form, button);
          await button.updateComplete;
          const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
          form.addEventListener('submit', handleSubmit);

          button.click();

          expect(handleSubmit.callCount).to.equal(1);
          expect([...root.children]).to.deep.equal([form, button]);
        });

        it('should only follow its link when it has an href', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-button type="submit" href="#followed">Go</cs-button>
            </form>
          `);
          const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
          form.addEventListener('submit', handleSubmit);

          form.querySelector<CsButton>('cs-button')!.click();
          await waitUntil(() => location.hash === '#followed', 'the link was not followed');
          history.replaceState(null, '', location.pathname + location.search);

          expect(handleSubmit.callCount).to.equal(0);
        });

        // Clicks the button and reads the native button its form was sent with, while that button is on the page.
        const submitterFor = <T>(
          form: HTMLFormElement,
          button: CsButton,
          read: (submitter: HTMLButtonElement) => T,
        ) => {
          let result: T | undefined;
          form.addEventListener(
            'submit',
            (event) => {
              event.preventDefault();
              result = read(event.submitter as HTMLButtonElement);
            },
            { once: true },
          );
          button.click();
          return result;
        };
        const overridesOf = (submitter: HTMLButtonElement) => [
          submitter.getAttribute('formaction'),
          submitter.formMethod,
          submitter.formEnctype,
          submitter.formTarget,
          submitter.formNoValidate,
        ];

        it('should override form attributes when they are set as properties', async () => {
          const { form, button } = await turboForm();
          button.formAction = '/other';
          button.formMethod = 'post';
          button.formEnctype = 'multipart/form-data';
          button.formTarget = 'elsewhere';
          button.formNoValidate = true;

          expect(submitterFor(form, button, overridesOf)).to.deep.equal([
            '/other',
            'post',
            'multipart/form-data',
            'elsewhere',
            true,
          ]);
        });

        it('should use the last form override set, whether as an attribute or as a property', async () => {
          const { form, button } = await turboForm();
          button.setAttribute('formaction', '/attribute');
          button.toggleAttribute('formnovalidate', true);
          button.formAction = '/property';
          button.formNoValidate = false;
          expect(submitterFor(form, button, overridesOf)).to.deep.equal(['/property', '', '', '', false]);

          button.setAttribute('formaction', '/attribute-again');
          expect(submitterFor(form, button, overridesOf)![0]).to.equal('/attribute-again');

          button.removeAttribute('formaction');
          expect(submitterFor(form, button, overridesOf)![0]).to.equal(null);
        });

        it('should close a dialog and send nothing when formMethod is "dialog"', async () => {
          const dialog = await fixture<HTMLDialogElement>(html`
            <dialog>
              <form action="/sent" method="post">
                <cs-button type="submit" value="yes">Yes</cs-button>
              </form>
            </dialog>
          `);
          const button = dialog.querySelector<CsButton>('cs-button')!;
          button.formMethod = 'dialog';
          // Keeps the test page open if it is sent some other way.
          dialog.addEventListener('submit', (event) => {
            if ((event.submitter as HTMLButtonElement).formMethod !== 'dialog') {
              event.preventDefault();
            }
          });
          dialog.showModal();

          button.click();

          expect(dialog.open).to.equal(false);
          expect(dialog.returnValue).to.equal('yes');
        });

        it('should skip validation only when formNoValidate is set', async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <input required />
              <cs-button type="submit">Submit</cs-button>
            </form>
          `);
          const input = form.querySelector('input')!;
          const button = form.querySelector<CsButton>('cs-button')!;
          const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
          const handleInvalid = sinon.spy();
          form.addEventListener('submit', handleSubmit);
          input.addEventListener('invalid', handleInvalid);

          await clickOnElement(button);
          expect(handleSubmit.callCount).to.equal(0);
          expect(handleInvalid.callCount).to.equal(1);
          expect(document.activeElement).to.equal(input);

          button.formNoValidate = true;
          await clickOnElement(button);
          expect(handleSubmit.callCount).to.equal(1);
          expect(handleInvalid.callCount).to.equal(1);
        });

        it('should hide the native button it sends the form with', async () => {
          const { form, button } = await turboForm();
          const sheet = document.createElement('style');
          sheet.textContent = 'button { position: static !important; width: 200px !important; padding: 0; border: 0; }';
          form.append(sheet);

          const box = submitterFor(form, button, (submitter) => {
            const { position, width, height, clipPath } = getComputedStyle(submitter);
            return { position, width, height, clipPath };
          });

          expect(box).to.deep.equal({ position: 'absolute', width: '0px', height: '0px', clipPath: 'inset(50%)' });
        });

        it('should not be busy once a morph makes it a link during the send', async () => {
          const { button, dispatch } = await turboForm();
          button.click();
          await dispatch('turbo:submit-start');
          expect(await looksBusy(button)).to.equal(true);

          button.href = '#';

          expect(await looksBusy(button)).to.equal(false);
        });

        it('should match :state(loading) when first rendered with loading', async () => {
          const button = await fixture<CsButton>(html`<cs-button loading>Save</cs-button>`);

          expect(await looksBusy(button)).to.equal(true);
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

  // Not in the fixtures loop: the click has to land after the server render and before it hydrates.
  it('should send nothing when a server rendered submit button is clicked before hydration', async () => {
    const template = html` <form action="/sent"><cs-button defer-hydration type="submit">Save</cs-button></form> `;
    const form = await ssrNonHydratedFixture<HTMLFormElement>(template, {
      base: import.meta.url,
      modules: serverModulesFor(template),
    });
    const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
    form.addEventListener('submit', handleSubmit);
    const button = form.querySelector('cs-button')!.shadowRoot!.querySelector('button')!;
    const handleClick = sinon.spy();
    form.addEventListener('click', handleClick);

    // The click submits this inner form. Any other method would leave the page.
    expect(button.form!.method).to.equal('dialog');
    button.click();
    await aTimeout(0);

    expect(handleClick.callCount).to.equal(1);
    expect(handleSubmit.callCount).to.equal(0);
  });

  // Not in the fixtures loop: a script has to change the button after the server renders it and before it hydrates.
  it('should use a type set between the server render and hydration', async () => {
    const template = html` <form action="/sent"><cs-button defer-hydration type="button">Save</cs-button></form> `;
    const form = await ssrNonHydratedFixture<HTMLFormElement>(template, {
      base: import.meta.url,
      modules: serverModulesFor(template),
    });
    const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
    form.addEventListener('submit', handleSubmit);
    const button = form.querySelector<CsButton>('cs-button')!;
    expect(button.hasUpdated).to.equal(false);

    await customElements.whenDefined('cs-button');
    button.type = 'submit';
    button.removeAttribute('defer-hydration');
    await waitUntil(() => button.hasUpdated);
    await button.updateComplete;
    button.click();

    expect(handleSubmit.callCount).to.equal(1);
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
