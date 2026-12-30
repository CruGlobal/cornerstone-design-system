import { aTimeout, expect } from '@open-wc/testing';
import { html, unsafeStatic } from 'lit/static-html.js';
import sinon from 'sinon';
import { expectReleased } from './test/expect-released.js';
import { fixtures } from './test/fixture.js';
import { isChromium } from './test/pointer-utilities.js';

// Every host that wraps the element owning its role (docs/research/host-aria.md on research/host-aria, section 2,
// plus the wrappers added since). `cs-split-panel` and `cs-comparison` are out of scope there.
const wrappers = [
  'cs-accordion-item',
  'cs-animated-image',
  'cs-avatar',
  'cs-breadcrumb',
  'cs-breadcrumb-item',
  'cs-button',
  'cs-button-group',
  'cs-checkbox',
  'cs-checkbox-group',
  'cs-color-picker',
  'cs-combobox',
  'cs-copy-button',
  'cs-date-input',
  'cs-date-picker',
  'cs-details',
  'cs-dialog',
  'cs-drawer',
  'cs-dropdown',
  'cs-input',
  'cs-known-date',
  'cs-number-input',
  'cs-otp-input',
  'cs-pagination',
  'cs-popover',
  'cs-progress-bar',
  'cs-progress-ring',
  'cs-qr-code',
  'cs-radio-group',
  'cs-scroller',
  'cs-select',
  'cs-slider',
  'cs-spinner',
  'cs-switch',
  'cs-tab-group',
  'cs-textarea',
  'cs-time-input',
];

// `cs-dropdown-item` is here as an item that is not a link. A link item waits for UIUX-214.
const owners = ['cs-tab', 'cs-option', 'cs-radio', 'cs-rating', 'cs-dropdown-item', 'cs-tree-item', 'cs-icon'];

const attributes = [
  'aria-controls',
  'aria-current',
  'aria-describedby',
  'aria-description',
  'aria-disabled',
  'aria-expanded',
  'aria-haspopup',
  'aria-label',
  'aria-labelledby',
  'aria-pressed',
  'role',
];

// An empty `cs-tab-group` throws while it looks for a tab to select, which is its own bug.
const children = (tag: string) =>
  unsafeStatic(tag === 'cs-tab-group' ? '<cs-tab panel="a">A</cs-tab><cs-tab-panel name="a">A</cs-tab-panel>' : '');

const quietAttributes = ['aria-hidden', 'aria-live', 'aria-atomic', 'aria-relevant', 'aria-busy'];

const markup = (names: string[]) => unsafeStatic(names.map((name) => `${name}="x"`).join(' '));

