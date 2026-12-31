import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkRepo, repoProblems } from "./repo-check.js";

const MARKET = ".claude-plugin/marketplace.json";
const PLUGIN = "plugins/a/.claude-plugin/plugin.json";
const COMPONENTS = "packages/components/package.json";
const DOCS = "packages/docs/package.json";
const PAGE = "packages/docs/src/content/docs/components/button.md";
const styles = {
  "packages/components/src/styles/themes/cru.css": "",
  "packages/components/src/styles/color/palettes/cru.css": "",
};

const problems = (files) =>
  repoProblems(Object.keys(files), (path) =>
    typeof files[path] === "string" ? files[path] : JSON.stringify(files[path])
  );
const fails = (files, pattern) => {
  const found = problems(files);
  assert.equal(found.length, 1, found.join("\n") || "found nothing");
  assert.match(found[0], pattern);
};
const passes = (files) => assert.deepEqual(problems(files), []);

it("passes on this repo", () => {
  assert.deepEqual(checkRepo(), []);
});

describe("plugin manifests", () => {
  const entry = { name: "a", source: "./plugins/a", description: "One." };
  const market = (more = {}) => ({ name: "cru", plugins: [entry], ...more });
  const plugin = { name: "a", description: "One." };

  it("passes when they agree", () =>
    passes({ [MARKET]: market(), [PLUGIN]: plugin }));

  it("fails on a different description", () =>
    fails(
      { [MARKET]: market(), [PLUGIN]: { ...plugin, description: "Two." } },
      /different description/
    ));

  it("fails on a different name", () =>
    fails(
      { [MARKET]: market(), [PLUGIN]: { ...plugin, name: "b" } },
      /different name/
    ));

  it("fails on a listed plugin with no manifest", () =>
    fails({ [MARKET]: market() }, /does not exist/));

  it("fails on a plugin nobody listed", () =>
    fails(
      { [MARKET]: market({ plugins: [] }), [PLUGIN]: plugin },
      /not listed/
    ));

  it("fails on a dependency this marketplace does not list, and leaves other marketplaces alone", () => {
    fails(
      {
        [MARKET]: market(),
        [PLUGIN]: { ...plugin, dependencies: ["gone@cru"] },
      },
      /`gone@cru`/
    );
    passes({
      [MARKET]: market(),
      [PLUGIN]: { ...plugin, dependencies: ["figma@official"] },
    });
  });

  it("fails on a rename to a plugin that is not listed", () => {
    fails(
      { [MARKET]: market({ renames: { old: "gone" } }), [PLUGIN]: plugin },
      /renames/
    );
    passes({ [MARKET]: market({ renames: { old: "a" } }), [PLUGIN]: plugin });
  });

  it("leaves a plugin from another repo alone", () =>
    passes({
      [MARKET]: market({
        plugins: [{ name: "b", source: { source: "github" } }],
      }),
    }));
});

