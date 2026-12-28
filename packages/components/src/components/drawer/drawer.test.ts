import { expect, nextFrame, waitUntil } from '@open-wc/testing';
import { a11ySnapshot, emulateMedia, readFile, sendKeys } from '@web/test-runner-commands';
import { html } from 'lit';
import sinon from 'sinon';
// @ts-expect-error Isn't written in TS.
import { getAllComponents } from '../../../scripts/shared.js';
import {
  descendantAnimationStops,
  frames,
  startDescendantAnimation,
} from '../../internal/test/descendant-animation.js';
import { expectAnimationDuration, expectNoMotion } from '../../internal/test/expect-animation-duration.js';
import { expectEvent } from '../../internal/test/expect-event.js';
import { settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { clickOnElement } from '../../internal/test/pointer-utilities.js';
import type CsDrawer from './drawer.js';

interface AccessibilityNode {
  role: string;
  name?: string;
}

/** The accessibility tree node of the inner `<dialog>`, where the name has to land. */
async function dialogNode() {
  return (await a11ySnapshot({ selector: 'cs-drawer dialog' })) as unknown as AccessibilityNode;
}

/**
 * Chromium and Firefox report no name. WebKit names a dialog from its content, so the zero-width space the header
 * holds to keep from collapsing comes back as the name; a screen reader reads it as nothing.
 */
function expectNoName(node: AccessibilityNode) {
  expect((node.name ?? '').replace(/\u200b/g, '').trim()).to.equal('');
}

describe('<cs-drawer>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer label="Menu" open>Content</cs-drawer>`);
          await expect(el).to.be.accessible();
        });
      });

      describe('accessibility', () => {
        it('should be hidden when closed', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer>Content</cs-drawer>`);
          expect(getComputedStyle(el).display).to.equal('none');
        });

        it('should be visible when open', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(getComputedStyle(el).display).to.not.equal('none');
        });

        it('should focus the element with autofocus when opened', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer><cs-input autofocus></cs-input></cs-drawer>`);
          const input = el.querySelector('cs-input')!;

          el.open = true;
          // Opening requests the frame that moves focus; wait for that frame, not a guess at when it comes.
          await el.updateComplete;
          await nextFrame();

          expect(document.activeElement).to.equal(input);
        });

        it('should name the drawer from its label', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer label="Settings" open>Content</cs-drawer>`);
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;
          const title = el.shadowRoot!.getElementById('title')!;

          expect(drawer.getAttribute('aria-labelledby')).to.equal(title.id);
          expect(title.textContent.trim()).to.equal('Settings');
          expect(await dialogNode()).to.include({ role: 'dialog', name: 'Settings' });
        });

        it('should name the drawer from a slotted label', async () => {
          const el = await fixture<CsDrawer>(
            html`<cs-drawer open><span slot="label">Settings</span>Content</cs-drawer>`,
          );
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;

          expect(drawer.getAttribute('aria-labelledby')).to.equal('title');
          expect(await dialogNode()).to.include({ role: 'dialog', name: 'Settings' });
        });

        it('should name the drawer from a slotted label before hydration when ssr-label is set', async () => {
          const el = await fixture<CsDrawer>(
            html`<cs-drawer open ssr-label><span slot="label">Settings</span>Content</cs-drawer>`,
          );
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;

          expect(drawer.getAttribute('aria-labelledby')).to.equal('title');
        });

        it('should leave the drawer unnamed when it has no label', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;

          expect(drawer.hasAttribute('aria-labelledby')).to.be.false;
          expect(drawer.hasAttribute('aria-label')).to.be.false;
          expectNoName(await dialogNode());
        });

        it('should name the drawer from its label when the header is hidden', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer label="Settings" without-header open>Content</cs-drawer>`);
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;

          expect(drawer.getAttribute('aria-label')).to.equal('Settings');
          expect(drawer.hasAttribute('aria-labelledby')).to.be.false;
          expect(await dialogNode()).to.include({ role: 'dialog', name: 'Settings' });
        });

        it('should stay unnamed, not throw, when a framework sets the label to undefined with the header hidden', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer without-header open>Content</cs-drawer>`);
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;

          // A binding such as `.label=${maybeUndefined}` lands here; the type says string, the runtime does not.
          Object.assign(el, { label: undefined });
          await el.updateComplete;

          expect(drawer.hasAttribute('aria-label')).to.be.false;
          expect(drawer.hasAttribute('aria-labelledby')).to.be.false;
        });

        it('should name and unname the drawer as a slotted label is added and removed', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          const drawer = el.shadowRoot!.querySelector('[part~="dialog"]')!;
          expect(drawer.hasAttribute('aria-labelledby')).to.be.false;

          const label = document.createElement('span');
          label.slot = 'label';
          label.textContent = 'Settings';
          el.append(label);
          // slotchange fires on its own microtask, so wait for the re-render rather than for updateComplete.
          await waitUntil(() => drawer.getAttribute('aria-labelledby') === 'title');
          expect(await dialogNode()).to.include({ role: 'dialog', name: 'Settings' });

          label.remove();
          await waitUntil(() => !drawer.hasAttribute('aria-labelledby'));
          expectNoName(await dialogNode());
        });
      });

      describe('properties', () => {
        it('should default open to false', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer>Content</cs-drawer>`);
          expect(el.open).to.be.false;
        });

        it('should reflect open attribute', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.open).to.be.true;
          expect(el.hasAttribute('open')).to.be.true;
        });

        it('should set label text in the header', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open label="Test Label">Content</cs-drawer>`);
          const title = el.shadowRoot!.querySelector('[part="title"]')!;
          expect(title.textContent).to.contain('Test Label');
        });

        it('should hide the header when without-header is set', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open without-header>Content</cs-drawer>`);
          const header = el.shadowRoot!.querySelector('[part="header"]');
          expect(header).to.be.null;
        });

        it('should show the header by default', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          const header = el.shadowRoot!.querySelector('[part="header"]');
          expect(header).to.not.be.null;
        });

        it('should default placement to end', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer>Content</cs-drawer>`);
          expect(el.placement).to.equal('end');
        });

        it('should accept start placement', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer placement="start">Content</cs-drawer>`);
          expect(el.placement).to.equal('start');
          expect(el.getAttribute('placement')).to.equal('start');
        });

        it('should accept top placement', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer placement="top">Content</cs-drawer>`);
          expect(el.placement).to.equal('top');
        });

        it('should accept bottom placement', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer placement="bottom">Content</cs-drawer>`);
          expect(el.placement).to.equal('bottom');
        });

        it('should accept end placement', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer placement="end">Content</cs-drawer>`);
          expect(el.placement).to.equal('end');
        });

        it('should default lightDismiss to false', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer>Content</cs-drawer>`);
          expect(el.lightDismiss).to.be.false;
        });
      });

      describe('animation', () => {
        it('should run the show and hide animations for --cs-transition-normal', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer>Content</cs-drawer>`);
          const panel = el.shadowRoot!.querySelector('.drawer')!;

          el.open = true;
          await expectAnimationDuration(panel, '--cs-transition-normal');
          await settleAnimations(el);

          el.open = false;
          await expectAnimationDuration(panel, '--cs-transition-normal');
          await settleAnimations(el);
        });

        // The panel and its backdrop both animate; neither may move under reduced motion.
        it('should show and hide without motion when the user prefers reduced motion', async () => {
          const el = await fixture<CsDrawer>(
            html`<cs-drawer style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms">Content</cs-drawer>`,
          );
          const panel = el.shadowRoot!.querySelector('.drawer')!;
          await emulateMedia({ reducedMotion: 'reduce' });
          try {
            el.open = true;
            await expectNoMotion(panel, 'show');
            await settleAnimations(el);

            el.open = false;
            await expectNoMotion(panel, 'hide');
            await settleAnimations(el);
          } finally {
            await emulateMedia({ reducedMotion: 'no-preference' });
          }
        });

        // Animation events bubble. A loading placeholder that stopped pulsing mid-slide used to end the drawer's own
        // animation, snapping the panel into place and firing the after event early.
        describe('when slotted content stops animating first', () => {
          for (const { name, animation, stop } of descendantAnimationStops) {
            it(`should wait for its own show animation when a child's animation ${name}`, async () => {
              const el = await fixture<CsDrawer>(
                html`<cs-drawer style="--cs-show-duration: 60s"><div class="child">Loading</div></cs-drawer>`,
              );
              const panel = el.shadowRoot!.querySelector('.drawer')!;
              const child = el.querySelector<HTMLElement>('.child')!;
              const afterShow = sinon.spy();
              el.addEventListener('cs-after-show', afterShow);

              el.open = true;
              await el.updateComplete;
              await startDescendantAnimation(child, animation);
              stop(child);
              await frames(2);

              expect(afterShow.called, 'cs-after-show fired before the drawer finished showing').to.be.false;
              expect(panel.classList.contains('show')).to.be.true;

              await settleAnimations(el);

              expect(afterShow.calledOnce).to.be.true;
              expect(panel.classList.contains('show')).to.be.false;
            });

            it(`should wait for its own hide animation when a child's animation ${name}`, async () => {
              const el = await fixture<CsDrawer>(
                html`<cs-drawer open style="--cs-hide-duration: 60s"><div class="child">Loading</div></cs-drawer>`,
              );
              const panel = el.shadowRoot!.querySelector('.drawer')!;
              const child = el.querySelector<HTMLElement>('.child')!;
              const afterHide = sinon.spy();
              el.addEventListener('cs-after-hide', afterHide);

              el.open = false;
              await el.updateComplete;
              await startDescendantAnimation(child, animation);
              stop(child);
              await frames(2);

              expect(afterHide.called, 'cs-after-hide fired before the drawer finished hiding').to.be.false;
              expect(panel.classList.contains('hide')).to.be.true;

              await settleAnimations(el);

              expect(afterHide.calledOnce).to.be.true;
              expect(el.open).to.be.false;
            });
          }
        });
      });

      describe('events', () => {
        it('should emit cs-show and cs-after-show when setting open = true', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer>Content</cs-drawer>`);

          await expectEvent(el, ['cs-show', 'cs-after-show'], async () => {
            el.open = true;
            await el.updateComplete;
            await settleAnimations(el);
          });

          expect(el.open).to.be.true;
          expect(getComputedStyle(el).display).to.not.equal('none');
        });

        it('should emit cs-hide and cs-after-hide when setting open = false', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);

          await expectEvent(el, ['cs-hide', 'cs-after-hide'], async () => {
            el.open = false;
            await el.updateComplete;
            await settleAnimations(el);
          });

          expect(el.open).to.be.false;
          expect(getComputedStyle(el).display).to.equal('none');
        });

        it('should not close when cs-hide is prevented', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);

          el.addEventListener('cs-hide', (event) => {
            event.preventDefault();
          });

          await sendKeys({ press: 'Escape' });
          // A close would only land when the hide animation ends, so end any animation before asserting it didn't.
          await settleAnimations(el);

          expect(el.open).to.be.true;
        });

        it('should include source in cs-hide event detail', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);

          const [hideEvent] = await expectEvent(el, 'cs-hide', async () => {
            await clickOnElement(el);
            await sendKeys({ press: 'Escape' });
          });

          expect((hideEvent as CustomEvent).detail.source).to.exist;
        });
      });

      describe('slots', () => {
        it('should render the default slot content', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Drawer body content</cs-drawer>`);
          const body = el.shadowRoot!.querySelector('[part="body"]')!;
          expect(body).to.not.be.null;
        });

        it('should render the label slot', async () => {
          const el = await fixture<CsDrawer>(html`
            <cs-drawer open>
              <span slot="label">Custom Label</span>
              Content
            </cs-drawer>
          `);
          const labelSlot = el.shadowRoot!.querySelector('slot[name="label"]') as HTMLSlotElement;
          expect(labelSlot).to.not.be.null;
        });

        it('should render the header-actions slot', async () => {
          const el = await fixture<CsDrawer>(html`
            <cs-drawer open>
              <cs-button slot="header-actions">Action</cs-button>
              Content
            </cs-drawer>
          `);
          const headerActionsSlot = el.shadowRoot!.querySelector('slot[name="header-actions"]') as HTMLSlotElement;
          expect(headerActionsSlot).to.not.be.null;
        });

        it('should render the footer slot', async () => {
          const el = await fixture<CsDrawer>(html`
            <cs-drawer open>
              Content
              <cs-button slot="footer">OK</cs-button>
            </cs-drawer>
          `);
          // Trigger a re-render so the HasSlotController detects the footer
          el.requestUpdate();
          await el.updateComplete;
          const footer = el.shadowRoot!.querySelector('[part="footer"]');
          expect(footer).to.not.be.null;
        });
      });

      describe('keyboard navigation', () => {
        it('should close when pressing Escape', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);

          await expectEvent(el, 'cs-after-hide', async () => {
            await clickOnElement(el);
            await sendKeys({ press: 'Escape' });
            await settleAnimations(el);
          });

          expect(el.open).to.be.false;
        });

        it('should not close when a bubbled cancel event originates from within the drawer', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open><input type="file" /></cs-drawer>`);
          const input = el.querySelector('input')!;

          const cancelEvent = new Event('cancel', { bubbles: true });
          input.dispatchEvent(cancelEvent);
          await settleAnimations(el);

          expect(el.open).to.be.true;
        });
      });

      describe('light dismiss', () => {
        it('should not close when clicking the backdrop by default', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          const dialog = el.shadowRoot!.querySelector<HTMLDialogElement>('.drawer')!;

          // Simulate a backdrop click by dispatching pointerdown with the dialog as the target
          dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
          await settleAnimations(el);

          expect(el.open).to.be.true;
        });

        it('should close when clicking the backdrop when light-dismiss is enabled', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open light-dismiss>Content</cs-drawer>`);
          const dialog = el.shadowRoot!.querySelector<HTMLDialogElement>('.drawer')!;

          await expectEvent(el, 'cs-after-hide', async () => {
            // Simulate a backdrop click by dispatching pointerdown with the dialog as the target
            dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
            await settleAnimations(el);
          });

          expect(el.open).to.be.false;
        });

        it('should not close when clicking inside the drawer even when light-dismiss is enabled', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open light-dismiss>Content</cs-drawer>`);
          const body = el.shadowRoot!.querySelector<HTMLElement>('[part="body"]')!;

          // pointerdown originates from the body, not the backdrop, so it should not dismiss
          body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
          await settleAnimations(el);

          expect(el.open).to.be.true;
        });
      });

      describe('CSS parts and states', () => {
        it('should expose the dialog part', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.shadowRoot!.querySelector('[part="dialog"]')).to.not.be.null;
        });

        it('should expose the header part', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.shadowRoot!.querySelector('[part="header"]')).to.not.be.null;
        });

        it('should expose the title part', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.shadowRoot!.querySelector('[part="title"]')).to.not.be.null;
        });

        it('should expose the header-actions part', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.shadowRoot!.querySelector('[part="header-actions"]')).to.not.be.null;
        });

        it('should expose the close-button part', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.shadowRoot!.querySelector('[part="close-button"]')).to.not.be.null;
        });

        it('should expose the body part', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open>Content</cs-drawer>`);
          expect(el.shadowRoot!.querySelector('[part="body"]')).to.not.be.null;
        });

        it('should expose the footer part when footer slot is used', async () => {
          const el = await fixture<CsDrawer>(html`
            <cs-drawer open>
              Content
              <cs-button slot="footer">OK</cs-button>
            </cs-drawer>
          `);
          el.requestUpdate();
          await el.updateComplete;
          expect(el.shadowRoot!.querySelector('[part="footer"]')).to.not.be.null;
        });

        it('should apply placement class to internal dialog element', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open placement="start">Content</cs-drawer>`);
          const dialog = el.shadowRoot!.querySelector('[part="dialog"]')!;
          expect(dialog.classList.contains('start')).to.be.true;
        });
      });

      describe('hidden by third-party styles', () => {
        it('should suspend the modal when hidden while open and resume it when rendered again', async () => {
          const el = await fixture<CsDrawer>(html`<cs-drawer open label="Drawer">Content</cs-drawer>`);

          expect(document.documentElement.classList.contains('cs-scroll-lock')).to.be.true;

          // Simulate a content blocker hiding the drawer with a cosmetic filter
          el.style.setProperty('display', 'none', 'important');
          await waitUntil(() => !document.documentElement.classList.contains('cs-scroll-lock'));

          // The native dialog is closed so the page isn't inert, but the component stays logically open
          expect(el.drawer.open).to.be.false;
          expect(el.open).to.be.true;

          // Unhide it and the modal should resume
          el.style.removeProperty('display');
          await waitUntil(() => document.documentElement.classList.contains('cs-scroll-lock'));

          expect(el.drawer.open).to.be.true;
          expect(el.open).to.be.true;
        });

        it('should not keep the page scroll locked when the drawer is already hidden before it opens', async () => {
          // Simulate an extension stylesheet injected before the drawer opens
          const style = document.createElement('style');
          style.textContent = 'cs-drawer { display: none !important; }';
          document.head.append(style);

          try {
            const el = await fixture<CsDrawer>(html`<cs-drawer open label="Drawer">Content</cs-drawer>`);

            await waitUntil(() => !document.documentElement.classList.contains('cs-scroll-lock'));
            expect(el.drawer.open).to.be.false;
            expect(el.open).to.be.true;

            // Removing the stylesheet should resume the modal
            style.remove();
            await waitUntil(() => document.documentElement.classList.contains('cs-scroll-lock'));
            expect(el.drawer.open).to.be.true;
          } finally {
            style.remove();
          }
        });
      });
    });
  }

  // Outside the fixtures loop: the built manifest is the same in both render modes.
  describe('the Custom Elements Manifest (client-only)', () => {
    it('lists no public field the element does not have', async function () {
      // The wait below can take up to 4 seconds, and the manifest read comes after it.
      this.timeout(10000);

      // Run on its own, this test can start before the component bundle has registered the element.
      await waitUntil(
        () => customElements.get('cs-drawer'),
        'cs-drawer was never defined. Did the component bundle load?',
        { timeout: 4000 },
      );

      interface Member {
        kind: string;
        name: string;
        privacy?: string;
        static?: boolean;
      }

      const manifest = JSON.parse(
        (await readFile({ path: '../../../dist/unbundled/custom-elements.json' })) as string,
      ) as Record<string, unknown>;
      const components = getAllComponents(manifest) as { tagName?: string; members?: Member[] }[];
      const declaration = components.find((component) => component.tagName === 'cs-drawer');
      const fields = (declaration?.members ?? []).filter(
        (member) =>
          member.kind === 'field' && !member.static && member.privacy !== 'private' && member.privacy !== 'protected',
      );

      const names = fields.map((field) => field.name);

      // Guards the filter: an empty list would pass the check below while checking nothing.
      expect(names).to.include('open');

      const el = document.createElement('cs-drawer');

      // `name in el` would also pass for names every HTMLElement has, such as `title`, so look only at the element
      // and the classes between it and HTMLElement.
      const isDefined = (name: string) => {
        for (
          let target: object | null = el;
          target && target !== HTMLElement.prototype;
          target = Object.getPrototypeOf(target) as object | null
        ) {
          if (Object.hasOwn(target, name)) {
            return true;
          }
        }
        return false;
      };

      expect(
        names.filter((name) => !isDefined(name)),
        'the manifest lists a field a new cs-drawer does not have. Remove a stale JSDoc tag, or give a public field a starting value',
      ).to.deep.equal([]);
    });
  });
});
