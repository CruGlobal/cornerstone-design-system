---
'@cruglobal/cornerstone-components': patch
---

Fixed: Safari now keeps the list bullet when `cs-text-truncate-2` to `cs-text-truncate-5` is on a `<span>` or `<div>` inside an `<li>`. These classes now clip only the lines past the clamp, so a word too long to wrap shows past the side of its box instead of being cut off.
