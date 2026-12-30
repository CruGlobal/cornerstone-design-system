---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-color-picker` no longer hides its panel when reopened during the hide animation or by a `cs-hide` listener, or shows it or fires `cs-after-show` once it has been closed again. An open picker removed from the page no longer catches Escape.
