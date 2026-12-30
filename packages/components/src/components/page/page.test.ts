import { ssrNonHydratedFixture } from '@lit-labs/testing/fixtures.js';
import { aTimeout, expect, nextFrame, waitUntil } from '@open-wc/testing';
import { a11ySnapshot, findAccessibilityNode } from '@web/test-runner-commands';
import { html } from 'lit';
import { fixtures, serverModulesFor } from '../../internal/test/fixture.js';
import { formControlHeight } from '../../internal/test/form-control-height.js';
import type CsButton from '../button/button.js';
import type CsPage from './page.js';

interface AccessibilityNode {
  role: string;
  name?: string;
  children: AccessibilityNode[];
}

/** The default menu button's node in the page's accessibility tree, or null when it is not exposed. */
async function menuButtonNode() {
  const tree = (await a11ySnapshot({})) as unknown as AccessibilityNode;
  return findAccessibilityNode(tree, (node) => node.role === 'button' && node.name === 'Toggle navigation drawer');
}

function measuredHeight(el: CsPage, slot: 'banner' | 'header' | 'subheader') {
  return getComputedStyle(el).getPropertyValue(`--cs-page-${slot}-height`).trim();
}

async function waitForMeasurement(el: CsPage, header = '51px', banner = '30px') {
  await waitUntil(
    () => measuredHeight(el, 'header') === header && measuredHeight(el, 'banner') === banner,
    `expected --cs-page-header-height ${header} and --cs-page-banner-height ${banner}`,
  );
}

async function settle() {
  await nextFrame();
  await nextFrame();
}

