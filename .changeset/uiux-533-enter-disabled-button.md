---
'@cruglobal/cornerstone-components': minor
---

Breaking: Enter in a Cornerstone field now does what it does in a native one. When the form's first submit button is disabled it does nothing, where it used to press the next one. When the form has no submit button and one text field, it sends the form even if there are other controls, such as a `cs-select`. To stop that, call `preventDefault()` on the field's `keydown` or the form's `submit`.
