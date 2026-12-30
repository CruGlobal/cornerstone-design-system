# Accessibility — Focus Areas

Cornerstone Components targets WCAG 2.2 AA. `packages/docs/src/content/docs/resources/accessibility.md`
states the target, the floor every component is held to, how each claim is verified, and the known gaps; keep
that page true rather than restating it. This is the area most likely to block a component pull request.
Be a gate on the defect, not on the person: every blocking finding arrives with what would make it pass.

**Applies when the diff touches** `packages/components/src/components/**`,
`packages/components/src/styles/**`, `packages/components/src/internal/**`, `packages/tokens/tokens/sys/**`,
`packages/tokens/tokens/cmp/**`, `packages/docs/src/content/docs/resources/accessibility.md`,
`packages/docs/public/assets/examples/inspiration/screens/**`, `packages/docs/scripts/check-a11y*.js`,
`packages/docs/scripts/fixtures/check-a11y/**`, or any line carrying `aria-`, `role=`, `tabindex`, `tabIndex`,
`:focus`, `focus-visible`, `delegatesFocus`, `prefers-reduced-motion`, `live-announcer`, `announce(`,
`to.be.accessible`, `ignoredRules`, `ssr-client-hydrated`, `outline`, `disabled`, `contrast` or a colour value.

---

**The floor every component is held to** (from the accessibility page; verify it, do not restate it)

Keyboard reachable and operable with no trap (2.1.1, 2.1.2); correct name, role and value (4.1.2); a
visible focus indicator on every focusable element the component owns (2.4.7); no state by colour alone
(1.4.1); 3:1 for non-text elements identifying the component or a state (1.4.11) and 4.5:1 for text
(1.4.3); `prefers-reduced-motion` respected; no change of context on focus or input the user did not ask
for (3.2.1, 3.2.2).

**Native before ARIA**

`<button>`, `<a href>`, `<input>`, `<dialog>` and `<details>` before a `role`. Look for: a `div` with
`role="button"` and `tabindex`; a `role` added to repair a semantic a native element would have given; an
`aria-*` that restates what the element already exposes.

**Shadow DOM changes three things; check each**

- An `aria-labelledby`, `aria-controls` or `aria-describedby` IDREF resolves only inside its own shadow
  root. Look for a reference across the boundary, which silently resolves to nothing. Element reflection
  (`ariaDescribedByElements` and its siblings) can point from a shadow root out to its host's tree in every
  supported browser; Cornerstone uses it only through the ARIA contract below.
- `label` and `hint` are slots with the attribute as fallback. The accessible name comes from the rendered
  element (`aria-labelledby="label"`), never from `this.label`; a slotted label leaves the property empty.
- `delegatesFocus` is for a host that is a single control (`cs-button`, `cs-input`). On a composite with
  roving focus it collapses the focus model; `cs-radio-group` and `cs-color-picker` are the recorded
  exceptions under review, not precedents.

**ARIA on a `cs-*` element**

ARIA on a `cs-*` host follows [#230](https://github.com/CruGlobal/cornerstone-design-system/issues/230), which has
the reasoning, the forwarding shapes it rejected and the accessibility ruling. Host ARIA is never copied inward.

Which of the two a component is shows in its code: a `role` set on the host itself, or a control element, such as
`<button>`, `<input>` or an element with a `role`, rendered in its shadow root. A `role` on the host decides it, even
when the shadow root also renders elements with roles of their own.

- **A host that owns its role**, such as `cs-tab`, `cs-radio` or a `cs-icon` with `label`: ARIA on the host lands
  on the role, as on any element.
- **A host that wraps the element owning its role**, such as `cs-button`, `cs-input` or `cs-checkbox`: that element
  gets its ARIA from the component, never from ARIA on the host. ARIA on such a host stays on a generic wrapper and
  reaches no control.
  - Names come from content: the default slot, a slotted `cs-icon` or `cs-avatar` `label`, or visually hidden
    text after the visible text. A form field takes `label`, with `cs-visually-hidden-label` only where something
    visible already labels it. `cs-button` has no `label` property, and a tooltip never names.
  - A state an app sets is a property named after the ARIA state without `aria-`, taking the ARIA token as given:
    `current`, not `isCurrent` or `active`. Each one is added when a consumer needs it, not ahead of time.
  - Library components wire each other through the internal ARIA contract (`AriaContract` in
    `packages/components/src/internal/aria-contract.ts`): `addAriaRelation`, `removeAriaRelation` and
    `setAriaState`. The control keeps the values and, after every update, makes its role element match them,
    writing only what differs. Relationships use element reflection, with the control's own references first. No
    library component writes ARIA on another's wrapper host or reaches into another's shadow root to set it. A plain
    element, such as a native `<button>` trigger, takes the attribute on itself.
  - A wrapper that has not taken the contract gets nothing from another component, never host ARIA instead. That
    is a known gap until it takes the contract, and the accessibility page's known-gaps table names each one.
  - A wrapper host warns about ARIA left on it. A new wrapper takes `@warnsOnHostAria()` from
    `packages/components/src/internal/host-aria-warning.ts`, and joins the list in its test.
    `cs-split-panel` and `cs-comparison` stay out: the host is a layout container, so ARIA on it would describe
    the container and not the handle inside. So does a component whose button is only a small part of it, such
    as `cs-tag`.
- **`cs-tooltip` describes its anchor and never names it.** Its text describes the anchor while the tooltip is
  closed as well as open, and a closed tooltip is out of the tree. A library component whose own tooltip only
  repeats text its anchor already exposes, such as `cs-copy-button`'s label or `cs-slider`'s value, does not wire
  that tooltip as a description.
- **Tests read the accessibility tree, not axe alone**, since axe passes ARIA left on a host. Read the role element
  with `axNode` (`packages/components/src/internal/test/ax-node.ts`) in both render modes on all three engines.
  WebKit's snapshot does not report the ARIA description (its `description` field can hold part of the name
  instead) or `expanded`, so there the test checks the DOM wiring, such as `ariaDescribedByElements` or the
  attribute, and says so.

