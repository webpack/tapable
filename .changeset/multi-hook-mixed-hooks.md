---
"tapable": patch
---

`MultiHook` can wrap sync and async hooks together. `tap`, `intercept`, `isUsed` and `withOptions` work on any mix. `tapAsync` and `tapPromise` now check every hook first and throw, naming the hook, before tapping any of them, instead of tapping the hooks up to the first sync one and then throwing.
