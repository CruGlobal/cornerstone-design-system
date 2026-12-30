---
'@cruglobal/cornerstone-components': patch
---

Fixed: A submit `cs-button` with an attribute such as Alpine's `@click`, or in a form with a field named `append`, now sends the form, and a `value` of `0` is sent as `0`. With htmx 2, a button outside its form now sends its name and value and uses its `formaction`. Enter in a Cornerstone field skips a `cs-button` that has an `href`.
