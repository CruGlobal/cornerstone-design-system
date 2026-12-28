/**
 * Stops an agent from merging, approving or publishing what the root `CLAUDE.md` leaves to a person.
 *
 * `.claude/settings.json` runs this before each shell command Claude Code makes. The rules are "Who approves
 * and merges" and "Release Flow" in `CLAUDE.md`. They depend on the pull request (its branch, labels and
 * review), which a deny rule cannot see, because a deny rule only matches the command's text.
 *
 * - Publishing to npm: refused, except `npm publish --dry-run`.
 * - The release pull request: merging it, approving it, or approving its CI run is refused. So is `--admin`.
 * - `needs-human-approval`, or no approving review yet: the person at the keyboard is asked. Removing that
 *   label asks too.
 *
 * It does not parse shell. A merge or an approval has to be a plain command by itself, `gh pr merge 12 --auto
 * --merge` with at most a `cd <path> &&` before it, so that what is checked is what runs. Any other command
 * that contains one is refused, and the agent is told to run it plainly. That errs toward refusing text that
 * only mentions a merge, which the agent can move into a file.
 *
 * It is a guardrail, not a security boundary: a script file, or a GitHub tool other than `gh`, gets past it.
 * It imports only Node's own modules, so it works in a checkout that has not run `npm ci`.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "CruGlobal/cornerstone-design-system";
/** The branch `changesets/action` opens the "chore: version packages" pull request from. */
const RELEASE_BRANCH = "changeset-release/main";
const HUMAN_LABEL = "needs-human-approval";

const deny = (reason) => ({ decision: "deny", reason });
const ask = (reason) => ({ decision: "ask", reason });

/** Flags between a program and its subcommand, each with at most one value. */
const FLAGS = "(?:\\s+-\\S+(?:\\s+[^-\\s]\\S*)??)*";
const PUBLISH = [
  `\\b(npm|pnpm|yarn)${FLAGS}\\s+publish(?![\\w-])[^\\n;&|]*`,
  `\\bchangesets?(/cli)?(@\\S+)?\\s+publish(?![\\w-])`,
  `\\b(npm|pnpm|yarn)${FLAGS}(\\s+run(-script)?${FLAGS})?\\s+release(?![\\w-])`,
].map((pattern) => new RegExp(pattern));

/** `gh`, then any flags, then `words`. */
const ghCommand = (words) =>
  new RegExp(
    `\\bgh\\s+${words.replaceAll(" ", "\\s+(-\\S+\\s+(\\S+\\s+)?)*")}\\b`
  );
const MERGE = ghCommand("pr merge");
const REVIEW = ghCommand("pr review");
const EDIT = ghCommand("(pr|issue) edit");
const API = ghCommand("api");

const APPROVE_FLAG = /\s(--approve|-[a-z]*a[a-z]*)(?=\s|$)/;
const REMOVES_LABEL = new RegExp(`--remove-label[=\\s]\\S*${HUMAN_LABEL}`);
const API_WRITES = /\s(-X|--method|-f|-F|--field|--raw-field|--input)/;
const API_TARGET = new RegExp(
  `pulls/[^\\s/]+/(merge|reviews)|/pulls/.*/merge|actions/runs/.*/approve|labels/${HUMAN_LABEL}`
);
const GRAPHQL_WRITES =
  /mergePullRequest|enablePullRequestAutoMerge|(add|submit)PullRequestReview|removeLabels/;
const GRAPHQL_FILE = /\sgraphql\b.*(--input|=@)/;

/**
 * The command without its quoted text, which is data and not a command, so a commit message may mention a
 * merge. Quoted text is kept whenever it could run (`bash -c`, `$(...)`) or the quoting could be misread
 * (a backslash or a heredoc).
 */
function withoutQuotedText(command) {
  if (/\\|<<|\b(eval|ssh|xargs|(ba|da|k|z)?sh)\b/.test(command)) {
    return command;
  }
  return command.replace(/'[^'\n]*'|"[^"\n`$]*"/g, '""');
}

