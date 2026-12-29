# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository. Paths are
relative to the repo root. `packages/components` has its own `CLAUDE.md`; read it before working in there.

## What the code does not say

- **The component themes are the source of truth for design values.** They come from
  `packages/components/tools/brands/` and `packages/components/tools/palette.mjs`. `packages/tokens` is still kept by
  hand and has drifted. It is to be generated from the themes (UIUX-497), so check a value against the themes, and do
  not fix design problems in the token JSON.
- **The two published packages share no variable names.** `@cruglobal/cornerstone-components` uses `--cs-*`.
  `@cruglobal/cornerstone-design-system`, the token package, emits `--ref-*`, `--sys-*` and `--cmp-*`. Ask which one
  someone installed before working out why a variable does not resolve.
- **Real apps use the component library.** As of December 2026, Flightdeck runs it in production and smaller apps have
  started. A breaking change reaches them, so its changeset says what to change.
- **GitHub Pages is set up in Terraform** (`cru-terraform`, `github/CruGlobal/repos/cornerstone-design-system`), not in
  this repo. It deploys from a workflow, because a branch source would run Jekyll and drop Astro's `_astro/` folder.
- **Every documentation URL comes from the `homepage` in `packages/components/package.json`**, through
  `packages/build-tools/site-url.js`. Change the address only there. `check-docs-url.js` catches some typed addresses,
  not all.

## Commands

```sh
npm run verify                                                      # every package's gate; component tests are the slow part
npm run verify   --workspace @cruglobal/cornerstone-components      # one package's gate
npm run verify   --workspace cornerstone-docs-site
npm run validate --workspace @cruglobal/cornerstone-design-system   # the token tree, including its aliasing rules
npx changeset                                                       # add a changeset
```

Run Prettier from inside the package you changed (`npx --no -- prettier --write <file>`). The copy at the root is an
older version that ignores the components package's settings and reformats its files.

## Always

These hold everywhere. Hooks and deny rules back some of them up on a person's machine, and in a cloud session with one
repo. A cloud thread in a Claude Code Project runs neither, so there these sentences are all there is.

- Write a persona's plain name (Esther, Joseph, Sarah, Anna, Daniel) in pull requests, issues, comments and commit
  messages, never with an `@`: strangers own those handles, and a mention notifies them for good.
- Before you call a change done, run the checks for what you changed, and say which ones you did not run. A local hook
  runs the quick ones when you stop, but it is not the gate: CI is.
- Commits carry no Claude attribution: no `Co-Authored-By: Claude` line.
- Never push to a branch after its pull request merges: start a new one from `origin/main`.
- Never throw away uncommitted work in bulk, since git cannot bring it back: no hard reset, no restoring or cleaning a
  whole tree, no dropping a stash, no forced worktree removal. Never force a push either; `--force-with-lease` is fine.
- Never edit a generated file by hand: `packages/components/src/react/`, a package's `CHANGELOG.md`, or the released
  entries on the docs changelog page. Change what it is generated from.
- Load the `figma:figma-use` skill before the first `use_figma` call.
- Joseph, Anna, Esther and Sarah each change only what their persona in `plugins/cornerstone-dev/agents/` owns, and
  hand the rest to its owner.
- A pull request that changes how a component looks or behaves gives the reviewer something to try before it merges: a
  Storybook story once Storybook exists, and until then a page built from the branch.

## Changeset Rules

Every pull request takes a changeset with a real bump and a real description, tooling changes included. Never use
`--empty`. Only Dependabot and lockfile-only pull requests take none, unless one moves a published package's
`dependencies` or `peerDependencies` range. CI checks this and the format, and says what to fix.

Pick the bump by what changes for someone who installs the package:

- **major**: a breaking change, from 1.0 on. That means removing or renaming a `_sys` or `_cmp` token, or part of a
  stable component's public API.
- **minor**: a new token, mode or component. Before 1.0, a breaking change is also a minor, and its changeset starts
  with `Breaking:`.
- **patch**: everything else, such as a value change that keeps its name.

Start the description with one category: `Fixed:`, `Added:`, `Changed:`, `Removed:`, `Breaking:` or `Deprecated:`. The
release sorts entries by it, so a pull request that adds and fixes takes two changesets. Keep it to a line or two on
what changed, because it is copied into every changelog.

The reasoning goes in the pull request description, which each changelog entry links to. A reviewer should be able to
judge the change from it without opening the diff: what moved, what was considered and rejected, and what was verified.

The docs site is not published, but its pages are compiled into the agent skills the component library ships. A change
under `packages/docs/src/content/docs/` takes a bump on `@cruglobal/cornerstone-components`.

## Release Flow

A merge to `main` opens or updates the **"chore: version packages"** pull request. Merging that one publishes to npm, so
it is Cornerstone's deploy, and a maintainer does it by hand: approve the CI run for its current head commit, wait for
`CI gate`, approve the pull request, merge. Every merge to `main` holds a new run and dismisses the approval, so do all
four right before publishing. Never automate them.

Only `release.yml` publishes. An agent never runs `npm publish`, `changeset publish` or `npm run release`;
`npm publish --dry-run` is fine. A package's first version is the one exception, and a maintainer publishes it:
`.claude/rules/release-publishing.md`.

## Where things live

- **Work and decisions**: Flightdeck's UI/UX project (`UIUX`), through the Flightdeck MCP tools. GitHub issues only take
  reports from outside. See `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md`.
- **Terms**: `GLOSSARY-MAP.md` points at one `GLOSSARY.md` per package. See `docs/agents/domain.md`.
- **Standards**: `docs/standards/`, one file per area, each saying which paths it applies to and linking the decision
  behind a rule. Review a branch against them with the `code-review` skill, from a fixed point such as `main`.

## Who approves and merges

A maintainer is anyone with write access. Who did the work decides who approves the pull request. Each Flightdeck work
item carries one tier label, set by a person during planning: `agent-alone` (an agent runs it end to end),
`agent-builds`, also written `agent-paired` (an agent builds it while a named person shapes it), or `human-leads` (only a
person takes it). An agent's pull requests come from the account of the person running it, so GitHub cannot tell them
apart. The `needs-human-approval` label is what marks one a person has to approve.

- **An agent's pull request**, for `agent-alone` or `agent-builds` work: the agent runs `/agent-review:review`
  and posts the report. Once `CI gate` has passed (`gh pr checks <n> --watch`), the report is clean and the bot
  has approved, and `needs-human-approval` is still absent, the agent turns on auto-merge with
  `gh pr merge <n> --auto --merge`. If the repo refuses auto-merge, it leaves the merge to a maintainer. Never
  `--admin` or any other bypass.
- **A contributor's own pull request**, with no agent (`human-leads` work): add `needs-human-approval` when
  opening it. Another maintainer approves it before it merges; only a maintainer with bypass rights may merge without
  that.
- **Any pull request carrying `needs-human-approval`**, whoever added it: a maintainer approves and merges it; an agent
  never does. agent-review adds it for the paths `human_approval` lists in `.claude/review/config.yml`, so an agent
  cannot change its own instructions or guardrails and merge the change. The label does not withdraw an approval the bot
  already gave, so if auto-merge is on, also run `gh pr merge <n> --disable-auto`.
- **The release pull request**: a maintainer approves its CI run, approves it and merges it; an agent never does.

Run a merge or an approval as a plain command by itself, or a local hook refuses it. The hook does not check `CI gate` or
the report, so a command it lets through is not permission.
