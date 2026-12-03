---
"tapable": patch
---

Keep an existing tap when an interceptor's `register` returns `undefined` for it in `intercept()`, as is already done for taps registered later, instead of replacing it with `undefined`. The `register` return type now allows returning nothing.
