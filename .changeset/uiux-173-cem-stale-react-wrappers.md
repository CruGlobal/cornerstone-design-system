---
'@cruglobal/cornerstone-components': patch
---

Fixed: a local build no longer reads the React wrappers left in `src/react/` by an earlier build into the Custom Elements Manifest. The published manifest is unchanged, since a clean checkout never had them.
