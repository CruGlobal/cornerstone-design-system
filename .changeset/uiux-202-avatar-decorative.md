---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-avatar` with no `label` is now hidden from assistive technology instead of announced as an unnamed image, though WebKit still exposes its text. An avatar that shows an icon is now named by its `label` in every browser. Give the avatar a `label` when it is all a button or link holds: a slotted icon's own label no longer counts.
