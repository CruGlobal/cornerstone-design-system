---
'@cruglobal/cornerstone-components': patch
---

Fixed: a vertical `<cs-divider>` now fills the height of a flex row whose height comes from its content, such as a `cs-cluster` or `cs-split`, instead of staying one line tall. It no longer has `height: 100%`, so set a `height` on it outside a flex or grid row. See the divider docs for columns and alignment.
