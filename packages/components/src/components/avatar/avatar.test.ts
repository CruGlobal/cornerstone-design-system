import { expect, nextFrame, waitUntil } from '@open-wc/testing';
import { a11ySnapshot } from '@web/test-runner-commands';
import { html } from 'lit';
import { axNodeInTree, type AxNode } from '../../internal/test/ax-node.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { fixtures } from '../../internal/test/fixture.js';
import { isWebkit } from '../../internal/test/pointer-utilities.js';
import type CsAvatar from './avatar.js';

const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** The three things an avatar can show, and the part that draws each one. */
const forms = [
  { name: 'an image', part: 'image', image: pixel, initials: '' },
  { name: 'initials', part: 'initials', image: '', initials: 'AB' },
  { name: 'the default icon', part: 'icon', image: '', initials: '' },
];

/** Icon slot content that has a name or text of its own. */
const slotted = [
  {
    name: 'a labelled icon',
    template: html`<cs-avatar><cs-icon slot="icon" name="star" library="system" label="Star"></cs-icon></cs-avatar>`,
    shownInWebkit: false,
  },
  { name: 'text', template: html`<cs-avatar><span slot="icon">X</span></cs-avatar>`, shownInWebkit: true },
  {
    name: 'an image with alt text',
    template: html`<cs-avatar><img slot="icon" src=${pixel} alt="Star" /></cs-avatar>`,
    shownInWebkit: true,
  },
];

/** Controls named only by the avatar inside them. */
const controls = [
  {
    name: 'a button',
    selector: 'cs-button [part~="button"]',
    template: html`<cs-button><cs-avatar initials="AB" label="Account"></cs-avatar></cs-button>`,
  },
  {
    name: 'a button whose avatar holds a labelled icon',
    selector: 'cs-button [part~="button"]',
    template: html`<cs-button
      ><cs-avatar label="Account"><cs-icon slot="icon" name="star" library="system" label="Star"></cs-icon></cs-avatar
    ></cs-button>`,
  },
  {
    name: 'a link',
    selector: 'a[href]',
    template: html`<a href="#account"><cs-avatar label="Account"></cs-avatar></a>`,
  },
];

/** What the page exposes to assistive tech, below its root. */
async function treeContent() {
  await nextFrame();
  await nextFrame();
  return ((await a11ySnapshot({})) as unknown as AxNode).children ?? [];
}

