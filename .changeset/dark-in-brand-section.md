---
'@cruglobal/cornerstone-components': patch
---

Fixed: With two theme stylesheets loaded, a `cs-light` or `cs-dark` section inside a `cs-theme-*` section, or on the same element, now takes that theme's colors instead of the colors of whichever theme loaded last.
