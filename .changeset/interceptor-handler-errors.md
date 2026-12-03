---
"tapable": patch
---

Report an error thrown by a `call`, `tap`, `loop`, `error`, `result` or `done` interceptor through the callback of `callAsync` or the promise of `promise`, instead of leaving the hook unfinished.
