---
'@cruglobal/cornerstone-components': patch
---

Fixed: `cs-tooltip` no longer leaks memory when it is removed. In apps that swap `<body>`, such as Turbo, every page visited stayed in memory.
