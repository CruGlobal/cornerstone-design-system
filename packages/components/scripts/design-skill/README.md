# Cornerstone design skill — source & maintenance

This directory is the **hand-maintained source** for the `cornerstone-design` agent skill, the skill
that teaches AI tools _how to design_ with Cornerstone (layouts with `<cs-page>`, theming with
`--cs-*` tokens, and visual composition). It complements the auto-generated `cornerstone` skill, which
documents individual component APIs.

> **Note:** This `README.md` is for maintainers. It is **not** shipped with the skill; the copy step
> deliberately excludes it (only `SKILL.md` and `references/` are published).

## How it works

These files are **plain, static Markdown**. There is no templating, no placeholders, and no generation
step. The build copies this directory verbatim into the dist output, then injects the current package
version into the copied `SKILL.md`'s frontmatter so the skill stays in lockstep with releases.

```
scripts/design-skill/                  ← EDIT THESE (source of truth, in git)
  SKILL.md                               entry point: STEP 0 gate, rules, starting points, Final Pass
  references/
    layouts-page.md                      full-page layouts with <cs-page> + cs-page checklist
    layouts-inpage.md                    sections/widgets/embeds (utilities only)
    theming.md                           themes, palettes, light/dark, brand color, tokens
    composition.md                       spacing, layout-utility guide, typography, surfaces,
                                         companion utilities, custom CSS playbook, polish checklist
    patterns.md                          best-practice recipes
    getting-started.md                   the opinionated default
        │
        ▼  copied verbatim + version injected by scripts/design-skill.js (called by scripts/build.js in npm run build)
dist/unbundled/skills/cornerstone-design/         ← GENERATED, do not edit
dist/bundled/skills/cornerstone-design/     ← GENERATED, do not edit
```

## To make a change

1. Edit the relevant Markdown file in this directory. No placeholders to manage.
2. Run Prettier before the copy, so source and dist stay byte-identical and formatted:

   ```bash
   npx prettier --write 'scripts/design-skill/**/*.md'
   ```

3. Re-copy into dist:

   ```bash
   # Just the design skill (fast):
   node --input-type=module -e 'import { generateDesignSkill } from "./scripts/design-skill.js"; await generateDesignSkill();'

   # …or as part of a full build:
   npm run build
   ```

4. Run the skill verifier (catches drift between hand-authored content and the actual library):

   ```bash
   npm run verify:skills
   ```

**Never edit `dist/unbundled/skills/cornerstone-design/` directly**; every build overwrites it from this source.

## The skill verifier (`npm run verify:skills`)

`scripts/verify-skills.js` cross-checks the skill content against the library so silent drift can't
ship. It runs automatically as part of `npm run verify` (after `build`, before `test`), in CI's
documentation job after it builds the library, and can be run standalone for fast iteration. It catches:

- **A missing or partial build.** Each skill's `SKILL.md`, every file a `SKILL.md` links to, every listed docs page, a
  reference file per component, and `llms.txt` must all be in `dist/unbundled/`, and `dist/bundled/` must hold the same
  agent files. With nothing built it warns at a terminal, so it runs before a first build, and fails in CI, where `CI`
  is set and nobody reads a warning. The release runs it too, after its build and before it publishes
- **Broken `<cs-*>` references** in the skills' Markdown sources, the built skills and `llms.txt`. Each tag must exist in
  `src/components/`
