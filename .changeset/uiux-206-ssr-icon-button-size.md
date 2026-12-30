---
'@cruglobal/cornerstone-components': patch
---

Fixed: a server-rendered icon-only `cs-button` is drawn at its final square size before it hydrates, as long as its icon has a `label`. That includes the default menu button in `cs-page`.
