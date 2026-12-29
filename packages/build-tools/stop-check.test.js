import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { changedFiles, checksFor, decide, readSession } from "./stop-check.js";

const top = realpathSync(mkdtempSync(join(tmpdir(), "stop-check-")));
after(() => rmSync(top, { recursive: true, force: true }));

const at = (seconds) => new Date(Date.UTC(2026, 0, 1, 0, 0, seconds));
const line = (seconds, role, content, more = {}) =>
  JSON.stringify({
    type: role,
    timestamp: seconds === null ? undefined : at(seconds).toISOString(),
    message: { role, content },
    ...more,
  });
const call = (id, name, input) => [{ type: "tool_use", id, name, input }];
const result = (id) => [
  { type: "tool_result", tool_use_id: id, content: "ok" },
];

describe("readSession", () => {
  it("reads edits and timed commands, subagents included", () => {
    const transcript = join(top, "s.jsonl");
    mkdirSync(join(top, "s/subagents"), { recursive: true });
    writeFileSync(
      transcript,
      [
        line(1, "assistant", call("a", "Bash", { command: "npm test" }), {
          cwd: "/r",
        }),
        line(9, "user", result("a")),
        line(
          10,
          "assistant",
          call("b", "Bash", { command: "sleep 9", run_in_background: true })
        ),
        line(11, "user", result("b")),
        // What a compacted transcript repeats.
        line(null, "assistant", call("a", "Bash", { command: "npm test" })),
        "not json",
      ].join("\n")
    );
    writeFileSync(
      join(top, "s/subagents/agent-1.jsonl"),
      line(5, "assistant", call("c", "Edit", { file_path: "/r/x.ts" }))
    );
    const { edits, commands } = readSession(transcript);
    assert.deepEqual([...edits], ["/r/x.ts"]);
    assert.equal(commands.length, 2);
    assert.equal(commands[0].cwd, "/r");
    assert.equal(commands[0].end, at(9).getTime());
    assert.equal(commands[1].end, Infinity);
  });
});

describe("changedFiles", () => {
  const main = join(top, "cornerstone");
  const tree = join(top, "wt/feature");
  const git = (cwd, ...args) =>
    execFileSync(
      "git",
      ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args],
      { cwd, stdio: "ignore" }
    );
  mkdirSync(main);
  git(main, "init", "-b", "main");
  for (const name of ["old.js", "mine.js", "theirs.js"]) {
    writeFileSync(join(main, name), "1");
  }
  git(main, "add", ".");
  git(main, "commit", "-m", "x");
  git(main, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(main, "worktree", "add", tree, "-b", "feature");
  const write = (name, seconds) => {
    writeFileSync(join(tree, name), "2");
    utimesSync(join(tree, name), at(seconds), at(seconds));
  };
  write("mine.js", 20);
  write("new.js", 20);
  write("theirs.js", 50);
  const during = (command, cwd = main) => ({
    edits: new Set(),
    commands: [
      { command, cwd, start: at(10).getTime(), end: at(30).getTime() },
    ],
  });

  it("finds what was written while a command that names the checkout ran", () => {
    for (const command of [`cd ${tree} && x`, "cd ../wt/feature && x"]) {
      assert.deepEqual(changedFiles(tree, main, during(command)), [
        "mine.js",
        "new.js",
      ]);
    }
  });

  it("finds what was written by a command that ran inside it", () => {
    assert.deepEqual(changedFiles(tree, main, during("x", `${tree}/a`)), [
      "mine.js",
      "new.js",
    ]);
  });

  it("finds a file the session edited, whenever it was written", () => {
    const session = {
      edits: new Set([join(tree, "theirs.js")]),
      commands: [],
    };
    assert.deepEqual(changedFiles(tree, main, session), ["theirs.js"]);
  });

  it("keeps a file once it is committed", () => {
    git(tree, "add", "mine.js");
    git(tree, "commit", "-m", "y");
    assert.ok(statSync(join(tree, "mine.js")));
    assert.ok(changedFiles(tree, main, during("x", tree)).includes("mine.js"));
  });

  it("leaves a checkout alone that the session never named", () => {
    for (const command of ["ls", "cd ../wt/feature-2 && x", "cd my-feature"]) {
      assert.deepEqual(changedFiles(tree, main, during(command)), []);
    }
  });

  it("does not take a link to the repo for its main checkout", () => {
    writeFileSync(join(main, "old.js"), "3");
    utimesSync(join(main, "old.js"), at(20), at(20));
    const link = "gh api repos/CruGlobal/cornerstone/pulls";
    assert.deepEqual(changedFiles(main, main, during(link, "/")), []);
    assert.deepEqual(changedFiles(main, main, during("x")), ["old.js"]);
  });
});

