import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { judge } from "./merge-guard.js";

const OURS = "https://github.com/CruGlobal/cornerstone-design-system/pull";
/** 1 is ready, 2 has no approval, 3 waits on a person, 4 is the release. */
const pulls = {
  1: { reviewDecision: "APPROVED" },
  2: { reviewDecision: "REVIEW_REQUIRED" },
  3: { reviewDecision: "APPROVED", labels: [{ name: "needs-human-approval" }] },
  4: { reviewDecision: "APPROVED", headRefName: "changeset-release/main" },
};
const pull = (number = "1") => ({
  number: Number(number),
  url: `${OURS}/${number}`,
  headRefName: "feature",
  labels: [],
  ...pulls[number],
});

/** Runs the guard against the pull requests above, recording each lookup it makes. */
function run(command, overrides = {}) {
  const lookups = [];
  const verdict = judge(command, "/work", {
    pullRequest: (query) => {
      lookups.push(query);
      return pull(query.selector);
    },
    runBranch: ({ id }) => (id === "9" ? "changeset-release/main" : "feature"),
    ...overrides,
  });
  return { decision: verdict?.decision ?? "allow", lookups };
}

const decides = (expected, commands) => {
  for (const command of commands) {
    it(`${expected}: ${command.replaceAll("\n", "\\n")}`, () => {
      assert.equal(run(command).decision, expected);
    });
  }
};
const offline = () => {
  throw new Error("offline");
};

describe("a pull request that is ready", () => {
  decides("allow", [
    "gh pr merge 1 --auto --merge",
    "gh pr merge 1 --auto --merge 2>&1",
    "gh pr merge",
    "gh pr review 1 --approve",
    "gh api -X PUT repos/CruGlobal/cornerstone-design-system/pulls/1/merge",
  ]);
});

describe("a pull request a person decides", () => {
  decides("ask", [
    "gh pr merge 2 --auto --merge",
    "gh pr merge 3 --auto --merge",
    "gh pr merge -mt 'A title' 3",
    "gh pr review 2 --approve",
    "gh pr review 3 -a -b 'Looks good; ship it'",
    'gh pr review 3 -ab "LGTM"',
    "gh api --method PUT 'repos/{owner}/{repo}/pulls/3/merge'",
    "gh api repos/{owner}/{repo}/pulls/3/reviews -f event=APPROVE",
    "gh api repos/{owner}/{repo}/pulls/3/reviews --input review.json",
    "gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'",
    "gh api graphql -F query=@merge.graphql",
  ]);

  it("asks when GitHub cannot be reached", () => {
    const overrides = { pullRequest: offline, runBranch: offline };
    assert.equal(run("gh pr merge 1", overrides).decision, "ask");
    assert.equal(
      run(
        "gh api -X POST repos/{owner}/{repo}/actions/runs/9/approve",
        overrides
      ).decision,
      "ask"
    );
  });
});

describe("the needs-human-approval label", () => {
  decides("ask", [
    "gh pr edit 3 --remove-label needs-human-approval",
    'gh pr edit 3 --remove-label "needs-human-approval"',
    "gh api -X DELETE repos/{owner}/{repo}/issues/3/labels/needs-human-approval",
  ]);
  decides("allow", [
    "gh pr edit 3 --add-label needs-human-approval",
    "gh pr edit 3 --remove-label bug",
  ]);
});

describe("the release pull request", () => {
  decides("deny", [
    "gh pr merge 4 --auto --merge",
    "gh pr review 4 --approve",
    'gh pr review 4 -ab "LGTM"',
    "gh api -X PUT repos/{owner}/{repo}/pulls/4/merge",
    "gh api repos/{owner}/{repo}/pulls/4/reviews --input review.json",
    "gh api -X POST repos/{owner}/{repo}/actions/runs/9/approve",
  ]);
  decides("allow", [
    "gh api -X POST repos/{owner}/{repo}/actions/runs/8/approve",
    "gh pr merge 4 --disable-auto",
    "gh pr view 4",
    "gh pr checks 4 --watch",
    "gh pr review 4 --comment -b 'A note'",
    "gh api repos/{owner}/{repo}/pulls/4/reviews | jq length",
  ]);
});

describe("a bypass or a publish", () => {
  decides("deny", [
    "gh pr merge 1 --merge --admin",
    "npm publish",
    "npm --workspace packages/tokens publish",
    "npm -C packages/tokens publish",
    "cd packages/tokens && npm publish --access public",
    "npm publish; npm publish --dry-run",
    "npx changeset publish",
    "npx -y changeset publish",
    "npx @changesets/cli@2 publish",
    "npm exec changeset publish",
    "npm run release",
  ]);
  decides("allow", [
    "npm publish --dry-run",
    "cd packages/tokens && npm publish --dry-run",
    "npm run build",
    "npx changeset status",
    "npm ci && agent-review run-dir --release review",
    "npm test -- publish",
    "git commit -m 'Explain npm publish'",
  ]);
});

