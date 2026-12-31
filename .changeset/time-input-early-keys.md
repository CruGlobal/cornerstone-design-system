---
"@cruglobal/cornerstone-components": patch
---

Fixed: `<cs-time-input>` handles keys pressed while its popup is still opening, instead of stepping the hour the wrong way. Escape, `readonly`, right-to-left pages and screen readers after a server render now work as expected in the popup.
