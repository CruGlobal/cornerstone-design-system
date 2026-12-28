/**
 * Stops an agent from merging, approving or publishing what the root `CLAUDE.md` leaves to a person.
 *
 * `.claude/settings.json` runs this before every Bash command Claude Code makes in this repo. The rules are
 * "Who approves and merges" and "Release Flow" in `CLAUDE.md`. They depend on the pull request (its branch,
 * labels and review), which a deny rule cannot see, because a deny rule only matches the command's text.
 *
 * - The release pull request: merging it, approving it, or approving its CI run is refused.
 * - `needs-human-approval`, or no approving review yet: the person at the keyboard is asked.
 * - `--admin`, and `npm publish` without `--dry-run`: refused.
 *
 * It reads commands the way an agent writes them. It is a guardrail, not a security boundary: a command built
 * at run time, or run from inside a script file, gets past it. It imports only Node's own modules, so it works
 * in a checkout that has not run `npm ci`.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "CruGlobal/cornerstone-design-system";
/** The branch `changesets/action` opens the "chore: version packages" pull request from. */
const RELEASE_BRANCH = "changeset-release/main";
const HUMAN_LABEL = "needs-human-approval";

const RULES = "The rule is in CLAUDE.md, under";
const deny = (reason) => ({ decision: "deny", reason });
const ask = (reason) => ({ decision: "ask", reason });

