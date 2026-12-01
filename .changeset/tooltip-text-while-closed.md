---
'@cruglobal/cornerstone-components': patch
---

Fixed: a closed `cs-tooltip`'s text now describes its anchor, so a screen reader has it as soon as focus arrives. The closed tooltip is hidden, which keeps it out of the accessibility tree and the reading order.
