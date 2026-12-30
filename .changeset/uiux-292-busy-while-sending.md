---
'@cruglobal/cornerstone-components': patch
---

Fixed: A submit `cs-button` now stays busy from `turbo:submit-start` to `turbo:submit-end`, so clicking it again in that time does not send the form twice.
