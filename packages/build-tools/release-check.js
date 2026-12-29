/**
 * Fails when a release or workflow setting breaks a rule that nothing else would catch before `main`.
 *
 * The rules are `docs/standards/security.md`'s and `.claude/rules/release-publishing.md`'s. Each has broken a
 * release or left pull requests unchecked before, and only `release.yml` would show most of them, after the
 * merge. The rest of those files needs a reviewer.
 *
 * CI's `What changed` job runs this on every pull request, before any install, so it imports only Node's own
 * modules and reads YAML by its lines. That is enough for the block style the workflows use.
 *
 *   node packages/build-tools/release-check.js
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { repoDir } from "./workspace.js";

/** The one manifest that may declare provenance. */
const PROVENANCE_HOME = "packages/tokens/package.json";
const PUBLISH_SCRIPT = "npm run build";
/** Other scripts npm runs by itself around a publish. */
const PUBLISH_HOOKS = ["prepublish", "prepack", "prepare"];

const CREDENTIAL = /NPM_TOKEN|NODE_AUTH_TOKEN|_authToken/;
const PROVENANCE = /--provenance|NPM_CONFIG_PROVENANCE/i;
/** Values a stranger's pull request controls: a title, a body, a branch name. */
const UNTRUSTED = /\$\{\{[^}]*\bgithub\.(event\.|head_ref\b)[^}]*\}\}/;

const indentOf = (line) => line.search(/\S/);

/** A workflow's lines, numbered, without comments or blank lines. */
const codeLines = (text) =>
  text
    .split("\n")
    .map((line, i) => ({ line: line.replace(/(^|\s)#.*$/, ""), number: i + 1 }))
    .filter(({ line }) => line.trim() !== "");

/** The lines of every `run:` and `script:` step, which a shell or Node executes. */
function executedLines(lines) {
  const found = [];
  let block = null;
  for (const { line, number } of lines) {
    if (block !== null && indentOf(line) > block) {
      found.push({ line, number });
      continue;
    }
    block = null;
    const [, before, value] =
      line.match(/^(\s*(?:-\s+)?)(?:run|script):(.*)$/) ?? [];
    if (before !== undefined) {
      block = before.length;
      found.push({ line: value, number });
    }
  }
  return found;
}

/** The line where a `pull_request` trigger filters by branch, or `null`. */
function branchFilter(lines) {
  let trigger = null;
  for (const { line, number } of lines) {
    if (trigger !== null && indentOf(line) <= trigger) {
      trigger = null;
    }
    if (trigger !== null && /^\s*branches(-ignore)?:/.test(line)) {
      return number;
    }
    if (/\bpull_request\s*:\s*\{[^}]*\bbranches/.test(line)) {
      return number;
    }
    if (/^\s*pull_request:\s*$/.test(line)) {
      trigger = indentOf(line);
    }
  }
  return null;
}

function workflowProblems(path, text) {
  const problems = [];
  const lines = codeLines(text);
  for (const { line, number } of lines) {
    if (CREDENTIAL.test(line)) {
      problems.push(
        `${path}:${number} uses an npm token. Releases publish through npm Trusted Publishing, with no stored credential.`
      );
    }
    if (PROVENANCE.test(line)) {
      problems.push(
        `${path}:${number} sets provenance. Trusted Publishing adds it, and ${PROVENANCE_HOME} is the only place that declares it.`
      );
    }
  }
  for (const { line, number } of executedLines(lines)) {
    if (UNTRUSTED.test(line)) {
      problems.push(
        `${path}:${number} puts a \`github.event\` or \`github.head_ref\` value straight into a script, where a branch name or title can run as code. Pass it through \`env:\` and read the variable.`
      );
    }
  }
  const filter = branchFilter(lines);
  if (filter !== null) {
    problems.push(
      `${path}:${filter} filters \`pull_request\` by branch, so a pull request based on another branch would run no checks. Remove the filter.`
    );
  }
  return problems;
}

function manifestProblems(path, manifest) {
  const problems = [];
  const { private: unpublished, publishConfig = {}, scripts = {} } = manifest;
  if ("provenance" in publishConfig && path !== PROVENANCE_HOME) {
    problems.push(
      `${path} declares \`provenance\`. Only ${PROVENANCE_HOME} may: anywhere else it stops a package's first publish, which is done by hand.`
    );
  }
  for (const [name, script] of Object.entries(scripts)) {
    if (PROVENANCE.test(script)) {
      problems.push(`${path}'s \`${name}\` script sets provenance.`);
    }
  }
  if (unpublished) {
    return problems;
  }
  if (scripts.prepublishOnly !== PUBLISH_SCRIPT) {
    problems.push(
      `${path}'s \`prepublishOnly\` has to be \`${PUBLISH_SCRIPT}\`. The release runner has no browsers, and CI has already run the full gate.`
    );
  }
  for (const hook of PUBLISH_HOOKS) {
    if (/\b(verify|test)\b/.test(scripts[hook] ?? "")) {
      problems.push(
        `${path}'s \`${hook}\` runs tests, and npm runs it at publish time. The release runner has no browsers.`
      );
    }
  }
  return problems;
}

/**
 * @param {string[]} files Every path in the repo.
 * @param {(path: string) => string} read Returns a file's text.
 * @returns {string[]} One entry for each problem.
 */
export function releaseProblems(files, read) {
  return files.flatMap((path) => {
    if (basename(path) === ".npmrc") {
      return [
        `${path} changes how packages here install or publish, and one like it broke a release. Put the setting in the package that needs it.`,
      ];
    }
    if (/^\.github\/(workflows|actions)\/.*\.ya?ml$/.test(path)) {
      return workflowProblems(path, read(path));
    }
    if (/^(packages\/[^/]+\/)?package\.json$/.test(path)) {
      return manifestProblems(path, JSON.parse(read(path)));
    }
    return [];
  });
}

/** Checks the repo's own files. */
export function checkRepo() {
  const files = execFileSync("git", ["ls-files", "-z"], {
    cwd: repoDir(),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  return releaseProblems(files, (path) =>
    readFileSync(join(repoDir(), path), "utf8")
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkRepo();
  if (problems.length > 0) {
    const list = problems.map((problem) => `- ${problem}`).join("\n");
    console.error(
      `Release settings check failed.\n${list}\nThe rules are in docs/standards/security.md and .claude/rules/release-publishing.md.`
    );
    process.exitCode = 1;
  } else {
    console.log(
      "Release settings check passed: no .npmrc or npm token, provenance in one place, publish scripts only build, and no unsafe value or branch filter in a workflow."
    );
  }
}
