---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-avatar` with no `label` is now hidden from assistive technology instead of announced as an unnamed image, and an avatar that shows an icon is named by its `label` in every browser. If an avatar is all a button or link holds, give the avatar the `label`, not an icon inside it.
