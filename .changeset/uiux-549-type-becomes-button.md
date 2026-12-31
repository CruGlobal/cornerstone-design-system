---
'@cruglobal/cornerstone-components': minor
---

Breaking: A submit or reset `cs-button` whose `type` becomes `button` during its click no longer sends or resets the form. If Save turns back into Edit, do that once the send has worked, not in the button's `click` listener.
