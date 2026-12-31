import { aTimeout, expect } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import type { TemplateResult } from 'lit';
import { html } from 'lit';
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

describe('submitOnEnter', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      const pressEnter = async (template: TemplateResult) => {
        const form = await fixture<HTMLFormElement>(template);
        const events: string[] = [];
        for (const button of form.querySelectorAll('button, cs-button')) {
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

        form.querySelector<HTMLElement>('cs-input, input')!.focus();
        await sendKeys({ press: 'Enter' });
        await aTimeout(50);
        return events;
      };

      for (const { name, cs, native, expected } of cases) {
        it(`should ${name}, like a native field`, async () => {
          expect(await pressEnter(native()), 'native').to.deep.equal(expected);
          expect(await pressEnter(cs()), 'Cornerstone').to.deep.equal(expected);
        });
      }
    });
  }
});
