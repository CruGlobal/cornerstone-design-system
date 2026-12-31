---
"@cruglobal/cornerstone-components": patch
---

Fixed: `<cs-time-input>` moves focus into the time columns as soon as its popup opens, so a key pressed while it is still opening no longer steps the hour the wrong way. In the columns, Escape no longer closes a dialog around the input, Alt+Up Arrow closes the popup, and `readonly`, right-to-left pages and times between two steps are handled.
