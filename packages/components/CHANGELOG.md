# @cruglobal/cornerstone-components

## 0.16.0

### Breaking

- [#471](https://github.com/CruGlobal/cornerstone-design-system/pull/471) [`bbfb51b`](https://github.com/CruGlobal/cornerstone-design-system/commit/bbfb51b18e27ace767e4ecf5f9e29704b384ab05) Thanks [@rguinee](https://github.com/rguinee)! - A submit or reset `cs-button` now acts after its `click` listeners. Disabling or removing it there stops the send, so set `loading` in the form's `submit` listener. To block a send, call `preventDefault()`, not `stopPropagation()`. If the click also closes a dialog, clear the form in `cs-after-hide`, not `cs-hide`.

- [#480](https://github.com/CruGlobal/cornerstone-design-system/pull/480) [`0f5445d`](https://github.com/CruGlobal/cornerstone-design-system/commit/0f5445d8b0eccc73f0d4906ee2ceab51d67c121d) Thanks [@rguinee](https://github.com/rguinee)! - Enter in a Cornerstone text field or slider, and `autosubmit` on `cs-otp-input`, now do nothing when the form's first submit button is disabled. With no submit button, a form's only text field now sends it even beside other controls, such as a `cs-select`, and a slider never does. To stop a send, cancel the Enter `keydown`, or `cs-complete` for `autosubmit`.

- [#479](https://github.com/CruGlobal/cornerstone-design-system/pull/479) [`e6ceb26`](https://github.com/CruGlobal/cornerstone-design-system/commit/e6ceb26f89d51b25fb903a0b7b5eac595bcd0be6) Thanks [@rguinee](https://github.com/rguinee)! - Scripts that listen for clicks on native submit or reset buttons no longer hear one from the hidden button behind a `cs-button`, unless the page uses htmx 1 or 2. Listen for the `cs-button` click, or the form's `submit` or `reset`, instead.

- [#479](https://github.com/CruGlobal/cornerstone-design-system/pull/479) [`e6ceb26`](https://github.com/CruGlobal/cornerstone-design-system/commit/e6ceb26f89d51b25fb903a0b7b5eac595bcd0be6) Thanks [@rguinee](https://github.com/rguinee)! - A `cs-button` whose `type` becomes `submit` or `reset` during a click now acts on that same click. For Edit and Save, use two buttons, and in React give each its own `key`.

### Added

- [#471](https://github.com/CruGlobal/cornerstone-design-system/pull/471) [`bbfb51b`](https://github.com/CruGlobal/cornerstone-design-system/commit/bbfb51b18e27ace767e4ecf5f9e29704b384ab05) Thanks [@rguinee](https://github.com/rguinee)! - `formMethod` on `cs-button` accepts `dialog`, which closes the native `<dialog>` around the form and sends nothing.

### Fixed

- [#474](https://github.com/CruGlobal/cornerstone-design-system/pull/474) [`a063bc1`](https://github.com/CruGlobal/cornerstone-design-system/commit/a063bc1759479966342d5ba6d5182b1b2e4f1e38) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-dropdown>` handles keys pressed while its menu or a submenu is still opening, instead of losing them, closing the menu or dropping focus. The open menu no longer carries `aria-expanded="false"`.

- [#481](https://github.com/CruGlobal/cornerstone-design-system/pull/481) [`2c6a608`](https://github.com/CruGlobal/cornerstone-design-system/commit/2c6a608c2653dda421fac4ac18621aae01e74032) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-dropdown>` fires `cs-hide` once on Tab, stays quiet once removed, keeps working when moved while open, and hydrates server-rendered submenus. A cancelled `cs-hide` leaves submenus open and no longer fires `cs-show`.

- [#478](https://github.com/CruGlobal/cornerstone-design-system/pull/478) [`75e2039`](https://github.com/CruGlobal/cornerstone-design-system/commit/75e20390c5e2d3973e0cf6c4e53450aa33038a40) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-select>` keeps focus when Enter or Escape closes it right after it opens.

- [#475](https://github.com/CruGlobal/cornerstone-design-system/pull/475) [`86ba2f0`](https://github.com/CruGlobal/cornerstone-design-system/commit/86ba2f0520fdeaaaa51df8a93a9d534cdad7a140) Thanks [@rguinee](https://github.com/rguinee)! - A key pressed while `<cs-time-input>`'s popup is still opening goes to the time list, instead of stepping the hour the wrong way. In the list, Escape leaves a dialog around the input open, `readonly` blocks changes, arrow keys follow right-to-left pages, and screen readers find the current time after a server render.

- [#472](https://github.com/CruGlobal/cornerstone-design-system/pull/472) [`3900807`](https://github.com/CruGlobal/cornerstone-design-system/commit/3900807c17d30f03fcd9c16804551b5e4edd6706) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-toast>` slides older toasts out of the way over `--cs-transition-normal` (150ms by default) instead of a fixed 200ms.

- [#471](https://github.com/CruGlobal/cornerstone-design-system/pull/471) [`bbfb51b`](https://github.com/CruGlobal/cornerstone-design-system/commit/bbfb51b18e27ace767e4ecf5f9e29704b384ab05) Thanks [@rguinee](https://github.com/rguinee)! - A `cs-button` first rendered with `loading` now matches `:state(loading)`, and one that turns into a link during a Turbo send is no longer busy.

- [#471](https://github.com/CruGlobal/cornerstone-design-system/pull/471) [`bbfb51b`](https://github.com/CruGlobal/cornerstone-design-system/commit/bbfb51b18e27ace767e4ecf5f9e29704b384ab05) Thanks [@rguinee](https://github.com/rguinee)! - `formAction`, `formMethod`, `formEnctype`, `formNoValidate` and `formTarget` on `cs-button` now work when set as properties, as React does. Whichever of the attribute or property is set last wins. A function set as `formAction` logs a console warning, and the form's own action runs.

- [#471](https://github.com/CruGlobal/cornerstone-design-system/pull/471) [`bbfb51b`](https://github.com/CruGlobal/cornerstone-design-system/commit/bbfb51b18e27ace767e4ecf5f9e29704b384ab05) Thanks [@rguinee](https://github.com/rguinee)! - `preventDefault()` in a `click` listener now stops a submit or reset `cs-button`, as with a native button. Each listener runs once per click, except that on a page that uses htmx 1 or 2, listeners around the button still hear a second one. A submit button works right under a shadow root, and `type` does nothing on a link.

- [#471](https://github.com/CruGlobal/cornerstone-design-system/pull/471) [`bbfb51b`](https://github.com/CruGlobal/cornerstone-design-system/commit/bbfb51b18e27ace767e4ecf5f9e29704b384ab05) Thanks [@rguinee](https://github.com/rguinee)! - A submit `cs-button` with an attribute such as Alpine's `@click`, or in a form with a field named `append`, now sends the form, a `value` of `0` is sent as `0`, and one of `false` is sent empty. Enter in a Cornerstone field skips a `cs-button` that has an `href`.

- [#480](https://github.com/CruGlobal/cornerstone-design-system/pull/480) [`0f5445d`](https://github.com/CruGlobal/cornerstone-design-system/commit/0f5445d8b0eccc73f0d4906ee2ceab51d67c121d) Thanks [@rguinee](https://github.com/rguinee)! - Enter in a Cornerstone text field clicks a native submit button, so its `click` listeners run and can cancel the send. Shift+Enter works too, and so does a form with a field named `elements` or `requestSubmit`.

## 0.15.0

### Breaking

- [#467](https://github.com/CruGlobal/cornerstone-design-system/pull/467) [`07e19fd`](https://github.com/CruGlobal/cornerstone-design-system/commit/07e19fd9194999f748876131b1483cca2be55cf5) Thanks [@rguinee](https://github.com/rguinee)! - The label of an icon slotted into `cs-avatar` no longer names the button or link around it. If an avatar is all a button or link holds, set `label` on the avatar.

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - `cs-tooltip` describes its anchor and no longer names it. A native `<button>` or link whose only name was its tooltip now has none, so give it an `aria-label`. On `cs-button` and `cs-input` the description now reaches the inner control. The tooltips inside `cs-copy-button` and `cs-slider` neither name nor describe.

- [#453](https://github.com/CruGlobal/cornerstone-design-system/pull/453) [`43e3dbd`](https://github.com/CruGlobal/cornerstone-design-system/commit/43e3dbd3569c15d6d2032fbb33418d0aa726da58) Thanks [@rguinee](https://github.com/rguinee)! - The `Translation` type has a new required term, `removeItem`. Add `removeItem: (label) => ...` to a custom translation. Without it, TypeScript reports an error and a tag's remove button is named in English.

- [#449](https://github.com/CruGlobal/cornerstone-design-system/pull/449) [`062fdde`](https://github.com/CruGlobal/cornerstone-design-system/commit/062fdde78bd1f9b3ff5c603ef7d35989e8a201ee) Thanks [@rguinee](https://github.com/rguinee)! - `--cs-avatar-size` on `cs-avatar` takes a length with a unit, even for zero (`0px`), and not a percentage. For a percentage, set `width` and `height`, and set `--cs-avatar-size` to a close length to size the initials or icon. A `font-size` set on the avatar itself now resizes the whole avatar, so set `--cs-avatar-size` for the avatar, or style `::part(initials)` or `::part(icon)` for what is inside.

### Added

- [#456](https://github.com/CruGlobal/cornerstone-design-system/pull/456) [`85ae815`](https://github.com/CruGlobal/cornerstone-design-system/commit/85ae81593e7209b116052d68bc49cc64ebf6c829) Thanks [@rguinee](https://github.com/rguinee)! - `pressed` on `cs-button` for toggle buttons. `"true"` or `"false"` sets `aria-pressed` on the inner button; unset adds nothing.

- [#432](https://github.com/CruGlobal/cornerstone-design-system/pull/432) [`42d7103`](https://github.com/CruGlobal/cornerstone-design-system/commit/42d7103d5acf8bea5badfc3823d9e58e145ad6da) Thanks [@rguinee](https://github.com/rguinee)! - `cs-callout` shows the focus ring when an app moves focus to it, and `--cs-callout-scroll-margin-block-start` sets the space kept above it when it is scrolled into view, to clear your own sticky header.

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - `cs-tooltip` has a `visible` custom state, set while it is on screen, from the start of its show animation to the end of its hide animation.

- [#435](https://github.com/CruGlobal/cornerstone-design-system/pull/435) [`60375f1`](https://github.com/CruGlobal/cornerstone-design-system/commit/60375f1e91d2bc8e41f77157c2272b014691e682) Thanks [@rguinee](https://github.com/rguinee)! - CI fails on a changeset that does not start with its category, holds a second one, or runs over 75 words. Nothing in the package changes.

- [#437](https://github.com/CruGlobal/cornerstone-design-system/pull/437) [`c12d2a9`](https://github.com/CruGlobal/cornerstone-design-system/commit/c12d2a968c59b4aa64f225f767ba30fb958dc31a) Thanks [@rguinee](https://github.com/rguinee)! - Checks that fail on a missing JSDoc tag, a property without a kebab-case attribute, a misshapen event class, a hue in a component stylesheet, or a shim on `globalThis`.

- [#446](https://github.com/CruGlobal/cornerstone-design-system/pull/446) [`3be4689`](https://github.com/CruGlobal/cornerstone-design-system/commit/3be468984a307984dec3f90bd3cc7cd617d9442c) Thanks [@rguinee](https://github.com/rguinee)! - Rules that stop Claude Code from throwing away uncommitted work or force-pushing in this repo. Git now ignores `.env` files. Repo only; the package's output is unchanged.

- [#463](https://github.com/CruGlobal/cornerstone-design-system/pull/463) [`cdb77ca`](https://github.com/CruGlobal/cornerstone-design-system/commit/cdb77ca9a82d1ee343b06097992444e8342bfb1f) Thanks [@rguinee](https://github.com/rguinee)! - A console warning when ARIA or a `role` is put on a `cs-*` element that wraps its control, naming what to use instead.

- [#455](https://github.com/CruGlobal/cornerstone-design-system/pull/455) [`7c3a224`](https://github.com/CruGlobal/cornerstone-design-system/commit/7c3a224d08deb5f71469826eb920ba8102aaf265) Thanks [@rguinee](https://github.com/rguinee)! - The docs site build fails on an Inspiration entry with an empty required section, or with State headings that do not match `states:`. A draft entry only gets a warning. Nothing that ships changes.

- [#425](https://github.com/CruGlobal/cornerstone-design-system/pull/425) [`8f1ac5b`](https://github.com/CruGlobal/cornerstone-design-system/commit/8f1ac5b0bfe849a06f9a4e37273adcc75a4a0cdc) Thanks [@rguinee](https://github.com/rguinee)! - A Claude Code hook for contributors that stops an agent from writing a persona's name as an `@` mention on GitHub. Nothing in the package changes.

- [#421](https://github.com/CruGlobal/cornerstone-design-system/pull/421) [`e3aad92`](https://github.com/CruGlobal/cornerstone-design-system/commit/e3aad92833c9492cac34f955591ac08ff4fad1f8) Thanks [@rguinee](https://github.com/rguinee)! - Claude Code settings for contributors that stop an agent from publishing, merging the release pull request, or merging with `--admin`, and that leave Claude attribution off commits. Nothing in the package changes.

- [#431](https://github.com/CruGlobal/cornerstone-design-system/pull/431) [`d9005c7`](https://github.com/CruGlobal/cornerstone-design-system/commit/d9005c710af316519283a97b4a6525b3b60be66b) Thanks [@rguinee](https://github.com/rguinee)! - A CI check that fails on an `.npmrc`, an npm token, misplaced provenance, a publish script that does more than build, or an unsafe workflow setting. Nothing in the package changes.

- [#427](https://github.com/CruGlobal/cornerstone-design-system/pull/427) [`419f34f`](https://github.com/CruGlobal/cornerstone-design-system/commit/419f34f90142bf0c0b4866262dafc64c18f5cd93) Thanks [@rguinee](https://github.com/rguinee)! - A Claude Code hook for contributors that keeps each `cornerstone-dev` specialist to the files its persona owns. Nothing in the package changes.

- [#447](https://github.com/CruGlobal/cornerstone-design-system/pull/447) [`604acb0`](https://github.com/CruGlobal/cornerstone-design-system/commit/604acb0a83ceaf3499814bfe319d983767f25d53) Thanks [@rguinee](https://github.com/rguinee)! - A Claude Code hook that runs the quick checks on what a session changed before it stops, and sends it back when one fails. Repo only; the package's output is unchanged.

- [#439](https://github.com/CruGlobal/cornerstone-design-system/pull/439) [`d4084db`](https://github.com/CruGlobal/cornerstone-design-system/commit/d4084db9b5f5dea58cf59959ecafcc44b1d14a1d) Thanks [@rguinee](https://github.com/rguinee)! - A check that fails when a component's tests skip a render mode or are switched off without a reason, have no accessibility assertion, or leave a form control's reset untested. Nothing in the package changes.

- [#397](https://github.com/CruGlobal/cornerstone-design-system/pull/397) [`d8fc8da`](https://github.com/CruGlobal/cornerstone-design-system/commit/d8fc8dac04a253bb565d6760ae29e840aeb283c3) Thanks [@rguinee](https://github.com/rguinee)! - Each component's Events table has a Cancelable column, in the docs and in the agent skill, and the `cs-show` and `cs-hide` descriptions say the event is cancelable. `custom-elements.json` carries the same `cancelable` flag on `cs-*` events. `<cs-color-picker>` is the exception: its show and hide events are not marked.

- [#398](https://github.com/CruGlobal/cornerstone-design-system/pull/398) [`69b4be6`](https://github.com/CruGlobal/cornerstone-design-system/commit/69b4be6777aec4acdcdc194262b5620aa130d240) Thanks [@rguinee](https://github.com/rguinee)! - The usage guide and the agent skill now say that `cs-show`, `cs-after-show`, `cs-hide` and `cs-after-hide` bubble and are composed, so a listener also hears them from nested components, and show how to check `event.target`.

- [#407](https://github.com/CruGlobal/cornerstone-design-system/pull/407) [`d1b5310`](https://github.com/CruGlobal/cornerstone-design-system/commit/d1b53107c292f01a3c8eb312c4303cff80035f6a) Thanks [@rguinee](https://github.com/rguinee)! - The `cornerstone-design` agent skill's page layout reference now says `<cs-page>` restores its measured heights after a DOM morph, so no morph listener is needed for them. It also lists what a morph still resets, and its examples put `id="main-content"` on `<main>`.

- [#409](https://github.com/CruGlobal/cornerstone-design-system/pull/409) [`7e5c6fc`](https://github.com/CruGlobal/cornerstone-design-system/commit/7e5c6fcebde7eaa70570aa291b7676b42235394d) Thanks [@rguinee](https://github.com/rguinee)! - The docs and agent skill now say that `cs-cluster`, `cs-flank`, `cs-frame`, `cs-grid`, `cs-stack` and `cs-split` clear their direct children's default margins and space them with `gap`, and that a margin you set inline or in unlayered CSS still applies on top.

- [#448](https://github.com/CruGlobal/cornerstone-design-system/pull/448) [`5f899d1`](https://github.com/CruGlobal/cornerstone-design-system/commit/5f899d1fe86d61aa9377fd942d3583e669445b95) Thanks [@rguinee](https://github.com/rguinee)! - A skill that has Claude Code use a component or docs change in a real browser before it opens a pull request, and a script that builds the reviewer a page to try. Repo only; the package's output is unchanged.

- [#426](https://github.com/CruGlobal/cornerstone-design-system/pull/426) [`1d4f569`](https://github.com/CruGlobal/cornerstone-design-system/commit/1d4f5692610bb49ec3eaa85cbe8fd058362be358) Thanks [@rguinee](https://github.com/rguinee)! - A Claude Code hook for contributors that stops an agent from pushing to a merged branch, editing a generated file, or calling `use_figma` before loading its skill. Nothing in the package changes.

### Changed

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - The Accessibility page narrows its tooltip gap to the controls the tooltip still cannot reach, and records that the tooltip's description is untested with a screen reader and unread in WebKit. Docs site only; the package's output is unchanged.

- [#428](https://github.com/CruGlobal/cornerstone-design-system/pull/428) [`f661471`](https://github.com/CruGlobal/cornerstone-design-system/commit/f6614716f22cac04fc0c327a79c9ebb56c1550aa) Thanks [@rguinee](https://github.com/rguinee)! - `verify:skills` also checks every absolute docs link in the built agent skills and `llms.txt`, so a link to a page that does not exist fails that check. The package's output is unchanged.

- [#452](https://github.com/CruGlobal/cornerstone-design-system/pull/452) [`b4ebcb4`](https://github.com/CruGlobal/cornerstone-design-system/commit/b4ebcb46e09de1867777721d1cda59d10a33249e) Thanks [@rguinee](https://github.com/rguinee)! - The focus ring offset on icon-only `cs-button`, and on the `cs-time-input` popup columns and Now button, is now twice `--cs-focus-ring-offset`. It stays 2px in the shipped themes, and follows the token if you override it.

- [#430](https://github.com/CruGlobal/cornerstone-design-system/pull/430) [`183312b`](https://github.com/CruGlobal/cornerstone-design-system/commit/183312b07f2e3b220f45c08c6dff5d24bafcf5b8) Thanks [@rguinee](https://github.com/rguinee)! - The lint rules for `static styles`, handler names and raw hex colors, and the token check for a `_cmp` token that aliases `_ref`, now fail instead of warning. No component or token changes.

- [#422](https://github.com/CruGlobal/cornerstone-design-system/pull/422) [`6d2cdb7`](https://github.com/CruGlobal/cornerstone-design-system/commit/6d2cdb7b89f24df4ad605157f482f89131ea56d4) Thanks [@rguinee](https://github.com/rguinee)! - The Roadmap page no longer counts open questions, which are now tracked in Flightdeck. No package output changes.

- [#420](https://github.com/CruGlobal/cornerstone-design-system/pull/420) [`7018683`](https://github.com/CruGlobal/cornerstone-design-system/commit/70186830af1fa3e20186b8e68b76dcebd6732ad8) Thanks [@rguinee](https://github.com/rguinee)! - The Roadmap page says work is tracked in Flightdeck instead of Jira. No package output changes.

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - The Tooltip, Button Group and Copy Button pages in the agent skill now say a tooltip describes its anchor and never names it, so the anchor needs its own name. The Accessibility page, which is not in the skill, adds a section on which `cs-*` hosts take ARIA and what to use on the rest.

- [#444](https://github.com/CruGlobal/cornerstone-design-system/pull/444) [`00521ce`](https://github.com/CruGlobal/cornerstone-design-system/commit/00521ceb23498607270632bd56e07fea26a2db4f) Thanks [@rguinee](https://github.com/rguinee)! - The changelog page now says a breaking change to a stable component can land in a minor release until 1.0, listed under Breaking. Contributor instructions are shorter. Docs site only; the package's output is unchanged.

- [#445](https://github.com/CruGlobal/cornerstone-design-system/pull/445) [`4c067eb`](https://github.com/CruGlobal/cornerstone-design-system/commit/4c067ebf9bb16475e092f56b27497422b6fd404d) Thanks [@rguinee](https://github.com/rguinee)! - The library's instructions for coding agents are shorter, and now say which stylesheets are generated and how component sizing works. Repo only; the package's output is unchanged.

- [#408](https://github.com/CruGlobal/cornerstone-design-system/pull/408) [`75cdbd4`](https://github.com/CruGlobal/cornerstone-design-system/commit/75cdbd4f5520a51cfed414b6188feae966f55bf1) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-page>`'s test suite now covers the default layout of every slot wrapper listed in the Page docs. Nothing changes for consumers.

- [#410](https://github.com/CruGlobal/cornerstone-design-system/pull/410) [`b3ba094`](https://github.com/CruGlobal/cornerstone-design-system/commit/b3ba0941d953b67c640bf1d318d8ae71b8b09ab7) Thanks [@rguinee](https://github.com/rguinee)! - The build now adds every published framework guide in the docs to the `cornerstone` agent skill, instead of the ones on a hand-kept list. The guides that ship are the same as before.

- [#411](https://github.com/CruGlobal/cornerstone-design-system/pull/411) [`6bc1081`](https://github.com/CruGlobal/cornerstone-design-system/commit/6bc1081b682b3da7402ee11a4550cf34c4834386) Thanks [@rguinee](https://github.com/rguinee)! - The Markdown tables in the `cornerstone-design` agent skill are now consistently formatted. Their content is the same.

- [#404](https://github.com/CruGlobal/cornerstone-design-system/pull/404) [`a6bbc26`](https://github.com/CruGlobal/cornerstone-design-system/commit/a6bbc2695e04ca5e4ff603fd8dcd6494038ae4c0) Thanks [@rguinee](https://github.com/rguinee)! - The docs address check now fails on links to `cornerstone.ustech.app` and lists the file patterns it scanned.

- [#412](https://github.com/CruGlobal/cornerstone-design-system/pull/412) [`d19200b`](https://github.com/CruGlobal/cornerstone-design-system/commit/d19200b57007e40cefc52675641512437c8f88dd) Thanks [@rguinee](https://github.com/rguinee)! - A `<cs-button>` link disabled in its own `click` listener may no longer be followed. To follow it once, disable it in a `setTimeout()`; to cancel it, call `event.preventDefault()`.

### Removed

- [#438](https://github.com/CruGlobal/cornerstone-design-system/pull/438) [`d752329`](https://github.com/CruGlobal/cornerstone-design-system/commit/d75232914b7a2001cfb77ffb06c34aef455a3cf9) Thanks [@rguinee](https://github.com/rguinee)! - The contributor instruction to wrap component styles in `@layer cs-component`. No stylesheet changes.

- [#423](https://github.com/CruGlobal/cornerstone-design-system/pull/423) [`8979f6e`](https://github.com/CruGlobal/cornerstone-design-system/commit/8979f6eb52b58b54275f1483b08c3e94bd6d2a1c) Thanks [@rguinee](https://github.com/rguinee)! - The unused `download` development dependency, which pulled in packages with known security vulnerabilities. Nothing a consumer installs changes.

- [#442](https://github.com/CruGlobal/cornerstone-design-system/pull/442) [`b545a1f`](https://github.com/CruGlobal/cornerstone-design-system/commit/b545a1fe8c52a81aba5625e89ab8a34d5c5462d9) Thanks [@rguinee](https://github.com/rguinee)! - Type files for this library's own test helpers, which described code the package never shipped. Eleven form components also lose two `shadowRootOptions` type fields, `customElements` and `registry`, that leaked in from a test library and did nothing.

- [#429](https://github.com/CruGlobal/cornerstone-design-system/pull/429) [`b0ffaae`](https://github.com/CruGlobal/cornerstone-design-system/commit/b0ffaaea7d6c869e21212cc86dbc73aa3b11b48c) Thanks [@rguinee](https://github.com/rguinee)! - The `cornerstone-designer` Claude Code plugin and its `see-it-in-figma` skill. Use the `cornerstone` plugin instead. Nothing in the package changes.

- [#396](https://github.com/CruGlobal/cornerstone-design-system/pull/396) [`dcb7e3e`](https://github.com/CruGlobal/cornerstone-design-system/commit/dcb7e3eb3014a20330b91530d91f4f6483fbedaf) Thanks [@rguinee](https://github.com/rguinee)! - `custom-elements.json` no longer lists the 74 `react/*` wrapper modules. The React wrappers themselves still ship and work as before.

### Fixed

- [#290](https://github.com/CruGlobal/cornerstone-design-system/pull/290) [`11e60cb`](https://github.com/CruGlobal/cornerstone-design-system/commit/11e60cbe226cd5fb27ddf57e7a9f3ff37a434f00) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The Inspiration Screen axe check now finds a pinned colour scheme by what the page renders, waits for the dark switch's own files, and fails on paths outside the site's base path. It no longer fails a Screen for a request the page cancels or for keeping `cs-cloak` without the loader. The accessibility page now says what the check covers.

- [#463](https://github.com/CruGlobal/cornerstone-design-system/pull/463) [`cdb77ca`](https://github.com/CruGlobal/cornerstone-design-system/commit/cdb77ca9a82d1ee343b06097992444e8342bfb1f) Thanks [@rguinee](https://github.com/rguinee)! - `cs-color-picker`'s value field now has a name, and its format button's name says it toggles the color format.

- [#437](https://github.com/CruGlobal/cornerstone-design-system/pull/437) [`c12d2a9`](https://github.com/CruGlobal/cornerstone-design-system/commit/c12d2a968c59b4aa64f225f767ba30fb958dc31a) Thanks [@rguinee](https://github.com/rguinee)! - The custom states of `cs-dropdown`, `cs-dropdown-item` and `cs-switch`, and the components that `cs-page` and `cs-color-picker` load, are now documented.

- [#468](https://github.com/CruGlobal/cornerstone-design-system/pull/468) [`f550546`](https://github.com/CruGlobal/cornerstone-design-system/commit/f550546add2adf95b6679324dd83a29e0a5d041a) Thanks [@rguinee](https://github.com/rguinee)! - The new console warnings about ARIA on a `cs-*` host and about a `cs-dropdown` trigger now describe the element in text. Logging the element itself would keep removed pages in memory in Chrome.

- [#440](https://github.com/CruGlobal/cornerstone-design-system/pull/440) [`802f515`](https://github.com/CruGlobal/cornerstone-design-system/commit/802f515dc01da7b55a15f4c6f66f963e94b7a08a) Thanks [@rguinee](https://github.com/rguinee)! - `cs-copy-button` goes back to its resting state after a copy even when its tooltip opens again while it is hiding. It used to stay on "Copied" and stop copying.

- [#418](https://github.com/CruGlobal/cornerstone-design-system/pull/418) [`4472a66`](https://github.com/CruGlobal/cornerstone-design-system/commit/4472a6654c99b398d9995d7843e77013cb742aa5) Thanks [@rguinee](https://github.com/rguinee)! - `npm run create` writes a new component's docs page to `packages/docs`, where the docs site reads it.

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - `cs-dropdown` takes only its own child in the `trigger` slot as its trigger, never the trigger of a dropdown nested inside it.

- [#451](https://github.com/CruGlobal/cornerstone-design-system/pull/451) [`557cea0`](https://github.com/CruGlobal/cornerstone-design-system/commit/557cea09cc29a86b4f43bd405a355e526ad5f7d8) Thanks [@rguinee](https://github.com/rguinee)! - `cs-dropdown` now warns when its trigger is not a `cs-button` or `button`, and no longer adds `aria-haspopup`, `aria-expanded` or an `id` to it.

- [#419](https://github.com/CruGlobal/cornerstone-design-system/pull/419) [`8bff001`](https://github.com/CruGlobal/cornerstone-design-system/commit/8bff001915dbfb11227fcbe22bbff46b317453f2) Thanks [@rguinee](https://github.com/rguinee)! - Contributor instructions name a single-component test command that works, and Flightdeck as the tracker for decisions and work. In the package, only the README changes.

- [#443](https://github.com/CruGlobal/cornerstone-design-system/pull/443) [`dc3557b`](https://github.com/CruGlobal/cornerstone-design-system/commit/dc3557bc098cce2fe715046aa40b0b09dfb1abc0) Thanks [@rguinee](https://github.com/rguinee)! - The tests for `prefers-reduced-motion` now cover `cs-tooltip`, `cs-popover` and `cs-color-picker`, and their shared check no longer passes before a popup has started to move. No component changed.

- [#441](https://github.com/CruGlobal/cornerstone-design-system/pull/441) [`25224ba`](https://github.com/CruGlobal/cornerstone-design-system/commit/25224ba6c17a2d3876c0871da42244a7d8ffba40) Thanks [@rguinee](https://github.com/rguinee)! - Nine icons in the toast examples on the docs site and in the agent skill, which used Font Awesome names and showed nothing. CI now fails on icon names like these, on packages used without being declared, on plugin manifests that disagree, and on tests in folders that ship.

- [#390](https://github.com/CruGlobal/cornerstone-design-system/pull/390) [`7db122c`](https://github.com/CruGlobal/cornerstone-design-system/commit/7db122cbca6dbe66ffb2d1f11df71b9522925722) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The internal `scrollIntoView` helper takes optional insets for sticky headers and pinned columns and measures inside the scrollbars, so a focused item no longer stops hidden under them. Existing callers are unchanged.

- [#454](https://github.com/CruGlobal/cornerstone-design-system/pull/454) [`ac27825`](https://github.com/CruGlobal/cornerstone-design-system/commit/ac278259eb89482dc2ac0516104d161b9b18ca89) Thanks [@rguinee](https://github.com/rguinee)! - The skill check now catches made-up tags, missing docs pages and a partial bundled copy, and runs before a release. The skills no longer name `<cs-menu>` or `<cs-visually-hidden>`, which do not exist. The design skill now says to slot dropdown items directly in the dropdown.

- [#453](https://github.com/CruGlobal/cornerstone-design-system/pull/453) [`43e3dbd`](https://github.com/CruGlobal/cornerstone-design-system/commit/43e3dbd3569c15d6d2032fbb33418d0aa726da58) Thanks [@rguinee](https://github.com/rguinee)! - The remove button on `cs-tag`, including the tags in `cs-select` and `cs-combobox`, is now named for its tag, such as "Remove Marketing".

- [#457](https://github.com/CruGlobal/cornerstone-design-system/pull/457) [`d618e4f`](https://github.com/CruGlobal/cornerstone-design-system/commit/d618e4fbddaa821fc4b45882791aa94520c1b477) Thanks [@rguinee](https://github.com/rguinee)! - `CLAUDE.md` said cloud sessions run no hooks. Only threads in a Claude Code Project skip them. Repo only; the package's output is unchanged.

- [#436](https://github.com/CruGlobal/cornerstone-design-system/pull/436) [`478444d`](https://github.com/CruGlobal/cornerstone-design-system/commit/478444d3b4c30e24359936881ccc167fe84db9d1) Thanks [@rguinee](https://github.com/rguinee)! - A `cs-toast-item` that is hovered or focused while it is still animating in stays open until the mouse or focus leaves, instead of closing when its duration runs out. One that is dismissed or removed while animating in no longer counts down or fires `cs-after-show`, hiding one twice fires `cs-hide` once, and a `cs-show` listener can hide one before it renders.

- [#424](https://github.com/CruGlobal/cornerstone-design-system/pull/424) [`21a7be6`](https://github.com/CruGlobal/cornerstone-design-system/commit/21a7be62cb5d419500677858fe51dfe7f51f22a4) Thanks [@rguinee](https://github.com/rguinee)! - Contributor agent instructions no longer say `CODEOWNERS` blocks a merge, and a change to a `_ref` or `_sys` token now needs a maintainer's approval. Nothing in the package changes.

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - A `cs-tooltip` with the `hidden` attribute stays closed, whether a hover, focus, click, `show()` or `open` asks it to show, and hiding an open one closes it. It no longer takes an Escape meant for a dialog or menu around its anchor.

- [#377](https://github.com/CruGlobal/cornerstone-design-system/pull/377) [`634df7c`](https://github.com/CruGlobal/cornerstone-design-system/commit/634df7c72bb2ed862b7e7919623ffbb3e65f3f72) Thanks [@rguinee](https://github.com/rguinee)! - A closed `cs-tooltip`'s text now describes its anchor, so the description is there as soon as focus arrives. The closed tooltip stays out of the accessibility tree and the reading order, even when page CSS sets `display` on it.

- [#458](https://github.com/CruGlobal/cornerstone-design-system/pull/458) [`5200a70`](https://github.com/CruGlobal/cornerstone-design-system/commit/5200a709add306f0816ee29e3c2e0eea428a4a47) Thanks [@rguinee](https://github.com/rguinee)! - `cs-color-picker` no longer hides its panel when reopened during the hide animation or by a `cs-hide` listener, or shows it or fires `cs-after-show` once it has been closed again. An open picker removed from the page no longer catches Escape.

- [#391](https://github.com/CruGlobal/cornerstone-design-system/pull/391) [`8da136e`](https://github.com/CruGlobal/cornerstone-design-system/commit/8da136e4233a826b35eeac1259bcb14ed682d9bd) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-page>` no longer gives content in the `navigation-toggle` and `navigation-toggle-icon` slots the navigation wrappers' flex column layout and padding, or `navigation-toggle-icon` content their flex display and surface background.

- [#393](https://github.com/CruGlobal/cornerstone-design-system/pull/393) [`82ee883`](https://github.com/CruGlobal/cornerstone-design-system/commit/82ee883ab790756baca1a6daad989bbc30332e9b) Thanks [@rguinee](https://github.com/rguinee)! - A vertical `<cs-divider>` now fills the height of a flex row whose height comes from its content, such as a `cs-cluster` or `cs-split`, instead of staying one line tall. It no longer has `height: 100%`, so set a `height` on it outside a flex or grid row. See the divider docs for columns and alignment.

- [#394](https://github.com/CruGlobal/cornerstone-design-system/pull/394) [`2528eea`](https://github.com/CruGlobal/cornerstone-design-system/commit/2528eea190e67537f959a1bdec4609490aa571ef) Thanks [@rguinee](https://github.com/rguinee)! - The body of a `<cs-details>` is now `border-box`, and a native `<summary>` under `native.css` stays `border-box` on a page that has its own unlayered `* { box-sizing: inherit }` reset.

- [#395](https://github.com/CruGlobal/cornerstone-design-system/pull/395) [`daa0cc2`](https://github.com/CruGlobal/cornerstone-design-system/commit/daa0cc2a8edb1c283a7523d059bc2ff34b6c6465) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-drawer>` no longer documents a `modal` property. The element never had one, so it is gone from the API reference, the Custom Elements Manifest and the generated JSX, Vue and Svelte types.

- [#403](https://github.com/CruGlobal/cornerstone-design-system/pull/403) [`aa2f579`](https://github.com/CruGlobal/cornerstone-design-system/commit/aa2f579417385b2ab3bb22d239cdf0ba1cec6f97) Thanks [@rguinee](https://github.com/rguinee)! - The Page docs and agent skill now name the real `nav-open` attribute, not `nav-state`, and say to set it only in the mobile view.

- [#406](https://github.com/CruGlobal/cornerstone-design-system/pull/406) [`1c827b0`](https://github.com/CruGlobal/cornerstone-design-system/commit/1c827b064122341d0c6ba16731e0b99366542d23) Thanks [@rguinee](https://github.com/rguinee)! - The default slots of `<cs-include>` and `<cs-markdown>` and the `children` slot of `<cs-tree-item>` are now listed in the docs and the agent skill.

- [#402](https://github.com/CruGlobal/cornerstone-design-system/pull/402) [`58a86fe`](https://github.com/CruGlobal/cornerstone-design-system/commit/58a86fe034faf8ae96c37888b2b77c1cdec1715c) Thanks [@rguinee](https://github.com/rguinee)! - The Reducing FOUCE page, which ships in the agent skill, now imports `preventTurboFouce` from a path the package exports and says what shows a cloaked page with and without `cornerstone.loader.js`.

- [#401](https://github.com/CruGlobal/cornerstone-design-system/pull/401) [`d16a08f`](https://github.com/CruGlobal/cornerstone-design-system/commit/d16a08fb123f9832d755d3172c0383926b5580f3) Thanks [@rguinee](https://github.com/rguinee)! - The Page reference in the agent skill no longer carries a commented-out link to an image that does not exist.

- [#416](https://github.com/CruGlobal/cornerstone-design-system/pull/416) [`72a6603`](https://github.com/CruGlobal/cornerstone-design-system/commit/72a660334810c2197e958147660a80b8f8dfefc7) Thanks [@rguinee](https://github.com/rguinee)! - The design skill README's table is formatted again, so the package's Prettier check passes on `main`. The package's output is unchanged.

- [#405](https://github.com/CruGlobal/cornerstone-design-system/pull/405) [`e47e24a`](https://github.com/CruGlobal/cornerstone-design-system/commit/e47e24a003167a483a325e0cf913f43133a77f3c) Thanks [@rguinee](https://github.com/rguinee)! - The Contributing page gives the docs site's paths as `packages/docs/` instead of `docs-site/`, and three out-of-date maintainer notes are corrected. No package output changes.

- [#399](https://github.com/CruGlobal/cornerstone-design-system/pull/399) [`1bd4c77`](https://github.com/CruGlobal/cornerstone-design-system/commit/1bd4c77087aaa4d4808ad2a7c3c8a0d2bcca1446) Thanks [@rguinee](https://github.com/rguinee)! - Safari now names a `<cs-button>` holding a `<cs-badge>` with a space between the two, "Requests 30" instead of "Requests30".

- [#449](https://github.com/CruGlobal/cornerstone-design-system/pull/449) [`062fdde`](https://github.com/CruGlobal/cornerstone-design-system/commit/062fdde78bd1f9b3ff5c603ef7d35989e8a201ee) Thanks [@rguinee](https://github.com/rguinee)! - `cs-avatar` now renders at the size asked for when `--cs-avatar-size` uses `em` or another unit based on text size, such as `lh`. In the `icon` slot of `cs-dropdown-item` and the `reference` slot of `cs-slider`, `em` follows that slot's own text size.

- [#465](https://github.com/CruGlobal/cornerstone-design-system/pull/465) [`770ff68`](https://github.com/CruGlobal/cornerstone-design-system/commit/770ff6875a619f3e064658e42f5de57dec8f6e27) Thanks [@rguinee](https://github.com/rguinee)! - `cs-avatar` with no `label` is now hidden from assistive technology instead of announced as an unnamed image, though WebKit still exposes its text. An avatar that shows an icon is named by its `label` in every browser.

- [#466](https://github.com/CruGlobal/cornerstone-design-system/pull/466) [`8ee966d`](https://github.com/CruGlobal/cornerstone-design-system/commit/8ee966db795237433fdd6057394bc47f39736738) Thanks [@rguinee](https://github.com/rguinee)! - The Dropdown, Tooltip and Copy Button pages, the `cs-avatar` API text and the `cs-dropdown` trigger warning now say that an avatar which names a control needs a `label`. The Accessibility page, on the docs site only, says the same.

- [#450](https://github.com/CruGlobal/cornerstone-design-system/pull/450) [`210a714`](https://github.com/CruGlobal/cornerstone-design-system/commit/210a714f80de46afb5b14e0dc78e4585e1fbc49f) Thanks [@rguinee](https://github.com/rguinee)! - The `label` on `<cs-button-group>` now names the group in Chromium and Firefox, and the group no longer sets `aria-orientation`.

- [#412](https://github.com/CruGlobal/cornerstone-design-system/pull/412) [`d19200b`](https://github.com/CruGlobal/cornerstone-design-system/commit/d19200b57007e40cefc52675641512437c8f88dd) Thanks [@rguinee](https://github.com/rguinee)! - A disabled `<cs-button>` with an `href` renders no `href`, so a link button inside a disabled `<fieldset>` can no longer be opened with a middle click. It is still exposed as a disabled link.

- [#415](https://github.com/CruGlobal/cornerstone-design-system/pull/415) [`e23d37e`](https://github.com/CruGlobal/cornerstone-design-system/commit/e23d37e94e1f2340e3718c9dd5469f0497ab6896) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-pagination>` with an `href-template` now exposes its current page and disabled controls to assistive technology as links.

- [#455](https://github.com/CruGlobal/cornerstone-design-system/pull/455) [`7c3a224`](https://github.com/CruGlobal/cornerstone-design-system/commit/7c3a224d08deb5f71469826eb920ba8102aaf265) Thanks [@rguinee](https://github.com/rguinee)! - State headings on the Inspiration docs pages now show the text after a colon, such as "Signed out at 10:30". Nothing in the published package changes.

- [#464](https://github.com/CruGlobal/cornerstone-design-system/pull/464) [`57b46d0`](https://github.com/CruGlobal/cornerstone-design-system/commit/57b46d09fbdfdf3a707de7da73ae8fc60c37c039) Thanks [@rguinee](https://github.com/rguinee)! - A submit `cs-button` now stays busy from `turbo:submit-start` to `turbo:submit-end`, so clicking it again in that time does not send the form twice.

## 0.14.0

### Added

- [#376](https://github.com/CruGlobal/cornerstone-design-system/pull/376) [`b94e730`](https://github.com/CruGlobal/cornerstone-design-system/commit/b94e730f75034006a56acce313e594569f0faa4a) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-date-input>`, a form field for one date, typed into month, day and year segments in the locale's order or picked from a calendar popup, submitted as `YYYY-MM-DD`.

- [#375](https://github.com/CruGlobal/cornerstone-design-system/pull/375) [`f55f0e5`](https://github.com/CruGlobal/cornerstone-design-system/commit/f55f0e54ba676ee7fbce2bb46a1f04cf7f5b12df) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-date-picker>`, an inline calendar for picking one date, with full keyboard navigation and month and weekday names from the locale.

### Changed

- [#382](https://github.com/CruGlobal/cornerstone-design-system/pull/382) [`762408a`](https://github.com/CruGlobal/cornerstone-design-system/commit/762408a91eec44de0ea44bef986ffc710dd3df85) Thanks [@rguinee](https://github.com/rguinee)! - Dependabot no longer proposes Playwright versions newer than 1.55.1. Repository tooling only; nothing that ships changes.

- [#379](https://github.com/CruGlobal/cornerstone-design-system/pull/379) [`d38dbbd`](https://github.com/CruGlobal/cornerstone-design-system/commit/d38dbbd1b172f104e039c077914b41ad8dea235e) Thanks [@rguinee](https://github.com/rguinee)! - The review outcome files `/agent-review:address` commits no longer need a person's approval on their own. Repository tooling only; nothing that ships changes.

### Fixed

- [#378](https://github.com/CruGlobal/cornerstone-design-system/pull/378) [`3f9409a`](https://github.com/CruGlobal/cornerstone-design-system/commit/3f9409aaf2608716f100de7952c34d7b736aab21) Thanks [@rguinee](https://github.com/rguinee)! - With two theme stylesheets loaded, a `cs-light` or `cs-dark` section inside a `cs-theme-*` section, or on the same element, now takes that theme's colors instead of the colors of whichever theme loaded last.

- [#384](https://github.com/CruGlobal/cornerstone-design-system/pull/384) [`0a3f8f7`](https://github.com/CruGlobal/cornerstone-design-system/commit/0a3f8f71aeffbeba30c7072d4977e4834669966c) Thanks [@rguinee](https://github.com/rguinee)! - A removed `cs-popover` no longer keeps later pages in memory. In apps that swap `<body>`, such as Turbo, it kept every page visited.

- [#294](https://github.com/CruGlobal/cornerstone-design-system/pull/294) [`1668484`](https://github.com/CruGlobal/cornerstone-design-system/commit/1668484af6169a74d38aee6f153646e8bfe59fa9) Thanks [@rguinee](https://github.com/rguinee)! - The `cs-visually-hidden` utility anchors its box at the container's top-left, so a hidden element after a full-height block, such as the toast live region, no longer adds a 1px scrollbar.

- [#384](https://github.com/CruGlobal/cornerstone-design-system/pull/384) [`0a3f8f7`](https://github.com/CruGlobal/cornerstone-design-system/commit/0a3f8f71aeffbeba30c7072d4977e4834669966c) Thanks [@rguinee](https://github.com/rguinee)! - A removed `cs-tooltip` no longer keeps later pages in memory. In apps that swap `<body>`, such as Turbo, it kept every page visited.

## 0.13.0

### Added

- [#373](https://github.com/CruGlobal/cornerstone-design-system/pull/373) [`1aacda3`](https://github.com/CruGlobal/cornerstone-design-system/commit/1aacda3b8dc62dec29f5a9574025bd238360b1c2) Thanks [@rguinee](https://github.com/rguinee)! - `cs-tag` has a `start` slot for an icon or avatar, sized to every tag size.

### Changed

- [#373](https://github.com/CruGlobal/cornerstone-design-system/pull/373) [`1c69f83`](https://github.com/CruGlobal/cornerstone-design-system/commit/1c69f83f9db2eac74fdfc47e94b0821df922d7ec) Thanks [@rguinee](https://github.com/rguinee)! - The default tags in `cs-combobox` and `cs-select` show an inert copy of each picked option's `start` content.

## 0.12.0

### Added

- [#369](https://github.com/CruGlobal/cornerstone-design-system/pull/369) [`77b2bc1`](https://github.com/CruGlobal/cornerstone-design-system/commit/77b2bc1a83dedfc8c0842435be368d489d645a26) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-combobox>`, an experimental text field whose list of options narrows as you type, with multiple picks as tags, custom values, created options and options loaded from a server. Translations gain the three terms it reads: `noOptions`, `numResults` and `optionsLoadError`.

- [#360](https://github.com/CruGlobal/cornerstone-design-system/pull/360) [`e48a976`](https://github.com/CruGlobal/cornerstone-design-system/commit/e48a9762e3c179ea941bcdbab5ac9abf73cc00c0) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - `tools/daisyui.mjs` generates the token package's daisyUI themes from the brand knobs, and `npm run verify` checks them. `tools/palette.mjs` now exports `readBrand`, `buildRamps`, `gridFor` and `surfaceFor`. The `cs-*` themes don't change.

### Changed

- [#371](https://github.com/CruGlobal/cornerstone-design-system/pull/371) [`14fc30d`](https://github.com/CruGlobal/cornerstone-design-system/commit/14fc30d8b8b8b5edbe0d6638b50deb464f28eb56) Thanks [@rguinee](https://github.com/rguinee)! - The test suite's server-rendered fixture loads only the components a test's template needs. Nothing in the published package changes.

### Fixed

- [#365](https://github.com/CruGlobal/cornerstone-design-system/pull/365) [`f23d7e2`](https://github.com/CruGlobal/cornerstone-design-system/commit/f23d7e2b8e33d1090660045c060d3b49f5573c26) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-animation>` now rebuilds its animation when `iterationStart` (`iteration-start`) changes after the animation exists. Before, the new value was ignored until another option changed.

- [#371](https://github.com/CruGlobal/cornerstone-design-system/pull/371) [`f7fa505`](https://github.com/CruGlobal/cornerstone-design-system/commit/f7fa505674102431ebfa640147473cb8886708bc) Thanks [@rguinee](https://github.com/rguinee)! - Seven `<cs-combobox>` tests no longer depend on how fast keystrokes arrive. Nothing in the published package changes.

- [#364](https://github.com/CruGlobal/cornerstone-design-system/pull/364) [`f5a69c6`](https://github.com/CruGlobal/cornerstone-design-system/commit/f5a69c6dab2f132dba01a5e561e81f4f17f785b7) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-details>` now finishes opening when a `cs-hide` is cancelled mid-animation, and finishes closing when a `cs-show` is cancelled mid-animation. Before, it stayed stuck in its animating state and never fired `cs-after-show` or `cs-after-hide`.

- [#367](https://github.com/CruGlobal/cornerstone-design-system/pull/367) [`ff4f040`](https://github.com/CruGlobal/cornerstone-design-system/commit/ff4f0405d8a71d2115819613a49a348e532aeefe) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-page>` now hides content in the `desktop-navigation-header`, `desktop-navigation` and `desktop-navigation-footer` slots on mobile. Before, it stayed beside the main content, and the docs said to add `cs-desktop-only` to it.

- [#370](https://github.com/CruGlobal/cornerstone-design-system/pull/370) [`f75426a`](https://github.com/CruGlobal/cornerstone-design-system/commit/f75426a745031f0b6fac991f67c1a9bd46203ca1) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-page>`'s menu button now appears on mobile when only the `mobile-navigation`, `mobile-navigation-header` or `mobile-navigation-footer` slots have content. Before, it needed content in a shared navigation slot.

- [#363](https://github.com/CruGlobal/cornerstone-design-system/pull/363) [`7334f6e`](https://github.com/CruGlobal/cornerstone-design-system/commit/7334f6efb19a638b2a4a20f2939b81b8a2fadf9c) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The palette generator now gives the same hexes on every Node version. Generated `cru` and `fl` palette steps shift by at most one unit in one channel.

- [#372](https://github.com/CruGlobal/cornerstone-design-system/pull/372) [`b021e80`](https://github.com/CruGlobal/cornerstone-design-system/commit/b021e8007e37f7a0e5c0bd06019f2814de1119e7) Thanks [@rguinee](https://github.com/rguinee)! - The Rails guide, which ships in the `cornerstone` skill, now says to put every Cornerstone module tag after `javascript_importmap_tags` and to pass `preload_links_header: false` on the `cornerstone.all` include tag.

## 0.11.0

### Added

- [#298](https://github.com/CruGlobal/cornerstone-design-system/pull/298) [`176bb69`](https://github.com/CruGlobal/cornerstone-design-system/commit/176bb6910afe82228707d1fdd7a347675d8adc51) Thanks [@rguinee](https://github.com/rguinee)! - `ssr-label` on `cs-dialog` and `cs-drawer`, the SSR hint for a slotted label, beside `ssr-footer`.

- [#330](https://github.com/CruGlobal/cornerstone-design-system/pull/330) [`bccb567`](https://github.com/CruGlobal/cornerstone-design-system/commit/bccb5675e212b9eff70478ba90b40b79d0e4c1e8) Thanks [@rguinee](https://github.com/rguinee)! - agent-review's review config, with the review standards brought up to date. Repository tooling only; nothing that ships changes.

- [#323](https://github.com/CruGlobal/cornerstone-design-system/pull/323) [`c958306`](https://github.com/CruGlobal/cornerstone-design-system/commit/c958306c2fe1d402e4583f3be7e7e6aec3df4bb8) Thanks [@rguinee](https://github.com/rguinee)! - A Go guide under Frameworks, and the `cornerstone` skill now ships it as `references/frameworks/go.md`.

- [#303](https://github.com/CruGlobal/cornerstone-design-system/pull/303) [`2ac7017`](https://github.com/CruGlobal/cornerstone-design-system/commit/2ac70170f2055ced5937980839dafb53af3c050a) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - Connections to the documentation site's Inspiration library glossary. Docs only; nothing that ships changes.

- [#305](https://github.com/CruGlobal/cornerstone-design-system/pull/305) [`cc3b0b3`](https://github.com/CruGlobal/cornerstone-design-system/commit/cc3b0b37d3bfcf1ef7c407c51c1c3818406ec3f5) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The docs site's Inspiration page shell, with three draft entries. Docs site only; nothing that ships changes.

- [#301](https://github.com/CruGlobal/cornerstone-design-system/pull/301) [`2565e66`](https://github.com/CruGlobal/cornerstone-design-system/commit/2565e66c4456c29e7350cb773ed12651305f3c91) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - Reasoning and Rule to the documentation site's Inspiration library glossary. Docs only; nothing that ships changes.

### Changed

- [#331](https://github.com/CruGlobal/cornerstone-design-system/pull/331) [`3742de3`](https://github.com/CruGlobal/cornerstone-design-system/commit/3742de3e6350fcfdf0b95bd0bdd8c1402546f3be) Thanks [@rguinee](https://github.com/rguinee)! - Dependabot and lockfile-only pull requests need no changeset unless they move a published package's dependency range. Repository process only; nothing that ships changes.

- [#344](https://github.com/CruGlobal/cornerstone-design-system/pull/344) [`25919bf`](https://github.com/CruGlobal/cornerstone-design-system/commit/25919bf46160480472fca910433bb23115a9337a) Thanks [@rguinee](https://github.com/rguinee)! - CI decides which jobs a change needs in one tested module, runs the token checks as one job only when a change can reach them, and checks each pull request's changeset against the changeset rules, read with the parser the release uses. Repository tooling only; nothing that ships changes.

- [#343](https://github.com/CruGlobal/cornerstone-design-system/pull/343) [`38a6f51`](https://github.com/CruGlobal/cornerstone-design-system/commit/38a6f51fcd5d4f061b59a26b3c412fa7289a6ea4) Thanks [@rguinee](https://github.com/rguinee)! - CI's documentation job caches Chromium by Playwright version, so a lockfile change no longer downloads it again. Repository tooling only; nothing that ships changes.

- [#335](https://github.com/CruGlobal/cornerstone-design-system/pull/335) [`dd8df5c`](https://github.com/CruGlobal/cornerstone-design-system/commit/dd8df5cd7d2b2ccc583207fa4bf91bad17cdff8b) Thanks [@rguinee](https://github.com/rguinee)! - CLAUDE.md lists the manual steps for releasing. Repository process only; nothing that ships changes.

- [#336](https://github.com/CruGlobal/cornerstone-design-system/pull/336) [`32c4de3`](https://github.com/CruGlobal/cornerstone-design-system/commit/32c4de35d025463bc699e205bdda4598a198a200) Thanks [@rguinee](https://github.com/rguinee)! - agent-review never approves the release pull request; a maintainer does. Repository tooling only; nothing that ships changes.

- [#343](https://github.com/CruGlobal/cornerstone-design-system/pull/343) [`de3ff19`](https://github.com/CruGlobal/cornerstone-design-system/commit/de3ff19cb194d681041cf5ce31d9bf18e6b1fdab) Thanks [@rguinee](https://github.com/rguinee)! - CI deals the browser tests to six shards by each file's measured duration, so the shards finish together. Repository tooling only; nothing that ships changes.

- [#338](https://github.com/CruGlobal/cornerstone-design-system/pull/338) [`754e44f`](https://github.com/CruGlobal/cornerstone-design-system/commit/754e44f227a429d16f8d86ffedba214eab96d78e) Thanks [@rguinee](https://github.com/rguinee)! - The root `CLAUDE.md` says who approves and merges each kind of pull request. Repository process only; nothing that ships changes.

### Removed

- [#333](https://github.com/CruGlobal/cornerstone-design-system/pull/333) [`4315f54`](https://github.com/CruGlobal/cornerstone-design-system/commit/4315f54f40f6aa18074027a98476211977e889a8) Thanks [@rguinee](https://github.com/rguinee)! - The docs site's unused nginx image files. Docs tooling only; nothing that ships changes.

### Fixed

- [#304](https://github.com/CruGlobal/cornerstone-design-system/pull/304) [`4f85178`](https://github.com/CruGlobal/cornerstone-design-system/commit/4f85178867b9199ff9224fea0c66e1ad4d65ddfe) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The docs site's Inspiration Screens axe check sets aside `cs-page`'s skip link under `region`, an axe-core shadow DOM bug now in the accessibility gap register. Docs tooling only; nothing that ships changes.

- [#324](https://github.com/CruGlobal/cornerstone-design-system/pull/324) [`4f77305`](https://github.com/CruGlobal/cornerstone-design-system/commit/4f77305f51f23ce095d358626076fedcf95b90fb) Thanks [@rguinee](https://github.com/rguinee)! - A component's show or hide animation, and the `cs-after-show` or `cs-after-hide` that follows it, no longer ends early when an animation on content inside the component ends or is cancelled.

- [#332](https://github.com/CruGlobal/cornerstone-design-system/pull/332) [`fdfdad4`](https://github.com/CruGlobal/cornerstone-design-system/commit/fdfdad43bd68a7885c68a358d370ccf31975a678) Thanks [@rguinee](https://github.com/rguinee)! - A changelog entry starts with a capital letter once the version step removes its category prefix.

- [#296](https://github.com/CruGlobal/cornerstone-design-system/pull/296) [`b800c64`](https://github.com/CruGlobal/cornerstone-design-system/commit/b800c64368891e7a3bd8167aad95ddc5be6a0331) Thanks [@rguinee](https://github.com/rguinee)! - The docs site's page check skips code, so a `:::` directive, `::roadmap` or Starlight aside markup shown in a code span or block no longer fails it. Docs tooling only; nothing that ships changes.

- [#342](https://github.com/CruGlobal/cornerstone-design-system/pull/342) [`fe7927d`](https://github.com/CruGlobal/cornerstone-design-system/commit/fe7927d9be425254682acf52ecb3beba6cdd32f6) Thanks [@rguinee](https://github.com/rguinee)! - A `cs-dropdown-item` submenu reopened during its close animation stays on screen instead of being hidden when the animation ends.

- [#341](https://github.com/CruGlobal/cornerstone-design-system/pull/341) [`e639778`](https://github.com/CruGlobal/cornerstone-design-system/commit/e639778188d4ede44bd1e6e2326d0063024558c4) Thanks [@rguinee](https://github.com/rguinee)! - A `cs-dropdown` reopened during its hide animation listens for Escape and clicks outside again, and fires `cs-after-show` rather than `cs-after-hide`.

- [#340](https://github.com/CruGlobal/cornerstone-design-system/pull/340) [`bb4200d`](https://github.com/CruGlobal/cornerstone-design-system/commit/bb4200de9d3f58134a570fccf954171c91e3e894) Thanks [@rguinee](https://github.com/rguinee)! - `cs-option` no longer waits on a `cs-combobox` element that is never registered, a promise that held a callback per option for the life of the page. Its parent lookups now name `cs-select` alone.

- [#288](https://github.com/CruGlobal/cornerstone-design-system/pull/288) [`bcda2b4`](https://github.com/CruGlobal/cornerstone-design-system/commit/bcda2b40c5345c28836a65e06d74346eecbddd51) Thanks [@rguinee](https://github.com/rguinee)! - A loading `cs-button` keeps its label in the accessibility tree and sets `aria-busy`; the label is hidden with `opacity` rather than `visibility`, so slotted content is no longer hidden from assistive technology.

- [#289](https://github.com/CruGlobal/cornerstone-design-system/pull/289) [`7ddd8bb`](https://github.com/CruGlobal/cornerstone-design-system/commit/7ddd8bb389f1bd715f0904f14d56a2765bbdd14f) Thanks [@rguinee](https://github.com/rguinee)! - `cs-input`'s password toggle is reachable from the keyboard and shows its own focus ring; the field's ring now appears only when the text input itself has focus, not when its inner buttons do. The clear and password-toggle buttons are square, with a pointer target the full height of the field.

- [#292](https://github.com/CruGlobal/cornerstone-design-system/pull/292) [`94abc5d`](https://github.com/CruGlobal/cornerstone-design-system/commit/94abc5dbe59c6786ab635ba7e710b7cd22803ddf) Thanks [@rguinee](https://github.com/rguinee)! - `cs-select`'s clear button spans the full height of the field, so a click near the top or bottom edge clears it; the glyph stays on the same trailing axis.

- [#291](https://github.com/CruGlobal/cornerstone-design-system/pull/291) [`e2d789f`](https://github.com/CruGlobal/cornerstone-design-system/commit/e2d789f62a71c6526604361445468da47240b1cb) Thanks [@rguinee](https://github.com/rguinee)! - `cs-switch`'s focus ring is drawn around the track instead of the thumb.

- [#293](https://github.com/CruGlobal/cornerstone-design-system/pull/293) [`9384c5b`](https://github.com/CruGlobal/cornerstone-design-system/commit/9384c5b1bde8c9e111344eca665fafbb143bc6f7) Thanks [@rguinee](https://github.com/rguinee)! - Every enabled `cs-accordion-item` header is in the page's tab sequence instead of a roving tabindex that exposed only one. Arrow keys, Home and End still move between headers.

- [#297](https://github.com/CruGlobal/cornerstone-design-system/pull/297) [`55da5a9`](https://github.com/CruGlobal/cornerstone-design-system/commit/55da5a914c868fe1f1aca238cb123158964d7176) Thanks [@rguinee](https://github.com/rguinee)! - Visually hidden content inside a component's shadow root, such as a live region, is anchored at the top-left of its containing block.

- [#298](https://github.com/CruGlobal/cornerstone-design-system/pull/298) [`f984574`](https://github.com/CruGlobal/cornerstone-design-system/commit/f98457467f20e3de7872702173c239f00b1e4bce) Thanks [@rguinee](https://github.com/rguinee)! - `cs-dialog` and `cs-drawer` take their accessible name from the `label` attribute or slot only when one is present, and from the attribute through `aria-label` when `without-header` hides the heading.

- [#299](https://github.com/CruGlobal/cornerstone-design-system/pull/299) [`9a97e93`](https://github.com/CruGlobal/cornerstone-design-system/commit/9a97e930f5f67ce264858a847c5fbb4dd53a52df) Thanks [@rguinee](https://github.com/rguinee)! - `cs-dropdown` no longer pulls focus back to its first item when its opening animation ends. Arrow keys pressed while it opens, a focused input inside the menu, native `autofocus`, and focus moved elsewhere by a `cs-show` handler are all kept, and Enter selects the item that actually has focus. `cs-after-show` is no longer emitted when the dropdown closes before it finishes opening.

- [#337](https://github.com/CruGlobal/cornerstone-design-system/pull/337) [`58e3540`](https://github.com/CruGlobal/cornerstone-design-system/commit/58e35402a201f277c327ad645b6ac288797b88f1) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-time-input>` no longer deactivates its popup when reopened during the close animation, and no longer emits `cs-after-show` or moves focus into the columns when closed during the open animation.

- [#328](https://github.com/CruGlobal/cornerstone-design-system/pull/328) [`58e0b6d`](https://github.com/CruGlobal/cornerstone-design-system/commit/58e0b6dbc378e86a8a98d603e6c21d2a94f42f7b) Thanks [@rguinee](https://github.com/rguinee)! - `cs-tooltip` stays open when its `cs-hide` event is cancelled, so `open` matches what is on screen and the next `hide()` works, and moving an open tooltip in the DOM no longer replays its `cs-hide` and `cs-show` events.

## 0.10.0

### Breaking

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - Every component custom property is renamed to `--cs-<component>-<property>` or one of seven shared names (`--spacing` on `<cs-card>` is now `--cs-card-spacing`), and none is set on the host, so each can be set on the page, a section or one element. The layout utilities' `--min-column-size`, `--flank-size` and `--content-percentage` become `--cs-grid-min-column-size`, `--cs-flank-size` and `--cs-flank-content-percentage`, and the themes no longer set `--cs-tooltip-*`, so your own CSS that reads one outside a `<cs-tooltip>` gets nothing.

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - Components no longer set unprefixed custom properties on their host for app CSS to inherit. `<cs-page>` drops `--scroll-margin-top` (anchors still clear the header) and stops writing a footer height, and `<cs-qr-code>`'s `--corner-color` is now the documented `--cs-qr-code-corner-color`.

### Added

- [#261](https://github.com/CruGlobal/cornerstone-design-system/pull/261) [`bc26cf5`](https://github.com/CruGlobal/cornerstone-design-system/commit/bc26cf5b9652031b116badf1177f7d3eae34b09d) Thanks [@rguinee](https://github.com/rguinee)! - `cs-button` takes `orientation="vertical"` to stack its `start` slot above the label and `end` below it, spaced by `--cs-button-stacked-gap`, `--cs-button-stacked-padding-block` and `--cs-button-stacked-padding-inline`. It reads `--cs-button-justify-content` to align a one-row button's content. Buttons in a horizontal `cs-button-group` share one height. The Button page gains Stacked, Navigation Bar and Content Alignment examples.

- [#257](https://github.com/CruGlobal/cornerstone-design-system/pull/257) [`80c65bb`](https://github.com/CruGlobal/cornerstone-design-system/commit/80c65bb874e4102bd90ae54a36322bbcdee1d7ac) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The docs site now runs axe on every Inspiration Screen state file in light and dark mode after it builds, and fails on any violation, missing file or page error. Docs tooling and an unshipped page only; nothing that ships changes.

- [#228](https://github.com/CruGlobal/cornerstone-design-system/pull/228) [`dc56943`](https://github.com/CruGlobal/cornerstone-design-system/commit/dc56943af8095c571e8f1cc0351420174359ce71) Thanks [@rguinee](https://github.com/rguinee)! - glossary terms for component properties and shared properties.

### Changed

- [#282](https://github.com/CruGlobal/cornerstone-design-system/pull/282) [`692dac3`](https://github.com/CruGlobal/cornerstone-design-system/commit/692dac383eccb905848377f8f820693e14cfeb3b) Thanks [@rguinee](https://github.com/rguinee)! - the test suite runs on Playwright 1.55.1 (Chromium 140, Firefox 141, WebKit 26.0) instead of the pinned 1.52.0, which closes GHSA-7mvr-c777-76hp. No package output changes.

- [#278](https://github.com/CruGlobal/cornerstone-design-system/pull/278) [`80fc778`](https://github.com/CruGlobal/cornerstone-design-system/commit/80fc778f823134f3e1ac4c72a3a0976e236d0885) Thanks [@rguinee](https://github.com/rguinee)! - The roadmap lists a fourth 1.0.0 entry criterion, that the known defects in what ships are fixed. Docs site only; the package's output is unchanged.

### Fixed

- [#260](https://github.com/CruGlobal/cornerstone-design-system/pull/260) [`fa39049`](https://github.com/CruGlobal/cornerstone-design-system/commit/fa3904923251f3a68797c8fe0b3e8f3ed5406ec9) Thanks [@rguinee](https://github.com/rguinee)! - The tooltip placement example gives each button visible text, so none relies on its tooltip for a name. The accessibility and browser support pages now claim only what the test record shows, and a docs check fails the build when a contrast ratio or colour the accessibility page prints stops matching the shipped themes.

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - The Accessibility page scopes its reduced-motion claim to show and hide animations, corrects its focus-indicator contrast, and lists the remaining contrast and motion gaps.

- [#277](https://github.com/CruGlobal/cornerstone-design-system/pull/277) [`5551146`](https://github.com/CruGlobal/cornerstone-design-system/commit/555114680b140b931aad099af6512bf9d149c675) Thanks [@rguinee](https://github.com/rguinee)! - A failed agent-file step now fails the build. An error while writing the agent skills or `llms.txt` exits non-zero instead of 0.

- [#261](https://github.com/CruGlobal/cornerstone-design-system/pull/261) [`b030ca5`](https://github.com/CruGlobal/cornerstone-design-system/commit/b030ca5a8952a3ffe5849cda6f609dc18985fdc0) Thanks [@rguinee](https://github.com/rguinee)! - `cs-button` with `with-caret` keeps a `cs-badge` in its `end` slot, so it shows and its text joins the button's accessible name; the caret still hides anything else there.

- [#276](https://github.com/CruGlobal/cornerstone-design-system/pull/276) [`767b6df`](https://github.com/CruGlobal/cornerstone-design-system/commit/767b6dfe96ec21f882153b2538cb643a731c160a) Thanks [@rguinee](https://github.com/rguinee)! - the Accessibility page drops the closed `cs-callout` SSR gap; docs site only, the package's output is unchanged.

- [#280](https://github.com/CruGlobal/cornerstone-design-system/pull/280) [`5b1a7a4`](https://github.com/CruGlobal/cornerstone-design-system/commit/5b1a7a483f247f3783d629ae76e6a9fb72e40538) Thanks [@rguinee](https://github.com/rguinee)! - `cs-callout`'s variant accessibility check is one test per variant instead of all seven in one.

- [#264](https://github.com/CruGlobal/cornerstone-design-system/pull/264) [`baa92f8`](https://github.com/CruGlobal/cornerstone-design-system/commit/baa92f8b24a2d549e3a705b6235a2506fe0c3a06) Thanks [@rguinee](https://github.com/rguinee)! - CI runs the component tests in Playwright's container image instead of installing browser libraries on each shard, so a slow Ubuntu mirror no longer stalls them. No package output changes.

- [#275](https://github.com/CruGlobal/cornerstone-design-system/pull/275) [`478925b`](https://github.com/CruGlobal/cornerstone-design-system/commit/478925bb2d4cb10162f6cd3edb4bd7f32ce95b84) Thanks [@rguinee](https://github.com/rguinee)! - The badge, button, callout, tag, toast item and toast tests now cover the `highlight` and `information` variants. No package output changes.

- [#274](https://github.com/CruGlobal/cornerstone-design-system/pull/274) [`e329a8e`](https://github.com/CruGlobal/cornerstone-design-system/commit/e329a8e4ca3d8ef399522b01312379565584eddb) Thanks [@rguinee](https://github.com/rguinee)! - the docs and the shipped agent skills now show the `highlight` and `information` variants. The Badge, Button, Callout, Tag, Toast and Toast Item examples include both, and the Theming, Color Variants and Native Styles pages list all seven roles.

- [#279](https://github.com/CruGlobal/cornerstone-design-system/pull/279) [`b6381ab`](https://github.com/CruGlobal/cornerstone-design-system/commit/b6381ab6341ec903bca5b05fce35843309ad4932) Thanks [@rguinee](https://github.com/rguinee)! - the docs home page and the shipped skill's installation reference no longer say the site is being ported.

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - the `<cs-qr-code>` image examples in the docs and agent skill pointed at logos that don't exist, so they drew no image. They now use the Cornerstone mark.

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - Every animation that reads `--cs-show-duration` or `--cs-hide-duration` now finishes at once when the user prefers reduced motion, including `<cs-time-input>`'s popup. Anchors in a `<cs-page>` clear a sticky banner as well as the header, and `<cs-skeleton>` stays visible in forced colors mode.

- [#279](https://github.com/CruGlobal/cornerstone-design-system/pull/279) [`4acff5b`](https://github.com/CruGlobal/cornerstone-design-system/commit/4acff5bbeaaef2d17f130cd923a69b07c680bfd8) Thanks [@rguinee](https://github.com/rguinee)! - `:::note`, `:::tip`, `:::caution` and `:::danger` render as styled callouts on the docs site; in the shipped skill, four suggestions now read **Tip** instead of **Info**.

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - Calling `openSubmenu()` or `closeSubmenu()` on `<cs-dropdown-item>` runs the transition once, so a submenu closed that way animates instead of vanishing.

- [#262](https://github.com/CruGlobal/cornerstone-design-system/pull/262) [`628cf46`](https://github.com/CruGlobal/cornerstone-design-system/commit/628cf4657215bf5045f44aedf941c576ec4df725) Thanks [@rguinee](https://github.com/rguinee)! - Components no longer read unprefixed custom properties a page happens to define, such as `--color` in `<cs-color-picker>` and `--box-shadow` in `<cs-input>`. A one-row `<cs-textarea>` is now as tall as an input, and a dropdown submenu closes over `--cs-hide-duration` instead of the show duration.

## 0.9.0

### Added

- [#256](https://github.com/CruGlobal/cornerstone-design-system/pull/256) [`4096e05`](https://github.com/CruGlobal/cornerstone-design-system/commit/4096e05878b61459b29f4b2ef517d53d4cd9e6df) Thanks [@rguinee](https://github.com/rguinee)! - `cs-text-truncate-2` through `cs-text-truncate-5` cut text to that many lines with an ellipsis, and `cs-text-truncate-1` does the same as `cs-text-truncate`.

- [#237](https://github.com/CruGlobal/cornerstone-design-system/pull/237) [`854fd4b`](https://github.com/CruGlobal/cornerstone-design-system/commit/854fd4bf486c87ad594dc8601163aef2b3663352) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The docs site's component check now also reads the HTML examples under `public/assets/examples/`, so an unknown `cs-*` tag in a screen fails the build. Docs tooling only; nothing that ships changes.

### Changed

- [#223](https://github.com/CruGlobal/cornerstone-design-system/pull/223) [`63deae0`](https://github.com/CruGlobal/cornerstone-design-system/commit/63deae04e378006a1c8c1af8463e2214f0b3b342) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-badge>` no longer announces its text as a live region, so its text now joins the accessible name of the button, link or other control it is in. Apps that need a change announced keep their own live region outside the control. The Badge and Button pages, and so the shipped `cornerstone` skill, say so.

### Fixed

- [#234](https://github.com/CruGlobal/cornerstone-design-system/pull/234) [`3a6baf5`](https://github.com/CruGlobal/cornerstone-design-system/commit/3a6baf5953de1f895e6a983fb28dd29c049d4382) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The accessibility page's Known gaps table now records that `cs-callout`'s variant axe test is skipped under SSR. Docs only; nothing that ships changes.

- [#251](https://github.com/CruGlobal/cornerstone-design-system/pull/251) [`ed0ebc6`](https://github.com/CruGlobal/cornerstone-design-system/commit/ed0ebc62a59823fc71c2e79957e566137532a385) Thanks [@rguinee](https://github.com/rguinee)! - The agent skill's `SKILL.md` now lists the themes and palettes that ship (Cru, FamilyLife and Default) and says the loaded stylesheet picks the theme, not a class.

- [#254](https://github.com/CruGlobal/cornerstone-design-system/pull/254) [`fd46d34`](https://github.com/CruGlobal/cornerstone-design-system/commit/fd46d34831f070871c5b5a1673c82ae69d720bc6) Thanks [@rguinee](https://github.com/rguinee)! - `cs-zoomable-frame`'s `with-theme-sync` docs no longer call the classes it copies theme selectors, and say the iframe must load the host page's theme stylesheet.

## 0.8.1

### Added

- [#253](https://github.com/CruGlobal/cornerstone-design-system/pull/253) [`dd35656`](https://github.com/CruGlobal/cornerstone-design-system/commit/dd35656dac50570827e8c2813f45ffad5158fc81) Thanks [@rguinee](https://github.com/rguinee)! - Cru and FamilyLife choices in the docs site's header menu, which the palette and color token pages follow. The shipped skill's Theming and Color tokens pages change to match.

- [#250](https://github.com/CruGlobal/cornerstone-design-system/pull/250) [`f1192c9`](https://github.com/CruGlobal/cornerstone-design-system/commit/f1192c994fe6bea3c9de8f3d452d63c024def8fc) Thanks [@rguinee](https://github.com/rguinee)! - a FamilyLife theme preview on the Built-in Themes page, under Cru's. Docs site only; the package's output is unchanged.

## 0.8.0

### Added

- [#239](https://github.com/CruGlobal/cornerstone-design-system/pull/239) [`e241861`](https://github.com/CruGlobal/cornerstone-design-system/commit/e2418617165c085b69984262b0a0dab346b85d58) Thanks [@LizzyRandall](https://github.com/LizzyRandall)! - a FamilyLife theme, `styles/themes/fl.css`. Load it after `cornerstone.css` to switch a site to FamilyLife; Cru stays the default.

### Fixed

- [#246](https://github.com/CruGlobal/cornerstone-design-system/pull/246) [`860835a`](https://github.com/CruGlobal/cornerstone-design-system/commit/860835a8a1ea4dd5d3b9677847c297cdffa56cda) Thanks [@rguinee](https://github.com/rguinee)! - The FamilyLife theme now asks for the `Akkurat` family that FamilyLife's sites load, and sets semibold and bold to 700 so buttons, actions and form labels render in Bold. The theming docs also say which cuts a site supplies.

- [#235](https://github.com/CruGlobal/cornerstone-design-system/pull/235) [`469c3a4`](https://github.com/CruGlobal/cornerstone-design-system/commit/469c3a4de2476e414578112b8ae17de2f99b239d) Thanks [@rguinee](https://github.com/rguinee)! - Component tests no longer wait a fixed time for an animation or a frame. They finish the animation, or step a faked frame clock, so a busy CI runner can't fail them, and check each animation's configured length against its duration token instead of timing it. Tests only; the published package is unchanged.

- [#249](https://github.com/CruGlobal/cornerstone-design-system/pull/249) [`5d8f5a5`](https://github.com/CruGlobal/cornerstone-design-system/commit/5d8f5a5e30e55f36e7612514346a8e974f93b1e4) Thanks [@rguinee](https://github.com/rguinee)! - The Cornerstone agents and review standards now say the loaded stylesheet picks the theme, not a `cs-theme-*` class.

- [#247](https://github.com/CruGlobal/cornerstone-design-system/pull/247) [`284804e`](https://github.com/CruGlobal/cornerstone-design-system/commit/284804e3b0e548c493c70e7aae54ccfdf49889c8) Thanks [@rguinee](https://github.com/rguinee)! - The shipped theming, color and typography docs and the themes reference now say the loaded stylesheet picks the theme, not a `cs-theme-*` class, and cover FamilyLife's theme.

- [#245](https://github.com/CruGlobal/cornerstone-design-system/pull/245) [`2720e09`](https://github.com/CruGlobal/cornerstone-design-system/commit/2720e09f0e52f927e6286ed1bd16e17f8a8f3248) Thanks [@rguinee](https://github.com/rguinee)! - The design skill's theming reference no longer says a `cs-theme-*` or `cs-palette-*` class switches or scopes a theme, and it lists FamilyLife's 10 hues.

## 0.7.1

### Added

- [#214](https://github.com/CruGlobal/cornerstone-design-system/pull/214) [`9f3ecc1`](https://github.com/CruGlobal/cornerstone-design-system/commit/9f3ecc13c6935d2fae316da388bb57120ae5247f) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - a glossary for the documentation site's Inspiration library. Docs only; nothing that ships changes.

### Changed

- [#232](https://github.com/CruGlobal/cornerstone-design-system/pull/232) [`fcc8d22`](https://github.com/CruGlobal/cornerstone-design-system/commit/fcc8d22f201adff3b104f36c87b988ce6338f698) Thanks [@rguinee](https://github.com/rguinee)! - each release in `CHANGELOG.md` groups its entries under a heading per category (Added, Fixed, ...) instead of by bump level.

## 0.7.0

### Added

- [#199](https://github.com/CruGlobal/cornerstone-design-system/pull/199) [`df20c95`](https://github.com/CruGlobal/cornerstone-design-system/commit/df20c959a8a5fec2e2d84b883b9ba58f8b9e0e94) Thanks [@rguinee](https://github.com/rguinee)! - `restart()` on `<cs-animation>`, which rewinds the animation to the start and plays it again, whether it has finished, is paused or is still running.

- [#204](https://github.com/CruGlobal/cornerstone-design-system/pull/204) [`6ad9c16`](https://github.com/CruGlobal/cornerstone-design-system/commit/6ad9c16dd26568320481778cebf1550b17b1be61) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-color-picker>` swatches accept `var(--cs-*)` design tokens, with an optional fallback, resolved against the picker each time it opens.

- [#198](https://github.com/CruGlobal/cornerstone-design-system/pull/198) [`25257da`](https://github.com/CruGlobal/cornerstone-design-system/commit/25257da22591f99ad09d7ce7f529f7ce3e72bf11) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-page>` documents its `desktop-navigation-*`, `mobile-navigation-*` and `skip-to-content-target` slots. The Page docs also cover when each navigation slot shows, presetting `--header-height` to stop a layout shift, and that there is no rule between regions yet.

- [#192](https://github.com/CruGlobal/cornerstone-design-system/pull/192) [`e133a9b`](https://github.com/CruGlobal/cornerstone-design-system/commit/e133a9b71db23867abd20faf385e4927716bffca) Thanks [@rguinee](https://github.com/rguinee)! - the Button page, and so the shipped `cornerstone` skill, shows an icon button with a badge in the `end` slot, the count in the icon's label, and how to announce a count the user changed.

- [#172](https://github.com/CruGlobal/cornerstone-design-system/pull/172) [`bfb8a0a`](https://github.com/CruGlobal/cornerstone-design-system/commit/bfb8a0a1eb1e686c9c2f54fbef2b89ec39a96110) Thanks [@rguinee](https://github.com/rguinee)! - the installation guide, and so the shipped `cornerstone` skill's `installation.md`, shows the `.claude/settings.json` that installs the Cornerstone plugin for Claude Code.

- [#190](https://github.com/CruGlobal/cornerstone-design-system/pull/190) [`256aabd`](https://github.com/CruGlobal/cornerstone-design-system/commit/256aabd8e7c11713fbd28daa787b64f52ee9ae31) Thanks [@rguinee](https://github.com/rguinee)! - a "Porting an existing app from another framework" section to the `cornerstone-design` agent skill, right after its design-system-first ladder.

- [#188](https://github.com/CruGlobal/cornerstone-design-system/pull/188) [`401d5c2`](https://github.com/CruGlobal/cornerstone-design-system/commit/401d5c28d2305a92a80c00ca0154e926d8ff737b) Thanks [@rguinee](https://github.com/rguinee)! - the Details page, and so the shipped `cornerstone` skill, now notes that `open` already holds the new state inside a `click` handler, and shows how to track open and close with `cs-show` and `cs-hide` instead.

- [#196](https://github.com/CruGlobal/cornerstone-design-system/pull/196) [`0dfacdb`](https://github.com/CruGlobal/cornerstone-design-system/commit/0dfacdb4d4449f5f62aaee8b1c4efb05eb21bfdc) Thanks [@rguinee](https://github.com/rguinee)! - a Tailwind CSS guide under Frameworks, for running Cornerstone Components and Tailwind v4 on the same page, and the `cornerstone` skill now ships it as `references/frameworks/tailwind.md`.

- [#187](https://github.com/CruGlobal/cornerstone-design-system/pull/187) [`5c78fef`](https://github.com/CruGlobal/cornerstone-design-system/commit/5c78feff3290326e4f8099e11c7475a68ab84284) Thanks [@rguinee](https://github.com/rguinee)! - the Reducing FOUCE page now warns that `cs-cloak` on `<html>` or `<body>` re-hides the page whenever an undefined custom element appears later, and the Rails page points to it. The `cornerstone` skill's copies of both pages change too.

- [#195](https://github.com/CruGlobal/cornerstone-design-system/pull/195) [`9d3b772`](https://github.com/CruGlobal/cornerstone-design-system/commit/9d3b772d9a15837ed64477068afb97ec7f060102) Thanks [@rguinee](https://github.com/rguinee)! - the Page docs now list the layout `<cs-page>` gives each slot wrapper. They and the `cornerstone-design` skill's page-layout reference show a rail beside a sidebar in `slot="navigation"` built from layout utilities.

- [#186](https://github.com/CruGlobal/cornerstone-design-system/pull/186) [`08bc5c5`](https://github.com/CruGlobal/cornerstone-design-system/commit/08bc5c50eaabcc3481d7f432ea7169775061a063) Thanks [@rguinee](https://github.com/rguinee)! - the Rails guide and the `cornerstone` skill's `references/frameworks/rails.md` now warn that a Stimulus action on a `cs-*` element must name its event (`click->modal#open`, not `modal#open`), with a before/after example.

- [#205](https://github.com/CruGlobal/cornerstone-design-system/pull/205) [`cc37343`](https://github.com/CruGlobal/cornerstone-design-system/commit/cc37343adb161b44f07bf767578293b49bbdf709) Thanks [@rguinee](https://github.com/rguinee)! - code review standards in `docs/standards/`, and ast-grep rules in the component library's `npm run lint`. Tooling only; nothing that ships changes.

### Removed

- [#171](https://github.com/CruGlobal/cornerstone-design-system/pull/171) [`f13b4cb`](https://github.com/CruGlobal/cornerstone-design-system/commit/f13b4cb6f65fa82038f765744006d490cfcaede4) Thanks [@rguinee](https://github.com/rguinee)! - leftover upstream "moved over from Pro" callouts on the Page, Toast and Toast Item pages, and the Pro tier line in the Accordion example.

### Fixed

- [#169](https://github.com/CruGlobal/cornerstone-design-system/pull/169) [`241dd19`](https://github.com/CruGlobal/cornerstone-design-system/commit/241dd19f8e1034ebec592fbae895ed4f31c1c80f) Thanks [@rguinee](https://github.com/rguinee)! - the button page's Customizing example now builds its pink shadow from the shadow geometry longhands. It appended a colour to `--cs-shadow-m`, which already ends in one, so the declaration held two colours, was invalid, and the shadow never rendered.

- [#204](https://github.com/CruGlobal/cornerstone-design-system/pull/204) [`bf52568`](https://github.com/CruGlobal/cornerstone-design-system/commit/bf525684a5615a5f6563828bd29b4469fc954ac5) Thanks [@rguinee](https://github.com/rguinee)! - the `<cs-color-picker>` `label` docs no longer say the label is hidden; it is displayed.

- [#167](https://github.com/CruGlobal/cornerstone-design-system/pull/167) [`2547435`](https://github.com/CruGlobal/cornerstone-design-system/commit/25474352ae91c7fa5b493dc97d8eb01c1e266923) Thanks [@rguinee](https://github.com/rguinee)! - generated brand themes now define `--cs-color-shadow`, so `--cs-shadow-s`/`-m`/`-l` resolve again. Dialogs, drawers, dropdowns, popovers, selects, cards and toasts had been rendering with no shadow under the Cru theme.

- [#185](https://github.com/CruGlobal/cornerstone-design-system/pull/185) [`b9a2592`](https://github.com/CruGlobal/cornerstone-design-system/commit/b9a25923b1fa83af30876a8d10ddb00b49a3cc4c) Thanks [@rguinee](https://github.com/rguinee)! - the `cornerstone-design` agent skill's links to the documentation site. Fourteen of them pointed under a `/docs/` path the site does not have, so each one was a 404. `verify:skills` now checks absolute docs links as well as relative ones.

- [#202](https://github.com/CruGlobal/cornerstone-design-system/pull/202) [`d6955ea`](https://github.com/CruGlobal/cornerstone-design-system/commit/d6955ea05d8efc8445d5d13ea058ac82305528cb) Thanks [@rguinee](https://github.com/rguinee)! - `cs-details` and the native `<details>` styles now make the summary `border-box`, so an icon-only `cs-button` inside it stays square.

- [#194](https://github.com/CruGlobal/cornerstone-design-system/pull/194) [`6e8933f`](https://github.com/CruGlobal/cornerstone-design-system/commit/6e8933f9cf31f8ed806da9b304c19f0f3ab55925) Thanks [@rguinee](https://github.com/rguinee)! - the divider page and the `--spacing` description now say that as a direct child of a layout utility such as `cs-stack` or `cs-cluster`, `--spacing` has no effect and the container's `cs-gap-*` sets the space around the divider. The page's vertical divider example no longer draws its lines with no space around them.

- [#201](https://github.com/CruGlobal/cornerstone-design-system/pull/201) [`6588e2f`](https://github.com/CruGlobal/cornerstone-design-system/commit/6588e2f812f0136cb9e7d1ddc1597bbe36364fa7) Thanks [@rguinee](https://github.com/rguinee)! - the documentation site now builds inside a checkout nested in another one, such as a worktree under `.claude/worktrees/`, and no longer drops ratios like "3:1" from its pages. Docs site only; the package's output is unchanged.

- [#191](https://github.com/CruGlobal/cornerstone-design-system/pull/191) [`4c0b38e`](https://github.com/CruGlobal/cornerstone-design-system/commit/4c0b38e4f8532f616623621d89b391315ed77629) Thanks [@rguinee](https://github.com/rguinee)! - the agent and design skill maintainer READMEs now say the skills are generated by `npm run build`, not an Eleventy build, and the root `CLAUDE.md` and the docs standard no longer say `check-docs-url.js` catches every literal address.

- [#189](https://github.com/CruGlobal/cornerstone-design-system/pull/189) [`3606efc`](https://github.com/CruGlobal/cornerstone-design-system/commit/3606efc01fc2caec2d7f016ce85a36a0563106de) Thanks [@rguinee](https://github.com/rguinee)! - `check-docs-url.js --fix` now re-points today's docs address after a move, and a second run no longer doubles the path. `KNOWN_ROOTS` lists the current `homepage`, and the check fails when it is missing.

- [#193](https://github.com/CruGlobal/cornerstone-design-system/pull/193) [`c6717a2`](https://github.com/CruGlobal/cornerstone-design-system/commit/c6717a2191aed6e856e40e4642427d58c8e7258c) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-drawer>`'s summary and docs now say it slides in from an edge of the viewport, not of a container.

- [#222](https://github.com/CruGlobal/cornerstone-design-system/pull/222) [`5c1c2a8`](https://github.com/CruGlobal/cornerstone-design-system/commit/5c1c2a88f1932c624a08bac3d2fe57e8d621a891) Thanks [@rguinee](https://github.com/rguinee)! - `packages/components/CLAUDE.md` names event classes `Cs<Name>Event`, as the code does, and says to add a changeset instead of editing the changelog page. Contributor guidance only; nothing that ships changes.

- [#200](https://github.com/CruGlobal/cornerstone-design-system/pull/200) [`f4a56f6`](https://github.com/CruGlobal/cornerstone-design-system/commit/f4a56f6cd79c11c156172f5205dea9ef57ff5fee) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-page>` now puts back its measured slot heights, such as `--header-height`, when a DOM morph (Turbo 8, idiomorph, Alpine) resets its `style` attribute.

- [#198](https://github.com/CruGlobal/cornerstone-design-system/pull/198) [`d837a3d`](https://github.com/CruGlobal/cornerstone-design-system/commit/d837a3dd9b4bf978bb0d3a424a30c3acf5bd326d) Thanks [@rguinee](https://github.com/rguinee)! - the `cornerstone` skill's list of valid `<cs-page>` slots now includes every slot the page renders, read from the manifest.

- [#197](https://github.com/CruGlobal/cornerstone-design-system/pull/197) [`b33ecb9`](https://github.com/CruGlobal/cornerstone-design-system/commit/b33ecb977fd938543ef02fc3315faf5bb1221aaf) Thanks [@rguinee](https://github.com/rguinee)! - `<cs-select>`, `<cs-tooltip>` and `<cs-popover>` no longer hide their content when reopened during the close animation, and no longer emit `cs-after-show` when closed during the open animation. Cancelling `cs-hide` on `<cs-select>` now keeps it open.

## 0.6.2

### Fixed

- [#165](https://github.com/CruGlobal/cornerstone-design-system/pull/165) [`8186852`](https://github.com/CruGlobal/cornerstone-design-system/commit/81868526f6ebc2049d424b684459c95e9a9bbced) Thanks [@rguinee](https://github.com/rguinee)! - the Support page's "Open an issue" button now links to the template chooser at `/issues/new/choose` rather than the bare `/issues/new`.

## 0.6.1

### Added

- [#162](https://github.com/CruGlobal/cornerstone-design-system/pull/162) [`823c8ad`](https://github.com/CruGlobal/cornerstone-design-system/commit/823c8ade77dd0aa0a187322d7a19670e0fe5d882) Thanks [@rguinee](https://github.com/rguinee)! - A public roadmap at `/resources/roadmap`, generated from the repository's GitHub milestones.

  - One card per planned release, with curated copy and a count of open questions — no percentage, since a release with nothing open has not been scoped rather than finished
  - Only issues carrying the `roadmap` label render a title; the tracker's decisions stay off the page
  - Fixed: the Support page claimed the packages are published privately. Both are public on npm; the support model is what is internal

### Changed

- [#163](https://github.com/CruGlobal/cornerstone-design-system/pull/163) [`ab4255c`](https://github.com/CruGlobal/cornerstone-design-system/commit/ab4255ccb1c7b238c966a60749a9c78e60262cc1) Thanks [@rguinee](https://github.com/rguinee)! - both packages now share a single version number. `@cruglobal/cornerstone-components` moves from `0.1.3` to align with the design-system package — `0.2` through `0.5` never existed, so no published version is affected.

## 0.1.3

### Added

- [#137](https://github.com/CruGlobal/cornerstone-design-system/pull/137) [`b811a00`](https://github.com/CruGlobal/cornerstone-design-system/commit/b811a00be73db696df9b3a5b2b56be16a9afe15a) Thanks [@rguinee](https://github.com/rguinee)! - A "Why Web Components?" section on the Frameworks page.

  - A table of the six platforms Cru builds on, and how far Cornerstone reaches each
  - The three layers: tokens reach everything, components are the web layer, platform-native implementations are a possible third
  - The trade-offs accepted, and the principles the library was specified against
  - Rails and WordPress badges corrected from "Tested" to "Testing"

### Fixed

- [#130](https://github.com/CruGlobal/cornerstone-design-system/pull/130) [`4f8d9f7`](https://github.com/CruGlobal/cornerstone-design-system/commit/4f8d9f7b96808a2432522383a075df1ed4b824c4) Thanks [@rguinee](https://github.com/rguinee)! - Every component's `@since` now reads `0.1`, the version it actually shipped in.

  The tag carried Web Awesome's numbers — `1.0` through `3.11` across the 70 components — which reached the
  Custom Elements Manifest, and from there the Since badge on every reference page.

- [#138](https://github.com/CruGlobal/cornerstone-design-system/pull/138) [`4c41a78`](https://github.com/CruGlobal/cornerstone-design-system/commit/4c41a784a590ce8dc2d92fea2dce59be545d83de) Thanks [@rguinee](https://github.com/rguinee)! - The changelog page lists released versions instead of one `## Unreleased` block.

  - `0.1.1` and `0.1.2` are generated from `CHANGELOG.md`; `0.1.0` stays hand-written as the fork
  - Each entry's category renders as its bullet icon, with a legend
  - Issue and pull request references render as badges
  - Duplicate category blocks merged, and version anchors fixed to `#v0-1-2`

## 0.1.2

### Changed

- [#114](https://github.com/CruGlobal/cornerstone-design-system/pull/114) [`69cf9e1`](https://github.com/CruGlobal/cornerstone-design-system/commit/69cf9e14d986c8015f229fd6667b07ae2b87398f) Thanks [@rguinee](https://github.com/rguinee)! - **Tooling only — nothing that ships changes.** The component test suite is sharded across four CI runners and Playwright's browsers are cached, cutting the gate from ~29 minutes to ~10.

### Fixed

- [#113](https://github.com/CruGlobal/cornerstone-design-system/pull/113) [`e69a1a9`](https://github.com/CruGlobal/cornerstone-design-system/commit/e69a1a93ec30066de386946aff26492b61c3dd64) Thanks [@rguinee](https://github.com/rguinee)! - Stop `waitForEvent` waiting forever. It now takes a timeout, defaulting to five seconds, and resolves on it rather than rejecting — reaching 14 call sites across eight components.

## 0.1.1

### Added

- [#110](https://github.com/CruGlobal/cornerstone-design-system/pull/110) [`bdda35f`](https://github.com/CruGlobal/cornerstone-design-system/commit/bdda35f3300de39a337b21933664bcf1f2af48fa) Thanks [@rguinee](https://github.com/rguinee)! - Publish the component library to npm as `@cruglobal/cornerstone-components` — public, with provenance — and document how to install it. `prepublishOnly` is `npm run build` rather than `npm run verify`, because the release runner installs no browsers.

### Fixed

- [#112](https://github.com/CruGlobal/cornerstone-design-system/pull/112) [`95f69fb`](https://github.com/CruGlobal/cornerstone-design-system/commit/95f69fb08aa58918da618ab70a631c19ac16b99c) Thanks [@rguinee](https://github.com/rguinee)! - Delete the root `.npmrc`, whose `provenance=true` made every first publish in this workspace impossible.
