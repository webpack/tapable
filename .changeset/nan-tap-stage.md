---
"tapable": patch
---

Treat a `NaN` tap `stage` as the default stage `0`, so it no longer breaks the stage ordering of taps registered after it.
