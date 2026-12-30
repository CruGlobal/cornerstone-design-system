---
'@cruglobal/cornerstone-components': patch
---

Fixed: With Turbo, a clicked submit `cs-button` now stays busy until the send fails or the reply shows, for up to 60 seconds after the reply starts and 10 after it arrives. Clicking it again does not send the form twice, and other submit `cs-button`s for that form look disabled and do nothing until then.
