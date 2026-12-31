---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit or reset `cs-button` now acts after its `click` listeners. Disabling or removing it there stops the send, so set `loading` in the form's `submit` listener. Changing its `type` there applies to that click, so use two buttons for Edit and Save. To block a send, call `preventDefault()`, not `stopPropagation()`. If the click also closes a dialog, clear the form in `cs-after-hide`, not `cs-hide`.
