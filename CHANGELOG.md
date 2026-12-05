# tapable

## 2.3.6

### Patch Changes

- Typings: a bail or waterfall hook whose result is `void` takes taps that return a value again, as in 2.3.4. (by [@alexander-akait](https://github.com/alexander-akait) in [#316](https://github.com/webpack/tapable/pull/316))

## 2.3.5

### Patch Changes

- Allow `tapAsync` and `tapPromise` taps of `AsyncSeriesLoopHook` to produce a value, which restarts the loop. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Async series hooks no longer overflow the stack when many `tapAsync` taps call back synchronously. Past a nesting depth of 100, the next tap is run from a loop further up the stack instead of from inside the callback. (by [@alexander-akait](https://github.com/alexander-akait) in [#306](https://github.com/webpack/tapable/pull/306))

- Report an error thrown synchronously by a `tapAsync` or `tapPromise` callback (including a `tapPromise` callback that does not return a promise) through the hook's error handling instead of letting it escape the generated code. `callAsync` passes such an error to its callback instead of throwing it, a falsy thrown value is reported as an `Error`, and a callback that a `tapAsync` tap calls after it threw is ignored. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Type the result of `SyncBailHook`, `AsyncSeriesBailHook` and `AsyncParallelBailHook` as `R | undefined`, as it is `undefined` when no tap returns a value. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Insert a tap with `before` in front of every tap that has the given name, not only the last one. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Keep a tap behind the taps registered earlier whose `before` names it. Before, `hook.tap({ name: "a", before: "b" })`, `hook.tap({ name: "b", before: "c" })`, `hook.tap("c")` ran `b, a, c`, now `a, b, c` (#168). A `before` naming a tap that doesn't exist still moves the tap to the front, but only as far as these earlier taps allow. When this conflicts with the tap's own `before` naming a registered tap, its own `before` wins. (by [@alexander-akait](https://github.com/alexander-akait) in [#311](https://github.com/webpack/tapable/pull/311))

- Call the `callAsync` callback with `null` as error, as typed and documented, instead of `undefined` when the hook completes without a result. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Type the callback of `callAsync` and `tapAsync` after all of the hook's arguments, including optional ones, as the generated function takes it there. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Report a falsy value thrown by an interceptor as an `Error`; compile only once for a stale saved `call`, `callAsync` or `promise` reference; treat a `tapPromise` result whose `then` is not a function as a non-promise; keep the results of an outer `register` when it calls `intercept` again; require names for optional hook arguments; and type the hooks of `MultiHook#withOptions()` as registration-only views. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Expose the exports as `default`, so that `import tapable from "tapable"` compiled to CommonJS is no longer `undefined`. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Create the error for a `tapPromise` tap that rejects with a falsy value only once, so `error` interceptors and the callback receive the same object. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Report an error from `callAsync` and `promise` when a sync tap throws a falsy value. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Generate smaller and faster code for hooks with `tapAsync` and `tapPromise` taps, and make `intercept` and `tap` cheaper. (by [@alexander-akait](https://github.com/alexander-akait) in [#310](https://github.com/webpack/tapable/pull/310))

- Insert taps that use `before` or a lower stage with a single `splice` instead of shifting the other taps one by one. (by [@alexander-akait](https://github.com/alexander-akait) in [#303](https://github.com/webpack/tapable/pull/303))

- Fix `tap`, `tapAsync` and `tapPromise` throwing on a frozen options object and no longer modify the options object passed by the caller. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Fix `hook instanceof SyncHook` (and the other hook classes) throwing a `TypeError` instead of following the class hierarchy declared in the typings. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Keep the hook cached by a nested `HookMap#for(key)` call made while the hook for that key is being created. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Treat an explicitly `undefined` `factory` in a `HookMap` interceptor as pass-through instead of throwing in `for(key)`. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- A class can now extend a hook class, such as `class MyHook extends SyncHook {}`. Its instances get its methods, `super` calls reach the hook's own methods, and `instanceof` works for both classes. Plain hooks keep the single object layout all hook classes share. The ten hook classes are now built by one internal helper instead of ten copies of the same code. (by [@alexander-akait](https://github.com/alexander-akait) in [#313](https://github.com/webpack/tapable/pull/313))

- Fix `intercept()` dropping one tap and duplicating another when the interceptor's `register` taps the same hook. Each tap that existed before `intercept()` is now passed to `register` exactly once and replaced in place. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Call an interceptor's `register` for the taps that already exist on the stored copy of the interceptor, so it sees the same `this` as for taps registered later. Its `this` state is no longer written to the object passed to `intercept()`, and a `register` inherited from a prototype is no longer called for existing taps (it was already never called for later ones). (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Keep an existing tap when an interceptor's `register` returns `undefined` for it in `intercept()`, as is already done for taps registered later, instead of replacing it with `undefined`. The `register` return type now allows returning nothing. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Call `register` of an interceptor added from another interceptor's `register` for the tap being registered. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Keep a hook assignable to a hook type with wider argument types, as before the `call` and `loop` interceptor arguments were typed. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Report an error thrown by a `call`, `tap`, `loop`, `error`, `result` or `done` interceptor through the callback of `callAsync` or the promise of `promise`, instead of leaving the hook unfinished. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Call the `result` interceptor when a tap of a `SyncLoopHook` or `AsyncSeriesLoopHook` returns a value. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- `MultiHook` can wrap sync and async hooks together. `tap`, `intercept`, `isUsed` and `withOptions` work on any mix. `tapAsync` and `tapPromise` now check every hook first and throw, naming the hook, before tapping any of them, instead of tapping the hooks up to the first sync one and then throwing. (by [@alexander-akait](https://github.com/alexander-akait) in [#312](https://github.com/webpack/tapable/pull/312))

- Require the tap function in the `MultiHook` typings and declare its `hooks`, `isUsed`, `intercept` and `withOptions` members. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Treat a `NaN` tap `stage` as the default stage `0`, so it no longer breaks the stage ordering of taps registered after it. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Fix `AsyncParallelBailHook` re-checking the results of all finished taps each time a tap finishes, which made a call quadratic in the number of taps when none of them bails. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Fix `AsyncParallelHook` calling the final callback (and `error` interceptors) more than once when another tap fails synchronously while the first error is being reported. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Require the argument names in the constructor types when the hook has arguments. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Fix a saved reference to `call`, `callAsync` or `promise` (for example `hook.call.bind(hook)`) running the function compiled for the previous taps after a later `tap*` or `intercept` call. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Call the `error` interceptor when a tap throws in a sync hook fired with `call()`. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Pass the tap that actually runs to `tap` interceptors when a tap is registered with `stage` or `before` while the hook is being called. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Accept an array of tap names for the `before` tap option in the types, as documented. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Preserve symbol-keyed custom tap options when `name` is the only string-keyed option. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Trim the names in the `before` tap option the same way tap names are trimmed, so a name with surrounding whitespace still matches its tap. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Export `Hook`, `AsyncHook` and `UnsetAdditionalOptions` from the typings as types only, as no such classes are exported. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

- Typings: a waterfall hook's taps may return `undefined` to keep the value, and `Hook#compile` is declared so a class extending a hook can override it. (by [@alexander-akait](https://github.com/alexander-akait) in [#315](https://github.com/webpack/tapable/pull/315))

- Omit `taps` and `interceptors` from the return type of `withOptions()`, as the returned object has neither. (by [@avivkeller](https://github.com/avivkeller) in [#302](https://github.com/webpack/tapable/pull/302))

## 2.3.4

### Patch Changes

- Declare `TypedHookMap` as an interface, as no such class is exported. (by [@alexander-akait](https://github.com/alexander-akait) in [#293](https://github.com/webpack/tapable/pull/293))

- Type the `call` and `loop` interceptor arguments as the hook's own. (by [@alexander-akait](https://github.com/alexander-akait) in [#293](https://github.com/webpack/tapable/pull/293))

## 2.3.3

### Patch Changes

- Improved performance in many places. (by [@alexander-akait](https://github.com/alexander-akait) in [#217](https://github.com/webpack/tapable/pull/217))

## 2.3.2

### Patch Changes

- Revert ignore invalid `before` values. (by [@alexander-akait](https://github.com/alexander-akait) in [#211](https://github.com/webpack/tapable/pull/211))

## 2.3.1

### Patch Changes

- Ignore invalid `before` values. (by [@alexander-akait](https://github.com/alexander-akait) in [#208](https://github.com/webpack/tapable/pull/208))

- Trim the `name` option when options is an object. (by [@alexander-akait](https://github.com/alexander-akait) in [#208](https://github.com/webpack/tapable/pull/208))
