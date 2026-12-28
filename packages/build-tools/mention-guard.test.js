import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { PERSONAS, findMention, judge } from "./mention-guard.js";
import { repoDir } from "./workspace.js";

const files = {
  "/work/bad.md": "A question for @Esther about focus.",
  "/work/good.md": "A question for Esther about focus.",
  "/other/bad.md": "cc @joseph",
};
const refused = (command) =>
  judge(command, "/work", (path) => {
    if (!(path in files)) {
      throw new Error("ENOENT");
    }
    return files[path];
  }) !== null;

const decides = (expected, commands) => {
  for (const command of commands) {
    it(`${expected ? "refuses" : "allows"}: ${command.replaceAll(
      "\n",
      "\\n"
    )}`, () => {
      assert.equal(refused(command), expected);
    });
  }
};

describe("the persona list", () => {
  it("names every agent under plugins/", () => {
    const agents = readdirSync(join(repoDir(), "plugins"))
      .flatMap((plugin) => {
        try {
          return readdirSync(join(repoDir(), "plugins", plugin, "agents"));
        } catch {
          return [];
        }
      })
      .map((file) => basename(file, ".md"));
    assert.deepEqual(agents.sort(), PERSONAS);
  });
});

describe("what counts as a mention", () => {
  for (const text of [
    "@Esther",
    "ask @esther.",
    "(@Sarah)",
    "@Anna's page",
    "**@Daniel**",
    "`code` then @Joseph",
    "```\ncode\n```\n@Joseph",
  ]) {
    it(`finds one: ${JSON.stringify(text)}`, () => {
      assert.notEqual(findMention(text), null);
    });
  }
  for (const text of [
    "Esther",
    "`@Esther`",
    "\\`@Esther\\`",
    "```md\nask @Esther\n```",
    "a@esther.com",
    "@esther-smith",
    "@sarahjones",
    "@anna/package",
    "https://example.com/@daniel",
    "@rguinee",
  ]) {
    it(`finds none: ${JSON.stringify(text)}`, () => {
      assert.equal(findMention(text), null);
    });
  }
});

describe("a command that writes to GitHub", () => {
  decides(true, [
    "gh pr create --title 'Ask @Esther' --body-file good.md",
    'gh pr comment 1 --body "cc @Joseph"',
    "gh issue create --body-file - <<'END'\nFor @Sarah\nEND",
    'git commit -m "Fix focus for @Esther"',
    "git commit -F bad.md",
    "gh pr edit 1 --body-file bad.md",
    "gh pr edit 1 --body-file='bad.md'",
    "gh pr create -t Title -F bad.md",
    "gh api repos/a/b/issues/1/comments -F body=@bad.md",
    "gh api repos/a/b/issues/1/comments --input bad.md",
    "cd /other && gh pr comment 1 -F bad.md",
  ]);
  decides(false, [
    "gh pr create --title 'Ask Esther' --body-file good.md",
    "gh pr comment 1 --body 'Names such as `@Esther` ping people'",
    "gh api repos/a/b/issues/1/comments -F body=@good.md",
    "gh api repos/a/b -F draft=false",
    "gh pr edit 1 --body-file missing.md",
    "gh pr comment 1 --body 'Thanks @rguinee'",
  ]);
});

describe("any other command", () => {
  decides(false, [
    "grep -rn '@Esther' docs",
    "gh pr view 1 --json body | grep @Esther",
    "echo 'cc @Joseph' > note.md",
  ]);
});

describe("as a hook", () => {
  const dir = mkdtempSync(join(tmpdir(), "mention-guard-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "body.md"), "cc @Joseph");
  const hook = (command) =>
    spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./mention-guard.js", import.meta.url))],
      {
        input: JSON.stringify({ cwd: dir, tool_input: { command } }),
        encoding: "utf8",
      }
    ).stdout;

  it("refuses a mention in a real file, and prints nothing otherwise", () => {
    const { hookSpecificOutput } = JSON.parse(
      hook("gh pr comment 1 -F body.md")
    );
    assert.equal(hookSpecificOutput.hookEventName, "PreToolUse");
    assert.equal(hookSpecificOutput.permissionDecision, "deny");
    assert.match(hookSpecificOutput.permissionDecisionReason, /body\.md/);
    assert.equal(hook("git status"), "");
  });
});
