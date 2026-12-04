import { expect, fixture } from '@open-wc/testing';
import { loadStylesheet } from './test/load-stylesheet.js';

// Every theme in `src/styles/themes/`.
const THEMES = ['default', 'cru', 'fl'];
const themeHref = (theme: string) => `/dist/bundled/styles/themes/${theme}.css`;

type Colours = Record<string, string>;

function* styleRules(rules: CSSRuleList): Generator<CSSStyleRule> {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSImportRule) {
      if (rule.styleSheet) {
        yield* styleRules(rule.styleSheet.cssRules);
      }
    } else if (rule instanceof CSSStyleRule) {
      yield rule;
    } else if (rule instanceof CSSGroupingRule) {
      yield* styleRules(rule.cssRules);
    }
  }
}

/** Every property a loaded theme's light or dark colour block declares. Those blocks are the ones setting `color-scheme`. */
function colourProperties(links: HTMLLinkElement[]) {
  const properties = new Set<string>();
  for (const link of links) {
    if (!link.sheet) {
      throw new Error(`${link.href} loaded without a stylesheet`);
    }
    for (const rule of styleRules(link.sheet.cssRules)) {
      if (rule.style.getPropertyValue('color-scheme')) {
        for (const property of Array.from(rule.style)) {
          properties.add(property);
        }
      }
    }
  }
  return [...properties];
}

/** The properties whose values differ between two resolved sets. */
function differences(a: Colours, b: Colours) {
  return Object.keys(a).filter((property) => a[property] !== b[property]);
}

