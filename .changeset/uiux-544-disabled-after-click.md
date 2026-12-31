---
'@cruglobal/cornerstone-components': patch
---

Fixed: In Safari, when a script calls `click()` on a submit `cs-button` whose label changes during the click, the form is still sent if the script then disables the button or makes it a link.
