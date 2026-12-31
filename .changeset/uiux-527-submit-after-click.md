---
'@cruglobal/cornerstone-components': patch
---

Fixed: `preventDefault()` in a `click` listener now stops a submit or reset `cs-button`, as with a native button. Each listener runs once per click, except that on a page that uses htmx 1 or 2, listeners around the button still hear a second one. A submit button works right under a shadow root, and `type` does nothing on a link.
