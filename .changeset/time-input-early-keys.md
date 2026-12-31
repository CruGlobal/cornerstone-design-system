---
"@cruglobal/cornerstone-components": patch
---

Fixed: A key pressed while `<cs-time-input>`'s popup is still opening goes to the time list, so an arrow key no longer steps the hour the wrong way. Escape in the list no longer closes a dialog around the input, and `readonly` keeps the list from changing the time.
