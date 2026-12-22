---
'@cruglobal/cornerstone-components': patch
---

Fixed: a vertical `<cs-divider>` now fills the height of a flex row whose height comes from its content, such as a `cs-cluster` or `cs-split`, instead of staying one line tall.

- It no longer has `height: 100%`. Outside a flex or grid container, set a `height` on it.
- A divider with its own `height` needs `align-self: center` to stay centered in a row that centers its items.
