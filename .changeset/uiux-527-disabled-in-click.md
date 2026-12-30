---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit or reset `cs-button` now acts after its `click` listeners, not before. A listener that disables or removes the button, or removes the form, stops the send, and so can app state such as `disabled={saving}`. Set `loading` in the form's `submit` listener instead. To block a send, call `preventDefault()`: `stopPropagation()` no longer does it. Listeners no longer hear a second click from the hidden button.
