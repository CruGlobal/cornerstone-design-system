---
'@cruglobal/cornerstone-components': patch
---

Fixed: a removed `cs-tooltip` no longer keeps later pages in memory. In apps that swap `<body>`, such as Turbo, it kept every page visited.
