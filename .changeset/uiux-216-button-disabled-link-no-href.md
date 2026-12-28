---
'@cruglobal/cornerstone-components': patch
---

Fixed: A disabled `<cs-button>` with an `href` can no longer be opened by a middle click, the context menu or a drag. It renders no `href` while disabled and is still exposed as a disabled link. A link button disabled in its own `click` listener is no longer followed; disable it in a `setTimeout()` instead.
