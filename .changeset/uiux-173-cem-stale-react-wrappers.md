---
'@cruglobal/cornerstone-components': patch
---

Removed: `custom-elements.json` no longer lists the 74 `react/*` wrapper modules. They got in because a release builds twice and the second build read the first build's wrappers. The React wrappers themselves still ship and work as before.