/** `command` without the bodies of its heredocs, which are text and not commands. */
function withoutHeredocs(command) {
  const kept = [];
  let end = null;
  for (const line of command.split("\n")) {
    if (end !== null) {
      if (line.trim() === end) {
        end = null;
      }
      continue;
    }
    kept.push(line);
    const opened = line.match(/(?<!<)<<-?\s*(["']?)([A-Za-z_]\w*)\1/);
    if (opened) {
      end = opened[2];
    }
  }
  return kept.join("\n");
}

/** The simple commands in a shell command line, each as its words with the quotes removed. */
export function splitCommands(command) {
  const source = withoutHeredocs(command).replace(/\\\n/g, " ");
  const commands = [];
  let words = [];
  let word = null;
  let quote = null;
  const endWord = () => {
    if (word !== null) {
      words.push(word);
    }
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) {
      commands.push(words);
    }
    words = [];
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (char === "\\" && quote === '"') {
        word += source[++i] ?? "";
      } else {
        word += char;
      }
    } else if (char === "'" || char === '"') {
      quote = char;
      word ??= "";
    } else if (char === "\\") {
      word = (word ?? "") + (source[++i] ?? "");
    } else if (char === "#" && word === null) {
      while (i + 1 < source.length && source[i + 1] !== "\n") {
        i++;
      }
    } else if (/[\n;&|()`]/.test(char)) {
      endCommand();
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word = (word ?? "") + char;
    }
  }
  endCommand();
  return commands;
}

const KEYWORDS = [
  "if",
  "then",
  "elif",
  "else",
  "while",
  "until",
  "do",
  "!",
  "{",
];
const WRAPPERS = [
  "command",
  "env",
  "exec",
  "nohup",
  "time",
  "timeout",
  "xargs",
];

/** The words from the program on, past shell keywords, `NAME=value`, and wrappers such as `timeout 60`. */
function program(words) {
  let i = 0;
  let wrapped = false;
  for (; i < words.length; i++) {
    const word = words[i];
    if (WRAPPERS.includes(basename(word))) {
      wrapped = true;
    } else if (
      !KEYWORDS.includes(word) &&
      !/^\w+=/.test(word) &&
      !(wrapped && /^(-|\d)/.test(word))
    ) {
      break;
    }
  }
  const [name = "", ...args] = words.slice(i);
  return { name: basename(name), args };
}

/** Splits arguments into positional words and flags. `valued` names the flags that take a value. */
function parseArgs(args, valued) {
  const positional = [];
  const flags = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("-") || arg === "-") {
      positional.push(arg);
      continue;
    }
    const equals = arg.startsWith("--") ? arg.indexOf("=") : -1;
    if (equals > 0) {
      flags.push([arg.slice(0, equals), arg.slice(equals + 1)]);
    } else if (valued.includes(arg)) {
      flags.push([arg, args[++i] ?? ""]);
    } else if (valued.includes(arg.slice(0, 2))) {
      flags.push([arg.slice(0, 2), arg.slice(2)]);
    } else {
      flags.push([arg, true]);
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

const NPM_VALUED = ["-w", "--workspace", "--prefix", "--tag", "--access"];

/** Judges merging (`action: "merge"`) or approving (`"approve"`) one pull request. */
function judgePullRequest({ action, selector, repo, cwd }, lookUp) {
  if (/[$`]/.test(`${selector ?? ""}${repo ?? ""}`)) {
    return deny(
      `This guard cannot read a pull request number from a variable. Run the command again with the number written out.`
    );
  }
  let pr;
  try {
    pr = lookUp.pullRequest({ selector, repo, cwd });
  } catch {
    return ask(
      `Could not look up the pull request this would ${action}, so its label and review are unchecked. Go ahead?`
    );
  }
  if (!pr.url.toLowerCase().includes(`github.com/${REPO.toLowerCase()}/`)) {
    return null;
  }
  if (pr.headRefName === RELEASE_BRANCH) {
    return deny(
      `#${pr.number} is the release pull request. A maintainer approves and merges it by hand. ${RULES} "Release Flow".`
    );
  }
  if (pr.labels.some(({ name }) => name === HUMAN_LABEL)) {
    return ask(
      `#${pr.number} carries ${HUMAN_LABEL}, so a maintainer decides. Are you a maintainer who wants to ${action} it?`
    );
  }
  if (action === "merge" && pr.reviewDecision !== "APPROVED") {
    return ask(
      `#${pr.number} has no approving review on its current head. Merge it anyway?`
    );
  }
  return null;
}

function judgeRunApproval({ id, repo, cwd }, lookUp) {
  let branch;
  try {
    branch = lookUp.runBranch({ id, repo, cwd });
  } catch {
    return ask(
      `Could not look up workflow run ${id}. If it is the release pull request's, a maintainer approves it on GitHub. Go ahead?`
    );
  }
  return branch === RELEASE_BRANCH
    ? deny(
        `Run ${id} is the release pull request's CI. A maintainer approves it by hand. ${RULES} "Release Flow".`
      )
    : null;
}

function judgeApi(args, cwd, lookUp) {
  const { positional, values, has } = parseArgs(args, API_VALUED);
  const path = (positional[0] ?? "").replace(/^\//, "");
  const fields = values("-f", "--raw-field", "-F", "--field").join("\n");
  if (path === "graphql") {
    return /mergePullRequest|enablePullRequestAutoMerge|APPROVE\b/.test(fields)
      ? ask(
          `This merges or approves a pull request through GraphQL, which this guard cannot check. Go ahead?`
        )
      : null;
  }
  const [, owner, name, rest] =
    path.match(/^repos\/([^/]+)\/([^/]+)\/(.+)$/) ?? [];
  if (!rest) {
    return null;
  }
  // `{owner}/{repo}` means the repository of the current directory, as leaving the repository out does.
  const repo = owner.startsWith("{") ? undefined : `${owner}/${name}`;
  const method = String(
    values("-X", "--method").at(-1) ??
      (fields || has("--input") ? "POST" : "GET")
  ).toUpperCase();
  const [, selector, verb] =
    rest.match(/^pulls\/([^/]+)\/(merge|reviews)/) ?? [];
  if (verb === "merge" && method === "PUT") {
    return judgePullRequest({ action: "merge", selector, repo, cwd }, lookUp);
  }
  if (verb === "reviews" && /^event=APPROVE$/m.test(fields)) {
    return judgePullRequest({ action: "approve", selector, repo, cwd }, lookUp);
  }
  const [, id] = rest.match(/^actions\/runs\/([^/]+)\/approve$/) ?? [];
  return id && method === "POST"
    ? judgeRunApproval({ id, repo, cwd }, lookUp)
    : null;
}

function judgeGh(args, cwd, lookUp) {
  if (args[0] === "api") {
    return judgeApi(args.slice(1), cwd, lookUp);
  }
  const { positional, values, has } = parseArgs(args, PR_VALUED);
  const [group, verb, selector] = positional;
  const repo = values("-R", "--repo").at(-1);
  if (group !== "pr") {
    return null;
  }
  if (verb === "merge" && !has("--disable-auto")) {
    return has("--admin")
      ? deny(
          `Never merge with --admin or any other bypass. ${RULES} "Who approves and merges".`
        )
      : judgePullRequest({ action: "merge", selector, repo, cwd }, lookUp);
  }
  if (verb === "review" && has("--approve", "-a")) {
    return judgePullRequest({ action: "approve", selector, repo, cwd }, lookUp);
  }
  return null;
}

/**
 * @param {string} command The Bash command about to run.
 * @param {string} cwd The directory it runs in.
 * @param {object} lookUp How to read a pull request and a workflow run from GitHub.
 * @returns {{ decision: "deny" | "ask", reason: string } | null} `null` leaves the command alone.
 */
export function judge(command, cwd, lookUp) {
  let asked = null;
  for (const words of splitCommands(command)) {
    const { name, args } = program(words);
    let verdict = null;
    if (name === "cd" && args[0]) {
      cwd = resolve(cwd, args[0].replace(/^~(?=\/|$)/, homedir()));
    } else if (/^(ba|z)?sh$/.test(name) && /^-\w*c$/.test(args[0] ?? "")) {
      verdict = judge(args[1] ?? "", cwd, lookUp);
    } else if (name === "gh") {
      verdict = judgeGh(args, cwd, lookUp);
    } else if (
      name === "npm" &&
      parseArgs(args, NPM_VALUED).positional[0] === "publish" &&
      !args.includes("--dry-run")
    ) {
      verdict = deny(
        `The release workflow publishes to npm, never an agent. ${RULES} "Release Flow". \`npm publish --dry-run\` is fine.`
      );
    }
    if (verdict?.decision === "deny") {
      return verdict;
    }
    asked ??= verdict;
  }
  return asked;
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
  const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));
  const verdict = judge(input?.command ?? "", cwd, github);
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
