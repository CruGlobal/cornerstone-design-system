---
'@cruglobal/cornerstone-components': patch
---

Fixed: a `cs-tooltip` with the `hidden` attribute stays closed, whether a hover, focus, click, `show()` or `open` asks it to show, and hiding an open one closes it. It no longer takes an Escape meant for a dialog or menu around its anchor.
