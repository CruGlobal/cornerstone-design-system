---
'@cruglobal/cornerstone-components': patch
---

Fixed: a vertical `<cs-divider>` now fills the height of a flex row whose height comes from its content, such as a `cs-cluster` or `cs-split`, instead of staying one line tall.

- It no longer has `height: 100%`. Outside a flex or grid container, set a `height` on it. In a column, add `flex: 1` to fill the space between its siblings.
- A divider with its own `height` no longer follows the row's `align-items`. Set `align-self` on it.
- In a column that centers its items, the line sits on the starting edge. Add `align-self: center` to center it.
