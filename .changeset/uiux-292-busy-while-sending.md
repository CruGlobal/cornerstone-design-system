---
'@cruglobal/cornerstone-components': patch
---

Fixed: With Turbo, a submit `cs-button` now stays busy from `turbo:submit-start` until the send fails or the reply shows. Until then, clicking it or another submit `cs-button` for the same form does not send the form again.
