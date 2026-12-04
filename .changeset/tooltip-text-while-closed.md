---
'@cruglobal/cornerstone-components': patch
---

Fixed: a closed `cs-tooltip`'s text now describes its anchor, so the description is there as soon as focus arrives. The closed tooltip stays out of the accessibility tree and the reading order, even when page CSS sets `display` on it.
