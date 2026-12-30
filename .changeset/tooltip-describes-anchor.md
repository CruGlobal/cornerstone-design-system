---
'@cruglobal/cornerstone-components': minor
---

Breaking: `cs-tooltip` describes its anchor and no longer names it. A native `<button>` or link whose only name was its tooltip now has none, so give it an `aria-label`. On `cs-button` and `cs-input` the description now reaches the inner control. The tooltips inside `cs-copy-button` and `cs-slider` neither name nor describe.
