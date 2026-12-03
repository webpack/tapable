---
"tapable": patch
---

Fix `AsyncParallelHook` calling the final callback (and `error` interceptors) more than once when another tap fails synchronously while the first error is being reported.
