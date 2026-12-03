---
"tapable": patch
---

Create the error for a `tapPromise` tap that rejects with a falsy value only once, so `error` interceptors and the callback receive the same object.
