---
"@cruglobal/cornerstone-components": patch
---

Fixed: A key pressed while `<cs-time-input>`'s popup is still opening goes to the time list, instead of stepping the hour the wrong way. In the list, Escape leaves a dialog around the input open, `readonly` blocks changes, arrow keys follow right-to-left pages, and screen readers find the current time after a server render.
