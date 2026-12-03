---
"tapable": patch
---

Fix `tap`, `tapAsync` and `tapPromise` throwing on a frozen options object and no longer modify the options object passed by the caller.
