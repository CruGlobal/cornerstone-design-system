---
'@cruglobal/cornerstone-components': patch
---

Fixed: Enter in a Cornerstone text field clicks a native submit button, so its `click` listeners run and can cancel the send. Shift+Enter works too, and so does a form with a field named `elements` or `requestSubmit`.
