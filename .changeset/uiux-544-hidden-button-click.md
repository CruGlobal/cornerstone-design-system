---
'@cruglobal/cornerstone-components': minor
---

Breaking: Scripts that listen for clicks on native submit or reset buttons no longer hear one from the hidden button behind a `cs-button`, unless the page uses htmx 1 or 2. Listen for the `cs-button` click, or the form's `submit` or `reset`, instead.
