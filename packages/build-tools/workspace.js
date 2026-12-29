/**
 * Where the workspace's packages are, resolved once.
 *
 * Six modules across three packages were each deriving this with their own stack of `dirname`
 * calls — `join(dirname(getRootDir()), 'docs')` in one place, four nested `dirname`s in another —
 * and one of them claimed to be "one seam to move if it relocates" while five others existed.
 * This is that seam.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** `packages/`, derived from this file's own location. */
const packagesDir = dirname(dirname(fileURLToPath(import.meta.url)));

/** A sibling package's directory. Overridable per package for tests and one-off builds. */
export const componentsDir = () =>
  process.env.COMPONENTS_DIR || join(packagesDir, "components");
export const docsDir = () => process.env.DOCS_DIR || join(packagesDir, "docs");
/** The repository root, for the files that sit beside the packages rather than in one: `plugins/`. */
export const repoDir = () => dirname(packagesDir);
export const tokensDir = () =>
  process.env.TOKENS_DIR || join(packagesDir, "tokens");

/**
 * Every path in the repo as it is on disk, new files included, so a check gives the same answer before a commit as
 * after it. Ignored and deleted files are left out.
 */
export const repoFiles = () =>
  execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: repoDir(), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  )
    .split("\0")
    .filter((path) => path && existsSync(join(repoDir(), path)));