describe('warning about ARIA on a wrapper host', () => {
  let warn: sinon.SinonStub;

  beforeEach(() => {
    // A stub, since a spy would print every warning into the run's output.
    warn = sinon.stub(console, 'warn');
  });

  afterEach(() => {
    warn.restore();
  });

  /** The host warnings only, so another component's own warning does not count. */
  const messages = () =>
    warn
      .getCalls()
      .map((call) => String(call.args[0]))
      .filter((message) => message.includes('from its host element'));

  const warnedAbout = (attribute: string) => messages().filter((message) => message.includes(` ${attribute} `));

  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      for (const tag of wrappers) {
        const name = unsafeStatic(tag);

        it(`warns once for each attribute in the first markup of ${tag}`, async () => {
          await fixture(html`<${name} ${markup(attributes)}>${children(tag)}</${name}>`);
          await aTimeout(0);

          for (const attribute of attributes) {
            expect(warnedAbout(attribute).length, attribute).to.equal(1);
          }
          expect(messages().every((message) => message.startsWith(`<${tag}> `))).to.be.true;
        });

        it(`warns once for each attribute added later to ${tag}`, async () => {
          const el = await fixture(html`<${name}>${children(tag)}</${name}>`);
          await aTimeout(0);
          expect(messages().length).to.equal(0);

          for (const attribute of attributes) {
            el.setAttribute(attribute, 'x');
          }
          await aTimeout(0);
          for (const attribute of attributes) {
            el.setAttribute(attribute, 'y');
          }
          await aTimeout(0);

          for (const attribute of attributes) {
            expect(warnedAbout(attribute).length, attribute).to.equal(1);
          }
        });

        it(`stays silent on ${tag} for aria-hidden and the live-region attributes`, async () => {
          const el = await fixture(html`<${name} ${markup(quietAttributes)}>${children(tag)}</${name}>`);
          el.setAttribute('aria-hidden', 'true');
          await aTimeout(0);

          expect(messages().length).to.equal(0);
        });
      }

      for (const tag of owners) {
        const name = unsafeStatic(tag);

        it(`stays silent on ${tag}, which owns its role`, async () => {
          const el = await fixture(html`<${name} aria-label="x" aria-describedby="x"></${name}>`);
          el.setAttribute('aria-current', 'page');
          await aTimeout(0);

          expect(messages().length).to.equal(0);
        });
      }

      it('says which element it is about in words, and never logs the element', async () => {
        await fixture(html`<form id="profile"><cs-button class="save" aria-label="x">Save</cs-button></form>`);
        await aTimeout(0);

        const calls = warn.getCalls().filter((call) => String(call.args[0]).includes('from its host element'));
        expect(calls.length).to.equal(1);
        expect(calls[0].args.length).to.equal(1);
        expect(calls[0].args[0]).to.match(/ Found on: <cs-button class="save"> in <form id="profile">$/);
      });

      it('names what each component really has', async () => {
        const replacement = async (tag: string, attribute: string) => {
          warn.resetHistory();
          const name = unsafeStatic(tag);
          await fixture(html`<${name} ${markup([attribute])}>${children(tag)}</${name}>`);
          await aTimeout(0);
          return warnedAbout(attribute)[0];
        };

        expect(await replacement('cs-button', 'aria-label')).to.contain('Name it with its content');
        expect(await replacement('cs-checkbox', 'aria-label')).to.contain('Name it with its content');
        expect(await replacement('cs-input', 'aria-labelledby')).to.contain('cs-visually-hidden-label');
        expect(await replacement('cs-dialog', 'aria-label')).to.contain('Use the label attribute.');
        expect(await replacement('cs-copy-button', 'aria-label')).to.contain('copy-label');
        expect(await replacement('cs-animated-image', 'aria-label')).to.contain('Use the alt attribute.');
        expect(await replacement('cs-details', 'aria-label')).to.contain('Use the summary attribute or slot.');
        for (const tag of ['cs-dropdown', 'cs-popover', 'cs-scroller', 'cs-spinner', 'cs-tab-group']) {
          expect(await replacement(tag, 'aria-label'), tag).to.contain('no way to set that name yet');
        }
        expect(await replacement('cs-button', 'aria-describedby')).to.contain('Use a <cs-tooltip>.');
        expect(await replacement('cs-input', 'aria-description')).to.contain(
          'hint attribute or slot or a <cs-tooltip>',
        );
        expect(await replacement('cs-checkbox', 'aria-describedby')).to.contain('Use the hint attribute or slot.');
        expect(await replacement('cs-dialog', 'aria-describedby')).to.contain('not supported yet');
        expect(await replacement('cs-button', 'aria-current')).to.contain('not supported yet, so open an issue');
        expect(await replacement('cs-button', 'aria-pressed')).to.contain('Use the pressed attribute.');
        expect(await replacement('cs-input', 'aria-pressed')).to.contain('not supported yet, so open an issue');
        expect(await replacement('cs-button', 'aria-expanded')).to.contain('<cs-dropdown>');
        expect(await replacement('cs-button', 'aria-controls')).to.contain('not supported yet, so open an issue');
        expect(await replacement('cs-button', 'aria-disabled')).to.contain('Use the disabled attribute.');
        expect(await replacement('cs-button', 'role')).to.contain('Remove it if you meant it for the control');
      });

      it('stays silent about what Cornerstone components write themselves', async () => {
        await fixture(html`
          <div>
            <cs-breadcrumb
              ><cs-breadcrumb-item href="/a">A</cs-breadcrumb-item
              ><cs-breadcrumb-item href="/b">B</cs-breadcrumb-item></cs-breadcrumb
            >
            <cs-dropdown open
              ><cs-button slot="trigger">Menu</cs-button><cs-dropdown-item>One</cs-dropdown-item></cs-dropdown
            >
            <cs-button id="described">Save</cs-button><cs-tooltip for="described">Saves it</cs-tooltip>
            <cs-input id="field" label="Name" hint="Hint"></cs-input><cs-tooltip for="field">Your name</cs-tooltip>
            <cs-checkbox id="box">Box</cs-checkbox><cs-tooltip for="box">Tip</cs-tooltip>
            <cs-select label="Fruit" multiple with-clear><cs-option value="a" selected>A</cs-option></cs-select>
            <cs-combobox label="Fruit" multiple with-clear><cs-option value="a" selected>A</cs-option></cs-combobox>
            <cs-color-picker label="Color" open></cs-color-picker>
            <cs-date-input label="Date" with-clear></cs-date-input>
            <cs-time-input label="Time" with-clear></cs-time-input>
            <cs-number-input label="Count"></cs-number-input>
            <cs-input label="Password" type="password" password-toggle></cs-input>
            <cs-pagination total="100" page="2"></cs-pagination>
            <cs-copy-button value="x"></cs-copy-button>
            <cs-dialog label="Dialog" open>Text</cs-dialog>
            <cs-tab-group><cs-tab panel="a">A</cs-tab><cs-tab-panel name="a">A</cs-tab-panel></cs-tab-group>
          </div>
        `);
        await aTimeout(100);

        expect(messages()).to.deep.equal([]);
      });

      it('stays silent when its tooltip describes a wrapper the app gave a role', async () => {
        await fixture(html`
          <div>
            <cs-checkbox id="with-role" role="group">Box</cs-checkbox><cs-tooltip for="with-role">Tip</cs-tooltip>
          </div>
        `);
        await aTimeout(100);

        const tooltip = document.querySelector('cs-tooltip[for="with-role"]')!;
        expect(document.querySelector('#with-role')!.getAttribute('aria-describedby')).to.equal(tooltip.id);
        expect(warnedAbout('role').length).to.equal(1);
        expect(warnedAbout('aria-describedby').length).to.equal(0);
      });

      it('warns about what changed while the element was off the page, and does not repeat itself', async () => {
        const el = await fixture(html`<cs-button aria-label="x">Save</cs-button>`);
        const parent = el.parentElement!;
        await aTimeout(0);
        expect(messages().length).to.equal(1);

        el.remove();
        el.setAttribute('aria-current', 'page');
        await aTimeout(0);
        expect(messages().length).to.equal(1);

        parent.append(el);
        await aTimeout(0);
        expect(warnedAbout('aria-label').length).to.equal(1);
        expect(warnedAbout('aria-current').length).to.equal(1);

        el.setAttribute('aria-pressed', 'true');
        await aTimeout(0);
        expect(warnedAbout('aria-pressed').length).to.equal(1);
      });

      it('stays silent when one of two tooltips on that wrapper goes away', async () => {
        const el = await fixture(html`
          <div>
            <cs-checkbox id="with-two" role="group">Box</cs-checkbox>
            <cs-tooltip id="first" for="with-two">One</cs-tooltip
            ><cs-tooltip id="second" for="with-two">Two</cs-tooltip>
          </div>
        `);
        await aTimeout(100);
        el.querySelector('#first')!.remove();
        await aTimeout(100);

        expect(el.querySelector('cs-checkbox')!.getAttribute('aria-describedby')).to.equal('second');
        expect(warnedAbout('aria-describedby').length).to.equal(0);
      });

      it('lets through only the value cs-breadcrumb writes on its last item', async () => {
        const el = await fixture(html`<cs-breadcrumb><cs-breadcrumb-item>A</cs-breadcrumb-item></cs-breadcrumb>`);
        const item = el.querySelector('cs-breadcrumb-item')!;
        await aTimeout(50);
        expect(item.getAttribute('aria-current')).to.equal('page');
        expect(messages().length).to.equal(0);

        item.setAttribute('aria-current', 'step');
        await aTimeout(0);
        expect(warnedAbout('aria-current').length).to.equal(1);
      });
    });
  }
});

// Outside the block above, because its stub would keep the element alive itself.
describe('memory after warning about ARIA on a wrapper host', () => {
  for (const fixture of fixtures) {
    // Skipped on Firefox, where an element that never logged is not collected either, and on WebKit, which does not
    // promise to collect everything unused. The leak was in Chromium.
    (isChromium ? it : it.skip)(`lets go of the element with "${fixture.type}" rendering`, async () => {
      await expectReleased(() => fixture(html`<cs-button aria-label="x">Save</cs-button>`));
    });
  }
});