describe('<cs-avatar>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests with defaults', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar label="Avatar"></cs-avatar>`);
          await expect(el).to.be.accessible();
        });

        it('should pass accessibility tests with an image', async () => {
          const el = await fixture<CsAvatar>(html`
            <cs-avatar
              image="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
              label="Transparent pixel"
            ></cs-avatar>
          `);
          await expect(el).to.be.accessible();
        });

        it('should pass accessibility tests with initials', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar initials="AB" label="Avatar"></cs-avatar>`);
          await expect(el).to.be.accessible();
        });

        it('should pass accessibility tests with a custom icon slot', async () => {
          const el = await fixture<CsAvatar>(html` <cs-avatar label="Avatar"><span slot="icon">X</span></cs-avatar> `);
          await expect(el).to.be.accessible();
        });

        for (const { name, part, image, initials } of forms) {
          it(`should name ${name} from the label in the accessibility tree`, async () => {
            const el = await fixture<CsAvatar>(
              html`<cs-avatar id="named" image=${image} initials=${initials} label="Ana Bell"></cs-avatar>`,
            );
            const node = await axNodeInTree(`#named [part~="${part}"]`);
            expect(node.role).to.be.oneOf(['img', 'image']);
            expect(node.name).to.equal('Ana Bell');
            expect(el.shadowRoot!.querySelector('[aria-hidden="true"]:not(cs-icon)')).to.be.null;
          });

          it(`should hide ${name} from assistive tech when there is no label`, async () => {
            const el = await fixture<CsAvatar>(html`<cs-avatar image=${image} initials=${initials}></cs-avatar>`);
            const box = el.shadowRoot!.querySelector(`[part~="${part}"]`)!;
            expect(box.getAttribute('aria-hidden')).to.equal('true');
            expect(box.hasAttribute('role')).to.be.false;
            expect(box.hasAttribute('aria-label')).to.be.false;
            // WebKit still reports the initials: a recorded gap on the accessibility page (UIUX-371).
            if (!(isWebkit && part === 'initials')) {
              expect(await treeContent()).to.deep.equal([]);
            }
            await expect(el).to.be.accessible();
          });
        }

        for (const { name, template, shownInWebkit } of slotted) {
          it(`should hide ${name} in the icon slot when there is no label`, async () => {
            const el = await fixture<CsAvatar>(template);
            const wrapper = el.shadowRoot!.querySelector('[part~="icon"]')!;
            expect(wrapper.getAttribute('aria-hidden')).to.equal('true');
            expect(wrapper.hasAttribute('role')).to.be.false;
            // WebKit still reports slotted text and images: the same recorded gap as the initials (UIUX-371).
            if (!(isWebkit && shownInWebkit)) {
              expect(await treeContent()).to.deep.equal([]);
            }
          });
        }

        for (const { name, selector, template } of controls) {
          it(`should name ${name} from the avatar's label`, async () => {
            await fixture(template);
            const node = await axNodeInTree(selector);
            expect(node.name).to.equal('Account');
          });
        }

        it('should follow a label that is added and removed', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar initials="AB"></cs-avatar>`);
          const initials = el.shadowRoot!.querySelector('[part~="initials"]')!;

          el.label = 'Ana Bell';
          await el.updateComplete;
          expect(initials.getAttribute('role')).to.equal('img');
          expect(initials.getAttribute('aria-label')).to.equal('Ana Bell');
          expect(initials.hasAttribute('aria-hidden')).to.be.false;

          el.label = '';
          await el.updateComplete;
          expect(initials.hasAttribute('role')).to.be.false;
          expect(initials.hasAttribute('aria-label')).to.be.false;
          expect(initials.getAttribute('aria-hidden')).to.equal('true');
        });
      });

      describe('properties', () => {
        it('should have an empty image by default', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar label="Avatar"></cs-avatar>`);
          expect(el.image).to.equal('');
        });

        it('should have an empty label by default', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar></cs-avatar>`);
          expect(el.label).to.equal('');
        });

        it('should have empty initials by default', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar></cs-avatar>`);
          expect(el.initials).to.equal('');
        });

        it('should default loading to "eager"', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar></cs-avatar>`);
          expect(el.loading).to.equal('eager');
        });

        it('should default shape to "circle" and reflect it', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar></cs-avatar>`);
          expect(el.shape).to.equal('circle');
          expect(el.getAttribute('shape')).to.equal('circle');
        });

        it('should reflect shape attribute for all shapes', async () => {
          for (const shape of ['circle', 'square', 'rounded'] as const) {
            const el = await fixture<CsAvatar>(html`<cs-avatar shape="${shape}" label="Avatar"></cs-avatar>`);
            expect(el.getAttribute('shape')).to.equal(shape);
          }
        });

        it('should render the image when image property is set', async () => {
          const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
          const el = await fixture<CsAvatar>(html`<cs-avatar image="${src}" label="Avatar"></cs-avatar>`);
          const img = el.shadowRoot!.querySelector('[part~="image"]')!;
          expect(img).to.exist;
          expect(img.getAttribute('src')).to.equal(src);
        });

        it('should put no space around the initials', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar initials="AB" label="Avatar"></cs-avatar>`);
          expect(el.shadowRoot!.querySelector('[part~="initials"]')!.textContent).to.equal('AB');
        });

        it('should render initials when initials property is set', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar initials="AB" label="Avatar"></cs-avatar>`);
          const initials = el.shadowRoot!.querySelector<HTMLElement>('[part~="initials"]')!;
          expect(initials).to.exist;
          expect(initials.textContent.trim()).to.equal('AB');
        });

        it('should set aria-label on the image element', async () => {
          const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
          const el = await fixture<CsAvatar>(html`<cs-avatar image="${src}" label="User photo"></cs-avatar>`);
          const img = el.shadowRoot!.querySelector('[part~="image"]')!;
          expect(img.getAttribute('aria-label')).to.equal('User photo');
        });

        it('should set aria-label on the initials element', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar initials="AB" label="User initials"></cs-avatar>`);
          const initials = el.shadowRoot!.querySelector('[part~="initials"]')!;
          expect(initials.getAttribute('aria-label')).to.equal('User initials');
        });
      });

      describe('size', () => {
        const expectInside = (inner: DOMRect, outer: DOMRect) => {
          expect(inner.width).to.be.above(0);
          expect(inner.left).to.be.at.least(outer.left - 0.5);
          expect(inner.right).to.be.at.most(outer.right + 0.5);
          expect(inner.top).to.be.at.least(outer.top - 0.5);
          expect(inner.bottom).to.be.at.most(outer.bottom + 0.5);
        };

        // The initials and the icon are 0.4 of the avatar, for a size in em, rem or px.
        for (const [size, pixels] of [
          ['2em', 40],
          ['1em', 20],
          ['8em', 160],
          ['2rem', 32],
          ['24px', 24],
        ] as const) {
          it(`should draw initials at ${size} with the text inside`, async () => {
            const wrapper = await fixture<HTMLDivElement>(
              html`<div style="font-size: 20px; --cs-avatar-size: ${size}">
                <cs-avatar initials="WW" label="Avatar"></cs-avatar>
              </div>`,
            );
            const el = wrapper.querySelector('cs-avatar')!;
            await el.updateComplete;

            const box = el.getBoundingClientRect();
            const initials = el.shadowRoot!.querySelector('[part~="initials"]')!;
            expect(box.width).to.be.closeTo(pixels, 0.5);
            expect(box.height).to.be.closeTo(pixels, 0.5);
            expect(parseFloat(getComputedStyle(initials).fontSize)).to.be.closeTo(pixels * 0.4, 0.1);

            // The text itself, which can be wider than the box that holds it
            const range = document.createRange();
            range.selectNodeContents(initials);
            expectInside(range.getBoundingClientRect(), box);
          });

          it(`should draw the default icon at ${size} inside the avatar`, async () => {
            const wrapper = await fixture<HTMLDivElement>(
              html`<div style="font-size: 20px; --cs-avatar-size: ${size}">
                <cs-avatar label="Avatar"></cs-avatar>
              </div>`,
            );
            const el = wrapper.querySelector('cs-avatar')!;
            await el.updateComplete;

            const box = el.getBoundingClientRect();
            const icon = el.shadowRoot!.querySelector('cs-icon')!;
            await icon.updateComplete;
            expect(box.width).to.be.closeTo(pixels, 0.5);
            expect(box.height).to.be.closeTo(pixels, 0.5);
            expect(icon.getBoundingClientRect().height).to.be.closeTo(pixels * 0.4, 0.5);
            expectInside(icon.getBoundingClientRect(), box);
          });

          it(`should size slotted icon content from the avatar at ${size}`, async () => {
            const wrapper = await fixture<HTMLDivElement>(
              html`<div style="font-size: 20px; --cs-avatar-size: ${size}">
                <cs-avatar label="Avatar"><span slot="icon">X</span></cs-avatar>
              </div>`,
            );
            const span = wrapper.querySelector('span')!;
            expect(parseFloat(getComputedStyle(span).fontSize)).to.be.closeTo(pixels * 0.4, 0.1);
          });
        }

        it('should scale an em font size on the initials part with the avatar', async () => {
          const wrapper = await fixture<HTMLDivElement>(
            html`<div>
              <style>
                .scaled::part(initials) {
                  font-size: 1.25em;
                }
              </style>
              <cs-avatar class="scaled" initials="AB" label="Avatar" style="--cs-avatar-size: 100px"></cs-avatar>
            </div>`,
          );
          const initials = wrapper.querySelector('cs-avatar')!.shadowRoot!.querySelector('[part~="initials"]')!;
          expect(parseFloat(getComputedStyle(initials).fontSize)).to.be.closeTo(50, 0.1);
        });

        // These containers set the gap beside slotted content in em, so it follows the avatar's own font size.
        for (const [size, pixels] of [
          ['3rem', 48],
          ['1.5rem', 24],
        ] as const) {
          it(`should keep the gap beside a ${size} avatar in proportion to it in other components`, async () => {
            const wrapper = await fixture<HTMLDivElement>(
              html`<div style="--cs-avatar-size: ${size}">
                <cs-option value="a"><cs-avatar slot="start" label="Avatar"></cs-avatar>Option</cs-option>
                <cs-button><cs-avatar slot="start" label="Avatar"></cs-avatar>Button</cs-button>
                <cs-badge><cs-avatar slot="start" label="Avatar"></cs-avatar>Badge</cs-badge>
              </div>`,
            );
            const gap = (parent: string) =>
              parseFloat(getComputedStyle(wrapper.querySelector(`${parent} cs-avatar`)!).marginInlineEnd);

            expect(gap('cs-option')).to.be.closeTo(pixels * 0.4 * 0.5, 0.1);
            expect(gap('cs-button')).to.be.closeTo(pixels * 0.4 * 0.75, 0.1);
            expect(gap('cs-badge')).to.be.closeTo(pixels * 0.4 * 0.375, 0.1);
          });
        }
      });

      describe('slots', () => {
        it('should render a default icon when no image or initials are provided', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar label="Avatar"></cs-avatar>`);
          const iconSlot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="icon"]');
          expect(iconSlot).to.exist;
        });

        it('should accept custom content in the icon slot', async () => {
          const el = await fixture<CsAvatar>(html`
            <cs-avatar label="Avatar"><span slot="icon">custom icon</span></cs-avatar>
          `);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name=icon]')!;
          const assigned = slot.assignedNodes({ flatten: true }) as HTMLElement[];
          expect(assigned.length).to.equal(1);
          expect(assigned[0].innerHTML).to.equal('custom icon');
        });
      });

      describe('CSS parts and states', () => {
        it('should expose an "image" part when an image is provided', async () => {
          const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
          const el = await fixture<CsAvatar>(html`<cs-avatar image="${src}" label="Avatar"></cs-avatar>`);
          expect(el.shadowRoot!.querySelector('[part~="image"]')).to.exist;
        });

        it('should expose an "initials" part when initials are provided', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar initials="AB" label="Avatar"></cs-avatar>`);
          expect(el.shadowRoot!.querySelector('[part~="initials"]')).to.exist;
        });

        it('should expose an "icon" part when showing the default icon', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar label="Avatar"></cs-avatar>`);
          expect(el.shadowRoot!.querySelector('[part~="icon"]')).to.exist;
        });
      });

      describe('error handling', () => {
        it('should emit cs-error and hide the image when loading fails', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar></cs-avatar>`);

          await expectEvent(el, ['cs-error'], async () => {
            el.image = 'bad_image';
            await el.updateComplete;
          });

          await waitUntil(() => el.shadowRoot!.querySelector('img') === null);
          expect(el.shadowRoot!.querySelector('img')).to.be.null;
        });

        it('should show the image again after setting a valid image', async () => {
          const el = await fixture<CsAvatar>(html`<cs-avatar></cs-avatar>`);
          el.image = 'bad_image';
          await el.updateComplete;
          await waitUntil(() => el.shadowRoot!.querySelector('img') === null);

          el.image = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
          await el.updateComplete;
          expect(el.shadowRoot!.querySelector('img')).to.exist;
        });
      });
    });
  }
});
