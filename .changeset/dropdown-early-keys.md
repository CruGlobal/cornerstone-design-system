---
"@cruglobal/cornerstone-components": patch
---

Fixed: `<cs-dropdown>` handles keys pressed while its menu or a submenu is still opening, instead of losing them, closing the menu or dropping focus. The open menu no longer carries `aria-expanded="false"`.