Look for: an `aria-*` attribute set on another component's host; a `shadowRoot` query that sets ARIA inside another
component; a tooltip, `aria-label` or `aria-labelledby` used to name a wrapped control; a state property named
something other than its ARIA state; a name or description asserted with axe alone, or read from WebKit's
`description` field.

**Focus**

Order follows the flattened DOM; no focusable element is repositioned with `order`, `row-reverse` or grid
placement. Anything that closes or removes itself names its focus-restoration target. A disabled item in a
keyboard-navigable set is skipped, never focused. Look for: `outline: none` without a replacement indicator;
a focus ring drawn with `box-shadow` alone (`outline` and `border` are the forced-colors groundwork); a new
overlay that does not register with `dismissible-stack`, so Escape closes every open overlay at once.

**Contrast is a resolved pair on a named surface**

A ratio is a property of two resolved values on one surface, never of a token, and the same name resolves
differently per theme (`cru`, `fl` and the opt-in `default`) and per scheme (`.cs-light`, `.cs-dark`). Composite
alpha before computing. Text in a disabled control is excused by 1.4.3, and disabled must still not rest on
colour alone. For a fix, prefer a narrow new token over retargeting a widely aliased one, and scope it to
the criterion that motivated it: a value that clears the 3:1 non-text floor does not clear 4.5:1 for text.
Look for: a PR body that states one ratio for a token; a change to a `_sys` colour or a theme file with no
ratios per mode; a status, outline or indicator token whose value resolves to the same `_ref` as the
surface it sits on.

A ratio or colour printed on a docs page, the accessibility page's known-gaps table included, is declared in
that page's `contrast` front matter and recomputed by `check:contrast` (`docs-and-skills.md`), so a theme
change that moves one fails the docs gate. A ratio stated only in a PR body is checked by nothing.

**State, motion, announcements**

Every colour-signalled state (selected, invalid, active tab, checked) also has a non-colour signal.
Animated show and hide finishes at once under `prefers-reduced-motion`. Each component does this itself: its
styles set `animation-duration: 0ms` or `animation: none` in that media query (`cs-popup` does so for whatever
animates with its classes), or its code checks `prefersReducedMotion()` from `src/internal/animate.ts`.
Changes the user did not cause are announced through `live-announcer` at a moment that is useful. Never
change a control's label and its state signal in the same moment.
A reduced-motion path that runs on a class is asserted with `expectNoMotion` from
`src/internal/test/expect-animation-duration.ts`, as the dialog, drawer, dropdown and popup tests do. One that
runs from code is asserted on the duration passed to `animate()`, as the details, accordion item and tree item
tests do.

**What the tests prove, and what they do not**

- Every component asserts `to.be.accessible()` on three engines, apart from the utilities that render nothing
  interactive. `npm run test:suite` holds that list, by decision, and fails on a component missing from both. Not
  every one runs it in both render modes yet (UIUX-119).
- **A test that returns early under the SSR fixture passes while asserting nothing** (UIUX-119 tracks the
  ones still in the suite). Flag any new one; it is the exact gap this document exists to catch.
- axe covers the rendered DOM only: a popup, dialog or menu must be opened before the assertion. A green
  suite is a floor, not a conformance statement; say which half a finding rests on (established from code
  and computation, or needing a human at real assistive technology), and never word a finding so it reads
  as a screen-reader or disabled-user test having been run.
