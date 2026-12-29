---
'@cruglobal/cornerstone-components': patch
---

Fixed: a `cs-toast-item` that is hovered or focused while it is still animating in stays open until the mouse or focus leaves, instead of closing when its duration runs out. One that is dismissed or removed while animating in no longer counts down or fires `cs-after-show`, hiding one twice fires `cs-hide` once, and a `cs-show` listener can hide one before it renders.
