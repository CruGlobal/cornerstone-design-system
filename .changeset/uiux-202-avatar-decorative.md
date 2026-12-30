---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-avatar` with no `label` is now hidden from assistive technology instead of announced as an unnamed image, though WebKit still exposes its text. An avatar that shows an icon is named by its `label` in every browser. If an avatar is all a button or link holds, give the avatar the `label`: a slotted icon's own label no longer names it.
