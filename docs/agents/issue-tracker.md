# Issue tracker: Flightdeck

Decisions and work for this repo live in Flightdeck, in the UI/UX project (`UIUX`, project id 86). Use the
Flightdeck MCP tools. GitHub issues are only the way in for reports from outside.

## Decisions and work are separate records

- **Flightdeck Decisions: open questions the system needs answered.** A Decision is resolved by answering it, not by
  shipping code. It normally sits under a map. A **standalone decision**, one that serves no larger effort, is
  allowed but should be rare: if two or three pile up around the same subject, that is a map waiting to be
  chartered.
- **Flightdeck work items: implementation, defects, component builds.** A work item is created **once a decision has
  settled that we want the thing built**, not before.
- **A pull request references both** the Decision it acts on (`UIUX DEC-<n>`) and the work item it implements
  (`UIUX-<n>`).

**Do not open a Decision for work you already know you want done.** That is a work item. This includes work that
falls out of a decision: file it as a work item and link it to the Decision.

### Decisions made before the move

Decisions were GitHub issues until 2026-12-28. Each open or answered one was copied to Flightdeck with the tag
`gh-<number>` and a source link back to its issue. Closed issues that never settled a decision were not. To find the Decision behind an old `#182` link, search Decisions for the tag `gh-182`.
The issue keeps the original thread. Record anything new on the Decision.

## GitHub issues are for reports from outside

Both packages are published publicly, so people outside this repo file bugs and requests and have nowhere else to
file them: Flightdeck is internal. Those arrive through the Issue Forms in `.github/ISSUE_TEMPLATE/`, which stamp
**`needs-triage`**.

`needs-triage` is a **transit state, not a resting one.** Route the report to the UI/UX project's Intake queue
(`create_intake_item`), or to a Decision if the shape is genuinely open, then **close the issue with a pointer**.

So the invariant is one sentence, and it stays checkable:

> **Every open GitHub issue is `needs-triage` awaiting routing.**

Any other open issue is in the wrong tracker, and a `needs-triage` issue that has sat for weeks is a report nobody
routed.

## Conventions for Decisions

- **Look first**: `search_decisions(project_id: 86, query: ...)`, or `tag:` for an exact tag.
- **Create**: `create_decision(project_id: 86, title, question, status: "proposed")`. Bodies are Markdown, and raw
  HTML is dropped, so keep tag names such as `<cs-page>` in backticks.
- **Read**: `get_decision`.
- **Answer**: `update_decision` with `decision`, `considered_rejected` and `rationale`, then `status: "decided"`.
- **Change an answer later**: if the change is small, update `decision` and say what changed, when and why under a
  `### Changes since` heading. If a new Decision replaces it, set `status: "superseded"` with `superseded_by_id`.
- **Tags**: `cornerstone` on every one, `p0` to `p3` for the order to work through them, and `milestone-<version>`
  for the release they serve. `update_decision` replaces the whole tag list, so send the existing tags back.
- **Spin out the work**: `promote_decision` creates the work item and links it. The Decision moves to `implemented`
  by itself when that item is done.

Work item descriptions and comments are HTML, not Markdown.

### Who is working it: the `agent:*` tags

A persona runs under a human's account, so Flightdeck shows the human, not the agent. An agent adds its tag when it
picks a Decision up and **removes it on resolve**: `agent:daniel`, `agent:joseph`, `agent:sarah`, `agent:esther`,
`agent:anna`. The tag marks _who is working it now_, not _whose domain it is_.

## Conventions for GitHub issues

- **List what needs routing**: `gh issue list --state open --label needs-triage`
- **Read**: `gh issue view <number> --comments`
- **Close with a pointer**: `gh issue close <number> --comment "..."`

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and
fall back to `gh issue view 42`.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh pr list --state open --json number,title,body,labels,author,authorAssociation,comments` then keep only `authorAssociation` of `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`, or `NONE` (drop `OWNER`/`MEMBER`/`COLLABORATOR`).
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

## When a skill says "publish to the issue tracker"

Create a Decision if it is a question, or a work item if it is work. Never a GitHub issue.

## When a skill says "fetch the relevant ticket"

`UIUX-<n>` is a work item: `get_work_item_by_key`, then `list_comments`. `UIUX DEC-<n>` is a Decision:
`search_decisions`, then `get_decision`. `#<n>` is GitHub: `gh issue view <n> --comments`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a Decision tagged `map`, and its tickets are its sub-decisions.

- **Map**: `create_decision` with the tag `map`, its `question` holding the Notes / Decisions so far / Fog body. It
  stays `proposed` until its destination is reached.
- **Child ticket**: `create_decision` with `parent_id` set to the map. Put `Type: research | prototype | grilling |
  task` on the first line of `question`.
- **Blocking**: Decisions have no blocked-by field. Put `Blocked by: UIUX DEC-<n>` near the top of `question`, and
  link the two with `link_decision(related_ids: ...)`. A ticket is unblocked when every blocker is `decided` or later.
- **Frontier query**: `get_decision` on the map lists its children. Keep the `proposed` ones with no open blocker and
  no `agent:*` tag; lowest key wins.
- **Claim**: add your `agent:*` tag, the session's first write.
- **Resolve**: answer the Decision as above, then add a line and a link to the map's Decisions so far.
