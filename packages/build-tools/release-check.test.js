import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkRepo, releaseProblems } from "./release-check.js";

const WORKFLOW = ".github/workflows/x.yml";
const COMPONENTS = "packages/components/package.json";
const TOKENS = "packages/tokens/package.json";
const published = {
  publishConfig: { access: "public" },
  scripts: { prepublishOnly: "npm run build" },
};
const withScripts = (more) => ({
  ...published,
  scripts: { ...published.scripts, ...more },
});

const problems = (files) =>
  releaseProblems(Object.keys(files), (path) =>
    typeof files[path] === "string" ? files[path] : JSON.stringify(files[path])
  );
const fails = (files, pattern) => {
  const found = problems(files);
  assert.equal(found.length, 1, found.join("\n"));
  assert.match(found[0], pattern);
};
const passes = (files) => assert.deepEqual(problems(files), []);

it("passes on this repo", () => {
  assert.deepEqual(checkRepo(), []);
});

describe("npm settings", () => {
  it("refuse an .npmrc anywhere", () => {
    fails({ ".npmrc": "" }, /^\.npmrc /);
    fails({ "packages/docs/.npmrc": "" }, /^packages\/docs\/\.npmrc /);
  });

  it("allow provenance in the token package only", () => {
    const provenance = { ...published, publishConfig: { provenance: true } };
    const off = { ...published, publishConfig: { provenance: false } };
    passes({ [TOKENS]: provenance, [COMPONENTS]: published });
    fails({ [COMPONENTS]: provenance }, /declares `provenance`/);
    fails({ [COMPONENTS]: off }, /declares `provenance`/);
    fails(
      { "package.json": { private: true, scripts: { x: "y --provenance" } } },
      /`x` script sets provenance/
    );
  });

  it("let a published package only build before it publishes", () => {
    const full = withScripts({ prepublishOnly: "npm run verify" });
    fails({ [COMPONENTS]: full }, /`prepublishOnly` has to be/);
    fails({ [COMPONENTS]: {} }, /`prepublishOnly` has to be/);
    fails(
      { [COMPONENTS]: withScripts({ prepack: "npm test" }) },
      /`prepack` runs tests/
    );
    passes({ "packages/docs/package.json": { private: true } });
  });
});

describe("a workflow", () => {
  const step = (run) =>
    `on: push\njobs:\n  a:\n    steps:\n      - run: ${run}\n`;

  it("may not use an npm token or set provenance", () => {
    fails(
      { [WORKFLOW]: "env:\n  A: ${{ secrets.NPM_TOKEN }}\n" },
      /x\.yml:2 uses an npm token/
    );
    fails({ [WORKFLOW]: "env:\n  NODE_AUTH_TOKEN: x\n" }, /npm token/);
    fails(
      { [WORKFLOW]: "env:\n  NPM_CONFIG_PROVENANCE: true\n" },
      /sets provenance/
    );
    passes({ [WORKFLOW]: "# No NPM_TOKEN.\non: push # nor NPM_TOKEN\n" });
  });

  it("may not put an untrusted value in a script", () => {
    for (const text of [
      step('echo "${{ github.event.pull_request.title }}"'),
      step("|\n          echo ok\n          git switch ${{ github.head_ref }}"),
      "steps:\n  - uses: actions/github-script@v7\n    with:\n      script: |\n        log('${{ github.event.issue.title }}')\n",
    ]) {
      fails({ [WORKFLOW]: text }, /straight into a script/);
    }
  });

  it("may pass one through env, or use one outside a script", () => {
    const text = [
      "on: push",
      "jobs:",
      "  a:",
      "    if: github.event.action == 'x'",
      "    steps:",
      "      - run: |",
      '          echo "$TITLE"',
      "        env:",
      "          TITLE: ${{ github.event.pull_request.title }}",
      "      - run: echo ${{ github.sha }}",
    ].join("\n");
    passes({ [WORKFLOW]: text });
  });

  it("may not filter pull requests by branch", () => {
    for (const text of [
      "on:\n  pull_request:\n    branches: [main]\n",
      "on:\n  pull_request:\n    types: [opened]\n    branches-ignore:\n      - x\n",
      "on: { pull_request: { branches: [main] } }\n",
    ]) {
      fails({ [WORKFLOW]: text }, /filters `pull_request` by branch/);
    }
  });

  it("may filter pushes, or name the pull request events it wants", () => {
    const push = "  push:\n    branches: [main]\n";
    passes({ [WORKFLOW]: `on:\n  pull_request:\n${push}` });
    passes({
      [WORKFLOW]: `on:\n${push}  pull_request:\n    types: [opened]\n`,
    });
  });
});
