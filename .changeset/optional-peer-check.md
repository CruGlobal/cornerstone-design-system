---
'@cruglobal/cornerstone-components': patch
---

Added: the repo's checks now fail when a component imports an optional peer dependency, which would break apps that don't have it. Nothing in the package changes.
