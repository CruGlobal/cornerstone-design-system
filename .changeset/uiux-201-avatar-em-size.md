---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-avatar` now renders at the size asked for when `--cs-avatar-size` uses `em`. To change the size of its initials or icon, style `::part(initials)` or `::part(icon)`; `font-size` on the avatar no longer does it.
