---
"tapable": patch
---

Fix `hook instanceof SyncHook` (and the other hook classes) throwing a `TypeError` instead of following the class hierarchy declared in the typings.
