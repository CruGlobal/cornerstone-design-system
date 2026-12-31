---
"@cruglobal/cornerstone-components": patch
---

Fixed: `<cs-time-input>` moves focus into the time columns as soon as its popup opens, so an arrow key or Tab pressed while the popup is still opening does what it does once it is open. Before, an arrow key stepped the hour the wrong way. After a server render, the columns also tell screen readers which time is current.
