/**
 * Checks what a Claude Code session changed before the session stops, and sends it back when a check fails.
 *
 * `.claude/settings.json` runs this each time Claude finishes a reply. It covers every checkout of this repo the
 * session changed files in, since agents work in sibling worktrees, and runs that checkout's own checks. A reply
 * that changed nothing costs one read of the transcript.
 *
 * It runs only checks that take seconds. The full browser suite, the docs type check and build, and the docs
 * accessibility check stay in CI, which is the gate. This only stops "done" from being said too early.
 *
 * - One state of the files is checked once. If Claude stops again without changing anything, it may stop: it is
 *   waiting on a person, or cannot fix the problem. The person is told what still fails.
 * - It sends Claude back at most three times in a row.
 * - It leaves out what it cannot judge: a checkout with no `npm ci`, a build while `npm start` runs, a check that
 *   times out, and files another session changed. If this script itself breaks, Claude stops as usual.
 *
 * Whose file it is comes from the transcript: an edit names it, or it was written while one of the session's shell
 * commands ran in, or named, that checkout. Two sessions busy in one checkout at the same moment look the same.
 */
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { repoDir } from "./workspace.js";

const MOST_SEND_BACKS = 3;
const CHECK_TIMEOUT = 120_000;
/** More components than this in one change is a sweep, which is the full suite's job. */
const MOST_COMPONENTS = 3;
const MOST_LINES = 25;
/** Progress bars, and what the manifest's type parser logs on every build. */
const NOISE = /test files \||^\s*\[type-parser\]|type expansion exceeded/;
/** A file's time and the transcript's clock can disagree a little. */
const SLACK = 1000;

const BUSY =
  "\n\nIf the browser test failed by timing out, the machine may only be busy: run it again with `WTR_CONCURRENCY=1` before changing code.";

const git = (root, ...args) =>
  execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });

/**
 * What the session, its subagents included, ran and edited.
 *
 * @returns {{ edits: Set<string>, commands: { command: string, cwd: string, start: number, end: number }[] }}
 */
export function readSession(transcript) {
  const paths = [transcript];
  const subagents = join(transcript.replace(/\.jsonl$/, ""), "subagents");
  if (existsSync(subagents)) {
    paths.push(
      ...readdirSync(subagents)
        .filter((name) => name.endsWith(".jsonl"))
        .map((name) => join(subagents, name))
    );
  }
  const edits = new Set();
  const commands = new Map();
  for (const path of paths) {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      if (!line.includes('"tool_')) {
        continue;
      }
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      const at = Date.parse(entry.timestamp);
      const content = entry.message?.content;
      // A compacted transcript repeats old calls without a time. The first copy is the real one.
      if (!at || !Array.isArray(content)) {
        continue;
      }
      for (const part of content) {
        if (part.type === "tool_use") {
          const { command, file_path, notebook_path, run_in_background } =
            part.input ?? {};
          if (/^(Edit|Write|NotebookEdit)$/.test(part.name)) {
            edits.add(file_path ?? notebook_path);
          } else if (command && !commands.has(part.id)) {
            commands.set(part.id, {
              command,
              cwd: entry.cwd ?? "",
              start: at,
              end: Infinity,
              background: run_in_background === true,
            });
          }
        }
        const ran =
          part.type === "tool_result" && commands.get(part.tool_use_id);
        // A background command's result comes back at once, while it goes on writing.
        if (ran && !ran.background && ran.end === Infinity) {
          ran.end = at;
        }
      }
    }
  }
  return { edits, commands: [...commands.values()] };
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The session's commands that ran in the checkout at `root` or name it. */
function commandsIn(root, main, { commands }) {
  const home = homedir();
  const spellings = [
    root,
    root.replace(home, "~"),
    root.replace(home, "$HOME"),
  ];
  // A sibling worktree's folder name is its own. The main checkout's is the repo's, which any GitHub link holds.
  if (root !== main) {
    spellings.push(basename(root));
  }
  const named = new RegExp(
    `(?<![\\w.-])(${spellings.map(escape).join("|")})(?![\\w.-])`
  );
  return commands.filter(
    ({ command, cwd }) =>
      cwd === root || cwd.startsWith(`${root}/`) || named.test(command)
  );
}