/** Whether the command holds a merge, an approval or a label removal that has to be checked. */
function isGuarded(command) {
  const code = withoutQuotedText(command);
  return (
    MERGE.test(code) ||
    (REVIEW.test(code) && APPROVE_FLAG.test(code)) ||
    (EDIT.test(code) && REMOVES_LABEL.test(command.replace(/["']/g, ""))) ||
    (API.test(code) &&
      API_WRITES.test(code) &&
      (API_TARGET.test(command) ||
        GRAPHQL_WRITES.test(command) ||
        GRAPHQL_FILE.test(command)))
  );
}

/** The directory and the arguments of a plain `gh` command, or `null` for anything a shell could change. */
function readPlain(command, cwd) {
  const text = command.trim().replace(/\s+2>&1$/, "");
  const [, dir, gh] =
    text.match(/^(?:cd\s+("[^"]+"|'[^']+'|[^\s"']+)\s+&&\s+)?gh\s+(.+)$/) ?? [];
  const bare = text
    .replace(/^cd\s.*?\s&&\s/, "")
    .replace(/'[^']*'/g, "")
    .replace(/"[^"$`]*"/g, "");
  if (!gh || /[;&|<>()$`"'\n#*?]/.test(bare) || /[$`]/.test(dir ?? "")) {
    return null;
  }
  const words = gh.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g);
  const unquote = (word) => word.replace(/"([^"]*)"|'([^']*)'/g, "$1$2");
  const path = dir && unquote(dir).replace(/^~(?=\/|$)/, homedir());
  return { cwd: path ? resolve(cwd, path) : cwd, args: words.map(unquote) };
}

/** Splits arguments into positional words and flags. `valued` names the flags that take a value. */
function parseArgs(args, valued) {
  const positional = [];
  const flags = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("-")) {
      positional.push(arg);
    } else if (arg.startsWith("--")) {
      const [name, ...value] = arg.split("=");
      const next = valued.includes(name) ? args[i + 1] : true;
      i += value.length === 0 && valued.includes(name) ? 1 : 0;
      flags.push([name, value.length > 0 ? value.join("=") : next]);
    } else {
      // A cluster such as `-ab text`: each letter is a flag, and the first that takes a value ends it.
      for (let j = 1; j < arg.length; j++) {
        const name = `-${arg[j]}`;
        if (valued.includes(name)) {
          flags.push([name, arg.slice(j + 1).replace(/^=/, "") || args[++i]]);
          break;
        }
        flags.push([name, true]);
      }
    }
  }
  const values = (...names) =>
    flags.filter(([name]) => names.includes(name)).map(([, value]) => value);
  return { positional, values, has: (...names) => values(...names).length > 0 };
}

const PR_VALUED = [
  ...["-R", "--repo", "-b", "--body", "-F", "--body-file", "-t", "--subject"],
  ...["-A", "--author-email", "--match-head-commit"],
];
const API_VALUED = [
  ...["-X", "--method", "-f", "--raw-field", "-F", "--field", "-H", "--header"],
  ...["-q", "--jq", "-t", "--template", "--input", "--hostname", "--cache"],
  ...["-p", "--preview"],
];

/** Judges merging or approving one pull request. */
function judgePullRequest({ action, admin, ...query }, lookUp) {
  let pr;
  try {
    pr = lookUp.pullRequest(query);
  } catch {
    return ask(
      `Could not look up the pull request this would ${action}, so its branch, label and review are unchecked. Go ahead?`
    );
  }
  if (!pr.url.toLowerCase().includes(`github.com/${REPO.toLowerCase()}/`)) {
    return null;
  }
  if (admin) {
    return deny(
      `Never merge with --admin or any other bypass. See "Who approves and merges" in CLAUDE.md.`
    );
  }
  if (pr.headRefName === RELEASE_BRANCH) {
    return deny(
      `#${pr.number} is the release pull request. A maintainer approves and merges it by hand. See "Release Flow" in CLAUDE.md.`
    );
  }
  if (pr.labels.some(({ name }) => name === HUMAN_LABEL)) {
    return ask(
      `#${pr.number} carries ${HUMAN_LABEL}, so a maintainer decides. Are you a maintainer who wants to ${action} it?`
    );
  }
  if (pr.reviewDecision !== "APPROVED") {
    return ask(
      `#${pr.number} has no approving review on its current head. Do you want to ${action} it?`
    );
  }
  return null;
}

function judgeRunApproval({ id, repo, cwd }, lookUp) {
  let branch;
  try {
    branch = lookUp.runBranch({ id, repo, cwd });
  } catch {
    branch = undefined;
  }
  if (!branch) {
    return ask(
      `Could not look up workflow run ${id}. A maintainer approves the release pull request's run by hand. Go ahead?`
    );
  }
  const ours = !repo || repo.toLowerCase() === REPO.toLowerCase();
  return ours && branch === RELEASE_BRANCH
    ? deny(
        `Run ${id} is the release pull request's CI. A maintainer approves it by hand. See "Release Flow" in CLAUDE.md.`
      )
    : null;
}

function judgeApi(args, cwd, lookUp) {
  const { positional, values, has } = parseArgs(args, API_VALUED);
  const path = positional[0] ?? "";
  if (path === "graphql") {
    return ask(
      `This GraphQL call may merge or approve a pull request, or remove its label, and this guard cannot check which. Go ahead?`
    );
  }
  const [, owner, name, rest] =
    path.match(/^\/?repos\/([^/]+)\/([^/]+)\/(.+)$/) ?? [];
  if (!rest) {
    return ask(`This guard cannot read the path "${path}". Go ahead?`);
  }
  // `{owner}/{repo}` means the repository of the current directory, as leaving the repository out does.
  const repo = owner.startsWith("{") ? undefined : `${owner}/${name}`;
  const fields = values("-f", "--raw-field", "-F", "--field");
  const method = String(
    values("-X", "--method").at(-1) ??
      (fields.length > 0 || has("--input") ? "POST" : "GET")
  ).toUpperCase();
  const [, selector, verb] =
    rest.match(/^pulls\/([^/]+)\/(merge|reviews)/) ?? [];
  if (verb === "merge" && method === "PUT") {
    return judgePullRequest({ action: "merge", selector, repo, cwd }, lookUp);
  }
  // A body read from a file cannot be seen here, so it is judged as an approval.
  const approves =
    has("--input") || fields.some((field) => /^event=(APPROVE|@)/.test(field));
  if (verb === "reviews" && method !== "GET" && approves) {
    return judgePullRequest({ action: "approve", selector, repo, cwd }, lookUp);
  }
  const [, id] = rest.match(/^actions\/runs\/([^/]+)\/approve$/) ?? [];
  if (id && method === "POST") {
    return judgeRunApproval({ id, repo, cwd }, lookUp);
  }
  return method === "DELETE" && rest.endsWith(`/labels/${HUMAN_LABEL}`)
    ? askToRemoveLabel
    : null;
}

const askToRemoveLabel = ask(
  `This removes ${HUMAN_LABEL}, which marks a pull request a maintainer has to decide. Are you a maintainer who wants it off?`
);

/**
 * @param {string} command The shell command about to run.
 * @param {string} cwd The directory it runs in.
 * @param {object} lookUp How to read a pull request and a workflow run from GitHub.
 * @returns {{ decision: "deny" | "ask", reason: string } | null} `null` leaves the command alone.
 */
export function judge(command, cwd, lookUp) {
  const joined = command.replace(/\\\r?\n/g, " ");
  const code = withoutQuotedText(joined);
  const publish = PUBLISH.map((pattern) => code.match(pattern)?.[0]).find(
    (found) => found && !/\s--dry-run(?=\s|$)/.test(found)
  );
  if (publish) {
    return deny(
      `The release workflow publishes to npm, never an agent. See "Release Flow" in CLAUDE.md. \`npm publish --dry-run\` is fine. If this is only text, write it to a file with the Write tool and pass the file.`
    );
  }
  if (!isGuarded(joined)) {
    return null;
  }
  const plain = readPlain(joined, cwd);
  if (!plain) {
    return deny(
      `Run a merge, an approval or a ${HUMAN_LABEL} removal as a plain command by itself, with the number written out, such as \`gh pr merge 12 --auto --merge\`. Only \`cd <path> &&\` may come before it. If this is only text, write it to a file with the Write tool and pass the file.`
    );
  }
  if (plain.args[0] === "api") {
    return judgeApi(plain.args.slice(1), plain.cwd, lookUp);
  }
  const { positional, values, has } = parseArgs(plain.args, PR_VALUED);
  const [, verb, selector] = positional;
  const query = {
    selector,
    repo: values("-R", "--repo").at(-1),
    cwd: plain.cwd,
  };
  if (verb === "edit") {
    return askToRemoveLabel;
  }
  if (verb === "merge") {
    return has("--disable-auto")
      ? null
      : judgePullRequest(
          { action: "merge", admin: has("--admin"), ...query },
          lookUp
        );
  }
  return has("--approve", "-a")
    ? judgePullRequest({ action: "approve", ...query }, lookUp)
    : null;
}

const gh = (args, cwd) =>
  JSON.parse(
    execFileSync("gh", args, {
      cwd,
      encoding: "utf8",
      timeout: 10_000,
      stdio: ["ignore", "pipe", "pipe"],
    })
  );

const github = {
  pullRequest: ({ selector, repo, cwd }) =>
    gh(
      [
        ...["pr", "view", ...(selector ? [selector] : [])],
        ...(repo ? ["--repo", repo] : []),
        ...["--json", "number,url,headRefName,labels,reviewDecision"],
      ],
      cwd
    ),
  runBranch: ({ id, repo, cwd }) =>
    gh(["api", `repos/${repo ?? "{owner}/{repo}"}/actions/runs/${id}`], cwd)
      .head_branch,
};

function main() {
  let verdict;
  try {
    const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));
    verdict = judge(input?.command ?? "", cwd, github);
  } catch (error) {
    // Without a decision the command would run unchecked.
    verdict = ask(`The merge guard failed: ${error.message}. Run this anyway?`);
  }
  if (verdict) {
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: verdict.decision,
          permissionDecisionReason: verdict.reason,
        },
      })
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
