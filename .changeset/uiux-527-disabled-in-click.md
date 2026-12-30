---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit or reset `cs-button` now acts after its `click` listeners, not before. If a listener disables the button, directly or through app state such as `disabled={saving}`, the form may not be sent. Set `loading` there instead. `click` listeners also run before the form's `submit` listeners.
