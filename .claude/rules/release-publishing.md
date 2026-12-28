---
paths:
  - ".npmrc"
  - "**/.npmrc"
  - ".github/workflows/release.yml"
  - "package.json"
  - "packages/*/package.json"
  - ".changeset/config.json"
---

# Publishing: trusted publishing and provenance

Trusted publishing is configured **per package** on npmjs.com, and npm only lets you configure it for a
package that already exists, so a package's very first version has to be published by hand. Do that from a
maintainer's machine, answering the interactive 2FA challenge. Don't use a short-lived `NPM_TOKEN` in CI: it
creates a standing credential, and npm plans to end direct publishing from bypass-2FA tokens in January 2027.

Provenance is declared in exactly one place: `packages/tokens`' own `publishConfig`. Trusted publishing
attaches an attestation by itself. Setting the flag to true also makes `npm publish` refuse to run anywhere
but a CI runner, which breaks a first publish by hand with `Automatic provenance generation not supported
for provider: null`. So never put `provenance=true` in a root `.npmrc`, where it reaches every package.

Neither package runs its test suite at publish time. `prepublishOnly` is `npm run build` in both, because
the release runner installs no browsers — `npm run verify` in `packages/components` ends in a
three-engine Playwright run that would fail there, and CI has already run that exact gate on the commit
being released.
