---
'@cruglobal/cornerstone-components': patch
---

Changed: A `<cs-button>` link disabled in its own `click` listener may no longer be followed. To follow it once, disable it in a `setTimeout()`; to cancel it, call `event.preventDefault()`.
