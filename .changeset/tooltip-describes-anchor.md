---
'@cruglobal/cornerstone-components': minor
---

Changed: `cs-tooltip` describes its anchor and no longer names it, so the anchor keeps the name its own content gives it. On a `cs-button` or `cs-input` the description reaches the inner control, and nothing is written on the `cs-*` host. The tooltips inside `cs-copy-button` and `cs-slider` repeat the button's label or the thumb's value, so they neither name nor describe.
