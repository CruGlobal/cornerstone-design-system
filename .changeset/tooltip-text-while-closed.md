---
'@cruglobal/cornerstone-components': patch
---

Fixed: a closed `cs-tooltip`'s text now describes its anchor, so a screen reader has it as soon as focus arrives. The closed tooltip has the `hidden` attribute, which keeps it out of the accessibility tree and the reading order.