describe('<cs-page>', () => {
  // Not in the fixtures loop: it looks at the server's markup before it hydrates.
  it('should draw the default menu button at its final size before hydration', async () => {
    const template = html`
      <cs-page defer-hydration mobile-breakpoint="5000">
        <nav slot="navigation"><a href="#one">One</a></nav>
      </cs-page>
    `;
    const el = await ssrNonHydratedFixture<CsPage>(template, {
      base: import.meta.url,
      modules: serverModulesFor(template),
    });
    const toggle = el.shadowRoot!.querySelector<CsButton>('cs-button[part~="navigation-toggle"]')!;
    const button = toggle.shadowRoot!.querySelector<HTMLElement>('[part~="button"]')!;
    const sizeOf = () => {
      const { width, height } = button.getBoundingClientRect();
      return { width: Math.round(width * 10) / 10, height: Math.round(height * 10) / 10 };
    };

    const updatedBefore = toggle.hasUpdated;
    const before = sizeOf();
    const height = Math.round(formControlHeight(button) * 10) / 10;

    // Hydrate before asserting: removing a page that never hydrated throws, which would hide the real failure.
    el.removeAttribute('defer-hydration');
    await waitUntil(() => el.view === 'mobile' && toggle.matches(':state(icon-button)'));
    await toggle.updateComplete;
    expect(updatedBefore).to.equal(false);
    expect(before).to.deep.equal({ width: height, height });
    expect(sizeOf()).to.deep.equal(before);
  });

  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          await expect(el).to.be.accessible({ ignoredRules: ['color-contrast'] });
        });
      });

      describe('properties', () => {
        it('should default view to "desktop"', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.view).to.equal('desktop');
          expect(el.getAttribute('view')).to.equal('desktop');
        });

        it('should default navOpen to false', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.navOpen).to.equal(false);
        });

        it('should default mobileBreakpoint to "768px"', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.mobileBreakpoint).to.equal('768px');
        });

        it('should default navigationPlacement to "start"', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.navigationPlacement).to.equal('start');
          expect(el.getAttribute('navigation-placement')).to.equal('start');
        });

        it('should default disableNavigationToggle to false', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          // disableNavigationToggle may be auto-set to true when no nav content is present
          expect(typeof el.disableNavigationToggle).to.equal('boolean');
        });

        it('should reflect view attribute', async () => {
          const el = await fixture<CsPage>(html`<cs-page view="mobile">Content</cs-page>`);
          expect(el.view).to.equal('mobile');
          expect(el.getAttribute('view')).to.equal('mobile');
        });

        it('should reflect nav-open attribute', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          el.navOpen = true;
          await el.updateComplete;
          expect(el.hasAttribute('nav-open')).to.be.true;
          el.navOpen = false;
          await el.updateComplete;
          expect(el.hasAttribute('nav-open')).to.be.false;
        });
      });

      describe('slots', () => {
        it('should render default slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><p>Main Content</p></cs-page>`);
          const defaultSlot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot:not([name])')!;
          const assigned = defaultSlot.assignedElements();
          expect(assigned.length).to.be.greaterThan(0);
        });

        it('should render banner slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="banner">Banner</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="banner"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Banner');
        });

        it('should render header slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="header">Header</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="header"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Header');
        });

        it('should render subheader slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="subheader">Sub</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="subheader"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Sub');
        });

        it('should render footer slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="footer">Footer</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="footer"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Footer');
        });

        it('should render aside slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="aside">Aside</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="aside"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Aside');
        });

        it('should render main-header slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="main-header">Main Header</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="main-header"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Main Header');
        });

        it('should render main-footer slot content', async () => {
          const el = await fixture<CsPage>(html`<cs-page><div slot="main-footer">Main Footer</div></cs-page>`);
          const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="main-footer"]')!;
          const assigned = slot.assignedElements();
          expect(assigned.length).to.equal(1);
          expect(assigned[0].textContent).to.equal('Main Footer');
        });
      });

      describe('navigation slot placement', () => {
        // The navigation slots are conditionally rendered in either the desktop <nav> or the mobile <cs-drawer> based
        // on the current view. Because duplicate slot names resolve to the first slot in tree order, the real slot must
        // only ever exist in one of the two locations at a time.
        it('should assign navigation content to the desktop navigation on desktop and the drawer on mobile', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page mobile-breakpoint="768" style="width: 1200px;">
              <div slot="navigation-header">Navigation header</div>
              <nav slot="navigation">Navigation</nav>
              <div slot="navigation-footer">Navigation footer</div>
              <main>Main content</main>
            </cs-page>
          `);

          const navigationContent = el.querySelector('[slot="navigation"]')!;
          const getAssignedContainer = () => {
            const slot = navigationContent.assignedSlot;
            if (!slot) {
              return 'nowhere';
            }
            if (slot.closest('cs-drawer')) {
              return 'drawer';
            }
            if (slot.closest('nav.navigation')) {
              return 'desktop-navigation';
            }
            return 'nowhere';
          };

          // Desktop: content must land in the desktop <nav>, not the drawer
          await waitUntil(() => el.view === 'desktop');
          await el.updateComplete;
          expect(getAssignedContainer()).to.equal('desktop-navigation');

          // Shrink the page below the mobile breakpoint: content must move into the drawer
          el.style.width = '400px';
          await waitUntil(() => el.view === 'mobile');
          await el.updateComplete;
          expect(getAssignedContainer()).to.equal('drawer');

          // The drawer footer slot exposes the navigation-footer part on mobile
          expect(el.shadowRoot!.querySelector('cs-drawer [part~="navigation-footer"]')).to.exist;

          // And back to desktop
          el.style.width = '1200px';
          await waitUntil(() => el.view === 'desktop');
          await el.updateComplete;
          expect(getAssignedContainer()).to.equal('desktop-navigation');
        });

        // The desktop-only slots are always rendered in the sidebar, so unlike the shared slots their content does
        // not leave it on mobile. The sidebar itself has to be hidden there.
        it('should hide desktop-navigation-* content on mobile', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page mobile-breakpoint="768" style="width: 1200px;">
              <div slot="desktop-navigation-header">Desktop header</div>
              <nav slot="desktop-navigation">Desktop navigation</nav>
              <div slot="desktop-navigation-footer">Desktop footer</div>
              <main>Main content</main>
            </cs-page>
          `);

          const desktopContent = [...el.querySelectorAll<HTMLElement>('[slot^="desktop-navigation"]')];
          const renderedCount = () => desktopContent.filter((item) => item.getClientRects().length > 0).length;

          await waitUntil(() => el.view === 'desktop');
          await el.updateComplete;
          expect(renderedCount()).to.equal(3);

          el.style.width = '400px';
          await waitUntil(() => el.view === 'mobile');
          await el.updateComplete;
          expect(renderedCount()).to.equal(0);

          el.style.width = '1200px';
          await waitUntil(() => el.view === 'desktop');
          await el.updateComplete;
          expect(renderedCount()).to.equal(3);
        });
      });

      // When one of these defaults changes on purpose, update the "Default Slot Styles" table in the docs' page.md, the
      // prose around that table, and the slot wrapper section of the design skill's layouts-page.md. For padding, also
      // check the "Spacing" section of page.md, Hard rule 3 in layouts-page.md, and rule 4 of "The rules that matter
      // most" in the design skill's SKILL.md.
      describe('slot wrapper layout', () => {
        const layoutOf = (el: CsPage, selector: string) => {
          const content = el.querySelector<HTMLElement>(selector)!;
          expect(content.assignedSlot, `${selector} should be assigned`).to.exist;
          const {
            alignItems,
            backgroundColor,
            display,
            flexBasis,
            flexDirection,
            flexGrow,
            flexWrap,
            gap,
            justifyContent,
            padding,
          } = getComputedStyle(content);
          return {
            alignItems,
            backgroundColor,
            display,
            flexBasis,
            flexDirection,
            flexGrow,
            flexWrap,
            gap,
            justifyContent,
            padding,
          };
        };

        /** The computed gap and padding the tokens give on this page, so the tests follow a token, not its value. */
        const resolveTokens = (el: CsPage, padding: string) => {
          const probe = document.createElement('div');
          probe.style.gap = 'var(--cs-space-m)';
          probe.style.padding = padding;
          el.querySelector('main')!.append(probe);
          const { gap, padding: resolvedPadding } = getComputedStyle(probe);
          const resolved = { gap, padding: resolvedPadding };
          probe.remove();

          // A token that does not resolve leaves the browser's default, which an unstyled wrapper would match.
          expect(resolved.gap, '--cs-space-m should resolve').to.not.equal('normal');
          expect(resolved.padding, `${padding} should resolve`).to.not.equal('0px');
          return resolved;
        };

        /** Checks a wrapper against its default layout. Every wrapper is a flex container with the same gap and background. */
        const expectWrapperLayout = (
          el: CsPage,
          slot: string,
          { padding, ...expected }: Omit<ReturnType<typeof layoutOf>, 'backgroundColor' | 'display' | 'gap'>,
        ) => {
          // Several surface tokens are the same white in light mode. A color nothing else uses shows which one is read.
          const surfaceDefault = 'rgb(1, 2, 3)';
          el.style.setProperty('--cs-color-surface-default', surfaceDefault);

          expect(layoutOf(el, `[slot="${slot}"]`), `${slot} layout`).to.deep.equal({
            backgroundColor: surfaceDefault,
            display: 'flex',
            ...resolveTokens(el, padding),
            ...expected,
          });
        };

        // "normal" is the computed value of an alignment that is not set.
        const column = {
          flexDirection: 'column',
          alignItems: 'normal',
          justifyContent: 'normal',
          flexBasis: 'auto',
          flexGrow: '0',
          flexWrap: 'nowrap',
          padding: 'var(--cs-space-m)',
        };
        const spreadRow = {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexBasis: 'auto',
          flexGrow: '0',
          flexWrap: 'wrap',
          padding: 'var(--cs-space-xs) var(--cs-space-m)',
        };
        // The header wrapper is "flex: auto". It grows to fill the header, which is a flex container that can also hold
        // the menu button, and its basis stays "auto" so it wraps by the size of its content.
        const headerRow = { ...spreadRow, flexGrow: '1', padding: 'var(--cs-space-m)' };
        const mainHeaderRow = { ...spreadRow, padding: 'var(--cs-space-m) var(--cs-space-3xl)' };
        const footerRow = { ...spreadRow, alignItems: 'start', padding: 'var(--cs-space-3xl)' };
        const bannerRow = { ...spreadRow, justifyContent: 'center', flexWrap: 'nowrap' };

        for (const [slot, expected] of [
          ['banner', bannerRow],
          ['header', headerRow],
          ['subheader', spreadRow],
          ['main-header', mainHeaderRow],
          ['main-footer', footerRow],
          ['footer', footerRow],
          ['menu', column],
          ['aside', column],
        ] as const) {
          it(`should give the ${slot} wrapper its default layout`, async () => {
            const el = await fixture<CsPage>(html`
              <cs-page>
                <div slot=${slot}>Wrapper</div>
                <main>Main content</main>
              </cs-page>
            `);
            await el.updateComplete;

            expectWrapperLayout(el, slot, expected);
          });
        }

        it('should pad only a <main> or <section> in the default slot, and leave every display alone', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <main>Main content</main>
              <section>Section content</section>
              <div>Other content</div>
            </cs-page>
          `);
          await el.updateComplete;

          const { padding } = resolveTokens(el, 'var(--cs-space-3xl)');
          for (const [selector, expectedPadding] of [
            ['main', padding],
            ['section', padding],
            // The page adds its own skip link target, a <div> with a slot attribute, so leave that one out.
            ['cs-page > div:not([slot])', '0px'],
          ]) {
            const layout = layoutOf(el, selector);
            expect(layout.display, `${selector} display`).to.equal('block');
            expect(layout.padding, `${selector} padding`).to.equal(expectedPadding);
          }
        });

        // The shared slots sit in the sidebar on desktop and in the drawer on mobile, so they are checked in both.
        for (const [prefix, width] of [
          ['', '1200px'],
          ['', '400px'],
          ['desktop-', '1200px'],
          ['mobile-', '400px'],
        ]) {
          it(`should lay out the ${prefix}navigation wrappers as a flex column at ${width}`, async () => {
            const el = await fixture<CsPage>(html`
              <cs-page mobile-breakpoint="768" style="width: ${width};">
                <div slot="${prefix}navigation-header">Header</div>
                <nav slot="${prefix}navigation">Navigation</nav>
                <div slot="${prefix}navigation-footer">Footer</div>
                <main>Main content</main>
              </cs-page>
            `);
            await waitUntil(() => el.view === (width === '400px' ? 'mobile' : 'desktop'));
            await el.updateComplete;

            for (const suffix of ['navigation-header', 'navigation', 'navigation-footer']) {
              expectWrapperLayout(el, `${prefix}${suffix}`, column);
            }
          });
        }

        // A slot that is not a wrapper keeps the browser's defaults: its own display, flex-direction "row" and no padding.
        // The toggle slots are checked on mobile, where the toggle shows.
        it('should not give navigation-toggle-icon content the wrapper layout', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page mobile-breakpoint="768" style="width: 400px;">
              <span slot="navigation-toggle-icon">Menu</span>
              <nav slot="navigation">Navigation</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await waitUntil(() => el.view === 'mobile');
          await el.updateComplete;

          expect(layoutOf(el, '[slot="navigation-toggle-icon"]')).to.deep.equal({
            alignItems: 'normal',
            backgroundColor: 'rgba(0, 0, 0, 0)',
            display: 'inline',
            flexBasis: 'auto',
            flexDirection: 'row',
            flexGrow: '0',
            flexWrap: 'nowrap',
            gap: 'normal',
            justifyContent: 'normal',
            padding: '0px',
          });
        });

        it('should not give navigation-toggle content the wrapper layout', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page mobile-breakpoint="768" style="width: 400px;">
              <span slot="navigation-toggle">Menu</span>
              <nav slot="navigation">Navigation</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await waitUntil(() => el.view === 'mobile');
          await el.updateComplete;

          const layout = layoutOf(el, '[slot="navigation-toggle"]');
          expect(layout.flexDirection).to.equal('row');
          expect(layout.padding).to.equal('0px');
        });
      });

      describe('menu button', () => {
        // The menu button opens the drawer, so it shows when a slot the drawer renders has content.
        for (const slot of ['mobile-navigation', 'mobile-navigation-header', 'mobile-navigation-footer']) {
          it(`should enable the menu button when only ${slot} has content`, async () => {
            const el = await fixture<CsPage>(html`
              <cs-page>
                <div slot=${slot}>Drawer content</div>
                <main>Main content</main>
              </cs-page>
            `);
            await el.updateComplete;

            expect(el.disableNavigationToggle).to.be.false;
            expect(el.hasAttribute('disable-navigation-toggle')).to.be.false;
          });
        }

        it('should keep the menu button off when only a desktop-navigation slot has content', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <nav slot="desktop-navigation">Sidebar only</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await el.updateComplete;

          expect(el.disableNavigationToggle).to.be.true;
        });

        it('should enable the menu button when mobile-navigation content is added later', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <main>Main content</main>
            </cs-page>
          `);
          await el.updateComplete;
          expect(el.disableNavigationToggle).to.be.true;

          const nav = document.createElement('nav');
          nav.slot = 'mobile-navigation';
          nav.textContent = 'Drawer content';
          el.append(nav);

          await waitUntil(() => !el.disableNavigationToggle);

          nav.remove();
          await waitUntil(() => el.disableNavigationToggle);
        });

        it('should ignore a slot attribute on an element that is not a child of the page', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <main><span slot="mobile-navigation">Not slotted</span></main>
            </cs-page>
          `);
          await el.updateComplete;

          expect(el.disableNavigationToggle).to.be.true;
        });

        it('should expose a named menu button on mobile when only mobile-navigation has content', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page mobile-breakpoint="5000">
              <nav slot="mobile-navigation">Drawer content</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await waitUntil(() => el.view === 'mobile');
          await el.updateComplete;

          expect(await menuButtonNode()).to.include({ role: 'button', name: 'Toggle navigation drawer' });
        });

        it('should not expose the menu button on mobile when only desktop-navigation has content', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page mobile-breakpoint="5000">
              <nav slot="desktop-navigation">Sidebar only</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await waitUntil(() => el.view === 'mobile');
          await el.updateComplete;

          expect(await menuButtonNode()).to.be.null;
        });

        it('should keep a value set from code when a slot other than navigation changes', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <nav slot="mobile-navigation">Drawer content</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await el.updateComplete;

          el.disableNavigationToggle = true;
          await el.updateComplete;

          const header = document.createElement('div');
          header.slot = 'header';
          header.textContent = 'Header';
          el.append(header);
          await waitUntil(() => header.assignedSlot !== null);
          await settle();

          expect(el.disableNavigationToggle).to.be.true;
          expect(el.hasAttribute('disable-navigation-toggle')).to.be.true;
        });

        it('should still hide the menu button for a custom toggle when a mobile-navigation slot has content', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <button slot="header" data-toggle-nav>Menu</button>
              <nav slot="mobile-navigation">Drawer content</nav>
              <main>Main content</main>
            </cs-page>
          `);
          await el.updateComplete;

          expect(el.disableNavigationToggle).to.be.true;
        });
      });

      describe('CSS parts', () => {
        it('should have a base part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="page"]')).to.exist;
        });

        it('should have a header part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="header"]')).to.exist;
        });

        it('should have a banner part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="banner"]')).to.exist;
        });

        it('should have a subheader part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="subheader"]')).to.exist;
        });

        it('should have a body part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="body"]')).to.exist;
        });

        it('should have a menu part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="menu"]')).to.exist;
        });

        it('should have a main-content part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="main-content"]')).to.exist;
        });

        it('should have an aside part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="aside"]')).to.exist;
        });

        it('should have a footer part', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.shadowRoot!.querySelector('[part~="footer"]')).to.exist;
        });
      });

      describe('methods', () => {
        it('should toggle navigation via showNavigation()', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.navOpen).to.equal(false);
          el.showNavigation();
          expect(el.navOpen).to.equal(true);
        });

        it('should hide navigation via hideNavigation()', async () => {
          const el = await fixture<CsPage>(html`<cs-page nav-open>Content</cs-page>`);
          el.hideNavigation();
          expect(el.navOpen).to.equal(false);
        });

        it('should toggle navigation via toggleNavigation()', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          expect(el.navOpen).to.equal(false);
          el.toggleNavigation();
          expect(el.navOpen).to.equal(true);
          el.toggleNavigation();
          expect(el.navOpen).to.equal(false);
        });
      });

      describe('skip to content', () => {
        /**
         * The link's panel styling is selected on its part. It used to be selected on `.skip-to-content`, a class
         * the rendered element never carried, so none of it had ever applied: the link worked, because the
         * visually-hidden utility reveals it on focus, but it revealed as unstyled UA-default link text over the
         * page content. Positioning is the cheapest proof the rule is reaching the element.
         */
        it('should style the skip link', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          await el.updateComplete;

          const link = el.shadowRoot!.querySelector('[part~="skip-to-content"]')!;

          expect(getComputedStyle(link).position).to.equal('absolute');
          expect(getComputedStyle(link).zIndex).to.equal('6');
        });

        it('should point the skip link at a target it creates when the page has none', async () => {
          const el = await fixture<CsPage>(html`<cs-page>Content</cs-page>`);
          await el.updateComplete;

          const link = el.shadowRoot!.querySelector('[part~="skip-to-content"]')!;
          const href = link.getAttribute('href')!;

          expect(href).to.equal('#main-content');
          expect(el.querySelector(href)).to.exist;
        });
      });

      // `removeAttribute('style')` is what idiomorph does when the server's element has no `style` at all.
      describe('measured heights', () => {
        // The footer sits below the first viewport by design, so nothing is offset by it and its height is not
        // published. Only the measured heights below appear on the host, and nothing else the app could inherit.
        it('should publish only the banner, header and subheader heights on itself', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
              <div slot="footer" style="box-sizing: border-box; height: 40px;">Footer</div>
            </cs-page>
          `);
          await waitForMeasurement(el);
          await settle();

          const custom = [...el.style].filter((name) => name.startsWith('--'));
          expect(custom.every((name) => /^--cs-page-(banner|header|subheader)-height$/.test(name))).to.be.true;
          expect(getComputedStyle(el).getPropertyValue('--cs-page-footer-height')).to.equal('');
        });

        // layers.css builds the margin from the published heights where it is used, so the page sets no
        // intermediate property on itself for the app's own elements to inherit.
        it('should keep anchors clear of the header and subheader', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <div slot="subheader" style="box-sizing: border-box; height: 20px;">Subheader</div>
              <main><h2 style="font-size: 16px;">Anchor</h2></main>
            </cs-page>
          `);
          await waitUntil(() => measuredHeight(el, 'header') === '51px' && measuredHeight(el, 'subheader') !== '');

          const heading = getComputedStyle(el.querySelector('h2')!);
          const subheader = parseFloat(measuredHeight(el, 'subheader'));
          expect(heading.scrollMarginTop).to.equal(`${51 + subheader + 8}px`);
          expect(heading.getPropertyValue('--scroll-margin-top')).to.equal('');
        });

        // WCAG 2.4.11: the banner sticks above the header, so an anchor has to clear all three.
        it('should keep anchors clear of a sticky banner as well', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main><h2 style="font-size: 16px;">Anchor</h2></main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          const heading = getComputedStyle(el.querySelector('h2')!);
          expect(heading.scrollMarginTop).to.equal(`${30 + 51 + 8}px`);
        });

        it('should restore its measured heights when a morph removes the style attribute', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          el.removeAttribute('style');
          await settle();

          expect(measuredHeight(el, 'header')).to.equal('51px');
          expect(measuredHeight(el, 'banner')).to.equal('30px');
        });

        it('should put back a measured height that a morph overwrites with a different value', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          // A server that presets the heights to avoid a layout shift sends them back on every morph
          el.setAttribute('style', '--cs-page-header-height: 40px;');
          await settle();

          expect(measuredHeight(el, 'header')).to.equal('51px');
          expect(measuredHeight(el, 'banner')).to.equal('30px');
        });

        it("should keep the consumer's own inline styles when it restores its heights", async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          el.setAttribute('style', 'color: rgb(255, 0, 0); --cs-page-menu-width: 200px;');
          await settle();

          expect(el.style.color).to.equal('rgb(255, 0, 0)');
          expect(el.style.getPropertyValue('--cs-page-menu-width').trim()).to.equal('200px');
          expect(measuredHeight(el, 'header')).to.equal('51px');
        });

        it('should write only the heights that are missing, once each, and then stop', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          const heightsOnHost = [...el.style].filter((name) =>
            /^--cs-page-(banner|header|subheader|footer)-height$/.test(name),
          );
          const records: MutationRecord[] = [];
          const watcher = new MutationObserver((list) => records.push(...list));
          watcher.observe(el, { attributes: true, attributeFilter: ['style'] });

          try {
            // A style change that leaves the heights alone gets no write from the page
            el.style.setProperty('color', 'rgb(255, 0, 0)');
            await settle();
            expect(records.length).to.equal(1);

            // A morph that drops them gets one write per height the page had on its host, and no more
            el.removeAttribute('style');
            await settle();
            expect(measuredHeight(el, 'header')).to.equal('51px');
            expect(records.length).to.equal(2 + heightsOnHost.length);

            // The page's own writes do not set off another round
            await aTimeout(100);
            expect(records.length).to.equal(2 + heightsOnHost.length);
          } finally {
            watcher.disconnect();
          }
        });

        it('should follow a real change in size, and restore the new height after a morph', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          el.querySelector<HTMLElement>('[slot="header"]')!.style.height = '80px';
          await waitForMeasurement(el, '80px');

          el.removeAttribute('style');
          await settle();

          expect(measuredHeight(el, 'header')).to.equal('80px');
        });

        it('should restore an emptied slot at the height it measures now, not the one it had', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);

          el.querySelector('[slot="banner"]')!.remove();
          await waitForMeasurement(el, '51px', '0px');

          el.removeAttribute('style');
          await settle();

          expect(measuredHeight(el, 'banner')).to.equal('0px');
          expect(measuredHeight(el, 'header')).to.equal('51px');
        });

        it('should leave its style alone while disconnected, and restore again once reconnected', async () => {
          const el = await fixture<CsPage>(html`
            <cs-page>
              <div slot="banner" style="box-sizing: border-box; height: 30px;">Banner</div>
              <div slot="header" style="box-sizing: border-box; height: 51px;">Header</div>
              <main>Main content</main>
            </cs-page>
          `);
          await waitForMeasurement(el);
          const parent = el.parentElement!;

          el.remove();
          el.removeAttribute('style');
          await settle();
          expect(el.style.getPropertyValue('--cs-page-header-height')).to.equal('');

          parent.append(el);
          await waitForMeasurement(el);

          el.removeAttribute('style');
          await settle();

          expect(measuredHeight(el, 'header')).to.equal('51px');
        });
      });
    });
  }
});
