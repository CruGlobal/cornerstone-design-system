---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit or reset `cs-button` now acts after its `click` listeners. Disabling or removing it in one stops the send, so set `loading` in the form's `submit` listener instead. Changing its `type` in one applies to that click, so give React's Edit and Save buttons their own `key`. To block a send, call `preventDefault()`, not `stopPropagation()`. If the click also closes a dialog, clear its form in `cs-after-hide`, not `cs-hide`.
