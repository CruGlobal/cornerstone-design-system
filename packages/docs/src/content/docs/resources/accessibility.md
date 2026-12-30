---
title: Accessibility
description: What Cornerstone Components targets, how each claim is checked, and which gaps are known.
contrast: |
  # Every ratio and colour the Known gaps table prints, checked against the shipped themes by
  # scripts/check-contrast.js, which says what each column means. A [label] names the table row whose first cell
  # it is. Each line that prints a value backs one printed copy of it in that row, so pairs that share one copy
  # share one line. Change a number here and in the prose together.
  #
  # theme | scheme | foreground                      | background                  | printed  | precision
  [Single-tone focus indicator]
  cru     | light  | --cs-color-focus                | --cs-color-surface-default  | 1.47:1   | 2dp
  cru     | light  | --cs-color-focus                | --cs-color-surface-lowered  | 1.28:1   | 2dp
  default | light  | --cs-color-focus                | --cs-color-surface-default  | 2.9951:1 | 4dp
  default | light  | --cs-color-focus                | --cs-color-surface-lowered  | 2.67:1   | 2dp
  fl      | dark   | --cs-color-focus                | --cs-color-surface-default  | 2.94:1   | 2dp
  fl      | dark   | --cs-color-focus                | --cs-color-surface-raised   | 2.36:1   | 2dp
  fl      | light  | --cs-color-focus                | --cs-color-surface-default  | 6.37:1   | 2dp
  cru     | dark   | --cs-color-focus                | --cs-color-surface-default  | 12.73:1  | 2dp
  default | dark   | --cs-color-focus                | --cs-color-surface-default  | 6.25:1   | 2dp
  cru, fl | both   | --cs-color-focus                | --cs-color-brand-fill-loud  | 1.00:1   | 2dp
  default | both   | --cs-color-focus                | --cs-color-brand-fill-loud  | 1.53:1   | 2dp
  default | light  | --cs-color-focus in .cs-invalid | --cs-color-surface-default  | 3.0140:1 | 4dp
  default | light  | --cs-color-focus in .cs-valid   | --cs-color-surface-default  | 3.0012:1 | 4dp
  default | light  | --cs-color-focus in .cs-invalid | --cs-color-surface-lowered  | 2.69:1   | 2dp
  default | light  | --cs-color-focus in .cs-valid   | --cs-color-surface-lowered  | 2.68:1   | 2dp
  default | dark   | --cs-color-focus in .cs-{invalid,valid} | --cs-color-surface-default | 2.66:1 | 2dp
  default | dark   | --cs-color-focus in .cs-{invalid,valid} | --cs-color-surface-raised  | 2.39:1 | 2dp
  default | dark   | --cs-color-focus in .cs-{invalid,valid} | --cs-color-surface-lowered | 2.81:1 | 2dp
  cru     | light  | --cs-color-focus                | -                           | #ffd000  |
  default | light  | --cs-color-focus                | -                           | #3e96ff  |
  fl      | both   | --cs-color-focus                | -                           | #006c5b  |
  #
  # Passes the prose states without printing a number.
  cru, default | dark | --cs-color-focus                | --cs-color-surface-{raised,lowered}         | at least 3:1 |
  cru, fl      | both | --cs-color-focus in .cs-invalid | --cs-color-surface-{default,raised,lowered} | at least 3:1 |
  cru, fl      | both | --cs-color-focus in .cs-valid   | --cs-color-surface-{default,raised,lowered} | at least 3:1 |
  fl           | light | --cs-color-focus               | --cs-color-surface-{raised,lowered}         | at least 3:1 |
  fl           | dark  | --cs-color-focus               | --cs-color-surface-lowered                  | at least 3:1 |
  #
  # Controls that draw the shared --cs-focus-ring keep the theme's ring when marked. The ring is computed on the
  # themed root, so a class lower down cannot re-point its colour. The 1.47:1 line backs the cs-checkbox sentence;
  # the colour lines back "keeps the theme's ring" and print nothing.
  cru     | light  | --cs-focus-ring in .cs-invalid  | --cs-color-surface-default  | 1.47:1   | 2dp
  default | both   | --cs-focus-ring in .cs-invalid  | -                           | is #3e96ff |
  default | both   | --cs-focus-ring in .cs-valid    | -                           | is #3e96ff |
  cru     | both   | --cs-focus-ring in .cs-invalid  | -                           | is #ffd000 |
  cru     | both   | --cs-focus-ring in .cs-valid    | -                           | is #ffd000 |
  fl      | both   | --cs-focus-ring in .cs-invalid  | -                           | is #006c5b |
  fl      | both   | --cs-focus-ring in .cs-valid    | -                           | is #006c5b |

  [A state shown by fill alone vanishes in forced colors]
  all     | both   | --cs-color-{neutral,brand,success,warning,danger,information,highlight}-fill-normal | --cs-color-surface-default | 1.25:1 to 1.47:1 | 2dp

  [State and status marks below 3:1]
  # A checked cs-radio paints its dot and border in --cs-form-control-activated-color, on the control's background
  # and on the page around it.
  cru     | light  | --cs-form-control-activated-color | --cs-{form-control-background-color,color-surface-default} | 1.47:1 | 2dp
  fl      | dark   | --cs-form-control-activated-color | --cs-{form-control-background-color,color-surface-default} | 2.94:1 | 2dp
  # cs-spinner and cs-progress-ring paint var(--cs-indicator-color, var(--cs-color-brand-fill-loud)); nothing sets
  # the first on the page, so the mark is the fallback, on the page.
  cru     | light  | --cs-color-brand-fill-loud        | --cs-color-surface-default | 1.47:1 | 2dp
  fl      | dark   | --cs-color-brand-fill-loud        | --cs-color-surface-default | 2.94:1 | 2dp
  # cs-toast-item's countdown ring paints its variant's fill-loud on the toast's own surface, surface-raised. Only
  # the lowest pair is printed, so it gets the printing line, and the second line says no theme, scheme or variant
  # goes lower.
  cru     | light  | --cs-color-brand-fill-loud        | --cs-color-surface-raised  | 1.47:1 | 2dp
  all     | both   | --cs-color-{brand,highlight,information,success,warning,danger,neutral}-fill-loud | --cs-color-surface-raised | at least 1.47:1 |
  # Which variants fall short, as the prose names them. Together these cover all 42 theme, scheme and variant pairs.
  cru     | light  | --cs-color-{brand,success,warning}-fill-loud                                       | --cs-color-surface-raised | below 3:1    |
  cru     | light  | --cs-color-{neutral,danger,information,highlight}-fill-loud                        | --cs-color-surface-raised | at least 3:1 |
  cru     | dark   | --cs-color-{brand,highlight,information,success,warning,danger,neutral}-fill-loud | --cs-color-surface-raised | at least 3:1 |
  fl      | light  | --cs-color-{success,warning,information,highlight}-fill-loud                       | --cs-color-surface-raised | below 3:1    |
  fl      | light  | --cs-color-{neutral,brand,danger}-fill-loud                                        | --cs-color-surface-raised | at least 3:1 |
  fl      | dark   | --cs-color-{brand,danger}-fill-loud                                                | --cs-color-surface-raised | below 3:1    |
  fl      | dark   | --cs-color-{neutral,success,warning,information,highlight}-fill-loud               | --cs-color-surface-raised | at least 3:1 |
  default | both   | --cs-color-{brand,highlight,information,success,warning,danger,neutral}-fill-loud | --cs-color-surface-raised | at least 3:1 |
