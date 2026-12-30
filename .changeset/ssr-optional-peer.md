---
'@cruglobal/cornerstone-components': minor
---

Breaking: `@lit-labs/ssr` is now an optional peer dependency, so apps that don't render on the server stop installing it. If you import from `@cruglobal/cornerstone-components/ssr`, run `npm install @lit-labs/ssr`.
