---
"tapable": patch
---

Type the result of `SyncBailHook`, `AsyncSeriesBailHook` and `AsyncParallelBailHook` as `R | undefined`, as it is `undefined` when no tap returns a value.
