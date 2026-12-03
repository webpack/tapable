---
"tapable": patch
---

Fix `AsyncParallelBailHook` re-checking the results of all finished taps each time a tap finishes, which made a call quadratic in the number of taps when none of them bails.
