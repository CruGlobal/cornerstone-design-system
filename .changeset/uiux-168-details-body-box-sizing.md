---
'@cruglobal/cornerstone-components': patch
---

Fixed: the body of a `<cs-details>` is now `border-box`, and a native `<summary>` under `native.css` stays `border-box` on a page that has its own unlayered `* { box-sizing: inherit }` reset.
