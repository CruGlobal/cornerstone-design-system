/**
 * Fails when the repo breaks a rule that spans packages, so no one package's own gate would catch it.
 *
 * - The plugin marketplace and each plugin's manifest agree (`docs/standards/agent-prompts.md`).
 * - A package declares every package it imports and every tool its scripts run
 *   (`docs/standards/architecture.md`). npm hoists one package's copy to the root, so a missing entry works
 *   until something else moves.
 * - Tests and fixtures stay out of the folders that ship whole (`docs/standards/architecture.md`).
 * - No Web Awesome or Font Awesome names a page would try to use, and no hand-written API table on a component
 *   page (`docs/standards/docs-and-skills.md`).
 *
 * CI's `What changed` job runs this on every pull request, before any install, so it imports only Node's own
 * modules and learns which package provides a tool from `package-lock.json`.
 *
 *   node packages/build-tools/repo-check.js
 */
import { readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { repoDir, repoFiles } from "./workspace.js";

const MARKETPLACE = ".claude-plugin/marketplace.json";

const lineAt = (text, index) => text.slice(0, index).split("\n").length;

/** Every match of `pattern`, with its line number. */
const matches = (text, pattern) =>
  [...text.matchAll(pattern)].map((match) => ({
    match,
    line: lineAt(text, match.index + match[0].search(/\S/)),
  }));

/** A plugin people read about in the marketplace is the plugin they get. */
export function pluginProblems(files, read) {
  if (!files.includes(MARKETPLACE)) {
    return [];
  }
  const problems = [];
  const market = JSON.parse(read(MARKETPLACE));
  const listed = new Set(market.plugins.map(({ name }) => name));
  const manifests = new Set(
    files.filter((path) =>
      /^plugins\/[^/]+\/\.claude-plugin\/plugin\.json$/.test(path)
    )
  );

  for (const entry of market.plugins) {
    if (typeof entry.source !== "string") {
      continue;
    }
    const path = `${entry.source.replace(
      /^\.\//,
      ""
    )}/.claude-plugin/plugin.json`;
    if (!manifests.delete(path)) {
      problems.push(
        `${MARKETPLACE} lists \`${entry.name}\`, but ${path} does not exist.`
      );
      continue;
    }
    const manifest = JSON.parse(read(path));
    for (const field of ["name", "description"]) {
      if (manifest[field] !== entry[field]) {
        problems.push(
          `${path} and ${MARKETPLACE} give \`${entry.name}\` a different ${field}. Make them the same.`
        );
      }
    }
    for (const dependency of manifest.dependencies ?? []) {
      const [name, marketplace] = dependency.split("@");
      if (marketplace === market.name && !listed.has(name)) {
        problems.push(
          `${path} depends on \`${dependency}\`, which ${MARKETPLACE} does not list.`
        );
      }
    }
  }
  for (const path of manifests) {
    problems.push(`${path} is not listed in ${MARKETPLACE}.`);
  }
  for (const [from, to] of Object.entries(market.renames ?? {})) {
    if (listed.has(from) || !listed.has(to)) {
      problems.push(
        `${MARKETPLACE} renames \`${from}\` to \`${to}\`. The old name has to be gone from the list and the new one on it.`
      );
    }
  }
  return problems;
}

const CODE = /\.(js|mjs|cjs|ts|tsx|astro)$/;
/** Only at the start of a line, so an import quoted in a comment is not read as one. */
const STATIC_IMPORT =
  /^[ \t]*(?:import\s+(?:[^'"`;]*?\sfrom\s+)?|export\s+(?:type\s+)?[*{][^'"`;]*?\sfrom\s+)['"]([^'"\n]+)['"]/gm;
/** Not on a comment line, and not inside a string, where a test may quote one. */
const DYNAMIC_IMPORT =
  /^(?![ \t]*(?:\*|\/\/|\/\*))(?:[^'"`\n]|'[^'\n]*'|"[^"\n]*"|`[^`\n]*`)*?\b(?:import|require)\(\s*['"]([^'"\n]+)['"]/gm;
/** Paths, URLs, Node's and Astro's own modules: nothing a manifest could declare. */
const NOT_A_PACKAGE = /^[./#~]|^(?:node|astro|virtual|https?):/;

/** The source each published package ships, or builds what it ships from. */
const SHIPPED_SOURCE = {
  "packages/components": /^src\/(?!internal\/test\/)(?!.*\.test\.ts$)/,
  "packages/tokens": /^libraries\//,
};

/**
 * An optional peer is missing from most apps, so shipped source imports it only from the one folder whose
 * users are told to install it.
 */
const OPTIONAL_PEER_FOLDER = {
  "packages/components": { "@lit-labs/ssr": "src/ssr/", react: "src/react/" },
  "packages/tokens": { "@mui/material": "libraries/mui/" },
};

/** Every module a file imports, with its line number. */
const importsIn = (text) =>
  [STATIC_IMPORT, DYNAMIC_IMPORT].flatMap((pattern) =>
    matches(text, pattern).map(({ match, line }) => ({
      specifier: match[1],
      line,
    }))
  );

/** The source file a relative import names, whether or not it says `.js`, or `undefined`. */
const sourceOf = (path, specifier, files) => {
  if (!specifier.startsWith(".")) {
    return undefined;
  }
  const target = posix.join(posix.dirname(path), specifier);
  const bare = target.replace(/\.js$/, "");
  return [target, `${bare}.ts`, `${bare}.tsx`, `${bare}/index.ts`].find(
    (candidate) => files.has(candidate)
  );
};

const packageName = (specifier) =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");

/** The first word of each command in a script, past any `NAME=value` settings and `npx`. */
const commandsIn = (script) =>
  script
    .split(/&&|\|\||[;|]|\$\(/)
    .map(
      (command) =>
        command
          .trim()
          .replace(/^(?:\w+=(?:"[^"]*"|'[^']*'|\S*)\s+)+/, "")
          .replace(/^npx\s+(?:-\S*\s+)*/, "")
          .split(/\s/)[0]
    )
    .filter(Boolean);

/** The tools a lockfile entry installs. */
const toolsIn = (entry) =>
  Object.keys(entry?.bin && typeof entry.bin === "object" ? entry.bin : {});

/** A package runs with what it declares, not with what npm happened to hoist beside it. */
export function dependencyProblems(files, read) {
  const problems = [];
  const paths = new Set(files);
  /** Whether a file in a peer's folder imports the peer, itself or through another file there. */
  const needsPeer = (path, peer, folder, seen = new Set()) => {
    if (!path?.startsWith(folder) || seen.has(path)) {
      return false;
    }
    seen.add(path);
    return importsIn(read(path)).some(
      ({ specifier }) =>
        packageName(specifier) === peer ||
        needsPeer(sourceOf(path, specifier, paths), peer, folder, seen)
    );
  };
  const lock = files.includes("package-lock.json")
    ? JSON.parse(read("package-lock.json")).packages
    : {};
  const providers = new Map();
  for (const [path, entry] of Object.entries(lock)) {
    for (const tool of toolsIn(entry)) {
      providers.set(tool, path.replace(/^.*node_modules\//, ""));
    }
  }

  for (const manifestPath of files.filter((path) =>
    /^packages\/[^/]+\/package\.json$/.test(path)
  )) {
    const dir = manifestPath.replace("/package.json", "");
    const manifest = JSON.parse(read(manifestPath));
    const runtime = new Set([
      manifest.name,
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.peerDependencies ?? {}),
    ]);
    const optional = new Set(
      Object.keys(manifest.peerDependencies ?? {}).filter(
        (name) =>
          manifest.peerDependenciesMeta?.[name]?.optional &&
          !manifest.dependencies?.[name]
      )
    );
    const declared = new Set([
      ...runtime,
      ...Object.keys(manifest.devDependencies ?? {}),
    ]);

    const peerFolders = Object.entries(OPTIONAL_PEER_FOLDER[dir] ?? {})
      .filter(([peer]) => optional.has(peer))
      .map(([peer, folder]) => [peer, `${dir}/${folder}`]);

    const missing = new Map();
    for (const path of files) {
      if (!path.startsWith(`${dir}/`) || !CODE.test(path)) {
        continue;
      }
      const ships = SHIPPED_SOURCE[dir]?.test(path.slice(dir.length + 1));
      for (const { specifier, line } of importsIn(read(path))) {
        for (const [peer, folder] of ships ? peerFolders : []) {
          if (
            !path.startsWith(folder) &&
            needsPeer(sourceOf(path, specifier, paths), peer, folder)
          ) {
            problems.push(
              `${path}:${line} imports \`${specifier}\`, which needs the optional peer \`${peer}\`, so this file breaks in an app without it. Import it only under \`${folder}\`.`
            );
          }
        }
        const name = packageName(specifier);
        if (NOT_A_PACKAGE.test(specifier) || builtinModules.includes(name)) {
          continue;
        }
        const folder = OPTIONAL_PEER_FOLDER[dir]?.[name];
        const misplaced =
          ships &&
          optional.has(name) &&
          !(folder && path.startsWith(`${dir}/${folder}`));
        if (misplaced || !(ships ? runtime : declared).has(name)) {
          const field = misplaced
            ? `only as an optional peer, so this file breaks in an app without it. ${
                folder
                  ? `Import it only under \`${dir}/${folder}\``
                  : "Give it a folder in repo-check.js's OPTIONAL_PEER_FOLDER"
              }, or move it to \`dependencies\``
            : ships && declared.has(name)
            ? "only under `devDependencies`, and this file ships, so a consumer would not get it"
            : "nowhere";
          const key = `${name}\0${field}`;
          missing.set(key, [...(missing.get(key) ?? []), `${path}:${line}`]);
        }
      }
    }
    for (const [key, places] of missing) {
      const [name, field] = key.split("\0");
      problems.push(
        `${manifestPath} declares \`${name}\` ${field}. Imported at ${places.join(
          ", "
        )}.`
      );
    }

    const tools = new Set(
      [...declared].flatMap((name) =>
        toolsIn(
          lock[`${dir}/node_modules/${name}`] ?? lock[`node_modules/${name}`]
        )
      )
    );
    for (const [script, command] of Object.entries(manifest.scripts ?? {})) {
      for (const tool of commandsIn(command)) {
        if (providers.has(tool) && !tools.has(tool)) {
          problems.push(
            `${manifestPath}'s \`${script}\` script runs \`${tool}\`, from \`${providers.get(
              tool
            )}\`, which it does not declare.`
          );
        }
      }
    }
  }
  return problems;
}

/** Folders copied or served whole, with where a test's files go instead. */
const SHIPPED_WHOLE = {
  "packages/components/src/styles/": "packages/components/src/internal/",
  "packages/docs/public/": "packages/docs/scripts/fixtures/",
  "packages/tokens/tokens/": "packages/tokens/scripts/",
  "packages/tokens/libraries/": "packages/tokens/scripts/",
};
const TEST_FILE =
  /(^|\/)(__tests__|__fixtures__|__mocks__|fixtures?|tests?|mocks?)\/|[.-](test|spec|fixture|mock)s?\.[^/]+$/;

export function shippedTestProblems(files) {
  return files.flatMap((path) => {
    const folder = Object.keys(SHIPPED_WHOLE).find((dir) =>
      path.startsWith(dir)
    );
    return folder && TEST_FILE.test(path.slice(folder.length))
      ? [
          `${path} is a test file in a folder that ships whole. Move it to ${SHIPPED_WHOLE[folder]}.`,
        ]
      : [];
  });
}

/** Where a name is something a page or an app would use, rather than history. */
const USES_NAMES =
  /^(packages\/docs\/(src|public)\/|packages\/components\/(src|scripts)\/|plugins\/).*\.(md|mdx|astro|html|js|ts|css)$/;
const IS_TEST = /\.test\.[jt]s$/;

/** A `cs-icon` tag, a `data-icon` an example's script reads, or an `icon` option. */
const ICON_NAMES = [
  /<cs-icon\b(?![^>]*\slibrary=)[^>]*?\sname="([a-z0-9_-]+)"/g,
  /\sdata-icon="([a-z0-9_-]+)"/g,
  /\bicon: *['"]([a-z0-9_-]+)['"]/g,
];
/**
 * Common Font Awesome names Material Symbols has no icon for (0.46.0, the release `cs-icon` loads). No
 * Material Symbols name has a hyphen, so those need no list.
 */
const FONT_AWESOME = new Set(
  (
    "bars bell calendar cart clock elephant ellipsis envelope eye file fire floppy gear heart horse minus moon " +
    "paperclip pen pencil phone plus shrimp spinner sun times trash user users whale xmark"
  ).split(" ")
);

export function leftoverProblems(files, read) {
  const problems = [];
  const shipped = (folder) =>
    files.flatMap(
      (path) =>
        path.match(
          new RegExp(`^packages/components/src/styles/${folder}/([^/]+)\\.css$`)
        )?.[1] ?? []
    );
  const names = {
    theme: new Set([...shipped("themes"), "dimension", "overrides"]),
    palette: new Set(shipped("color/palettes")),
  };

  for (const path of files) {
    if (!USES_NAMES.test(path) || IS_TEST.test(path)) {
      continue;
    }
    const text = read(path);
    for (const { match, line } of matches(
      text,
      /<\/?(?:wa|sl)-[a-z][a-z-]*|\bvar\(\s*--wa-[a-z0-9-]+|^\s*--wa-[a-z0-9-]+(?=\s*:)/gm
    )) {
      problems.push(
        `${path}:${line} uses \`${match[0].trim()}\`, a Web Awesome or Shoelace name. Cornerstone's start with \`cs-\`.`
      );
    }
    for (const { match, line } of matches(
      text,
      /\bcs-(theme|palette)-([a-z][a-z0-9]*)|\b(theme|palette)s\/([a-z][a-z0-9]*)\.css/g
    )) {
      const kind = match[1] ?? match[3];
      const name = match[2] ?? match[4];
      if (!names[kind].has(name)) {
        problems.push(
          `${path}:${line} names \`${match[0]}\`, a ${kind} this library does not ship.`
        );
      }
    }
    for (const pattern of ICON_NAMES) {
      for (const { match, line } of matches(text, pattern)) {
        if (match[1].includes("-") || FONT_AWESOME.has(match[1])) {
          problems.push(
            `${path}:${line} uses the icon \`${match[1]}\`, which Material Symbols does not have, so nothing shows.`
          );
        }
      }
    }
  }
  return problems;
}

const COMPONENT_PAGE =
  /^packages\/docs\/src\/content\/docs\/components\/[^/]+\.md$/;
/** The headings `component-api.js` writes. */
const API_HEADING =
  /^#{2,4} (Slots|Attributes|Properties|Attributes (?:&|and) Properties|Methods|Events|CSS (?:Custom )?Properties|Custom States|CSS Parts)[ \t]*$/gim;
/** A table of parts of the API, each with its description, type or default. A table about how they behave is fine. */
const API_TABLE =
  /^\| *(?:Name|Attribute|Property|Slot|Method|Event|Part|CSS part|Custom property|CSS custom property|Custom state)s? *\|(?=[^\n]*\b(?:Description|Type|Default)\b *\|)/gim;

export function apiTableProblems(files, read) {
  return files
    .filter((path) => COMPONENT_PAGE.test(path))
    .flatMap((path) => {
      const text = read(path);
      return [API_HEADING, API_TABLE]
        .flatMap((pattern) => matches(text, pattern))
        .map(
          ({ line }) =>
            `${path}:${line} writes out API reference by hand. The page already gets it from the component's JSDoc, so edit that instead.`
        );
    });
}

/**
 * @param {string[]} files Every path in the repo.
 * @param {(path: string) => string} read Returns a file's text.
 * @returns {string[]} One entry for each problem.
 */
export const repoProblems = (files, read) => [
  ...pluginProblems(files, read),
  ...dependencyProblems(files, read),
  ...shippedTestProblems(files),
  ...leftoverProblems(files, read),
  ...apiTableProblems(files, read),
];

/** Checks the repo's own files. */
export function checkRepo() {
  return repoProblems(repoFiles(), (path) =>
    readFileSync(join(repoDir(), path), "utf8")
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkRepo();
  if (problems.length > 0) {
    const list = problems.map((problem) => `- ${problem}`).join("\n");
    console.error(
      `Repo check failed.\n${list}\nThe rules are in docs/standards/agent-prompts.md, architecture.md and docs-and-skills.md.`
    );
    process.exitCode = 1;
  } else {
    console.log(
      "Repo check passed: plugin manifests agree, packages declare what they use, no test files ship, no upstream names, and no hand-written API tables."
    );
  }
}
