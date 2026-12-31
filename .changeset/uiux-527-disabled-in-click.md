---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit or reset `cs-button` now acts after its `click` listeners. One that disables or removes the button stops the send, and one that sets its `type` decides what that click does. To show a send, set `loading` in the form's `submit` listener. To block one, call `preventDefault()`, because `stopPropagation()` no longer does. Without htmx 2, scripts no longer hear a click from the hidden native button.
