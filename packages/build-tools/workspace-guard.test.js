import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  judgeEdit,
  judgePush,
  loadedFigmaUse,
  pushes,
} from "./workspace-guard.js";
import { repoDir } from "./workspace.js";

const url = "https://github.com/CruGlobal/cornerstone-design-system/pull/1";
const pulls = {
  merged: [{ number: 1, state: "MERGED", url }],
  reopened: [
    { number: 1, state: "MERGED", url },
    { number: 2, state: "OPEN", url },
  ],
  closed: [{ number: 1, state: "CLOSED", url }],
  elsewhere: [
    { number: 1, state: "MERGED", url: "https://github.com/a/b/pull/1" },
  ],
};
/** `/merged` has the merged branch checked out, and every other directory has a new one. */
const push = (command, cwd = "/work") =>
  judgePush(command, cwd, {
    currentBranch: (dir) => (dir === "/merged" ? "merged" : "fresh"),
    pullRequests: (branch) => pulls[branch] ?? [],
  })?.decision ?? "allow";

describe("a push", () => {
  for (const command of [
    "git push origin merged",
    "git push -u origin HEAD:merged",
    "git push --force-with-lease origin +merged 2>&1 | tail -1",
    "git push origin fresh merged",
    "cd /merged && git push",
    "cd /merged && git commit -m 'x' && git push -q",
    "git -C /merged push",
    "git switch merged && git push",
  ]) {
    it(`is refused after the merge: ${command}`, () => {
      assert.equal(push(command), "deny");
    });
  }
  for (const command of [
    "git push",
    "git push -u origin fresh",
    "git push origin reopened",
    "git push origin closed",
    "git push origin elsewhere",
    "git push origin main",
    "git push origin --delete merged",
    "git push origin :merged",
    "cd /merged && git switch -c fresh origin/main && git push -u origin HEAD",
    "cd /merged && git commit -m 'then git push origin merged'",
    "cd /merged && git status",
  ]) {
    it(`goes ahead: ${command}`, () => {
      assert.equal(push(command), "allow");
    });
  }

  it("goes ahead when GitHub cannot be reached", () => {
    const pullRequests = () => {
      throw new Error("offline");
    };
    const verdict = judgePush("git push origin merged", "/", { pullRequests });
    assert.equal(verdict, null);
  });

  it("reads the directory and the branch", () => {
    assert.deepEqual(pushes('cd "/a b" && git push -o ci.skip origin x', "/"), [
      { dir: "/a b", branch: "x" },
    ]);
  });
});

describe("an edit", () => {
  const edit = (path) =>
    judgeEdit(join("/repo", path), () => "/repo")?.decision ?? "allow";

  it("is refused in a generated file", () => {
    assert.equal(edit("packages/components/src/react/button/index.ts"), "deny");
    assert.equal(edit("packages/components/CHANGELOG.md"), "deny");
    assert.equal(edit("packages/tokens/CHANGELOG.md"), "deny");
  });
  it("is asked about on the changelog page", () => {
    const page = "packages/docs/src/content/docs/resources/changelog.md";
    assert.equal(edit(page), "ask");
  });
  it("goes ahead elsewhere", () => {
    assert.equal(edit("packages/components/src/components/a.ts"), "allow");
    assert.equal(
      judgeEdit("/x/packages/a/CHANGELOG.md", () => null),
      null
    );
  });
  it("finds this repo's root by itself", () => {
    const file = join(repoDir(), "packages/components/CHANGELOG.md");
    assert.equal(judgeEdit(file).decision, "deny");
  });
});

describe("the figma-use skill", () => {
  const line = (content) => JSON.stringify({ message: { content } });
  const skill = (name) =>
    line([{ type: "tool_use", name: "Skill", input: { skill: name } }]);

  it("counts when Claude or the person loads it", () => {
    assert.ok(loadedFigmaUse(`{}\n${skill("figma:figma-use")}`));
    assert.ok(
      loadedFigmaUse(line("<command-name>/figma:figma-use</command-name>"))
    );
  });
  it("does not count when it is only mentioned, or is another skill", () => {
    assert.ok(!loadedFigmaUse(line("load figma:figma-use first")));
    assert.ok(!loadedFigmaUse(skill("figma:figma-use-slides")));
    assert.ok(!loadedFigmaUse("not json figma-use"));
  });
});

describe("as a hook", () => {
  const dir = mkdtempSync(join(tmpdir(), "workspace-guard-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "s/subagents"), { recursive: true });
  const load = JSON.stringify({
    message: {
      content: [
        {
          type: "tool_use",
          name: "Skill",
          input: { skill: "figma:figma-use" },
        },
      ],
    },
  });
  writeFileSync(join(dir, "s.jsonl"), load);
  writeFileSync(join(dir, "s/subagents/agent-a.jsonl"), "{}");
  const hook = (input) => {
    const { stdout } = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./workspace-guard.js", import.meta.url))],
      { input: JSON.stringify({ cwd: repoDir(), ...input }), encoding: "utf8" }
    );
    return stdout && JSON.parse(stdout).hookSpecificOutput.permissionDecision;
  };

  it("refuses an edit to a generated file, by relative path too", () => {
    const file_path = "packages/components/CHANGELOG.md";
    assert.equal(
      hook({ tool_name: "Edit", tool_input: { file_path } }),
      "deny"
    );
    assert.equal(
      hook({ tool_name: "Bash", tool_input: { command: "git status" } }),
      ""
    );
  });
  it("judges a subagent by its own transcript", () => {
    const call = {
      tool_name: "mcp__plugin_figma_figma__use_figma",
      tool_input: { code: "" },
      session_id: "s",
      transcript_path: join(dir, "s.jsonl"),
    };
    assert.equal(hook(call), "");
    assert.equal(hook({ ...call, agent_id: "a" }), "deny");
  });
});