---

Cornerstone Components targets **WCAG 2.2 Level AA**. This page states what that means in practice, how each
claim is verified, and what is knowingly not done yet. Accessibility here is a property of how a component is
built, not a pass applied afterwards.

Two things this page does not claim. It does not claim your application is accessible. Accessible building blocks
are necessary but not enough, and page structure, reading order, headings and landmarks belong to the application.
And it does not claim a screen reader was run or that anyone with a disability has tested a component. Verification
has two halves: the code-level checks below, and a person using real assistive technology. Neither is complete. The
automated checks run, but no component has a record of its hand review, and nothing is recorded for the second half.

## The floor every component is held to

- Reachable and operable by keyboard alone, with no trap (2.1.1, 2.1.2)
- Correct name, role and value exposed to the accessibility tree (4.1.2)
- A visible focus indicator on every focusable element the component owns (2.4.7)
- No state signalled by colour alone (1.4.1)
- 3:1 for non-text elements identifying the component or one of its states (1.4.11); 4.5:1 for text (1.4.3)
- Show and hide animations finish at once when the user prefers reduced motion, even if the page sets
  `--cs-show-duration` or `--cs-hide-duration`; the motion that still runs is listed under Known gaps
- No change of context on focus or on input that the user did not ask for (3.2.1, 3.2.2)

