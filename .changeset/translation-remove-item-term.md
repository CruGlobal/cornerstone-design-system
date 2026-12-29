---
'@cruglobal/cornerstone-components': minor
---

Breaking: The `Translation` type has a new required term, `removeItem`. Add `removeItem: (label) => ...` to a custom translation. Without it, TypeScript reports an error and a tag's remove button is named in English.
