# @cruglobal/cornerstone-design-system

## 0.16.0

## 0.15.0

### Added

- [#434](https://github.com/CruGlobal/cornerstone-design-system/pull/434) [`71db0ac`](https://github.com/CruGlobal/cornerstone-design-system/commit/71db0ac5b680ca2504dbd815d73da10b943df784) Thanks [@rguinee](https://github.com/rguinee)! - `npm run validate` fails when a color matches the surface it is named for, when a brand's light and dark differ in more than color, or when a brand file uses a color outside its palette. No token changes.

### Changed

- [#430](https://github.com/CruGlobal/cornerstone-design-system/pull/430) [`183312b`](https://github.com/CruGlobal/cornerstone-design-system/commit/183312b07f2e3b220f45c08c6dff5d24bafcf5b8) Thanks [@rguinee](https://github.com/rguinee)! - The lint rules for `static styles`, handler names and raw hex colors, and the token check for a `_cmp` token that aliases `_ref`, now fail instead of warning. No component or token changes.

### Removed

- [#417](https://github.com/CruGlobal/cornerstone-design-system/pull/417) [`e9225ef`](https://github.com/CruGlobal/cornerstone-design-system/commit/e9225ef97bb51e5373f8c2d3645276d7760f0f71) Thanks [@rguinee](https://github.com/rguinee)! - The `/pull-tokens` contributor command and its `token-hash.mjs` script, which synced tokens from Figma. No token changes.

### Fixed

- [#433](https://github.com/CruGlobal/cornerstone-design-system/pull/433) [`c7d5d97`](https://github.com/CruGlobal/cornerstone-design-system/commit/c7d5d97bcc23cb776f3b15612c20730cdd497716) Thanks [@rguinee](https://github.com/rguinee)! - FamilyLife's `warning.on-pressed` and `success.on-pressed` colors are readable on a pressed button in light and dark, and its button line height in dark now matches light.

## 0.14.0

## 0.13.0

## 0.12.0

### Added

- [#360](https://github.com/CruGlobal/cornerstone-design-system/pull/360) [`e48a976`](https://github.com/CruGlobal/cornerstone-design-system/commit/e48a9762e3c179ea941bcdbab5ac9abf73cc00c0) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - `libraries/daisyui.css` themes gain `--color-on-{primary,info,success,warning,error}-container` text colours and a `--color-link` for links, plus new `familylife-light` and `familylife-dark` themes.

### Changed

- [#360](https://github.com/CruGlobal/cornerstone-design-system/pull/360) [`e48a976`](https://github.com/CruGlobal/cornerstone-design-system/commit/e48a9762e3c179ea941bcdbab5ac9abf73cc00c0) Thanks [@joannacatanus-ux](https://github.com/joannacatanus-ux)! - The Cru daisyUI themes now match the `cs-*` components. The base colours, neutral, secondary, accent (cyan to purple) and every cru-dark status fill change.

## 0.11.0

### Fixed

- [#339](https://github.com/CruGlobal/cornerstone-design-system/pull/339) [`a4b1cc0`](https://github.com/CruGlobal/cornerstone-design-system/commit/a4b1cc0c8b43ed3d0509d513aecbef297171ecb2) Thanks [@rguinee](https://github.com/rguinee)! - The `./mui` export now resolves to compiled JavaScript with declarations, so `import '@cruglobal/cornerstone-design-system/mui'` loads under plain Node ESM, Jest, Vitest and JS-only bundlers, not only behind a TypeScript-aware bundler.

## 0.10.0

## 0.9.0

## 0.8.1

## 0.8.0

## 0.7.1

### Changed

- [#232](https://github.com/CruGlobal/cornerstone-design-system/pull/232) [`fcc8d22`](https://github.com/CruGlobal/cornerstone-design-system/commit/fcc8d22f201adff3b104f36c87b988ce6338f698) Thanks [@rguinee](https://github.com/rguinee)! - each release in `CHANGELOG.md` groups its entries under a heading per category (Added, Fixed, ...) instead of by bump level.

- [#229](https://github.com/CruGlobal/cornerstone-design-system/pull/229) [`d398bec`](https://github.com/CruGlobal/cornerstone-design-system/commit/d398bece7332c5517164ef76d2cbfac8d73af320) Thanks [@rguinee](https://github.com/rguinee)! - CI skips the component browser suite when a pull request changes only Markdown in the component paths.

## 0.7.0

### Changed

- [#227](https://github.com/CruGlobal/cornerstone-design-system/pull/227) [`d65cdae`](https://github.com/CruGlobal/cornerstone-design-system/commit/d65cdaeb339fca0a18737c847bb076eae23c920a) Thanks [@rguinee](https://github.com/rguinee)! - decisions are recorded as resolved GitHub issues rather than ADR files, and each rule in `docs/standards/` links the issue that set it.

- [#207](https://github.com/CruGlobal/cornerstone-design-system/pull/207) [`1622061`](https://github.com/CruGlobal/cornerstone-design-system/commit/1622061afd53dcda40ad6718ee6b58e4909505a3) Thanks [@rguinee](https://github.com/rguinee)! - `cornerstone-dev` now installs Matt Pocock's skills at v1.3.1 from Cru's marketplace, and the domain docs are renamed to `GLOSSARY.md` and `GLOSSARY-MAP.md`, the names those skills now read.

- [#183](https://github.com/CruGlobal/cornerstone-design-system/pull/183) [`024b5fe`](https://github.com/CruGlobal/cornerstone-design-system/commit/024b5fe2ca7373d8702103c10a2f053c5b2750c1) Thanks [@rguinee](https://github.com/rguinee)! - the repo's agent guidance loads less up front. The release-publishing notes now load only when release config is touched.

### Removed

- [#206](https://github.com/CruGlobal/cornerstone-design-system/pull/206) [`f69da1b`](https://github.com/CruGlobal/cornerstone-design-system/commit/f69da1b85d53ee83c8ef75d80d73764d33539d56) Thanks [@rguinee](https://github.com/rguinee)! - the `cornerstone-skills` plugin, a fork of Matt Pocock's skills. `cornerstone-dev` now installs `mattpocock-skills` from Anthropic's official marketplace instead.

## 0.6.2

## 0.6.1

### Changed

- [#161](https://github.com/CruGlobal/cornerstone-design-system/pull/161) [`e92e973`](https://github.com/CruGlobal/cornerstone-design-system/commit/e92e973d54f0b952096faa3a16cd15892269e92a) Thanks [@rguinee](https://github.com/rguinee)! - bug reports and feature requests now use structured GitHub Issue Forms that require the package and version, and untemplated blank issues are disabled.

- [#163](https://github.com/CruGlobal/cornerstone-design-system/pull/163) [`ab4255c`](https://github.com/CruGlobal/cornerstone-design-system/commit/ab4255ccb1c7b238c966a60749a9c78e60262cc1) Thanks [@rguinee](https://github.com/rguinee)! - both packages now share a single version number. `@cruglobal/cornerstone-components` moves from `0.1.3` to align with the design-system package — `0.2` through `0.5` never existed, so no published version is affected.

- [#153](https://github.com/CruGlobal/cornerstone-design-system/pull/153) [`fe59389`](https://github.com/CruGlobal/cornerstone-design-system/commit/fe59389d2895f8c80fbb543ac54e140e3c9d491d) Thanks [@rguinee](https://github.com/rguinee)! - the Claude Code plugin section now describes Daniel, the assistant the `cornerstone` plugin installs, instead of the `/onboard` and `/design-review` commands, which have been removed.

## 0.6.0

### Other changes

- [#90](https://github.com/CruGlobal/cornerstone-design-system/pull/90) [`f65c717`](https://github.com/CruGlobal/cornerstone-design-system/commit/f65c717deaae5007d9eaa45927b76817f488fd53) Thanks [@rguinee](https://github.com/rguinee)! - Add Anna, the docs-and-stories persona, at `plugins/cornerstone-dev/agents/anna.md` — one of the five agents from the persona architecture spec (#66, model floor per #74).

  Anna owns documentation and Storybook end to end. Per #66 that includes all four Storybook tickets the #60 map originally called out of scope: she **is** the story generator (UIUX-89 — agentic, writes the story directly when invoked, with no separate scaffold CLI); she authors and maintains UIUX-90's coverage check and UIUX-92's style tests as **deterministic scripts** that run as plain Node with a non-zero exit and no model in the loop, which preserves UIUX-90's own rationale for living in code; she performs UIUX-91's backfill sweep herself once components exist; and she owns visual regression as a distinct concern from UIUX-92, since a pixel diff and a token assertion fail for different reasons. Joseph never writes a `.stories.js` file (#66 struck Storybook wiring from his bootstrap), and Anna's own Storybook bootstrap is human-sign-off gated but not sequenced behind the other personas existing.

  No `model:` key — #74 sets her floor to inherit, and omitting the key is how that's expressed. No skill pointers: #73 supersedes #62 and leaves Joseph, Sarah, Esther and Anna with none of their own.

  Written against the repo rather than the spec's summary of it, so the file carries mechanism a reader can act on: `CHANGELOG.md` is generated by `changeset version` under `changesets/action` and formatted by `@changesets/changelog-github`, so her lever on a release note is the changeset prose and hand-written PR links would double up; the `changeset` CI job checks coverage rather than substance, which is why "no empty changesets" is persona policy instead of a CI rule; `npm run lint` is `eslint build.mjs scripts/` — an explicit path list, not a repo-wide glob — so her check scripts belong in `scripts/` or they go silently unlinted; CI has no test job and the repo has no test runner at all, so Vitest is the first one rather than a choice against Jest; and `.gitignore` already ignores `storybook-static/`, which makes committing visual-regression baselines outside it a correctness requirement, since a missing baseline makes a snapshot check pass forever.

  Her "state why a dependency exists" principle (X needs Y because Z) is applied in the file, not just stated: the Vite ≥ 5 → `@storybook/web-components-vite` → Vitest chain each carry their reason, and rather than naming a snapshot of current README drift, which any sibling PR can fix out from under her, she is pointed at the plugin manifests as the source of truth to reconcile prose against — the check that keeps working after today's drift is gone.

- [#89](https://github.com/CruGlobal/cornerstone-design-system/pull/89) [`bced725`](https://github.com/CruGlobal/cornerstone-design-system/commit/bced7258554c246ce0bf62c91e9e99e9679343e7) Thanks [@rguinee](https://github.com/rguinee)! - Add Esther, the accessibility-review persona, to the `cornerstone-dev` plugin — one of the five agents specced on the persona map (#60), scoped in #65 and amended by #67, #74 and #75.

  She is the WCAG 2.2 authority over Cornerstone's tokens, components and patterns, and a blocking review on every component PR. No `model:` key: #74 puts her on the session's inherited model rather than an Opus floor, since her work today is manual review against documented convention.

  Two amendments changed what she is. #75 retired `design-review`, so she has nothing deterministic to invoke and performs the WCAG checks herself until UIUX-96 ships — the file says so and tells her not to run the deprecated command. #67 found matthewlarn's 33 accessibility skills to be `.skill` ZIP archives in a repo with no LICENSE, so the ten capabilities #65 adopted (`contrast-checker`, `keyboard-focus-auditor`, `motion-auditor` and the rest, plus `design-system-drift` narrowed to accessibility drift) are named as skills she will author against WCAG 2.2 directly, explicitly flagged as not existing yet.

  Written against the repo rather than the spec, so several claims land sharper than #65 stated them. `npm run validate` enforces E1–E4 aliasing rules and knows nothing about perception — it passes an indicator at 1.46:1 because every alias in the chain is legal — and `ci.yml` runs three jobs, none of them accessibility, with no axe or test runner in `devDependencies`. The `_cmp.tabs` failure is carried in full with the ratios recomputed per mode (1.46:1 in `cru-light`, already 12.84:1 in `cru-dark`, 3.15:1 in `fl-dark`), because it shows that one `_sys` name is four checks, that a 3:1 indicator fix is not a 4.5:1 text fix, and that `primary-strong` still exists only on an unmerged branch. `_sys.color.text.*` alias 8-digit `_ref` primitives, so contrast there requires alpha compositing before comparison — and `text.disabled` at 2.85:1 is exempt under 1.4.3, not a finding. Both shipped adapters embed resolved hexes rather than `var(--…)`, and the MUI adapter overrides `contrastText` from the `on-*` tokens, so a token fix reaches those consumers only when a human regenerates them and MUI's own contrast fallback is off.

  Her CI guidance is written against the existing workflow's own hard-won lessons: scope `pull-requests: write` to her job because job-level `permissions` replaces the workflow-level block, keep a blocking job free of a job-level `if:` because a skipped job reports success to a required check, and pass PR-derived values through `env:` rather than into a shell. And `.github/CODEOWNERS` already opens with a `* @rguinee` catch-all, so #65's "no CODEOWNERS on her workflows" takes a deliberate entry rather than an omission — flagged for a human instead of edited.

- [#88](https://github.com/CruGlobal/cornerstone-design-system/pull/88) [`9736407`](https://github.com/CruGlobal/cornerstone-design-system/commit/97364079bffd470587d9082eb6192fd499559de4) Thanks [@rguinee](https://github.com/rguinee)! - Add Joseph, the component-authoring persona, to the `cornerstone-dev` plugin — built per #63 (as amended by #66) and #74, with an Opus model floor.

  Joseph owns the full lifecycle of every `cs-*` component in `@cruglobal/cornerstone-components`, against the API contract on draft PR #59 — which the file notes is not yet on `main`. He never writes `tokens/*.json`: primitives are requested from Sarah, and a fix touching `_ref`/`_sys` goes through her CODEOWNERS gate without inheriting an exemption from it. He never writes a `.stories.js` file, Storybook config, or its CI checks — #66 moved all of that to Anna, so his one-time workspace bootstrap is npm workspace registration and build tooling only, sequenced after Sarah/Esther/Anna exist and gated on human sign-off. Esther is a blocking review on every PR he opens. Bespoke one-off UI is refused and redirected to Content Platform Engineering, and external design-system inspiration triggers a grilling session before adoption.

  Where the spec summarised a mechanism, the file describes what the repo actually does. The generated CSS contains no `var()` references at all — `build.mjs` never sets `outputReferences`, so the `_ref` → `_sys` → `_cmp` chain has no runtime existence and the variable names a component reads are the consumer's entire override surface. `--cmp-*` and `--sys-*` are emitted only inside `[data-brand][data-theme]` selectors, so an unthemed host resolves nothing. `libraries/mui` and `libraries/daisyui.css` are hand-maintained snapshots of resolved values rather than token consumers, and have already drifted from each other on border radius, so neither is a precedent for how components consume tokens — and shipping raw TypeScript the way `./mui` does is impossible for components, since `importmap-rails` and a WordPress module enqueue load files directly in a browser. Motion is a pipeline change rather than a token addition: no duration branch exists in `value/number/unit`, and `_ref` carries only `color`, `number` and `string` types. The bootstrap is framed as a release-pipeline edit, since a second workspace package enters the changesets graph and arms a publish, `npm install lit` at the root would break the zero-dependency guarantee that keeps token-only consumers clean, and CI runs no lint or test job today.

  Two conflicts are recorded rather than resolved: App shell ranks third in UIUX-115's Wave 1 while sitting on the far side of Joseph's refusal to compose page-level patterns, and UIUX-115's demand ordering disagrees with the conventions doc's settled Alert/Toast API about what is actually buildable first.

- [#85](https://github.com/CruGlobal/cornerstone-design-system/pull/85) [`c9aac5f`](https://github.com/CruGlobal/cornerstone-design-system/commit/c9aac5fe6346e3e5a2343c2e4b215183d193d05c) Thanks [@rguinee](https://github.com/rguinee)! - Add Sarah, the tokens-and-theming persona, to the `cornerstone-dev` plugin — the second of the five personas from the architecture spec, built per #64 and #74.

  Sarah owns every write to `tokens/*.json`, the `/pull-tokens` sync tooling itself (including keeping `scripts/token-hash.mjs` byte-identical to the Figma-side discovery snippet), and the hand-authored primitives Figma can't represent. Sync stays pull-only: Figma originates variables and Sarah never writes back to it, escalating a suggested fix instead when the defect is Figma's own. Hand-authored `_ref`/`_sys` changes go through a CODEOWNERS-enforced approval gate whether Sarah initiated them or Joseph and Esther requested them.

  Resolves #64's open question about hand-authored token migration with a trigger rather than a standing policy: when a discovery manifest reports a Figma subtree key colliding with an excluded hand-authored key, that collision is the signal Figma gained native support for the category, and it escalates as a migration proposal for sign-off. Whether migration should ever become proactive stays open.

- [#83](https://github.com/CruGlobal/cornerstone-design-system/pull/83) [`ea466a5`](https://github.com/CruGlobal/cornerstone-design-system/commit/ea466a5bf1abf304443a8cb817815ae7cbb47cca) Thanks [@rguinee](https://github.com/rguinee)! - Add Daniel, the front-door design-system engineer persona for the `cornerstone` plugin, wired in as the plugin's default agent. Adds `plugins/cornerstone/docs/design-system-principles.md` as a grounding reference for Daniel and future specialist personas.

  Daniel's consumer-context refusals are scoped to Cornerstone's own release, not to the `npm run version` / `npm run release` script names, so a consumer project's identically named scripts are left alone. The skills tier is gated on tracker ownership rather than on the size of the request, with `ask` and `prototype` available in either context. Hand-off and escalation are distinguished explicitly, and the escalation path now routes through the `triage` skill.

- [#55](https://github.com/CruGlobal/cornerstone-design-system/pull/55) [`52d498e`](https://github.com/CruGlobal/cornerstone-design-system/commit/52d498e2fa33c40d379728d4c07214918c9a66a9) Thanks [@rguinee](https://github.com/rguinee)! - **BREAKING CHANGE (shipped as `minor` — this package is still pre-1.0, where semver permits breaking changes in a minor release).** Restructure `_cmp.accordion` around a `tab` group, syncing the current Figma definition.

  Removed:

  | Removed                               | Replacement                                     |
  | ------------------------------------- | ----------------------------------------------- |
  | `_cmp.accordion.text.color.primary`   | `_cmp.accordion.tab.color.on-surface-expanded`  |
  | `_cmp.accordion.text.color.secondary` | `_cmp.accordion.tab.color.on-surface-collapsed` |
  | `_cmp.accordion.text.color.disabled`  | `_cmp.accordion.tab.color.on-surface-disabled`  |

  Added: `tab.border-width`, `tab.color.{surface,border,on-surface-collapsed,on-surface-expanded,on-surface-disabled}`, `tab.space.{top-bottom,gap}`.

  The new shape reflects that the accordion's interactive row is a tab with its own surface, border and spacing, rather than a bare text colour set.

- [#51](https://github.com/CruGlobal/cornerstone-design-system/pull/51) [`3713a2d`](https://github.com/CruGlobal/cornerstone-design-system/commit/3713a2d2968c4ded05b2de569cb020d8a7c64ab7) Thanks [@rguinee](https://github.com/rguinee)! - Add `_cmp.alert` — 36 component tokens for the new Alert component, covering both styles across the four status types.

  - **Structure:** `padding/{left-right,top-bottom}`, `gap/{horizontal,vertical,actions,content-actions}`, `radius/default`, `border/width`.
  - **`filled`** (default style): `surface-*`, `text-*`, `icon-*` for `info`, `success`, `warning`, `danger`.
  - **`subtle`**: the same three plus `border-*` per status.

  Every token aliases `_sys` only. The subtle style's text and icon tokens alias `on-<status>-container` and its border aliases `<status>-outline`, so this depends on those `_sys` tokens being present.

  Verified against WCAG AA in all four modes: minimum 4.79:1 for text and 3:1 for graphics, with zero unbound values. Two accessibility notes worth carrying into implementation:

  - Action labels inside an Alert must not inherit `_cmp.button.*.ghost.color.text`, which is `#000000` and measures 4.09:1 on the filled surfaces. Bind them to `_cmp.alert.<style>.text-<status>` instead.
  - `subtle/icon-*` deliberately aliases `on-<status>-container` rather than `<status>/default`; the latter measured 1.77:1 for success and 2.11:1 for warning against their own containers.

- [#53](https://github.com/CruGlobal/cornerstone-design-system/pull/53) [`616989e`](https://github.com/CruGlobal/cornerstone-design-system/commit/616989ef78980e84e87c2062a47038d3f9e58323) Thanks [@rguinee](https://github.com/rguinee)! - Add `_cmp.chip` — 34 component tokens for Chip. The component has existed in Figma since `v0.1.0` but its tokens were never synced to the repo.

  - **`filled`**: `surface-*` / `text-*` for `info`, `success`, `warning`, `danger`, plus neutral `light` and `dark`.
  - **`subtle`**: the same, plus `border-*` per type.
  - **Structure**: `padding/{left-right,top-bottom}`, `radius/default` (pill), `border/width`.

- [#54](https://github.com/CruGlobal/cornerstone-design-system/pull/54) [`c486f72`](https://github.com/CruGlobal/cornerstone-design-system/commit/c486f72ef46d8269813d42a909379e97636c76a9) Thanks [@rguinee](https://github.com/rguinee)! - Add `_cmp.tabs` — 18 component tokens for Tabs. The component has existed in Figma since `v0.1.0` but its tokens were never synced to the repo.

  Covers `tab-menu-item` in `active`, `inactive` and `disabled` states — each with `surface`, `indicator`, `label` and `icon` — plus hover and pressed surfaces and item padding.

- [#52](https://github.com/CruGlobal/cornerstone-design-system/pull/52) [`4c692eb`](https://github.com/CruGlobal/cornerstone-design-system/commit/4c692eb746c6ee98f9957e51a0b6199eeb28ad58) Thanks [@rguinee](https://github.com/rguinee)! - Add `_cmp.toast` — 28 component tokens for the new Toast component.

  - **Structure:** `padding/{left-right,top-bottom}`, `gap/{horizontal,actions}`, `radius/default`.
  - **`neutral`** style: an inverted surface (`surface`, `text`, `action`) with status carried by `accent-*` and `icon-*` per status, rather than by the surface colour.
  - **`status`** style: `surface-*`, `text-*`, `icon-*` for `info`, `success`, `warning`, `danger`.

  Two token choices are contrast-driven rather than aesthetic:

  - `neutral/accent-*` aliases the new `<status>-on-inverse` tokens. On an inverted surface `<status>/default` fails 3:1 in the dark modes (as low as 1.78:1), while `<status>-container` inverts correctly but is only chroma 13–20, leaving the four statuses visually indistinguishable.
  - `neutral/action` aliases `inverse-on-surface`, **not** `inverse-primary`, because `inverse-primary` measures only 3.94:1 against `inverse-surface` in `cru-dark`. The action affordance therefore has to come from weight and underline rather than colour.

  Elevation reuses the existing `elevation/3` effect style; no shadow token was added.

  Verified across all four modes: minimum 4.79:1, zero unbound values.

- [#91](https://github.com/CruGlobal/cornerstone-design-system/pull/91) [`b4b1d5a`](https://github.com/CruGlobal/cornerstone-design-system/commit/b4b1d5ab3d6ea9b03b160cf06d50d7d762132025) Thanks [@rguinee](https://github.com/rguinee)! - Add the `cornerstone-designer` plugin — the designer tier from the persona architecture spec (#67) — with the `see-it-in-figma` prototyping skill (#70) as its content.

  The manifest is a near-copy of `cornerstone-dev`'s, minus the engineering skills: `dependencies` pulls in `cornerstone@cru` for the front door and `figma@claude-plugins-official` for the Figma tooling. No new marketplace field is needed — `allowCrossMarketplaceDependenciesOn: ["claude-plugins-official"]` already landed with `cornerstone-dev`, and cross-marketplace dependencies are blocked at install rather than warned about without it.

  There is deliberately **no `skills` array** in the manifest, unlike `cornerstone-skills`. That plugin needs one because its skills sit two levels deep (`skills/engineering/<name>`), which the default scan doesn't reach. This one's skill is at the conventional `skills/see-it-in-figma/`, and the `skills` field _adds to_ the always-scanned `skills/` directory rather than replacing it, so declaring the path would register the same skill twice.

  `see-it-in-figma` is Cornerstone-authored rather than pulled from a dependency, for the reason #67 moved the contributor personas out of the base tier: a designer install shouldn't carry 25 general engineering skills to satisfy one capability. It is Figma-only and never produces code — a prototype that should become real hands off to Joseph, and says so and stops if he isn't installed. The skill teaches binding to the `Component` and `System` collections instead of raw values (of 87 `_sys.color` roles, only three resolve identically in all four modes), building one frame per `System` mode because brand and theme ride a single collection and can't be toggled independently, and the paint-seeding trap that makes an already-bound layer render the dummy colour you passed. It refuses to create variables, because `/pull-tokens` is namespace-driven and would publish an invented `_cmp/*` variable as a real token. Its deferred list (page-level composition, motion, brand ramps) carries the trigger that would revisit each one.

- [#84](https://github.com/CruGlobal/cornerstone-design-system/pull/84) [`853cd14`](https://github.com/CruGlobal/cornerstone-design-system/commit/853cd14c654490a78990fc96bb4b91cfc93f7340) Thanks [@rguinee](https://github.com/rguinee)! - Add the `cornerstone-dev` plugin — the contributor tier from the persona architecture spec (#67) — and register it in the `cru` marketplace.

  It ships as a bundle-only plugin for now: no agents or skills of its own, just a `dependencies` array pulling in `cornerstone@cru` (the front door), `cornerstone-skills@cru` (the forked engineering skills), and `figma@claude-plugins-official`. Installing it is how a contributor gets all three at once, which is why the tier exists — the four contributor personas move in on top of this in follow-up PRs.

  `allowCrossMarketplaceDependenciesOn: ["claude-plugins-official"]` is added to `marketplace.json` because the `figma` dependency crosses marketplaces, and dependencies on an unlisted marketplace are blocked at install rather than warned about.

- [#54](https://github.com/CruGlobal/cornerstone-design-system/pull/54) [`77c5121`](https://github.com/CruGlobal/cornerstone-design-system/commit/77c5121fd09c9f0ea294a537df44143897f1efdf) Thanks [@rguinee](https://github.com/rguinee)! - Add `_sys.color.primary-strong` and repoint `_cmp.tabs`'s active-tab indicator to it, fixing a WCAG 1.4.11 contrast failure: the indicator's prior color (`primary.default`, brand yellow) sat at 1.46:1 against `action-surface.default` in `cru-light` — well under the 3:1 required for a color-only state indicator. `primary-strong` darkens to `yellow.700` (3.94:1) in `cru-light` only; `cru-dark`, `fl-light`, and `fl-dark` already clear 3:1 with their existing `primary.default` value, so `primary-strong` aliases to the same value there.

- [#86](https://github.com/CruGlobal/cornerstone-design-system/pull/86) [`673d98e`](https://github.com/CruGlobal/cornerstone-design-system/commit/673d98eecd8bd32a6b163148765b6d2464eda3fe) Thanks [@rguinee](https://github.com/rguinee)! - Run CI on every pull request, not only those targeting `main`, and check the changeset gate against each PR's own base.

  The `pull_request: branches: [main]` filter meant a PR based on another feature branch reported **no checks at all** rather than running them — so every intermediate position in a stacked PR was unverified. Push stays filtered to `main` so a branch with an open PR doesn't build twice.

  The changeset gate also ran `changeset status --since=origin/main` regardless of what the PR actually targeted. On a stacked PR that counts every changeset in the whole stack, so a PR that added none of its own passed on an ancestor's. It now compares against `github.event.pull_request.base.ref`, passed through the environment rather than interpolated into the shell, since git permits `$` and `;` in ref names.

- [#93](https://github.com/CruGlobal/cornerstone-design-system/pull/93) [`9c23dbd`](https://github.com/CruGlobal/cornerstone-design-system/commit/9c23dbd2252d9ea336a70acf0f61864080df0bfb) Thanks [@rguinee](https://github.com/rguinee)! - Record the decision brief for the `onboard` / `setup-cornerstone-skills` tier conflict at `docs/analysis/onboard-tier-conflict.md`.

  #75 decided to fold consumer onboarding into a context-aware `setup-cornerstone-skills`. That skill lives in the `cornerstone-skills` plugin, which #67 deliberately kept out of the base tier so a CSS-only consumer would not have 25 general engineering skills installed to satisfy pointers they cannot reach. The base tier's manifest declares no `dependencies` at all — correct per #67 — so the fold would put consumer onboarding somewhere consumers do not install it.

  **Resolved: do not perform the fold.** `onboard` stays a command in the base `cornerstone` plugin, where it already satisfies every reachability requirement today. #75's other half stands unchanged — `design-review` is retired. The cost of not folding is that `commands/` is the older layout and #61's skill migration stays unexecuted for `onboard`, which is cosmetic next to making the guide unreachable for the audience it exists to serve.

- [#92](https://github.com/CruGlobal/cornerstone-design-system/pull/92) [`2c938b0`](https://github.com/CruGlobal/cornerstone-design-system/commit/2c938b02be9683787f7d6ff40e57f4e8e07f4b96) Thanks [@rguinee](https://github.com/rguinee)! - Rewrite the README's Claude Code section around the four plugin tiers, and register `cornerstone-designer` in the `cru` marketplace.

  The section still advertised "a plugin with two commands". One of those commands, `/design-review`, has been deprecated since #75, and there are now four plugins: `cornerstone` (everyone), `cornerstone-designer` (designers), `cornerstone-dev` (contributors), and `cornerstone-skills`, which is only ever installed as a dependency of the contributor tier. Each tier is described by audience and by what installing it pulls in, with the manifests at `plugins/*/.claude-plugin/plugin.json` named as the source of truth — the tiers being installable plugins instead of a list to follow by hand is the decision in #67, and a README table that outranked them would undo it.

  Every dependency now carries its reason, and the two non-base tiers need `figma` for different reasons — the designer tier because `see-it-in-figma` builds in Figma through `use_figma`, the contributor tier because `/pull-tokens` and Joseph's design-to-code path do. A designer never runs `/pull-tokens`, so it isn't why their tier carries it. `cornerstone-skills` is a dependency because the contributor personas name those skills in their own instructions, and `cornerstone` because it carries the front door that routes to a persona at all. The contributor prerequisites no longer walk through installing the Figma plugin by hand — `cornerstone-dev`'s `dependencies` array does that — and keep only the steps that are still a human's: authenticating and restarting.

  Adds the install-time naming note #74 asked for, describing the mechanism #74 actually recorded. Plugin agents are not namespaced, and Claude Code resolves agents by walking its sources in order — built-in, plugin, user settings, project settings — into one map keyed on the agent's name, so a local `sarah` is applied after the plugin's and evicts it. Only one loads, and it is the consumer's. The shadowing is silent because the duplicate-name warning only compares agents from the same source, so a cross-source collision is never reported. The note tells installers to grep their own agent frontmatter for the five persona names before installing, and that renaming theirs is the whole remedy — there is no namespaced name to fall back on.

## 0.5.1

### Other changes

- [#56](https://github.com/CruGlobal/cornerstone-design-system/pull/56) [`dbf7b8b`](https://github.com/CruGlobal/cornerstone-design-system/commit/dbf7b8bdcd81d83feb18eae0a04b0ef35a8319ee) Thanks [@rguinee](https://github.com/rguinee)! - Fix `cru-dark` font families for body, label and button text.

  `_sys.string.font-family.{body,label,button}` aliased `_ref.string.font-family.cru.brand.sans-primary` (Sora, the display face) instead of `sans-secondary` (Inter). `cru-light` had the correct values, so only dark mode was affected — meaning published `cru-dark` rendered all body copy, form labels and button text in a display typeface.

  Figma had the correct values throughout; the repo had drifted.

- [#57](https://github.com/CruGlobal/cornerstone-design-system/pull/57) [`6868fe3`](https://github.com/CruGlobal/cornerstone-design-system/commit/6868fe312ff2c6ce2fb994ac77e3abbdb99ef2c7) Thanks [@rguinee](https://github.com/rguinee)! - Fix `_sys.number.space.none` and `cru-dark` body font weights.

  **`space.none` was not zero.** It aliased `_ref.number.space.2` in `cru-dark`, `fl-light` and `fl-dark` — only `cru-light` was correct — so a token named `none` emitted `2px` in three of four modes. Any component using it for zero padding or gap picked up 2px instead. Now `_ref.number.space.0` everywhere, emitting `0px`.

  **`cru-dark` body font weights** were `500` for `typography.body.{lg,md,sm}` where every other cru mode uses `400`, so dark-mode body copy rendered semi-bold. Now `400`, matching `cru-light`. The `500` weight remains correct for the `fl` modes, where Akkurat needs the extra weight at body sizes.

  After this change all four `sys/number` subtrees match the Figma file exactly.

## 0.5.0

### Other changes

- [#76](https://github.com/CruGlobal/cornerstone-design-system/pull/76) [`1e3069d`](https://github.com/CruGlobal/cornerstone-design-system/commit/1e3069dcd21399aa02fd744816b67cf8a08d4a22) Thanks [@rguinee](https://github.com/rguinee)! - Add the `cornerstone-skills` plugin: 25 general-purpose engineering and productivity skills forked from mattpocock/skills (MIT), scoped to Cornerstone's contributor personas. Two skills renamed (`ask-matt` → `ask`, `setup-matt-pocock-skills` → `setup-cornerstone-skills`) with all cross-references updated.

- [#49](https://github.com/CruGlobal/cornerstone-design-system/pull/49) [`c9d19b5`](https://github.com/CruGlobal/cornerstone-design-system/commit/c9d19b51c9fa9a7b198756f08f58eaa78245e4c4) Thanks [@rguinee](https://github.com/rguinee)! - Add a Material UI theme adapter under `libraries/mui` (new `./mui` export). `createCornerstoneTheme({ brand, mode })` and `cornerstoneThemeOptions()` map Cornerstone `_sys` tokens onto an MUI theme so MUI apps (mpdx-react, give-web) render with Cru / FamilyLife brand colors, typography, and radius. `@mui/material` is an optional peer dependency.

- [#50](https://github.com/CruGlobal/cornerstone-design-system/pull/50) [`e0d0bd8`](https://github.com/CruGlobal/cornerstone-design-system/commit/e0d0bd8adf909f7157f00f33903a2e174de0a3cd) Thanks [@rguinee](https://github.com/rguinee)! - Add 28 new `_sys.color` tokens across all four modes.

  **Status roles** — these complete the status families so components no longer have to reach for a neighbouring token:

  - `on-{information,success,warning,danger}-container` — foreground for content sitting on a `*-container` surface.
  - `{information,success,warning,danger}-outline` — border for a tinted container.
  - `{information,success,warning,danger}-on-inverse` — status colour for use **on an inverted surface** (`inverse-surface`). Needed because `<status>/default` inverts the wrong way there and drops below 3:1 in the dark modes, while `<status>-container` inverts correctly but is too low-chroma to distinguish hues. Each value is the most chromatic ramp step that still clears 4.5:1 against that mode's `inverse-surface`.
  - `success.on-pressed`, `warning.on-pressed` — foreground for the pressed state.

  **Structural roles** introduced by the surface restructure (see the accompanying major changeset for the tokens they replace):

  - `action-surface.{default,hover,pressed,selected}` — interactive surface states.
  - `surface-bright`, `surface-dim`, `surface-variant`, `background` — flattened surface roles.
  - `inverse-surface`, `inverse-surface-dim`, `inverse-on-surface`, `inverse-on-surface-variant`.
  - `disabled.default` — single disabled colour replacing the per-family variants.
  - `outline.dark`.

- [#50](https://github.com/CruGlobal/cornerstone-design-system/pull/50) [`e0d0bd8`](https://github.com/CruGlobal/cornerstone-design-system/commit/e0d0bd8adf909f7157f00f33903a2e174de0a3cd) Thanks [@rguinee](https://github.com/rguinee)! - **BREAKING CHANGE (shipped as `minor` — this package is still pre-1.0, where semver permits breaking changes in a minor release).** Restructure `_sys.color` surface and state tokens, flattening the nested `surface.*` group and removing the `surface-container.*` ramp. Syncs the MOA design-system work from Figma. The following 19 `_sys` tokens are **removed in all four modes** (`cru-light`, `cru-dark`, `fl-light`, `fl-dark`):

  | Removed                                                               | Replacement                                                     |
  | --------------------------------------------------------------------- | --------------------------------------------------------------- |
  | `_sys.color.surface.default`                                          | `_sys.color.action-surface.default`                             |
  | `_sys.color.surface.hover`                                            | `_sys.color.action-surface.hover`                               |
  | `_sys.color.surface.selected`                                         | `_sys.color.action-surface.selected`                            |
  | `_sys.color.surface.bright`                                           | `_sys.color.surface-bright`                                     |
  | `_sys.color.surface.dim`                                              | `_sys.color.surface-dim`                                        |
  | `_sys.color.surface.variant`                                          | `_sys.color.surface-variant`                                    |
  | `_sys.color.surface.inverse-surface`                                  | `_sys.color.inverse-surface`                                    |
  | `_sys.color.surface.inverse-on-surface`                               | `_sys.color.inverse-on-surface`                                 |
  | `_sys.color.surface.inverse-on-surface-variant`                       | `_sys.color.inverse-on-surface-variant`                         |
  | `_sys.color.surface.container`                                        | none — use `surface-variant`                                    |
  | `_sys.color.surface-container.lowest` / `.low` / `.high` / `.highest` | none — use `surface-bright` / `surface-dim` / `surface-variant` |
  | `_sys.color.background.default`                                       | `_sys.color.background`                                         |
  | `_sys.color.primary.disabled`                                         | `_sys.color.disabled.default`                                   |
  | `_sys.color.secondary.disabled`                                       | `_sys.color.disabled.default`                                   |
  | `_sys.color.outline-variant.default` / `.hover`                       | `_sys.color.outline.default` / `.hover`                         |

  Also removes `_cmp.button.secondary.filled.color.surface-focused` (superseded by `surface-focus`).

  Consumers referencing any removed token by its CSS custom property, SCSS variable, or JS export must migrate to the replacement above. `_cmp` tokens shipped in this package were updated in the same change, so components consuming only `_cmp` tokens need no action.

- [#78](https://github.com/CruGlobal/cornerstone-design-system/pull/78) [`8c7111a`](https://github.com/CruGlobal/cornerstone-design-system/commit/8c7111ae14953102cee94c6d5c252b54e95226c5) Thanks [@rguinee](https://github.com/rguinee)! - Bump js-yaml and brace-expansion (transitive dev dependencies) to patch Dependabot security advisories. No token API changes.

- [#47](https://github.com/CruGlobal/cornerstone-design-system/pull/47) [`ddf0e1a`](https://github.com/CruGlobal/cornerstone-design-system/commit/ddf0e1a7b4599953085b3a8cf6dbd3412b205236) Thanks [@rguinee](https://github.com/rguinee)! - Make the `/design-review` command configurable via `$ARGUMENTS` flags: `--passes` (tokens/heuristics/wcag/all), `--scope` (diff/path/Figma/screenshot), `--output` (report/overlay/apply), and `--severity` (minimum severity to surface). Defaults reproduce the prior full-report behavior. `--output overlay` is capability-gated and syncs findings into a project's in-app audit overlay (via `ui_audit:add`) when available, falling back to a report otherwise.

- [#77](https://github.com/CruGlobal/cornerstone-design-system/pull/77) [`0ccb863`](https://github.com/CruGlobal/cornerstone-design-system/commit/0ccb863795f77ff5192d8a33dcd7d537f47017f4) Thanks [@rguinee](https://github.com/rguinee)! - Mark the `/design-review` command deprecated (tokens/accessibility checks are moving to deterministic CI checks — see UIUX-93/96/97/98/100) and remove its now-dangling reference from `/onboard`'s follow-up suggestions. `design-review.md` stays in place for reference; no command is removed.

- [#81](https://github.com/CruGlobal/cornerstone-design-system/pull/81) [`5b16f12`](https://github.com/CruGlobal/cornerstone-design-system/commit/5b16f12dd342ae42a14c2a0301d1e70d4780a8ec) Thanks [@rguinee](https://github.com/rguinee)! - Correct CLAUDE.md's build-pipeline documentation to say Style Dictionary 5.x, matching the dependency bump merged in #48. No functional change.

- [#50](https://github.com/CruGlobal/cornerstone-design-system/pull/50) [`e0d0bd8`](https://github.com/CruGlobal/cornerstone-design-system/commit/e0d0bd8adf909f7157f00f33903a2e174de0a3cd) Thanks [@rguinee](https://github.com/rguinee)! - Retarget `_sys.color` values. No token names change; only what they alias.

  **Status colour accessibility fixes.** Every status pair now meets WCAG AA in all four modes (previous minimums in brackets):

  - `fl-light` / `fl-dark`: `on-<status>-container` had been aliased to the _same_ `_ref` as `<status>-container` for all four statuses, rendering text and icons invisible (1.00:1). Now 13.5–16:1.
  - `fl-light`: `on-<status>` was `contrast/white` over pale mid-tones — danger measured 1.82:1. Now aliases the hue's `/900`, giving 5.8–8.3:1.
  - `cru-dark`: `on-danger` was 3.78:1. Now 4.84:1.
  - 11 `<status>-outline` tokens were aliased identically to their own container across `cru-dark`, `fl-light` and `fl-dark`, so the border was invisible.

  **Dark-mode status retune.** `cru-dark` and `fl-dark` filled status colours were retargeted for consistent perceptual lightness — the L\* spread across the four statuses drops from 18 points to 7. `cru-dark` success moves off the pastel `cru/mint` ramp to `cru/green`, which is what made it read sage; its container and outline moved with it.

  **FamilyLife retune.** `fl-dark` `<status>-container` sat at `hue/900` (L\* 6–15, effectively black) and is now `/800`, or `/600` for `dark-green`. `fl-dark` fills moved off the desaturated dark steps — FL ramps lose chroma as they darken, so anything past `/500` reads muddy. `fl-light` filled L\* spread drops from 37 to 15.

  **MOA colour changes** carried over in the same sync: `cru-light` `secondary.*` moves from `orange` to `graphite`, `link.*` from `navy` to `turquoise`; `cru-dark` `link.*` to `sky`; plus `on-secondary`, `secondary-container` and `on-secondary-container` retargets.

  `_cmp` tokens for `breadcrumb`, `button`, `card`, `links`, `menu` and `paper` were retargeted onto the renamed `_sys` roles in the same change — 18 aliases in total — which is what keeps `npm run validate` passing.

## 0.4.1

### Other changes

- [#45](https://github.com/CruGlobal/cornerstone-design-system/pull/45) [`899379d`](https://github.com/CruGlobal/cornerstone-design-system/commit/899379d873ddf853fdb5af50bca2a7422cc41ccd) Thanks [@rguinee](https://github.com/rguinee)! - Add a Claude Code plugin (`cornerstone@cru`) bundling the `/onboard` and `/design-review` commands, distributed via the `cru` plugin marketplace. Consumers install it with `/plugin marketplace add CruGlobal/cornerstone-design-system` then `/plugin install cornerstone@cru`.

## 0.4.0

### Other changes

- [#43](https://github.com/CruGlobal/cornerstone-design-system/pull/43) [`ba80ca4`](https://github.com/CruGlobal/cornerstone-design-system/commit/ba80ca44719318a2af015502c7cc5791613f3455) Thanks [@rguinee](https://github.com/rguinee)! - Add Cru ministry icon library, `/onboard` and `/design-review` Claude commands, and improved consumer-facing README documentation.

## 0.3.2

### Other changes

- [#40](https://github.com/CruGlobal/cornerstone-design-system/pull/40) [`6f78634`](https://github.com/CruGlobal/cornerstone-design-system/commit/6f786348014a21167afc70ec36feec63be5af45f) Thanks [@rguinee](https://github.com/rguinee)! - Upgrade the npm CLI used in the release workflow from the pinned 11.5.1 to the latest release. npm 11.5.1 is the GA-boundary version with known OIDC trusted-publishing bugs that surface as a misleading `ENEEDAUTH` error during publish; upgrading resolves the authentication failure so the package can publish via trusted publishing.

## 0.3.1

### Other changes

- [#38](https://github.com/CruGlobal/cornerstone-design-system/pull/38) [`b9f3dc8`](https://github.com/CruGlobal/cornerstone-design-system/commit/b9f3dc874c291e54a1ae7ffaf7c933c486138a75) Thanks [@rguinee](https://github.com/rguinee)! - Fix the release pipeline so the package publishes via npm trusted publishing (OIDC). The previous version was versioned but never published because the publish step failed authentication and an empty changeset then blocked the retry. This patch routes the release through the normal changesets flow.

## 0.3.0

### Other changes

- [#35](https://github.com/CruGlobal/cornerstone-design-system/pull/35) [`a8a42b7`](https://github.com/CruGlobal/cornerstone-design-system/commit/a8a42b7d1d39e5a47b785e5a774d7dd22b751ac9) Thanks [@rguinee](https://github.com/rguinee)! - Add DaisyUI theme overrides for `cru-light` and `cru-dark` in `libraries/daisyui.css`

## 0.2.1

### Other changes

- [#30](https://github.com/CruGlobal/cornerstone-design-system/pull/30) [`93b8adc`](https://github.com/CruGlobal/cornerstone-design-system/commit/93b8adcef838f6c033ad2b98ac846697e33dce54) Thanks [@rguinee](https://github.com/rguinee)! - Fix version script to update package-lock.json after changeset version bump.

## 0.2.0

### Other changes

- [#18](https://github.com/CruGlobal/cornerstone-design-system/pull/18) [`70398c8`](https://github.com/CruGlobal/cornerstone-design-system/commit/70398c802785c8d380ee44db2a2c93bd785d58d0) Thanks [@rguinee](https://github.com/rguinee)! - Add diff-detecting Figma token pipeline and initial W3C DTCG token tree: tokens/ref.json, four sys mode files (cru-light, cru-dark, fl-light, fl-dark), and eight cmp files (accordion, breadcrumb, button, card, links, menu, paper, text-field).

- [#26](https://github.com/CruGlobal/cornerstone-design-system/pull/26) [`df30415`](https://github.com/CruGlobal/cornerstone-design-system/commit/df304156da6c6305be5a4327cb6fe7a53f020700) Thanks [@rguinee](https://github.com/rguinee)! - Flatten `on-*` and `*-container` system color tokens to top-level roles

  Previously these tokens were nested under their related role group (e.g. `primary.on-primary`, `primary.primary-container`), which produced doubled CSS variable names like `--sys-color-primary-on-primary` and `--sys-color-primary-primary-container`.

  Following industry convention (Material Design 3, GitHub Primer, Shopify Polaris), `on-*` and `*-container` tokens are independent semantic color roles and are now flat peers at the top of `_sys.color`:

  - `on-primary`, `on-secondary`, `on-information`, `on-success`, `on-warning`, `on-danger`, `on-surface`, `on-surface-variant`, `on-background`
  - `primary-container`, `on-primary-container`, `secondary-container`, `on-secondary-container`, `information-container`, `success-container`, `warning-container`, `danger-container`

  Also renames `warning.error-container` → `warning-container` and `danger.error-container` → `danger-container` for consistency.

  State groups (`default`, `hover`, `pressed`, `focus`, `disabled`) are unaffected and remain nested within their role groups.

  **Migration:** Update any CSS variable references from `--sys-color-{role}-on-{role}` to `--sys-color-on-{role}`, and from `--sys-color-{role}-{role}-container` to `--sys-color-{role}-container`.