- **Known false claims.** No skill file may match a pattern in the script's `FORBIDDEN_PROSE` list
- **Wrong attribute citations** in the skills' Markdown sources. An attribute cited as `<cs-tag attr>` or `<cs-tag attr="value">` must be a real attribute per the CEM, and its value must be a declared one when the CEM type is a union of only quoted values, with or without `undefined`. A tag may run over several lines. Universal attributes and the `CSS_ONLY_ATTRS` allowlist are skipped. Caught the case where `<cs-tag removable>` should have been `<cs-tag with-remove>`
- **Drift in `<cs-page>`'s API tables** in `layouts-page.md` — every slot, attribute, and CSS custom property cited under `### Slots`, `### Attributes`, and `### CSS custom properties` must exist in `<cs-page>`'s CEM declaration or, for an attribute, in `CSS_ONLY_ATTRS`
- **Broken relative markdown links** between skill files
- **Absolute links into the docs site that name no page**, in the sources, the built skills and `llms.txt`. A broken
  one in generated text comes from the docs page or JSDoc it was built from, or from `agent-skill.js` or `llms.js`.
  Each one must match a page under `packages/docs/src/content/docs/` or a file under `packages/docs/public/`. It is
  checked offline, against the source, so it also fails three kinds of link that work: a route under
  `packages/docs/src/pages/`, a generated file under `/dist/`, such as `llms.txt`, and a redirect in `astro.config.mjs`,
  such as `/resources/llms`. Link a redirect's target instead

If the verifier fails after a library change, fix the citation (or the library) before merging.

## Keeping content accurate

The verifier catches the structural drift (attribute names, `<cs-page>` slot names, links). Some content
still needs hand-maintenance because it's curated by design, not derivable from the CEM:

| If you change…                                                                              | Update                                                                 |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Spacing / font-size / radius / shadow / transition tokens (`src/styles/themes/default.css`) | `references/composition.md` (Spacing, Typography, Surfaces tables)     |
| The set of themes (`src/styles/themes/`) or palettes (`src/styles/color/palettes/`)         | `references/theming.md` (theme/palette lists)                          |
| The `<cs-page>` slots, attributes, or CSS custom properties                                 | `references/layouts-page.md` API tables (verifier catches typos/drift) |
| Layout utility classes (`src/styles/utilities/layout.css`)                                  | `references/composition.md`, `references/layouts-inpage.md`            |
| Companion utility classes (`align-items.css`, `text.css`, `size.css`, etc.)                 | `references/composition.md` (Companion utilities section)              |

The reference tables here are intentionally **curated** (the useful values, not a raw dump of every
sub-token). Keep them that way; for the exhaustive, always-current API, the files already point readers
to the docs site and the `cornerstone` skill.

## Conventions

- Keep `SKILL.md` short; push detail into `references/`. AI tools load references on demand
  (progressive disclosure). When the landing-page skeleton grew SKILL.md past 290 lines, we slimmed by
  pointing at the canonical example in `layouts-page.md`. Apply the same instinct.
- The first thing `SKILL.md` does is the **STEP 0 layout decision gate** (full page → `<cs-page>`;
  a piece of a page → utilities only; layouts nest, so re-answer for each self-contained inner
  container). Keep that gate consistent across every file.
- **Two self-check passes, scoped distinctly.** `SKILL.md`'s **Final Pass** is the **structural**
  review (markup, slot decisions, rule compliance). `composition.md`'s **Polish Checklist** is the
  **visual quality** pass (spacing rhythm, hierarchy, contrast, surface choices). `layouts-page.md`
  has its own `<cs-page>`-specific structural checklist. Don't let items overlap across the three.
- **Custom CSS playbook lives in `composition.md`.** When agents need to write custom CSS, they
  should follow the 7-point playbook (token-only values, semantic-over-palette for dark mode,
  `*-on-*` pairings, `loud`/`normal`/`quiet` as a contrast lever, reusable classes in `<style>`, no
  token re-aliasing, no shadow-DOM-piercing). Point at it from any new section that touches custom
  CSS.
- **Companion utilities are part of the layout story.** When introducing a layout pattern, name the
  applicable companion utility (`cs-align-items-*`, `cs-justify-content-*`, `cs-text-*`, `cs-size-*`,
  `cs-color-text-*`, `cs-visually-hidden`) so agents don't fall back to inline styles.
- All code examples must use real components/attributes and design tokens, never hardcoded `px`/hex.
  The verifier catches attribute errors; the rest is on you.
