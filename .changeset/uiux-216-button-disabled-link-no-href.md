---
'@cruglobal/cornerstone-components': patch
---

Fixed: A disabled `<cs-button>` with an `href` renders no `href`, so a link button inside a disabled `<fieldset>` can no longer be opened with a middle click. It is still exposed as a disabled link.
