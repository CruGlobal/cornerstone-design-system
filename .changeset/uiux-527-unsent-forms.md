---
'@cruglobal/cornerstone-components': patch
---

Fixed: A submit `cs-button` with an attribute such as Alpine's `@click`, or in a form with a field named `append`, now sends the form, a `value` of `0` is sent as `0`, and one of `false` is sent empty. Enter in a Cornerstone field skips a `cs-button` that has an `href`.
