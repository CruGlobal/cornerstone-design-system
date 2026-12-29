---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-avatar` now renders at the size asked for when `--cs-avatar-size` uses `em` or another unit based on text size, such as `lh`. In the `icon` slot of `cs-dropdown-item` and the `reference` slot of `cs-slider`, `em` follows that slot's own text size.
