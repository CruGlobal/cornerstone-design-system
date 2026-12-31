---
'@cruglobal/cornerstone-components': patch
---

Fixed: `formAction`, `formMethod`, `formEnctype`, `formNoValidate` and `formTarget` on `cs-button` now work when set as properties, as React does. Whichever of the attribute or property is set last wins. A function set as `formAction` logs a console warning, and the form's own action runs.
