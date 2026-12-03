---
"tapable": patch
---

Fix `intercept()` dropping one tap and duplicating another when the interceptor's `register` taps the same hook. Each tap that existed before `intercept()` is now passed to `register` exactly once and replaced in place.