describe("declared packages", () => {
  const docs = (path, text, manifest = {}) => ({
    [DOCS]: { name: "docs", ...manifest },
    [path]: text,
  });

  for (const [what, text] of [
    ["an import", "import { globby } from 'globby';"],
    ["an import over several lines", "import {\n  globby,\n} from 'globby';"],
    ["an import for its effect", "import 'globby';"],
    ["a type import", "import type { Options } from 'globby';"],
    ["a path inside a package", "import x from 'globby/ignore.js';"],
    ["a re-export", "export { globby } from 'globby';"],
    ["a dynamic import", "const x = await import('globby');"],
    ["a require", "const x = require('globby');"],
  ]) {
    it(`fails on ${what} of an undeclared package`, () =>
      fails(docs("packages/docs/scripts/x.js", text), /`globby` nowhere/));
  }

  it("names the place once per package", () =>
    fails(
      docs(
        "packages/docs/scripts/x.js",
        "import a from 'globby';\nimport b from 'globby/b';"
      ),
      /x\.js:1, packages\/docs\/scripts\/x\.js:2/
    ));

  it("keeps a scoped name whole", () =>
    fails(
      docs("packages/docs/scripts/x.js", "import x from '@a/b/c';"),
      /`@a\/b` nowhere/
    ));

  it("passes on a declared package, a path, Node's modules, Astro's and itself", () =>
    passes(
      docs(
        "packages/docs/scripts/x.js",
        "import a from 'globby';\nimport './b.js';\nimport c from 'fs';\nimport d from 'node:path';\nimport e from 'astro:content';\nimport f from 'docs/x.js';",
        { devDependencies: { globby: "1" } }
      )
    ));

  it("passes on an import written in a comment", () =>
    passes(
      docs(
        "packages/docs/scripts/x.js",
        "/**\n * import x from 'globby';\n * await import('globby')\n */\n// require('globby')"
      )
    ));

  it("passes on an import quoted in a string, and fails on a real one after a string", () => {
    passes(
      docs("packages/docs/scripts/x.js", `const x = "await import('globby')";`)
    );
    fails(
      docs("packages/docs/scripts/x.js", "on('x', () => import('globby'));"),
      /`globby` nowhere/
    );
  });

  it("fails on a development package in source that ships, and allows it in a test", () => {
    const manifest = {
      name: "c",
      dependencies: { lit: "1" },
      devDependencies: { sinon: "1" },
    };
    fails(
      {
        [COMPONENTS]: manifest,
        "packages/components/src/x.ts": "import 'lit';\nimport 'sinon';",
      },
      /only under `devDependencies`/
    );
    passes({
      [COMPONENTS]: manifest,
      "packages/components/src/x.test.ts": "import 'sinon';",
      "packages/components/src/internal/test/x.ts": "import 'sinon';",
      "packages/components/scripts/x.js": "import 'sinon';",
    });
  });

  describe("a peer dependency", () => {
    const manifest = {
      name: "c",
      peerDependencies: { "@lit-labs/ssr": "1", react: "1" },
      peerDependenciesMeta: { "@lit-labs/ssr": { optional: true } },
      devDependencies: { "@lit-labs/ssr": "1", react: "1" },
    };
    const importing = (path, name, extra = {}) => ({
      [COMPONENTS]: { ...manifest, ...extra },
      [`packages/components/src/${path}`]: `import '${name}';`,
    });

    it("fails on an optional one in a component, and says where it can go", () =>
      fails(
        importing("components/x/x.ts", "@lit-labs/ssr"),
        /only as an optional peer.*Import it only under `packages\/components\/src\/ssr\/`.*x\.ts:1/
      ));

    it("fails on an optional one that no folder is listed for", () =>
      fails(
        importing("ssr/x.ts", "vue", {
          peerDependencies: { vue: "1" },
          peerDependenciesMeta: { vue: { optional: true } },
        }),
        /`vue` only as an optional peer.*OPTIONAL_PEER_FOLDER/
      ));

    it("passes on an optional one in the folder meant for it, and in a test", () => {
      passes(importing("ssr/x.ts", "@lit-labs/ssr"));
      passes(importing("components/x/x.test.ts", "@lit-labs/ssr"));
    });

    describe("reached through the folder meant for it", () => {
      const src = "packages/components/src";
      const reaching = (specifier, extra = {}) => ({
        [COMPONENTS]: { ...manifest, ...extra },
        [`${src}/ssr/render.ts`]:
          "import '@lit-labs/ssr';\nimport './trim.js';",
        [`${src}/ssr/trim.ts`]: "export {};",
        [`${src}/ssr/index.ts`]: "export { render } from './render.js';",
        [`${src}/components/x/x.ts`]: `import 'react';\nimport '${specifier}';`,
      });

      for (const specifier of [
        "../../ssr/render.js",
        "../../ssr/render",
        "../../ssr/index.js",
        "../../ssr",
      ]) {
        it(`fails on a component importing ${specifier}`, () =>
          fails(
            reaching(specifier),
            /x\.ts:2 imports .* needs the optional peer `@lit-labs\/ssr`.*under `packages\/components\/src\/ssr\/`/
          ));
      }

      it("passes on a file there that does not need the peer", () =>
        passes(reaching("../../ssr/trim.js")));

      it("passes in a test, and when the peer is also a dependency", () => {
        passes({
          ...reaching("./y.js"),
          [`${src}/components/x/x.test.ts`]: "import '../../ssr/render.js';",
        });
        passes(
          reaching("../../ssr/render.js", {
            dependencies: { "@lit-labs/ssr": "1" },
          })
        );
      });
    });

    it("passes on a required one, and on an optional one that is also a dependency", () => {
      passes(importing("components/x/x.ts", "react"));
      passes(
        importing("components/x/x.ts", "@lit-labs/ssr", {
          dependencies: { "@lit-labs/ssr": "1" },
        })
      );
    });
  });
});

