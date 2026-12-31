---
"@cruglobal/cornerstone-components": patch
---

Fixed: `<cs-time-input>` handles keys pressed while its popup opens, instead of stepping the hour the wrong way. In the popup, Escape leaves a dialog around it open, Alt+Up Arrow closes it, `readonly` blocks changes, and arrow keys follow right-to-left pages and start from the nearest option. A popup rendered open closes on Escape. After a server render, screen readers hear the current time.