// Plain HTML with no component to server-render, so these run client-only, outside the fixtures loop.
describe('theme colours with two themes loaded (client-only)', () => {
  // The runner's page loads `default.css` for every test file. Set it aside so each block below picks the order.
  const runnerTheme = document.querySelector<HTMLLinkElement>(
    'link[href$="/themes/default.css"]:not([data-test-stylesheet])',
  );
  let properties: string[] = [];

  /** Renders one element per class list, each inside the last, and resolves the innermost one's colour values. */
  async function resolve(...levels: string[]): Promise<Colours> {
    const markup = levels.reduceRight((inner, classes) => `<div class="${classes}">${inner}</div>`, '');
    let innermost: Element = await fixture<HTMLElement>(markup);
    while (innermost.firstElementChild) {
      innermost = innermost.firstElementChild;
    }
    const style = getComputedStyle(innermost);
    return Object.fromEntries(properties.map((property) => [property, style.getPropertyValue(property).trim()]));
  }

  async function loadInOrder(themes: string[]) {
    document.querySelectorAll('link[data-test-stylesheet*="/themes/"]').forEach((link) => link.remove());
    const links: HTMLLinkElement[] = [];
    for (const theme of themes) {
      links.push(await loadStylesheet(themeHref(theme)));
    }
    properties = colourProperties(links);
  }

  before(() => {
    if (!runnerTheme) {
      throw new Error(
        'Expected the runner page to load themes/default.css (testRunnerHtml in web-test-runner.config.js)',
      );
    }
    runnerTheme.disabled = true;
  });

  after(() => {
    document.querySelectorAll('link[data-test-stylesheet*="/themes/"]').forEach((link) => link.remove());
    if (runnerTheme) {
      runnerTheme.disabled = false;
    }
  });

  for (const first of THEMES) {
    for (const last of THEMES.filter((theme) => theme !== first)) {
      describe(`${first} loaded before ${last}`, () => {
        before(async () => {
          await loadInOrder([first, last]);
        });

        it('fixture check: the colour blocks should be found', () => {
          expect(properties).to.include.members(['color-scheme', 'color', '--cs-color-surface-default']);
        });

        it('should give a bare .cs-dark and .cs-light the theme loaded last', async () => {
          expect(differences(await resolve('cs-dark'), await resolve('cs-dark', `cs-theme-${last}`))).to.be.empty;
          expect(differences(await resolve('cs-light'), await resolve('cs-light', `cs-theme-${last}`))).to.be.empty;
        });

        it('should give a light section inside a dark page the theme loaded last', async () => {
          const lightInDark = await resolve('cs-dark', 'cs-light');

          expect(differences(lightInDark, await resolve('cs-light'))).to.be.empty;
          expect(differences(lightInDark, await resolve('cs-dark'))).not.to.be.empty;
        });

        for (const brand of [first, last]) {
          const other = brand === first ? last : first;

          describe(`.cs-theme-${brand}`, () => {
            // A brand inside a scheme section resolves through the brand's own rule and nothing else, so it is the
            // reference every other nesting is held to.
            let dark: Colours;
            let light: Colours;

            before(async () => {
              dark = await resolve('cs-dark', `cs-theme-${brand}`);
              light = await resolve('cs-light', `cs-theme-${brand}`);
            });

            it(`fixture check: .cs-dark .cs-theme-${brand} should resolve differently from .cs-theme-${other}`, async () => {
              expect(differences(dark, await resolve('cs-dark', `cs-theme-${other}`))).not.to.be.empty;
              expect(differences(light, await resolve('cs-light', `cs-theme-${other}`))).not.to.be.empty;
            });

            // Only the theme loaded last can be named through a bare scheme class; the fixture check covers the other.
            if (brand === last) {
              it(`should still give .cs-dark .cs-theme-${brand} the colours a bare .cs-dark gets`, async () => {
                expect(differences(dark, await resolve('cs-dark'))).to.be.empty;
              });
            }

            it(`should give .cs-theme-${brand} .cs-dark the brand's dark colours`, async () => {
              expect(differences(await resolve(`cs-theme-${brand}`, 'cs-dark'), dark)).to.be.empty;
            });

            it(`should give .cs-theme-${brand} .cs-light the brand's light colours`, async () => {
              expect(differences(await resolve(`cs-theme-${brand}`, 'cs-light'), light)).to.be.empty;
            });

            it('should give a scheme class on the brand element itself the brand colours', async () => {
              expect(differences(await resolve(`cs-theme-${brand} cs-dark`), dark)).to.be.empty;
              expect(differences(await resolve(`cs-theme-${brand} cs-light`), light)).to.be.empty;
            });

            it('should give a light section inside a dark section inside the brand the brand light colours', async () => {
              expect(differences(await resolve(`cs-theme-${brand}`, 'cs-dark', 'cs-light'), light)).to.be.empty;
            });

            it(`should keep its own colours on a scheme section inside .cs-theme-${other}`, async () => {
              expect(differences(await resolve(`cs-theme-${other}`, `cs-theme-${brand} cs-dark`), dark)).to.be.empty;
              expect(differences(await resolve(`cs-theme-${other}`, 'cs-light', `cs-theme-${brand} cs-light`), light))
                .to.be.empty;
            });

            // HTML splits a class list on any whitespace, so the brand class can follow a tab or a line break.
            for (const [name, gap] of [
              ['a tab', '\t'],
              ['a line feed', '\n'],
              ['a form feed', '\f'],
            ]) {
              it(`should keep its own colours inside .cs-theme-${other} when ${name} comes before its brand class`, async () => {
                expect(differences(await resolve(`cs-theme-${other}`, `cs-dark${gap}cs-theme-${brand}`), dark)).to.be
                  .empty;
                expect(
                  differences(await resolve(`cs-theme-${other}`, 'cs-light', `cs-light${gap}cs-theme-${brand}`), light),
                ).to.be.empty;
              });
            }
          });
        }
      });
    }
  }

  describe('a consumer override on .cs-dark inside a brand section', () => {
    const OVERRIDE = 'rgb(1, 2, 3)';
    let style: HTMLStyleElement;

    before(async () => {
      // The brand loaded first is the one whose section the rule under test claims.
      await loadInOrder(['default', 'cru']);
    });

    afterEach(() => {
      style.remove();
    });

    for (const [where, css] of [
      ['unlayered', `.cs-dark { --cs-color-surface-default: ${OVERRIDE}; }`],
      [
        'in the cs-theme-overrides layer',
        `@layer cs-theme-overrides { .cs-dark { --cs-color-surface-default: ${OVERRIDE}; } }`,
      ],
    ]) {
      it(`should still win when written ${where}`, async () => {
        style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);
        const colours = await resolve('cs-theme-default', 'cs-dark');

        expect(colours['--cs-color-surface-default']).to.equal(OVERRIDE);
      });
    }
  });
});
