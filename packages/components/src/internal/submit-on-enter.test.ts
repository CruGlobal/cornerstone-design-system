import { aTimeout, expect } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import type { TemplateResult } from 'lit';
import { html } from 'lit';
import sinon from 'sinon';
import { fixtures } from './test/fixture.js';

// Each case is one form written twice, with Cornerstone fields and with native ones. Enter in the first field has to do the
// same in both, and `expected` keeps the native side honest.
const cases: { name: string; cs: () => TemplateResult; native: () => TemplateResult; expected: string[] }[] = [
  {
    name: 'press the first submit button',
    cs: () => html`
      <form>
        <cs-input></cs-input><cs-button type="submit" id="save">Save</cs-button><button id="delete">Delete</button>
      </form>
    `,
    native: () => html`<form><input /><button id="save">Save</button><button id="delete">Delete</button></form>`,
    expected: ['click save', 'submit'],
  },
  {
    name: 'press a native submit button, so its click listeners run',
    cs: () => html`<form><cs-input></cs-input><button id="save">Save</button></form>`,
    native: () => html`<form><input /><button id="save">Save</button></form>`,
    expected: ['click save', 'submit'],
  },
  {
    name: 'send nothing when a click listener cancels',
    cs: () => html`<form><cs-input></cs-input><button id="save" data-cancel>Save</button></form>`,
    native: () => html`<form><input /><button id="save" data-cancel>Save</button></form>`,
    expected: ['click save'],
  },
  {
    name: 'do nothing when the first submit button is disabled',
    cs: () => html`
      <form>
        <cs-input></cs-input>
        <cs-button type="submit" disabled>Save</cs-button>
        <cs-button type="submit" id="delete">Delete</cs-button>
      </form>
    `,
    native: () => html`<form><input /><button disabled>Save</button><button id="delete">Delete</button></form>`,
    expected: [],
  },
  {
    name: 'do nothing when the first submit button is native and disabled',
    cs: () => html`<form><cs-input></cs-input><button disabled>Save</button><button id="delete">Delete</button></form>`,
    native: () => html`<form><input /><button disabled>Save</button><button id="delete">Delete</button></form>`,
    expected: [],
  },
  {
    name: 'do nothing when a disabled fieldset holds the first submit button',
    cs: () => html`
      <form>
        <cs-input></cs-input>
        <fieldset disabled><cs-button type="submit">Save</cs-button></fieldset>
        <cs-button type="submit" id="delete">Delete</cs-button>
      </form>
    `,
    native: () => html`
      <form>
        <input />
        <fieldset disabled><button>Save</button></fieldset>
        <button id="delete">Delete</button>
      </form>
    `,
    expected: [],
  },
  {
    name: 'send a form whose only other controls are a link and a plain button',
    cs: () => html`
      <form>
        <cs-input></cs-input>
        <cs-button href="#away" type="submit">Cancel</cs-button>
        <cs-button id="help">Help</cs-button>
      </form>
    `,
    native: () => html`<form><input /><a href="#away">Cancel</a><button type="button" id="help">Help</button></form>`,
    expected: ['submit'],
  },
  {
    name: 'send a form with one text field, other kinds of field and no submit button',
    cs: () => html`
      <form>
        <cs-input></cs-input>
        <cs-checkbox>Mine</cs-checkbox>
        <cs-textarea></cs-textarea>
        <input type="hidden" />
      </form>
    `,
    native: () => html`<form><input /><input type="checkbox" /><textarea></textarea><input type="hidden" /></form>`,
    expected: ['submit'],
  },
  {
    name: 'do nothing in a form with two text fields and no submit button',
    cs: () => html`<form><cs-input></cs-input><cs-number-input></cs-number-input></form>`,
    native: () => html`<form><input /><input type="number" /></form>`,
    expected: [],
  },
  {
    name: 'do nothing when the second text field is native',
    cs: () => html`<form><cs-input></cs-input><input type="email" /></form>`,
    native: () => html`<form><input /><input type="email" /></form>`,
    expected: [],
  },
  {
    name: 'press the submit button of a form with fields named "elements" and "requestSubmit"',
    cs: () => html`
      <form>
        <cs-input></cs-input><input name="elements" /><input name="requestSubmit" /><button id="save">Save</button>
      </form>
    `,
    native: () => html`
      <form><input /><input name="elements" /><input name="requestSubmit" /><button id="save">Save</button></form>
    `,
    expected: ['click save', 'submit'],
  },
];

// Enter in a slider, beside a native range input. Firefox ignores Enter in a native range even when there is a button.
cases.push(
  {
    name: 'do nothing from a slider when there is no submit button',
    cs: () => html`<form><cs-slider label="Size"></cs-slider></form>`,
    native: () => html`<form><input type="range" /></form>`,
    expected: [],
  },
  {
    name: 'do nothing from a slider next to a text field when there is no submit button',
    cs: () => html`<form><cs-slider label="Size"></cs-slider><cs-input></cs-input></form>`,
    native: () => html`<form><input type="range" /><input /></form>`,
    expected: [],
  },
  {
    name: 'press an image button that comes first',
    cs: () =>
      html`<form><cs-input></cs-input><input type="image" alt="Go" id="go" /><button id="save">Save</button></form>`,
    native: () => html`<form><input /><input type="image" alt="Go" id="go" /><button id="save">Save</button></form>`,
    expected: ['click go', 'submit'],
  },
  {
    name: 'do nothing when the only submit button is a disabled image button',
    cs: () => html`<form><cs-input></cs-input><input type="image" alt="Go" disabled /></form>`,
    native: () => html`<form><input /><input type="image" alt="Go" disabled /></form>`,
    expected: [],
  },
  {
    name: 'send a form with no submit button and fields named "elements" and "requestSubmit"',
    cs: () => html`
      <form>
        <cs-input></cs-input><input type="hidden" name="elements" /><input type="hidden" name="requestSubmit" />
      </form>
    `,
    native: () => html`
      <form><input /><input type="hidden" name="elements" /><input type="hidden" name="requestSubmit" /></form>
    `,
    expected: ['submit'],
  },
);