describe("checksFor", () => {
  const facts = {
    installed: true,
    building: false,
    tests: ["button", "card", "tag", "tree"],
  };
  const commands = (files, more = {}) =>
    checksFor(files, { ...facts, ...more }).map((step) =>
      step.map(({ dir, command }) => `${dir}: ${command.join(" ")}`)
    );
  const all = (files, more) => commands(files, more).flat().join("\n");

  it("always checks the repo's own rules, and nothing else for a root file", () => {
    assert.deepEqual(commands(["CLAUDE.md"]), [
      [
        ".: node packages/build-tools/release-check.js",
        ".: node packages/build-tools/repo-check.js",
      ],
    ]);
  });

  it("builds a changed component, then runs its own tests", () => {
    const steps = commands([
      "packages/components/src/components/button/button.ts",
    ]);
    assert.equal(steps.length, 4);
    assert.match(steps[0].join("\n"), /prettier.* src\/components\/button/);
    assert.match(steps[0].join("\n"), /eslint/);
    assert.match(steps[1][0], /run --silent build$/);
    assert.match(steps[2].join("\n"), /check-types/);
    assert.match(steps[3][0], /web-test-runner --group button$/);
  });

  it("does not build for a script or a page", () => {
    const files = [
      "packages/components/scripts/build.js",
      "packages/docs/src/content/docs/usage.md",
    ];
    assert.equal(commands(files).length, 1);
    assert.match(all(files), /check:components/);
  });

  it("leaves a sweep across many components to CI", () => {
    const files = ["button", "card", "tag", "tree"].map(
      (name) => `packages/components/src/components/${name}/${name}.ts`
    );
    assert.doesNotMatch(all(files), /web-test-runner/);
    assert.match(all(files.slice(1)), /--group tree/);
  });

  it("does not build while something else is building", () => {
    const files = ["packages/components/src/components/button/button.ts"];
    assert.equal(commands(files, { building: true }).length, 1);
  });

  it("runs only what needs no install in a checkout without one", () => {
    const files = [
      "packages/components/src/components/button/button.ts",
      "packages/tokens/tokens/ref/color.json",
    ];
    assert.doesNotMatch(all(files, { installed: false }), /npm|npx/);
    assert.match(all(files, { installed: false }), /validate-tokens/);
  });
});

describe("decide", () => {
  const one = [{ root: "/r", files: ["a"], state: "s1" }];
  const failing = async () => ["$ npm test\nbroken"];
  const passing = async () => [];
  const never = async () => assert.fail("checked again");

  it("lets a pass through, and does not check it again", async () => {
    const first = await decide({ memory: {}, checkouts: one, check: passing });
    assert.equal(first.answer, null);
    const again = await decide({
      memory: first.memory,
      checkouts: one,
      check: never,
    });
    assert.equal(again.answer, null);
  });

  it("sends Claude back with what failed", async () => {
    const { answer } = await decide({
      memory: {},
      checkouts: one,
      check: failing,
    });
    assert.equal(answer.decision, "block");
    assert.match(answer.reason, /broken/);
  });

  it("lets it stop when nothing changed since, and tells the person once", async () => {
    const { memory } = await decide({
      memory: {},
      checkouts: one,
      check: failing,
    });
    const second = await decide({
      memory,
      continuing: true,
      checkouts: one,
      check: never,
    });
    assert.equal(second.answer.decision, undefined);
    assert.match(second.answer.systemMessage, /still failing in \/r/);
    const nextReply = await decide({
      memory: second.memory,
      continuing: false,
      checkouts: one,
      check: never,
    });
    assert.equal(nextReply.answer, null);
  });

  it("gives up after three tries in a row, and starts over on the next reply", async () => {
    let memory = {};
    const stop = async (state, continuing) => {
      const step = await decide({
        memory,
        continuing,
        checkouts: [{ ...one[0], state }],
        check: failing,
      });
      ({ memory } = step);
      return step.answer;
    };
    assert.equal((await stop("1", false)).decision, "block");
    assert.equal((await stop("2", true)).decision, "block");
    assert.equal((await stop("3", true)).decision, "block");
    assert.match((await stop("4", true)).systemMessage, /still failing/);
    assert.equal((await stop("5", false)).decision, "block");
  });

  it("says nothing when there is nothing to check", async () => {
    const { answer } = await decide({
      memory: {},
      checkouts: [],
      check: never,
    });
    assert.equal(answer, null);
  });
});
