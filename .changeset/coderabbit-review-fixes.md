---
"tapable": patch
---

Report a falsy value thrown by an interceptor as an `Error`; compile only once for a stale saved `call`, `callAsync` or `promise` reference; treat a `tapPromise` result whose `then` is not a function as a non-promise; keep the results of an outer `register` when it calls `intercept` again; require names for optional hook arguments; and type the hooks of `MultiHook#withOptions()` as registration-only views.
