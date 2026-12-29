import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  judgeCommit,
  judgeEdit,
  judgeFigma,
  specialist,
} from "./specialist-guard.js";
import { gitCalls } from "./workspace-guard.js";
import { repoDir } from "./workspace.js";

const LIB = "packages/components/src";
const DOCS = "packages/docs/src/content/docs";

describe("who owns a file", () => {
  const cases = {
    joseph: {
      Sarah: [
        "packages/tokens/tokens/ref.json",
        "packages/components/tools/brands/cru.json",
        `${LIB}/styles/themes/cru.css`,
        `${LIB}/styles/color/palettes/fl.css`,
      ],
      own: [
        `${LIB}/components/tag/tag.ts`,
        `${LIB}/components/tag/tag.styles.ts`,
        `${LIB}/styles/component/size.styles.ts`,
        `${LIB}/styles/utilities/gap.css`,
        `${DOCS}/components/tag.md`,
        "packages/components/scripts/build.js",
      ],
    },
    anna: {
      Joseph: [`${LIB}/components/tag/tag.ts`, `${LIB}/internal/animate.ts`],
      Sarah: ["packages/tokens/tokens/ref.json", `${LIB}/styles/native.css`],
      own: [
        `${DOCS}/components/tag.md`,
        `${DOCS}/resources/accessibility.md`,
        "packages/docs/src/plugins/remark-roadmap.js",
        "packages/components/scripts/agent-skill.js",
      ],
    },
    esther: {
      Joseph: [`${LIB}/components/tag/tag.ts`],
      Sarah: [`${LIB}/styles/themes/cru.css`, "packages/tokens/build.mjs"],
      Anna: [`${DOCS}/components/tag.md`],
      own: [
        `${LIB}/components/tag/tag.test.ts`,
        `${LIB}/internal/test/ax-node.ts`,
        `${DOCS}/resources/accessibility.md`,
        "packages/docs/scripts/check-a11y.js",
      ],
    },
    sarah: {
      Joseph: [
        `${LIB}/components/tag/tag.styles.ts`,
        `${LIB}/internal/parse.ts`,
      ],
      own: [
        "packages/tokens/tokens/ref.json",
        "packages/components/tools/palette.mjs",
        `${LIB}/styles/themes/cru.css`,
        `${DOCS}/components/tag.md`,
      ],
    },
  };
  for (const [name, owners] of Object.entries(cases)) {
    for (const [owner, paths] of Object.entries(owners)) {
      for (const path of paths) {
        it(`${name}: ${path} is ${owner}`, () => {
          const reason = judgeEdit(name, path);
          if (owner === "own") {
            assert.equal(reason, null);
          } else {
            assert.match(reason, new RegExp(`is ${owner}'s`));
          }
        });
      }
    }
  }
});

describe("the persona", () => {
  it("is read from the agent type, and has a file", () => {
    assert.equal(specialist("cornerstone-dev:joseph"), "joseph");
    for (const other of [undefined, "cornerstone:daniel", "general-purpose"]) {
      assert.equal(specialist(other), null);
    }
    for (const name of ["joseph", "anna", "esther", "sarah"]) {
      const file = `plugins/cornerstone-dev/agents/${name}.md`;
      assert.equal(specialist(name), name);
      assert.ok(existsSync(join(repoDir(), file)), file);
    }
  });
});

describe("a commit", () => {
  const TOKEN = "packages/tokens/tokens/ref.json";
  const TAG = `${LIB}/components/tag/tag.ts`;
  const commits = (command, files) =>
    judgeCommit("joseph", gitCalls(command, "/repo"), () => files) !== null;
  const token = [{ path: TOKEN, staged: false }];

  it("is refused when it would hold someone else's file", () => {
    assert.ok(commits("git commit -m x", [{ path: TOKEN, staged: true }]));
    for (const command of [
      "git add -A && git commit -m x",
      "git add . && git commit -m x",
      `git add ${TOKEN} && git commit -m x`,
      "git add packages/tokens && git commit -m x",
      "cd packages/tokens && git add tokens/ref.json && git commit -m x",
      "git commit -am x",
    ]) {
      assert.ok(commits(command, token), command);
    }
  });
  it("goes ahead when it leaves that file out, or commits nothing", () => {
    for (const command of [
      `git add ${TAG} && git commit -m x`,
      "git commit -m x",
      "git add -A && git status",
    ]) {
      assert.ok(!commits(command, token), command);
    }
  });
});

describe("a Figma script", () => {
  const writes = [
    "figma.createComponent()",
    "figma.variables.createVariable('x', c, 'COLOR')",
    "v.setValueForMode(id, value)",
    "node.fills = [paint]",
    "node.remove()",
  ];
  const reads = [
    "return (await figma.variables.getLocalVariablesAsync()).map(v => v.name)",
    "if (node.visible === false) return { fills: node.fills }",
  ];
  it("may read but not write, for Sarah and Joseph", () => {
    for (const name of ["sarah", "joseph"]) {
      writes.forEach((code) => assert.ok(judgeFigma(name, code), code));
      reads.forEach((code) => assert.equal(judgeFigma(name, code), null));
    }
    assert.equal(judgeFigma("anna", writes[0]), null);
  });
});

describe("as a hook", () => {
  const dir = mkdtempSync(join(tmpdir(), "specialist-guard-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd: dir });
  git("init", "-q");
  const put = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  put("package.json", '{ "name": "cornerstone" }');
  put("packages/tokens/tokens/ref.json", "{}");
  const hook = (agent_type, tool_name, tool_input) => {
    const { stdout, stderr } = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./workspace-guard.js", import.meta.url))],
      {
        input: JSON.stringify({ agent_type, tool_name, tool_input, cwd: dir }),
        encoding: "utf8",
      }
    );
    assert.equal(stderr, "");
    return stdout && JSON.parse(stdout).hookSpecificOutput.permissionDecision;
  };
  const edit = { file_path: "packages/tokens/tokens/ref.json" };
  const commit = { command: "git add -A && git commit -m x" };

  it("refuses a specialist's edit and commit, and nobody else's", () => {
    assert.equal(hook("cornerstone-dev:joseph", "Edit", edit), "deny");
    assert.equal(hook("cornerstone-dev:joseph", "Bash", commit), "deny");
    assert.equal(hook("cornerstone-dev:sarah", "Edit", edit), "");
    assert.equal(hook("cornerstone-dev:sarah", "Bash", commit), "");
    assert.equal(hook("cornerstone:daniel", "Edit", edit), "");
    assert.equal(hook(undefined, "Bash", commit), "");
  });
  it("lets a specialist finish a merge", () => {
    writeFileSync(join(dir, ".git/MERGE_HEAD"), "x");
    assert.equal(hook("cornerstone-dev:joseph", "Bash", commit), "");
  });
});
