---
"tapable": patch
---

Async series hooks no longer overflow the stack when many `tapAsync` taps call back synchronously. Past a nesting depth of 100, the next tap is run from a loop further up the stack instead of from inside the callback.
