# CLAUDE.md

Cornerstone's Lit web component library, `@cruglobal/cornerstone-components`. It is a hard fork of Web Awesome, taken
over on purpose rather than kept in step with upstream. The repo root's `CLAUDE.md` applies here too. Paths below are
from `packages/components`.

## Commands

```bash
npm run create                              # scaffold a component: class, styles, tests and docs page
npx --no -- web-test-runner --group button  # run one component's tests once (the name without `cs-`)
npm run verify                              # the full gate; it builds first, then checks, then tests
```

`npm run test:component` only watches, and fails without an interactive terminal. Keep `--no`: without it, a checkout
that skipped `npm ci` downloads an unrelated package of that name.

## What the code does not say

- **The Cru and FamilyLife stylesheets are generated.** `tools/palette.mjs` writes the `cru` and `fl` files in
  `src/styles/themes/`, `src/styles/color/palettes/` and `src/styles/color/variants/` from `tools/brands/*.json`. CI
  fails on a hand edit. Change the brand file or the generator, then run `node tools/palette.mjs cru` and the same for
  `fl`. Sizes, spacing and shadows are copied from `src/styles/themes/default.css`, which is written by hand, so a change
  there means running both.
- **`size` sets one font size, and everything inside a component scales from it in `em`.** Corners and border widths use
  `rem`, so they hold still. A `px` size, or a size token for one component, breaks that.
- **An odd-looking number is often on purpose.** Two components can depend on matching values without naming each other:
  a tag's height and the padding of a select that holds tags have to add up. Find everything that reads a value before
  changing it.
- **Icons are Material Symbols**, whose names use underscores and never hyphens. A Font Awesome name shows nothing.

## Conventions

The [contributing guide](../docs/src/content/docs/resources/contributing.md) is the full list. These are the ones most
often missed, and lint or `npm run verify` checks nearly all of them:

- Extend `CornerstoneElement`, or `CornerstoneFormAssociatedElement` for a form control, never `LitElement`. Put styles on
  `static css`, not `static styles`, or the host styles are lost.
- Name an event handler `handle<Subject>` (`handleClearClick`), and its parameter `event`.
- Give each custom event its own class in `src/events/` and fire it with `this.dispatchEvent(new Cs<Name>Event(...))`.
  There is no `emit()` helper.
- Give a property of more than one word an explicit kebab-case `attribute:`, because Lit only lowercases the name.
- Name a component custom property `--cs-<component>-<property>`, and put its default in the fallback,
  `var(--cs-card-spacing, var(--cs-space-l))`, never on `:host`. See the repo root's `docs/standards/api-surface.md`.

## JSDoc

A component's JSDoc is its public documentation. The tags build the docs page's API reference, the React wrapper, the
editor types and the agent skill, so never write any of those by hand, and fix a wrong one in the JSDoc. The checks fail
on a missing tag, but not on a wrong or unclear description.

## Testing

- **Build before you test.** The runner loads components from `dist/`, so after a component edit it tests the last build
  and says nothing. A change to only the test file needs no build.
- **Stop `npm start` before a build or a full test run.** Both write `dist/`, and the tests time out.
- **Many failures at once usually mean a busy machine, not a bug.** Run `WTR_CONCURRENCY=1 npm test`, which is slower but
  steady. Only what still fails is real. `--concurrency` does nothing.
- **Loop over `fixtures`** from `src/internal/test/fixture.js`, so each test runs both in the browser and after a server
  render. When one has to be left out, say why on the line above, as `// SSR: <what differs>` or
  `// Skipped: <reason and ticket>`.
- **Form controls run `runFormControlBaseTests()` with a `formValue`**, or reset goes untested. Use `property: 'checked'`
  for on/off controls, `dirtyValue` for the rest, and `init` when the value has to match a child, as in `cs-select`. Leave
  `formValue` out only for a control that holds no value, such as `cs-button`.

## Build output

- `dist/unbundled/` keeps dependencies as imports. It is what the package's `exports` point at.
- `dist/bundled/` has them built in, for a browser with no bundler. People reach it through the `bundled/` path.

`dist` is never part of an import path. The build also writes the agent skills, from the docs pages and the JSDoc, and
copies them to `.claude/skills/`, which is not committed.
