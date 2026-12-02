---
"tapable": patch
---

Fix a saved reference to `call`, `callAsync` or `promise` (for example `hook.call.bind(hook)`) running the function compiled for the previous taps after a later `tap*` or `intercept` call.
