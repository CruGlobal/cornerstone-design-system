---
'@cruglobal/cornerstone-components': patch
---

Fixed: `react` is now listed as an optional peer dependency, because the wrappers under `@cruglobal/cornerstone-components/react` import it. Apps without React still install without it.
