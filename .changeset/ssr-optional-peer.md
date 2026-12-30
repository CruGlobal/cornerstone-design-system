---
'@cruglobal/cornerstone-components': minor
---

Breaking: `@lit-labs/ssr` is now an optional peer dependency, so apps that don't render on the server stop installing it. If you import it yourself, or import `renderString` from `@cruglobal/cornerstone-components/ssr/render-string.js`, run `npm install "@lit-labs/ssr@^4.1.0"`.
