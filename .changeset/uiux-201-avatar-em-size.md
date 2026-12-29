---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-avatar` now renders at the size asked for when `--cs-avatar-size` uses `em`. A `font-size` set on the avatar itself now resizes the whole avatar, so set `--cs-avatar-size` for the avatar, or style `::part(initials)` or `::part(icon)` for what is inside. `--cs-avatar-size` takes a length, not a percentage; for a percentage, set `width` and `height`.
