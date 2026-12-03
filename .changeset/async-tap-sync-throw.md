---
"tapable": patch
---

Report an error thrown synchronously by a `tapAsync` or `tapPromise` callback (including a `tapPromise` callback that does not return a promise) through the hook's error handling instead of letting it escape the generated code. `callAsync` passes such an error to its callback instead of throwing it, a falsy thrown value is reported as an `Error`, and a callback that a `tapAsync` tap calls after it threw is ignored.
