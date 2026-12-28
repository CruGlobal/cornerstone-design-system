---
'@cruglobal/cornerstone-components': patch
---

Fixed: the internal `scrollIntoView` helper takes optional insets for sticky headers and pinned columns and measures inside the scrollbars, so a focused item no longer stops hidden under them. Existing callers are unchanged.