A component that cannot meet one of these ships with the gap named below and a reason, rather than with the gap
unmentioned.

## How it is verified

**Automated.** Every component with an interactive surface runs [axe](https://github.com/dequelabs/axe-core) in
its test suite, across Chromium, Firefox and WebKit, in both client-rendered and server-rendered-then-hydrated
modes. 62 of the 73 components carry an axe assertion. The 11 that do not are utilities that render no
interactive surface — `cs-format-bytes`, `cs-format-date`, `cs-format-number`, `cs-relative-time`, `cs-include`,
`cs-markdown`, `cs-animation`, `cs-zoomable-frame`, `cs-intersection-observer`, `cs-mutation-observer` and
`cs-resize-observer` — where an axe run tests nothing. That exemption is a decision, not an omission.

**Inspiration Screens.** After the site builds, every Screen state file in the Inspiration library is opened as
a whole page and run through axe, once in light mode and once in dark. A Screen pinned to one colour scheme is
run in that scheme only. Each run checks WCAG 2.2 A and AA, plus three best-practice rules a whole page should
meet: one main landmark (`landmark-one-main`), a level-one heading (`page-has-heading-one`) and no content outside
a landmark (`region`). A run also fails if a file the Screen asks for is missing or blocked, or if its script
throws, and any failure fails the build. When axe misreads a Screen's skip link because of shadow DOM, as it does
on Screens that use `cs-page`, that link is set aside under `region` and printed instead, once per mode (see
[Known gaps](#known-gaps)). Checked automatically means none of those failures happened. axe catches only part of
WCAG, and nobody has reviewed a Screen by hand or with assistive technology.

**A green suite is a floor, not a conformance statement.** axe catches a minority of WCAG failures. It cannot
tell you a keyboard path is sensible, that a focus indicator is visible against your page, or that an
announcement arrives at a useful moment.

**By hand, per component.** What axe cannot see needs a review by hand against this checklist: the accessibility
tree (roles, names and their sources, states, and every ARIA reference with both endpoints), the tab path in order
including through slotted content, the keyboard bindings for the component's archetype, computed contrast for every
text and non-text state pair with resolved values in every shipped theme, reduced-motion behaviour, and the focus
restoration target for anything that closes or removes itself. No component has a recorded review against it yet
(see [Known gaps](#known-gaps)).

## Construction rules that produce it

**Native elements before ARIA.** `<button>`, `<a href>`, `<input>`, `<dialog>` and `<details>` come before a
`role`. ARIA adds semantics HTML lacks; it does not rebuild controls HTML already has.

**Three native behaviours do not cross a shadow boundary** and are arranged for explicitly: form participation
(`formAssociated` plus `ElementInternals.setFormValue()`), `<label for>` (the component renders the label in the
same shadow root as the input), and radio grouping by `name` (the group owner renders the inputs).

**An ID reference cannot cross a shadow root.** An `aria-labelledby`, `aria-describedby` or `aria-controls` ID
reference resolves only within its own tree, so a composite widget keeps the referring and referenced nodes in one
shadow root. Element reflection, such as the `ariaDescribedByElements` property, can point outward, from inside a
shadow root to an element in the page. Cornerstone uses it only inside its own components, for example to point the
control inside a `cs-button` at its `cs-tooltip`.

**`delegatesFocus` is for components whose host is a single interactive control** — a button, a text field. It
is not for composites, where it collapses a deliberate focus model into "whatever is focusable first" and makes
`:focus` match the host while focus is actually inside.

**Focus order follows the flattened tree.** The shadow root's DOM order *is* the focus order, so it matches the
visual order, and no focusable element is repositioned with `order`, `row-reverse` or grid placement (2.4.3,
1.3.2).

## ARIA on a `cs-*` element

ARIA you put on a `cs-*` element works only when that element owns its role.

**Some hosts own their role**, such as `cs-tab`, `cs-option`, `cs-radio`, `cs-rating`, `cs-tree-item`,
`cs-dropdown-item` and a `cs-icon` with a `label`. ARIA on these works as it does on any element.

**Others wrap their control**, such as `cs-button`, `cs-breadcrumb-item` and every form control except `cs-radio`
and `cs-rating`. The real control sits inside the component's shadow root, and the host around it has no role. ARIA
meant for the control, such as `aria-label`, `aria-describedby` or `aria-current`, stays on that wrapper and never
reaches the control. Cornerstone does not copy it inward, because a copy either leaves the same ARIA on two elements
or goes stale when your app changes the original.

A wrapper logs a console warning when it carries a `role` or one of these: `aria-label`, `aria-labelledby`,
`aria-describedby`, `aria-description`, `aria-current`, `aria-pressed`, `aria-disabled`, `aria-expanded`,
`aria-haspopup` or `aria-controls`. The warning names what to use, or says that nothing does the job yet. Other ARIA,
such as `aria-invalid`, does not warn, but it does not reach the control either. `aria-hidden` and the live-region
attributes are different: they work on the wrapper. Use these instead:

- **A name** comes from the content: visible text, or a `label` on a slotted `cs-icon` or `cs-avatar` when a button
  shows only that. An [avatar](/components/avatar) with no text beside it needs its own `label`, whether it shows a
  photo, initials or an icon. A form control takes its `label`, except `cs-checkbox` and `cs-switch`, which are named
  by their content. `cs-button` has no `label` of its own.
- **A description** comes from `hint` on a form control, or from a [`cs-tooltip`](/components/tooltip). A tooltip
  reaches the control inside `cs-button` and `cs-input`. On the other wrappers its text does not reach assistive
  technology yet (see [Known gaps](#known-gaps)).
- **`aria-current`** has no way in yet. A `current` property on `cs-button` and `cs-breadcrumb-item` is planned
  (UIUX-213).
- **`aria-pressed`** comes from `pressed` on `cs-button`, for a [toggle button](/components/button#toggle-button).
- **`aria-disabled`**: use the `disabled` attribute instead, on a control that has one.
- **A `role`** applies to the wrapper only. Remove it if you meant it for the control, and keep it if you meant it for
  the wrapper, such as `listitem` on an avatar in a list.
- **`aria-controls`** has no way in yet. Open an issue if you need one.
- **`aria-expanded` and `aria-haspopup`** come from [`cs-dropdown`](/components/dropdown). Put the button in its
  `trigger` slot, and the dropdown sets both on the control. For anything but a menu, they have no way in yet.

## Known gaps

| Gap | Detail | Revisit when |
| --- | --- | --- |
| ARIA on a wrapper host is not applied | Where a `cs-*` host wraps the element that owns the role (`cs-button`, `cs-breadcrumb-item`, the form controls), ARIA written on the host stays on a generic wrapper and never reaches the control, so the control is not named, described or marked by it. Cornerstone's own components use an internal path instead, except that `cs-breadcrumb` still writes `aria-current` on its last item's host, where it does not reach the link (UIUX-213). The host warns in the console. Code outside Cornerstone that writes ARIA on a host, such as a third-party tooltip or a form library pointing `aria-describedby` at an error message, gets the warning, not support. | The platform can delegate attributes set on a host (WICG/webcomponents#917), or an app needs something the documented properties and slots cannot do |
| Target size below 24px at three sizes | 2.5.8 asks for 24×24 CSS px. The click target for `cs-checkbox`, `cs-radio` and `cs-switch` is the full label, which is wide enough, but only as tall as the control: 15px at `xs`, 18px at `s`, 20px at `m`, and 24px is met only at `l` and `xl`. Stacked usage passes through 2.5.8's spacing exception — measured centre-to-centre spacing is 32–44px — so a checkbox list conforms while a lone toggle at the default size does not. | The control size ramp is reconciled with the design system's, which pins its smallest control at exactly 24px |
| Single-tone focus indicator | The indicator is one colour, `--cs-color-focus`, drawn 3px wide, and on some surfaces it falls short of the 3:1 that 1.4.11 asks for. In light mode, Cru's `#ffd000` is 1.47:1 on white and 1.28:1 on the lowered surface, and the default theme's `#3e96ff` is 2.9951:1 on white (thresholds do not round up) and 2.67:1 on the lowered surface. In dark mode, FamilyLife's `#006c5b` is 2.94:1 on the default surface and 2.36:1 on the raised one. It passes for FamilyLife in light mode (6.37:1 on white), and for Cru and the default theme in dark mode on the default, raised and lowered surfaces (12.73:1 and 6.25:1 on the default surface). On a `brand-fill-loud` surface the ring is 1.00:1 in Cru and FamilyLife, because it is the same colour as the fill, and 1.53:1 in the default theme, in both modes. Marking a control `.cs-invalid` or `.cs-valid` changes its ring to the danger or success border colour only on these controls: `cs-input`, `cs-textarea`, `cs-select`, `cs-combobox`, `cs-number-input`, `cs-time-input`, `cs-date-input`, `cs-known-date`, `cs-otp-input`, and native text inputs, `<textarea>` and `<select>`. In Cru and FamilyLife that colour passes on the default, raised and lowered surfaces. In the default theme it passes only on white (3.0140:1 and 3.0012:1): it is 2.69:1 and 2.68:1 on the light lowered surface, and in dark mode it is 2.66:1 on the default surface, 2.39:1 on the raised one and 2.81:1 on the lowered one. Every other control keeps the theme's ring when marked, including `cs-checkbox`, `cs-radio`, `cs-switch`, `cs-slider`, `cs-color-picker`, `cs-rating`, `cs-button` and the native checkbox, radio, range, colour input and button, so the pairs above apply to it unchanged: a Cru `cs-checkbox` marked `.cs-invalid` is still 1.47:1 on white in light mode. Two of these failures are recorded. Cru's light-mode ring is a brand trade, written down in `packages/components/tools/palette.mjs`. FamilyLife's dark-mode ring is a known exception in `packages/components/tools/brands/fl.json`, which plans its own fix: a generator change that picks a lighter brand step when the key falls short. The other failing pairs have no such record. No single colour can promise 3:1 against every background, such as an image or a colour from outside Cornerstone. A two-tone indicator that carries its own contrast would fix every pair at once, and it needs a second focus colour that does not exist at any token layer yet. | A two-tone focus indicator ships (UIUX-123) |
| A scoped focus colour reaches only some controls | Each theme builds `--cs-focus-ring` from `--cs-color-focus` on its root and scheme elements, so the colour is fixed there. Setting `--cs-color-focus` lower in the page, as `.cs-invalid`, `.cs-valid` and the subtree example on the [tokens page](/tokens) do, changes the ring only on `cs-input`, `cs-textarea`, `cs-select`, `cs-combobox`, `cs-number-input`, `cs-time-input`, `cs-date-input`, `cs-known-date`, `cs-otp-input`, and native text inputs, `<textarea>` and `<select>`. Components that draw the shared `--cs-focus-ring`, such as `cs-checkbox`, `cs-button` and `cs-tab`, keep the theme's ring. So an app cannot fix a failing focus pair on one surface, such as a `brand-fill-loud` band, by setting `--cs-color-focus` there alone. | Every component's focus ring follows `--cs-color-focus` wherever it is set (UIUX-253) |
| State and status marks below 3:1 | The floor above claims 3:1 for the marks that show a state (1.4.11). Measured against the surface each sits on, these fall short: a checked `cs-radio`'s dot and border, 1.47:1 in Cru light and 2.94:1 in FamilyLife dark (a native radio reads the same colour); the indicator of `cs-spinner` and `cs-progress-ring`, 1.47:1 in Cru light and 2.94:1 in FamilyLife dark; and `cs-toast-item`'s countdown ring, under 3:1 for the brand, success and warning variants in Cru light, the success, warning, information and highlight variants in FamilyLife light, and the brand and danger variants in FamilyLife dark, lowest 1.47:1 (Cru light, brand). Every variant passes in the default theme and in Cru dark. | Narrow tokens for these marks are authored per brand and scheme |
| Motion that ignores reduced motion | These still move when the user prefers reduced motion: the 250ms `pulse` that `cs-dialog` and `cs-drawer` play when a close is refused; small control transitions (the expand icon turning in `cs-details`, `cs-tree-item`, `cs-select` and `cs-combobox`, the `cs-switch` thumb sliding, `cs-rating`'s hover scale, `cs-color-picker`'s handle scale and copy pulse); and the loading animations of `cs-spinner`, `cs-skeleton` and an indeterminate `cs-progress-bar`. | Each gets a reduced-motion rule, or a recorded decision says why it keeps moving |
| `cs-badge` attention never stops | `attention="pulse"` and `attention="bounce"` loop forever, with no way to pause them and no reduced-motion rule. 2.2.2 asks that motion which starts on its own, lasts more than 5 seconds and sits beside other content can be paused, stopped or hidden. | The animation ends on its own within 5 seconds, or a way to stop it ships |
| `delegatesFocus` on two composites | `cs-radio-group` and `cs-color-picker` both set `delegatesFocus` and both manage roving focus across children, which the rule above says they should not. | Reviewed per component |
| Forced colors | Not tested in a real high-contrast environment, and no conformance is claimed. Indicators are drawn with `outline` and `border` rather than `box-shadow` alone, which is the groundwork. In Chromium's forced-colors emulation, a `cs-skeleton` with `effect="sheen"` draws nothing, because forced colors drops its gradient. | Tested against a real high-contrast environment |
| A state shown by fill alone vanishes in forced colors | In Chromium's forced-colors emulation, all five `cs-button` appearances look the same: the fill is dropped and each button gets the same system-colour border and text. So a state shown only by a change of appearance disappears, such as marking the current page by switching one button from `plain` to `filled`. A fill is colour alone (1.4.1), and outside forced colors that change is only 1.25:1 to 1.47:1 against the page, for every variant in every shipped theme, under the 3:1 of 1.4.11. This was emulated in a test browser, not seen in a real high-contrast setup. | `cs-button` gets a current state that is not shown by colour alone (UIUX-213) |
| Per-component hand review unrecorded | The hand review described under "How it is verified" has no written record for any component: nothing says what was checked, by whom, when, or what was found. So the parts only that review covers, such as the tab path through slotted content, the keyboard bindings for each archetype and the focus restoration target, have no evidence behind them yet. The automated checks and the measurements in this table are the evidence that exists. | The per-component review is recorded (UIUX-121) |
| Screen reader verification | No component has a recorded screen reader test, either by the team or by a person who relies on a screen reader. | Screen reader testing is arranged and its results recorded |
| One WebKit keyboard divergence | `cs-otp-input` does not advance focus out of the field on Tab in WebKit. Its field is a visually hidden real `<input>` reached through `delegatesFocus`, and WebKit's sequential focus does not leave that combination. Chromium and Firefox behave correctly. | WebKit's behaviour changes |
| One WebKit scroll divergence | `cs-carousel` with `loop` ends on the wrong slide in WebKit when paging backwards from the first slide. | The carousel's clone-and-jump approach is revisited |
| No machine check of `cs-button` contrast | On Inspiration Screens, axe cannot settle the contrast of `cs-button`'s text inside its shadow DOM: it reports the background as overlapped by another element and marks the pair for review, in light and dark. So no automated check covers button contrast today. What would close it is a computed check in the component suite of `cs-button`'s resolved text and background pairs, for every state, in every shipped theme, in light and dark. | UIUX-252 lands |
| axe misreads `cs-page`'s skip link | `cs-page` draws its "Skip to content" link inside its shadow DOM. axe-core 4.13's `region` rule lets a skip link sit outside a landmark, but it decides what counts as a skip link by checking whether the page's first link to another page comes after it in the document. When the two links sit on different sides of a shadow DOM boundary, that check cannot answer, so axe reports the skip link as stray content. That happens on every Screen that uses `cs-page`, and on any page whose own skip link comes before a first link to another page that is inside shadow DOM, such as a `cs-button` with `href`. In Chromium the link works for the keyboard: it is the first Tab stop, it shows on focus, and it is named "Skip to content". After Enter, the next Tab lands in the main content, but focus itself goes to the page rather than to the main content, because the target cannot take focus. Firefox and WebKit do the same after Enter. No screen reader has been tested, so it is not known whether a screen reader's reading position follows the link. So `check-a11y` sets that result aside, but only for a reported link that points to a `#fragment` on the same page, lands on an element in the document, and comes before every other link on the page, counting links inside shadow DOM. The rule stays on, nothing is matched by selector, and the report prints every result it sets aside. Links inside a closed shadow root are not seen when counting, so a closed root that put a link ahead of the skip link would go unnoticed; no Cornerstone component uses one. The workaround in `packages/docs/scripts/check-a11y.js` comes out in the same change that closes this entry. The upstream axe-core issue is to be linked here once filed. | axe-core's `isSkipLink` handles shadow trees |
| Tooltip text does not reach a `cs-*` control without the ARIA contract | `cs-tooltip` adds its text to its anchor's description and never to its name. On `cs-button` and `cs-input` it reaches the inner control through an internal ARIA contract. On a native element, or on a `cs-*` element whose host owns its role, such as `cs-tab`, `cs-rating` or a `cs-icon` with `label`, it goes in `aria-describedby`. Any other `cs-*` element wraps its control in a host with no role, and the tooltip writes nothing there, because ARIA on that host would only describe a generic wrapper. That covers every form field except `cs-input`, `cs-radio` and `cs-rating`: `cs-checkbox`, `cs-switch`, `cs-select`, `cs-combobox`, `cs-textarea`, `cs-number-input`, `cs-time-input`, `cs-date-input`, `cs-known-date`, `cs-otp-input`, `cs-color-picker`, `cs-slider` and `cs-radio-group`. It also covers any other `cs-*` element whose host has no role, such as `cs-avatar`, `cs-breadcrumb-item`, `cs-copy-button`, `cs-tag`, `cs-details` and `cs-accordion-item`. On all of these, nothing points at the tooltip, and its text is in neither the name nor the description of the control. A screen reader user does not get text a sighted user can see. This was read from the tree for `cs-checkbox`, `cs-switch`, `cs-select`, `cs-textarea` and `cs-avatar` in Chromium and Firefox, and checked in the DOM in WebKit, in both render modes. The others take the same path in the code. | Each of these controls takes the internal ARIA contract, as `cs-input` has |
| Tooltip descriptions untested with a screen reader | That a tooltip's text describes its anchor, at focus and before the tooltip shows, is read from each engine's accessibility tree only. The screen reader checks planned for it, NVDA with Chrome, NVDA with Firefox and VoiceOver with Safari, were not run. They were dropped from UIUX-212 on 1 December 2026 because they could not be arranged, and the decision is recorded on that ticket. They had been a gate before 1.0.0, which locks the tooltip's output, and that gate went with them. So it is not known whether a screen reader speaks the description at focus, whether anything is spoken twice when the tooltip opens, or how it speaks a description that repeats the name. That repeat is common: an icon-only `cs-button` whose tooltip shows the same text as its icon's `label` has that text as both name and description in Chromium. Firefox drops a description that matches the name. | A screen reader session runs those checks and records the results |
| WebKit's tooltip exposure unread | Playwright's WebKit snapshot does not report ARIA descriptions, so in WebKit the tests check only that the inner control's `ariaDescribedByElements` points at the tooltip, not that WebKit exposes the description. The same goes for `aria-expanded` on a `cs-dropdown` trigger, checked as the attribute only. The snapshot also keeps listing a tooltip's content after it closes, and on Linux it returns nothing for an open tooltip, as for any generic element. So in WebKit the text a tooltip shows is checked in the DOM. The anchor's name is still read from WebKit's tree. In Chromium and Firefox a closed tooltip is out of the tree, but in WebKit it is not known whether its text is still reachable on its own, where VoiceOver could read it a second time after the anchor. | A tool reads WebKit's descriptions and hidden content, or VoiceOver with Safari is checked |
| Avatar content in WebKit's tree | A decorative `cs-avatar` should leave the accessibility tree, because the text beside it already names the person. In Chromium and Firefox an avatar with no `label` does, and so does an `inert` one. In WebKit on macOS, read through Playwright, both still show their initials as text, on their own or in a `cs-tag`, though the avatar marks them `aria-hidden="true"` when it has no `label`. That includes the copy `cs-combobox` and `cs-select` put in a tag for an option's `start` content. Text or an image with `alt` in an unlabelled avatar's `icon` slot shows too, but a `cs-icon` there does not. WebKit on Linux gives Playwright no tree for this content, so it is unchecked there, and no screen reader has been tried. Where the initials do reach a screen reader, they are read before the name they stand for. | VoiceOver in Safari is checked, and the initials, slotted text and slotted images are hidden there (UIUX-371) |

## Reporting something

Accessibility problems are bugs, and the most useful ones name the component, the assistive technology or
browser, and what you expected to happen. Open an issue on the
[repository](https://github.com/CruGlobal/cornerstone-design-system/issues).
