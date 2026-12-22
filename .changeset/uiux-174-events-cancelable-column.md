---
'@cruglobal/cornerstone-components': patch
---

Added: each component's Events table has a Cancelable column, in the docs and in the agent skill, and the `cs-show` and `cs-hide` descriptions say the event is cancelable. `custom-elements.json` carries the same `cancelable` flag on `cs-*` events. `<cs-color-picker>` is the exception: its show and hide events are not marked.