- Inspiration Screens are checked by `check:a11y` in `packages/docs`, after the build: axe on each State file
  as a whole document, in Chromium, light and dark, against WCAG 2.2 A and AA plus `landmark-one-main`,
  `page-has-heading-one` and `region`. A Screen fails on a violation, a missing or blocked request for its
  own assets, or a page error, so it needs `lang`, a `<title>`, a `<main>` and an `<h1>`. axe's `incomplete`
  results print as "needs review" and never fail; `cs-button` text contrast is one (UIUX-252), so a green
  run is not a contrast pass there.
- The one exemption is `findComposedSkipLinks`, which sets aside `cs-page`'s shadow-root skip link under
  `region` and comes out with its known-gaps row (#304). Look for: a rule turned off, an exemption matched by
  selector, or a Screen the check runs in one scheme only: one with `cs-light` or `cs-dark` on `<html>` or
  `<body>`, or on a wrapper around all of its text. `test:a11y` proves each failure against
  `scripts/fixtures/check-a11y/`; a new failure mode adds a fixture there.

**Target size**

24×24 CSS px (2.5.8) is met only at `l` and `xl` for `cs-checkbox`, `cs-radio` and `cs-switch`; stacked
usage passes through the spacing exception. A new control below 24px at `m` adds to a known gap and says
so.

---

### Accessibility Checklist

- Name, role and value correct, and the name comes from the rendered label: Yes/No/N/A
- A wrapped control's ARIA comes from content, a state property or the ARIA contract, never the host, and a test
  reads it from the tree: Yes/No/N/A
- Keyboard path complete, focus visible, no trap, restoration target named: Yes/No/N/A
- Every state has a non-colour signal: Yes/No/N/A
- Contrast stated as resolved pairs per brand × scheme, alpha composited: Yes/No/N/A
- Reduced motion respected; announcements timed usefully: Yes/No/N/A
- axe assertion present per fixture type and per variant, with no SSR early return: Yes/No/N/A
- A changed Inspiration Screen passes `check:a11y` in light and dark with no new exemption: Yes/No/N/A
- The accessibility page's floor and known-gaps table still true after this change: Yes/No/N/A

---

## Mined from merged PR history

Rules derived from 96 merged PRs: #49–#169 (October 2026) and #228–#329 (November 2026). Each carries
the PRs it came from.

- **State-bearing tokens ship with their ratios.** A `_cmp` or `_sys` token named `indicator`, `border*`,
  `outline*` or `*-outline` that marks active, selected, checked or disabled ships with its computed
  contrast against its own surface in each of the four `sys/*.json` modes, in the PR description, with 3:1
  as the floor (1.4.11). A border claimed decorative says so in the token's `$description`, so the exemption
  travels with the token and lapses visibly when a selected state is added. The tabs active indicator
  shipped at 1.46:1 behind "0 errors, 0 warnings"; a designer caught it in review.
  <!-- evidence: PR #50, #53, #54 -->

- **Coverage claims move with the tests.** A diff that changes axe coverage (adds or removes an SSR early
  return, gates axe to client-only, changes a fixture loop) or finds a component that animates without a
  reduced-motion branch updates, in the same PR, `resources/accessibility.md` (Known gaps and "How it is
  verified"), this file, `testing.md` and `plugins/cornerstone-dev/agents/esther.md`, with a ticket per gap.
  A keyboard or focus claim names the test that proves it in each engine.
  <!-- evidence: PR #234, #235, #262, #275, #276, #304 -->
- **Contrast evidence covers every theme and scheme, text and non-text.** A new colour role on a component,
  a new brand, or a directive mapped to a `cs-callout` variant ships measured ratios for Cru and FamilyLife
  (and Default where it applies) in light and dark: 4.5:1 for text, 3:1 for icons, focus rings, loud fills
  and edges against `surface-default` and `surface-raised`. Dark is switched with the `cs-dark` class, since
  emulating `prefers-color-scheme` alone re-runs the light page. A passing axe test is not this evidence:
  the suite runs axe on the default light theme only. #239 reported text pairs only and missed a 2.94:1
  focus ring.
  <!-- evidence: PR #239, #253, #257, #260, #262, #274, #275, #279 -->
- **Reduced motion is asserted, and the guard has to match.** Every new reader of `--cs-show-duration`,
  `--cs-hide-duration` or a bespoke animation has a `prefers-reduced-motion` path and an `expectNoMotion`
  test. A selector like `::part(popup).show` is invalid (no class after `::part()`), so the guard is dropped
  and never applies.
  <!-- evidence: PR #235, #262 -->
- **A name has to reach the inner control.** A `cs-*` control named only by `cs-tooltip`, or by ARIA set on
  the host (`aria-current`), has no accessible name: neither reaches the inner control (#230). #260 found 12
  tooltip-only buttons. When slot content changes what is visible, pin the resulting name with
  `a11ySnapshot` in both fixture types, not with axe alone.
  <!-- evidence: PR #260, #261 -->
