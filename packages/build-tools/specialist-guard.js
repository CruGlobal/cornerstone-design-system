/**
 * Keeps each `cornerstone-dev` specialist to the files its persona owns (`plugins/cornerstone-dev/agents/`).
 *
 * `workspace-guard.js` calls this for a session or subagent running as Joseph, Anna, Esther or Sarah. It
 * checks a file edit, and a commit, since a file can also change through the shell. The refusal names whose
 * file it is, so the specialist hands the work over instead of finding another way to do it.
 *
 * The personas own the rules. This covers the boundaries a path can settle, and leaves the rest to them.
 */
const JOSEPH = "Joseph";
const SARAH = "Sarah";
const ANNA = "Anna";

const TOKENS = /^packages\/(tokens|components\/tools)\//;
const THEMES = /^packages\/components\/src\/styles\/(color|themes)\//;
const STYLES = /^packages\/components\/src\/styles\//;
const LIBRARY = /^packages\/components\/src\//;
const TEST = /\.test\.ts$|^packages\/components\/src\/internal\/test\//;
const PAGES = /^packages\/docs\/src\/content\//;
const ACCESSIBILITY_PAGE =
  /^packages\/docs\/src\/content\/docs\/resources\/accessibility\.md$/;

/** Who owns `path`, for a specialist who does not. `null` when they may change it. */
const OWNERS = {
  joseph: (path) => (TOKENS.test(path) || THEMES.test(path) ? SARAH : null),
  anna: (path) => {
    if (TOKENS.test(path) || STYLES.test(path)) {
      return SARAH;
    }
    return LIBRARY.test(path) ? JOSEPH : null;
  },
  esther: (path) => {
    if (TEST.test(path) || ACCESSIBILITY_PAGE.test(path)) {
      return null;
    }
    if (TOKENS.test(path) || STYLES.test(path)) {
      return SARAH;
    }
    if (PAGES.test(path)) {
      return ANNA;
    }
    return LIBRARY.test(path) ? JOSEPH : null;
  },
  sarah: (path) => (LIBRARY.test(path) && !STYLES.test(path) ? JOSEPH : null),
};

/** The specialist an `agent_type` names, such as `cornerstone-dev:joseph`, or `null`. */
export function specialist(agentType) {
  const name = (agentType ?? "").replace(/^cornerstone-dev:/, "");
  return Object.hasOwn(OWNERS, name) ? name : null;
}

const refuse = (name, path, owner) =>
  `${path} is ${owner}'s, not ${name[0].toUpperCase()}${name.slice(
    1
  )}'s. Leave it, and report what has to change and why so ${owner} can make it. The boundary is in plugins/cornerstone-dev/agents/${name}.md.`;

/** @param {string} path The edited file, from the repo root. */
export function judgeEdit(name, path) {
  const owner = OWNERS[name](path);
  return owner && refuse(name, path, owner);
}

/**
 * @param {string} name The specialist.
 * @param {{ verb: string, args: string[], dir: string }[]} calls The git commands about to run, in order.
 * @param {(dir: string) => { path: string, staged: boolean }[]} changesIn The changed files in a checkout, or
 *   none when it is not this repo's or is finishing a merge, which brings in other people's files.
 */
export function judgeCommit(name, calls, changesIn) {
  const added = [];
  for (const { verb, args, dir } of calls) {
    const all = args.some((arg) => /^(-A|--all|-u|--update|\.)$/.test(arg));
    if (verb === "add") {
      added.push(...(all ? [""] : args.filter((arg) => !arg.startsWith("-"))));
    }
    if (verb !== "commit") {
      continue;
    }
    if (args.some((arg) => /^(--all|-[a-z]*a[a-z]*)$/.test(arg))) {
      added.push("");
    }
    for (const { path, staged } of changesIn(dir)) {
      // An added path may be written from a subfolder, so the end of either one is enough.
      const included =
        staged ||
        added.some((arg) => `/${path}`.includes(arg.replace(/^\.\//, "")));
      const owner = included && OWNERS[name](path);
      if (owner) {
        return refuse(name, path, owner);
      }
    }
  }
  return null;
}

const FIGMA_WRITE =
  /\bfigma\.(create\w+|variables\.(create|set)\w+|importComponent\w+)\s*\(|\.(setValueForMode|setBoundVariable\w*|setExplicitVariableModeForCollection|setProperties|appendChild|insertChild|remove|resize\w*|addComponentProperty|editComponentProperty|addMode|renameMode|set\w+StyleIdAsync)\s*\(|\.(fills|strokes|effects|characters|opacity|visible)\s*=(?!=)/;

/** Authoring in Figma is a person's job, for Sarah's variables and Joseph's components alike. */
export function judgeFigma(name, code) {
  return ["joseph", "sarah"].includes(name) && FIGMA_WRITE.test(code ?? "")
    ? `This changes the Figma file, and a person does that. Read only, then report the exact change to make. The boundary is in plugins/cornerstone-dev/agents/${name}.md.`
    : null;
}
