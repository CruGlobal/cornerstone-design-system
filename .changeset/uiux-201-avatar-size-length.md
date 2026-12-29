---
'@cruglobal/cornerstone-components': minor
---

Breaking: `--cs-avatar-size` on `cs-avatar` takes a length with a unit, even for zero (`0px`), and not a percentage. For a percentage, set `width` and `height`, and set `--cs-avatar-size` to a close length to size the initials or icon. A `font-size` set on the avatar itself now resizes the whole avatar, so set `--cs-avatar-size` for the avatar, or style `::part(initials)` or `::part(icon)` for what is inside.
