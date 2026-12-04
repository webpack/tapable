---
"tapable": patch
---

A class can now extend a hook class, such as `class MyHook extends SyncHook {}`. Its instances get its methods, `super` calls reach the hook's own methods, and `instanceof` works for both classes. Plain hooks keep the single object layout all hook classes share. The ten hook classes are now built by one internal helper instead of ten copies of the same code.
