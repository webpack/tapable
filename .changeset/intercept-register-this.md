---
"tapable": patch
---

Call an interceptor's `register` for the taps that already exist on the stored copy of the interceptor, so it sees the same `this` as for taps registered later. Its `this` state is no longer written to the object passed to `intercept()`, and a `register` inherited from a prototype is no longer called for existing taps (it was already never called for later ones).
