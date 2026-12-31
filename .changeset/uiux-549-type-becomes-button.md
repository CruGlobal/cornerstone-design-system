---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit `cs-button` whose `type` becomes `button` during its click no longer sends the form. If Save turns back into Edit, do that in the form's `submit` listener, not in the button's `click` listener.
