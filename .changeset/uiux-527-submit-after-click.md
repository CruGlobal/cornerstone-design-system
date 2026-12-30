---
'@cruglobal/cornerstone-components': patch
---

Fixed: A submit or reset `cs-button` now acts after every `click` listener, like a native button. `preventDefault()` in one stops it, each listener runs once per click, and a button that disables itself in its own listener no longer sends, so set `loading` there instead. It also works right under a shadow root, and `type` does nothing on a link.
