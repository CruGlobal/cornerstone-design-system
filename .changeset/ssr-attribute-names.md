---
'@cruglobal/cornerstone-components': patch
---

Fixed: the docs site's SSR page now loads components after the hydration script. The old import order could show a component's content twice. The SSR and Contributing pages also name the `ssr-*` attributes correctly. This changes only the docs site, not what the package ships.
