---
'@cruglobal/cornerstone-components': patch
---

Fixed: With Turbo, a clicked submit `cs-button` now stays busy until the send fails or the reply shows, with a time limit. Clicking it again does not send the form twice. Until then, other submit `cs-button`s for that form look disabled and do nothing, and Enter in a `cs-input` or similar field does not send it.
