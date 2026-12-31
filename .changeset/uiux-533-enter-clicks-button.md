---
'@cruglobal/cornerstone-components': patch
---

Fixed: Enter in a Cornerstone field clicks a native submit button, so its `click` listeners run and can cancel the send. It also works in a form with a field named `elements` or `requestSubmit`.
