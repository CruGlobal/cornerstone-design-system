---
"@cruglobal/cornerstone-components": patch
---

Fixed: `<cs-dropdown>` fires `cs-hide` once on Tab, stays quiet once removed, keeps working when moved while open, and hydrates server-rendered submenus. A cancelled `cs-hide` leaves submenus open and no longer fires `cs-show`.
