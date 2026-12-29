---
"@cruglobal/cornerstone-components": patch
---

Removed: type files for this library's own test helpers, which described code the package never shipped. Eleven form components also lose two `shadowRootOptions` type fields, `customElements` and `registry`, that leaked in from a test library and did nothing.