describe('submitOnEnter', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      const pressEnter = async (template: TemplateResult, key = 'Enter') => {
        const form = await fixture<HTMLFormElement>(template);
        const events: string[] = [];
        for (const button of form.querySelectorAll('button, cs-button, input[type="image"]')) {
          button.addEventListener('click', (event) => {
            events.push(`click ${button.id}`);
            if (button.hasAttribute('data-cancel')) {
              event.preventDefault();
            }
          });
        }
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          events.push('submit');
        });

        (form.firstElementChild as HTMLElement).focus();
        await sendKeys({ press: key });
        await aTimeout(50);
        return events;
      };

      for (const { name, cs, native, expected } of cases) {
        it(`should ${name}, like a native field`, async () => {
          expect(await pressEnter(native()), 'native').to.deep.equal(expected);
          expect(await pressEnter(cs()), 'Cornerstone').to.deep.equal(expected);
        });
      }

      it('should send the form on Shift+Enter, like a native field', async () => {
        for (const template of [html`<form><input /></form>`, html`<form><cs-input></cs-input></form>`]) {
          expect(await pressEnter(template, 'Shift+Enter')).to.deep.equal(['submit']);
        }
      });

      for (const [tag, template] of [
        ['cs-combobox', html`<form><cs-input></cs-input><cs-combobox></cs-combobox></form>`],
        ['cs-date-input', html`<form><cs-input></cs-input><cs-date-input></cs-date-input></form>`],
        ['cs-input', html`<form><cs-input></cs-input><cs-input></cs-input></form>`],
        ['cs-known-date', html`<form><cs-input></cs-input><cs-known-date></cs-known-date></form>`],
        ['cs-number-input', html`<form><cs-input></cs-input><cs-number-input></cs-number-input></form>`],
        ['cs-otp-input', html`<form><cs-input></cs-input><cs-otp-input></cs-otp-input></form>`],
        ['cs-time-input', html`<form><cs-input></cs-input><cs-time-input></cs-time-input></form>`],
      ] as const) {
        it(`should count a ${tag} as a second text field`, async () => {
          expect(await pressEnter(template)).to.deep.equal([]);
        });
      }

      it('should not send the form when Enter accepts a suggestion in Safari', async () => {
        const form = await fixture<HTMLFormElement>(html`<form><cs-input></cs-input></form>`);
        const handleSubmit = sinon.spy((event: SubmitEvent) => event.preventDefault());
        form.addEventListener('submit', handleSubmit);
        const input = form.querySelector('cs-input')!.shadowRoot!.querySelector('input')!;

        for (const keyCode of [229, 13]) {
          input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode, bubbles: true, composed: true }));
          await aTimeout(20);
          expect(handleSubmit.callCount).to.equal(keyCode === 229 ? 0 : 1);
        }
      });

      // Not beside a native range, because Firefox ignores Enter in one.
      it('should press the submit button from a slider', async () => {
        const events = await pressEnter(html`
          <form><cs-slider label="Size"></cs-slider><cs-button type="submit" id="save">Save</cs-button></form>
        `);
        expect(events).to.deep.equal(['click save', 'submit']);
      });

      it('should wait for a submit button that has not loaded, then press it once', async () => {
        const form = await fixture<HTMLFormElement>(html`
          <form>
            <cs-input></cs-input>
            <cs-button type="submit" name="save">Save</cs-button>
            <button name="delete">Delete</button>
          </form>
        `);
        const submitters: string[] = [];
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          submitters.push((event.submitter as HTMLButtonElement).name);
        });

        // The page has already loaded it, so act as if the registry has not.
        let load = () => {};
        const loaded = new Promise<void>((resolve) => (load = resolve));
        const get = sinon.stub(customElements, 'get').callThrough();
        const whenDefined = sinon.stub(customElements, 'whenDefined').callThrough();
        try {
          get.withArgs('cs-button').returns(undefined);
          whenDefined.withArgs('cs-button').returns(loaded.then(() => HTMLElement));
          form.querySelector('cs-input')!.focus();
          await sendKeys({ press: 'Enter' });
          await sendKeys({ press: 'Enter' });
          await aTimeout(50);
          expect(submitters).to.deep.equal([]);
        } finally {
          get.restore();
          whenDefined.restore();
        }

        load();
        await aTimeout(50);
        expect(submitters).to.deep.equal(['save']);
      });

      for (const isDisabled of [true, false]) {
        it(`should ${isDisabled ? 'send nothing' : 'press the first button'} when an autosubmit code field is filled and that button is ${isDisabled ? 'disabled' : 'enabled'}`, async () => {
          const form = await fixture<HTMLFormElement>(html`
            <form>
              <cs-otp-input length="2" autosubmit></cs-otp-input>
              <cs-button type="submit" name="verify" ?disabled=${isDisabled}>Verify</cs-button>
              <cs-button type="submit" name="resend">Send a new code</cs-button>
            </form>
          `);
          const submitters: string[] = [];
          form.addEventListener('submit', (event) => {
            event.preventDefault();
            submitters.push((event.submitter as HTMLButtonElement).name);
          });

          form.querySelector('cs-otp-input')!.focus();
          await sendKeys({ type: '12' });
          await aTimeout(50);
          expect(form.querySelector('cs-otp-input')!.value).to.equal('12');
          expect(submitters).to.deep.equal(isDisabled ? [] : ['verify']);
        });
      }
    });
  }
});