describe("a merge that is not a plain command by itself", () => {
  // Number 1 is ready to merge, so a "deny" here is about the form alone.
  decides("deny", [
    'out="$(gh pr merge 1 --merge 2>&1)"',
    "echo $(gh pr merge 1)",
    "echo `gh pr merge 1`",
    "echo 1 | xargs gh pr merge --merge",
    "for n in 1 2; do gh pr merge $n; done",
    "gh pr merge $N",
    'gh api -X PUT "repos/$REPO/pulls/1/merge"',
    'gh api -X POST "repos/$REPO/actions/runs/8/approve"',
    "gh pr checks 1 --watch && gh pr merge 1",
    "sleep 5; gh pr merge 1",
    "git fetch\ngh pr merge 1",
    "timeout 60 gh pr merge 1",
    "sudo gh pr merge 1",
    "GH_REPO=a/b gh pr merge 1",
    "(cd /tmp); gh pr merge 1",
    'cd "$DIR" && gh pr merge 1',
    'bash -euo pipefail -c "gh pr merge 1"',
    "bash <<'END'\ngh pr merge 1\nEND",
    "eval 'gh pr merge 1'",
    "echo $((1<<n))\ngh pr merge 1",
    "echo $'it\\'s'; gh pr merge 1",
    "# don't\ngh pr merge 1 # it's",
  ]);
  decides("allow", [
    "echo 'gh pr merge 4'",
    'grep -rn "gh pr merge" docs | head',
    "git commit -m 'Explain gh pr merge 4 --admin' && git push",
    "gh pr create --title 'Guard gh pr merge' --body-file body.md",
  ]);
});

describe("which pull request is looked up", () => {
  it("follows a line continuation, cd and --repo", () => {
    const [first] = run("cd ~/other && gh pr merge 1 -R a/b").lookups;
    assert.deepEqual(first, {
      selector: "1",
      repo: "a/b",
      cwd: join(homedir(), "other"),
    });
    assert.equal(run("gh pr merge \\\n  4 --merge").decision, "deny");
  });

  it("leaves another repository's pull requests alone", () => {
    const pullRequest = () => ({ url: "https://github.com/a/b/pull/4" });
    for (const command of [
      "gh pr merge 4 -R a/b",
      "gh pr merge 4 --admin -R a/b",
    ]) {
      assert.equal(run(command, { pullRequest }).decision, "allow");
    }
  });
});

describe("as a hook", () => {
  // A stand-in for `gh` that answers from the pull requests above and logs how it was called.
  const dir = mkdtempSync(join(tmpdir(), "merge-guard-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  const log = join(dir, "calls");
  const answers = JSON.stringify({
    4: pull("4"),
    run: { head_branch: "changeset-release/main" },
  });
  writeFileSync(
    join(dir, "gh"),
    `#!${process.execPath}
const args = process.argv.slice(2);
require("node:fs").writeFileSync(${JSON.stringify(log)}, JSON.stringify(args));
const answers = ${answers};
console.log(JSON.stringify(args[0] === "api" ? answers.run : answers[args[2]]));
`,
    { mode: 0o755 }
  );
  const hook = (input) => {
    const { stdout } = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./merge-guard.js", import.meta.url))],
      {
        input,
        encoding: "utf8",
        env: { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}` },
      }
    );
    return stdout && JSON.parse(stdout).hookSpecificOutput;
  };
  const call = (command) =>
    hook(JSON.stringify({ cwd: dir, tool_input: { command } }));

  it("asks gh for the fields it judges, and refuses the release", () => {
    const output = call("gh pr merge 4 --merge");
    assert.equal(output.hookEventName, "PreToolUse");
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /release pull request/);
    assert.deepEqual(JSON.parse(readFileSync(log, "utf8")), [
      ...["pr", "view", "4", "--json"],
      "number,url,headRefName,labels,reviewDecision",
    ]);
  });

  it("reads a run's branch, and refuses the release's", () => {
    const output = call(
      "gh api -X POST repos/{owner}/{repo}/actions/runs/9/approve"
    );
    assert.equal(output.permissionDecision, "deny");
    assert.deepEqual(JSON.parse(readFileSync(log, "utf8")), [
      "api",
      "repos/{owner}/{repo}/actions/runs/9",
    ]);
  });

  it("prints nothing for any other command, and asks when it fails", () => {
    assert.equal(call("git status"), "");
    assert.equal(hook("not json").permissionDecision, "ask");
  });
});
