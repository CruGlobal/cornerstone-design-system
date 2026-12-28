import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { judge, splitCommands } from "./merge-guard.js";

const OURS = "https://github.com/CruGlobal/cornerstone-design-system/pull";
const pulls = {
  1: { reviewDecision: "APPROVED" },
  2: { reviewDecision: "REVIEW_REQUIRED" },
  3: { reviewDecision: "APPROVED", labels: [{ name: "needs-human-approval" }] },
  4: { reviewDecision: "APPROVED", headRefName: "changeset-release/main" },
};

/** Runs the guard against the pull requests above, recording each lookup it makes. */
function run(command, overrides = {}) {
  const lookups = [];
  const verdict = judge(command, "/work", {
    pullRequest: (query) => {
      lookups.push(query);
      const number = query.selector ?? "1";
      return {
        number,
        url: `${OURS}/${number}`,
        headRefName: "feature",
        labels: [],
        ...pulls[number],
      };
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

describe("an approved pull request", () => {
  decides("allow", [
    "gh pr merge 1 --auto --merge",
    "gh pr merge",
    "gh pr review 1 --approve",
    "gh api -X PUT repos/CruGlobal/cornerstone-design-system/pulls/1/merge",
  ]);
});

describe("a pull request a person decides", () => {
  decides("ask", [
    "gh pr merge 2 --auto --merge",
    "gh pr merge 3 --auto --merge",
    "gh pr merge --merge 3",
    "gh pr review 3 -a -b 'Looks good'",
    "gh api --method PUT repos/{owner}/{repo}/pulls/3/merge",
    "gh api repos/{owner}/{repo}/pulls/3/reviews -f event=APPROVE",
    "gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'",
  ]);

  it("asks when GitHub cannot be reached", () => {
    const pullRequest = () => {
      throw new Error("offline");
    };
    assert.equal(run("gh pr merge 1", { pullRequest }).decision, "ask");
  });
});

describe("the release pull request", () => {
  decides("deny", [
    "gh pr merge 4 --auto --merge",
    "gh pr review 4 --approve",
    "gh api -X PUT repos/{owner}/{repo}/pulls/4/merge",
    "gh api -X POST repos/{owner}/{repo}/actions/runs/9/approve",
  ]);
  decides("allow", [
    "gh api -X POST repos/{owner}/{repo}/actions/runs/8/approve",
    "gh pr merge 4 --disable-auto",
    "gh pr view 4",
    "gh pr checks 4 --watch",
  ]);
});

describe("a bypass or a publish", () => {
  decides("deny", [
    "gh pr merge 1 --merge --admin",
    "npm publish",
    "npm --workspace packages/tokens publish",
    "cd packages/tokens && npm publish --access public",
  ]);
  decides("allow", [
    "npm publish --dry-run",
    "npm run build",
    "npm view npm publish",
  ]);
});

describe("how a command is written", () => {
  decides("deny", [
    "git fetch && gh pr merge 4",
    "sleep 5; timeout 60 gh pr merge 4",
    "GH_PAGER= /opt/homebrew/bin/gh pr merge 4",
    "if true; then gh pr merge 4; fi",
    "echo $(gh pr merge 4)",
    'bash -c "gh pr merge 4"',
    "gh pr merge \\\n  4 --merge",
    "gh pr merge 3; gh pr merge 4",
    "for n in 1 4; do gh pr merge $n; done",
  ]);
  decides("allow", [
    "echo 'gh pr merge 4'",
    "git commit -m 'Explain gh pr merge 4; and npm publish'",
    "gh pr comment 1 --body-file - <<'END'\ngh pr merge 4\nnpm publish\nEND",
    "true # gh pr merge 4",
  ]);

  it("still reads the command after a heredoc", () => {
    assert.equal(
      run("cat > note <<END\ntext\nEND\ngh pr merge 4").decision,
      "deny"
    );
  });

  it("follows cd, and passes --repo on", () => {
    assert.equal(
      run("cd ~/other && gh pr merge 1").lookups[0].cwd,
      join(homedir(), "other")
    );
    assert.equal(run("gh pr merge 1 -R a/b").lookups[0].repo, "a/b");
  });

  it("leaves another repository's pull requests alone", () => {
    const pullRequest = () => ({ url: "https://github.com/a/b/pull/4" });
    assert.equal(
      run("gh pr merge 4 -R a/b", { pullRequest }).decision,
      "allow"
    );
  });

  it("splits words and commands", () => {
    assert.deepEqual(splitCommands(`a "b c" 'd;e' && f\\ g | h`), [
      ["a", "b c", "d;e"],
      ["f g"],
      ["h"],
    ]);
  });
});

describe("as a hook", () => {
  const hook = (command) =>
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL("./merge-guard.js", import.meta.url))],
      {
        input: JSON.stringify({ cwd: process.cwd(), tool_input: { command } }),
        encoding: "utf8",
      }
    );

  it("prints a PreToolUse decision, and nothing for any other command", () => {
    const { hookSpecificOutput } = JSON.parse(hook("npm publish"));
    assert.equal(hookSpecificOutput.hookEventName, "PreToolUse");
    assert.equal(hookSpecificOutput.permissionDecision, "deny");
    assert.equal(hook("git status"), "");
  });
});