/** The files this session changed in the checkout at `root`, against `main` on GitHub. */
export function changedFiles(root, main, session) {
  const commands = commandsIn(root, main, session);
  const edited = [...session.edits].some((path) =>
    path?.startsWith(`${root}/`)
  );
  if (commands.length === 0 && !edited) {
    return [];
  }
  const base = git(root, "merge-base", "origin/main", "HEAD").trim();
  const listed = [
    git(root, "diff", "--name-only", "--no-renames", "-z", base),
    git(root, "ls-files", "--others", "--exclude-standard", "-z"),
  ].flatMap((out) => out.split("\0").filter(Boolean));
  return listed.filter((path) => {
    const file = join(root, path);
    if (!existsSync(file)) {
      return false;
    }
    const written = statSync(file).mtimeMs;
    return (
      session.edits.has(file) ||
      commands.some(
        ({ start, end }) => start - SLACK <= written && written <= end + SLACK
      )
    );
  });
}

/**
 * The checks a list of changed files calls for. Each is a folder and a command. Steps run in order, and the checks
 * inside one run together.
 *
 * @param {string[]} files Paths from the repo root.
 * @param {{ installed: boolean, building: boolean, tests: string[] }} facts Whether `npm ci` has run, whether
 *   something else is writing `dist/`, and the components that have a test file.
 */
export function checksFor(files, { installed, building, tests }) {
  const inside = (dir) =>
    files
      .filter((path) => path.startsWith(`${dir}/`))
      .map((path) => path.slice(dir.length + 1));
  const run = (dir, ...command) => ({ dir, command });
  const npm = (dir, script) => run(dir, "npm", "run", "--silent", script);
  const npx = (dir, ...command) => run(dir, "npx", "--no", "--", ...command);
  const prettier = (dir, changed) =>
    npx(
      dir,
      "prettier",
      "--check",
      "--log-level=warn",
      "--ignore-unknown",
      ...changed
    );

  const quick = [
    run(".", "node", "packages/build-tools/release-check.js"),
    run(".", "node", "packages/build-tools/repo-check.js"),
  ];
  if (inside("packages/tokens").length > 0) {
    quick.push(run("packages/tokens", "node", "scripts/validate-tokens.mjs"));
  }
  if (!installed) {
    return [quick];
  }

  if (inside("packages/build-tools").length > 0) {
    quick.push(run("packages/build-tools", "node", "--test"));
  }
  const docs = inside("packages/docs");
  if (docs.length > 0) {
    quick.push(
      prettier("packages/docs", docs),
      npm("packages/docs", "check:components")
    );
  }

  const components = "packages/components";
  const library = inside(components);
  if (library.length === 0) {
    return [quick];
  }
  quick.push(prettier(components, library));
  const code = library.filter((path) => /\.(js|mjs|ts)$/.test(path));
  if (code.length > 0) {
    quick.push(npx(components, "eslint", "--no-warn-ignored", ...code));
  }
  const spelled = library.filter((path) =>
    /^(src|scripts)\/.*\.(js|ts|json|css|md)$/.test(path)
  );
  if (spelled.length > 0) {
    quick.push(
      npx(
        components,
        "cspell",
        "--no-progress",
        "--no-summary",
        "--no-must-find-files",
        "--config=cspell.json",
        ...spelled
      )
    );
  }
  for (const script of [
    "lint:ast-grep",
    "test:slots",
    "test:conventions",
    "test:suite",
    "test:docs-url",
    "test:daisyui",
  ]) {
    quick.push(npm(components, script));
  }

  const source = library.filter((path) => path.startsWith("src/"));
  if (source.length === 0 || building) {
    return [quick];
  }
  const touched = new Set(
    source.map((path) => /^src\/components\/([^/]+)\//.exec(path)?.[1])
  );
  const groups = tests.filter((name) => touched.has(name));
  return [
    quick,
    [npm(components, "build")],
    ["check-types", "test:parts", "test:properties", "test:base-path"].map(
      (script) => npm(components, script)
    ),
    // One at a time: each opens three browsers.
    ...(groups.length > MOST_COMPONENTS ? [] : groups).map((name) => [
      npx(components, "web-test-runner", "--group", name),
    ]),
  ];
}

const quote = (word) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word}'`);