describe("declared tools", () => {
  const lock = {
    packages: {
      "node_modules/prettier": { bin: { prettier: "x" } },
      "node_modules/typescript": { bin: { tsc: "x" } },
    },
  };
  const scripts = (script, devDependencies = {}) => ({
    "package-lock.json": lock,
    [DOCS]: { name: "docs", scripts: { x: script }, devDependencies },
  });

  for (const script of [
    "prettier --check .",
    "npm run a && prettier .",
    'A=1 B="two words" prettier .',
    "npx --no -- prettier .",
  ]) {
    it(`fails on \`${script}\` with prettier undeclared`, () =>
      fails(scripts(script), /runs `prettier`/));
  }

  it("passes on a declared tool, and on one named differently from its package", () => {
    passes(scripts("prettier .", { prettier: "1" }));
    passes(scripts("tsc", { typescript: "1" }));
  });

  it("passes on Node, npm, the shell and a tool's name used as an argument", () =>
    passes(scripts("node x.js && npm run prettier && echo prettier")));
});

describe("test files in folders that ship whole", () => {
  for (const path of [
    "packages/components/src/styles/utilities/gap.test.ts",
    "packages/docs/public/fixtures/page.html",
    "packages/docs/public/assets/test/page.html",
    "packages/tokens/tokens/sys/color.fixture.json",
  ]) {
    it(`fails on ${path}`, () => fails({ [path]: "" }, /ships whole/));
  }

  it("passes on ordinary files, and on tests anywhere else", () =>
    passes({
      "packages/components/src/styles/utilities/gap.css": "",
      "packages/docs/public/assets/examples/page/demo-1.html": "",
      "packages/docs/public/assets/latest.html": "",
      "packages/docs/scripts/fixtures/page.html": "",
    }));
});

describe("upstream names", () => {
  for (const [what, text] of [
    ["a Web Awesome tag", "<wa-button>"],
    ["a Shoelace tag", "</sl-button>"],
    ["a Web Awesome token read", "color: var(--wa-color-text);"],
    ["a Web Awesome token set", "  --wa-space-m: 1rem;"],
    ["an upstream theme class", '<html class="cs-theme-awesome">'],
    ["an upstream palette class", "cs-palette-shoelace"],
    ["an upstream theme file", "styles/themes/awesome.css"],
    ["a hyphenated icon", '<cs-icon name="circle-info"></cs-icon>'],
    ["a Font Awesome icon", '<cs-icon slot="start" name="gear"></cs-icon>'],
    ["an icon in a tag over two lines", '<cs-icon\n  name="xmark"></cs-icon>'],
    ["an icon a script reads", '<cs-button data-icon="gear">'],
    ["an icon option", "toast.create('Hi', { icon: 'circle-info' })"],
  ]) {
    it(`fails on ${what}`, () =>
      fails({ ...styles, [PAGE]: text }, /button\.md:1 /));
  }

  it("passes on this library's own names, Starlight's classes and history", () =>
    passes({
      ...styles,
      [PAGE]:
        '<cs-icon name="settings"></cs-icon> cs-theme-cru themes/cru.css cs-palette-cru cs-theme-overrides\n' +
        "The Awesome theme is gone. Upstream used `--wa-color-text`.",
      "packages/docs/src/styles/docs.css": ".sl-link-card { color: red }",
    }));

  it("leaves icons from another library alone", () =>
    passes({
      ...styles,
      [PAGE]:
        '<cs-icon library="cru" name="my-info"></cs-icon><cs-icon name="my-info" library="cru"></cs-icon>',
    }));

  it("leaves tests and the changelog alone", () =>
    passes({
      ...styles,
      "packages/components/src/x.test.ts": "<wa-button>",
      "packages/components/CHANGELOG.md": "<wa-button>",
    }));
});

describe("API reference on component pages", () => {
  for (const text of [
    "| Attribute | Description |\n| --- | --- |",
    "| Name | Description | Default |\n| --- | --- | --- |",
    "| CSS part | What | Type |",
    "### Slots\n",
    "## Attributes & Properties\n",
  ]) {
    it(`fails on ${JSON.stringify(text)}`, () =>
      fails({ [PAGE]: text }, /by hand/));
  }

  it("passes on a table about behaviour, and on any other page", () =>
    passes({
      [PAGE]:
        "| Slot | Direction | Wraps |\n\n| Key | What it does |\n\n| Value | Behavior |\n\n### Custom Properties\n\n### Default Slot Styles",
      "packages/docs/src/content/docs/usage.md": "| Attribute | Description |",
    }));
});