/** Runs one check. Resolves to `null` when it passes or runs out of time, or to what it printed. */
function runCheck(root, { dir, command: [program, ...args] }) {
  return new Promise((resolve) => {
    execFile(
      program,
      args,
      {
        cwd: join(root, dir),
        encoding: "utf8",
        timeout: CHECK_TIMEOUT,
        maxBuffer: 64 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        // A code that is not a number means it never ran, or was stopped: not a verdict on the change.
        if (!error || typeof error.code !== "number") {
          resolve(null);
          return;
        }
        const lines = `${stdout}\n${stderr}`
          .replace(/\x1b\[[0-9;]*[A-Za-z]/g, "")
          .split("\n")
          .filter((line) => line.trim() && !NOISE.test(line));
        const said = [
          ...new Set(
            lines.length > MOST_LINES ? lines.slice(-MOST_LINES) : lines
          ),
        ];
        const shown = [program, ...args].map(quote).join(" ");
        resolve(
          `$ cd ${join(root, dir)} && ${shown}\n${said.join("\n").slice(-3000)}`
        );
      }
    );
  });
}

/** Something outside this hook is rebuilding `dist/`, so a build here would collide with it. */
function isBuilding() {
  try {
    return /scripts\/build\.js --develop/.test(
      execFileSync("ps", ["-axo", "command"], { encoding: "utf8" })
    );
  } catch {
    return false;
  }
}

/** Runs the checks for one checkout, and stops at the first step that fails. */
export async function checkCheckout(root, files) {
  const components = join(root, "packages/components/src/components");
  const tests = existsSync(components)
    ? readdirSync(components).filter((name) =>
        existsSync(join(components, name, `${name}.test.ts`))
      )
    : [];
  const steps = checksFor(files, {
    installed: existsSync(join(root, "node_modules/.package-lock.json")),
    building: isBuilding(),
    tests,
  });
  for (const step of steps) {
    const failures = (
      await Promise.all(step.map((check) => runCheck(root, check)))
    ).filter(Boolean);
    if (failures.length > 0) {
      return failures;
    }
  }
  return [];
}

/** A name for exactly this content, so one state is checked once. */
function stateOf(root, files) {
  const hash = createHash("sha256").update(root);
  for (const path of [...files].sort()) {
    hash.update(`\0${path}\0`).update(readFileSync(join(root, path)));
  }
  return hash.digest("hex");
}

/**
 * What the hook answers.
 *
 * @param {object} memory What this session's last run left: the states that passed and failed, and how many times
 *   in a row Claude has been sent back.
 * @param {{ root: string, files: string[], state: string }[]} checkouts
 * @param {(root: string, files: string[]) => Promise<string[]>} check
 * @returns {Promise<{ answer: object | null, memory: object }>}
 */
export async function decide({ memory, continuing, checkouts, check }) {
  const next = {
    passed: memory.passed ?? [],
    failed: memory.failed ?? {},
    sentBack: continuing ? memory.sentBack ?? 0 : 0,
  };
  const fresh = [];
  const known = [];
  for (const { root, files, state } of checkouts) {
    if (next.passed.includes(state)) {
      continue;
    }
    if (next.failed[state]) {
      known.push(root);
      continue;
    }
    const failures = await check(root, files);
    if (failures.length === 0) {
      next.passed = [...next.passed, state].slice(-50);
    } else {
      next.failed = { ...next.failed, [state]: true };
      fresh.push({ root, failures });
    }
  }
  const failing = [...known, ...fresh.map(({ root }) => root)];
  if (fresh.length > 0 && next.sentBack < MOST_SEND_BACKS) {
    next.sentBack += 1;
    const said = fresh.flatMap(({ failures }) => failures).join("\n\n");
    return {
      answer: {
        decision: "block",
        reason: `Checks fail on files you changed. Fix them, then finish as you were going to. If you cannot fix one, or you need an answer from the person first, say in your reply what fails and why.\n\n${said}${
          /web-test-runner/.test(said) ? BUSY : ""
        }`,
      },
      memory: next,
    };
  }
  // Said once for each state: on the reply that stops with it still failing.
  return {
    answer:
      failing.length > 0 && continuing
        ? {
            systemMessage: `Claude stopped with checks still failing in ${failing.join(
              " and "
            )}. CI will fail on the same ones.`,
          }
        : null,
    memory: next,
  };
}

async function main() {
  const input = JSON.parse(readFileSync(0, "utf8"));
  // The work is not finished while something it started is still running.
  if ((input.background_tasks ?? []).length > 0) {
    return;
  }
  const session = readSession(input.transcript_path);
  const main = dirname(
    git(
      repoDir(),
      "rev-parse",
      "--path-format=absolute",
      "--git-common-dir"
    ).trim()
  );
  const checkouts = git(main, "worktree", "list", "--porcelain")
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length))
    .filter((root) => existsSync(root))
    .map((root) => ({ root, files: changedFiles(root, main, session) }))
    .filter(({ files }) => files.length > 0)
    .map((checkout) => ({
      ...checkout,
      state: stateOf(checkout.root, checkout.files),
    }));

  const store = join(tmpdir(), "cornerstone-stop-check");
  const file = join(store, `${basename(input.session_id)}.json`);
  const { answer, memory } = await decide({
    memory: existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {},
    continuing: input.stop_hook_active === true,
    checkouts,
    check: checkCheckout,
  });
  mkdirSync(store, { recursive: true });
  writeFileSync(file, JSON.stringify(memory));
  if (answer) {
    console.log(JSON.stringify(answer));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`stop-check hook: ${error.message}`);
  });
}
