/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it } = require("node:test");
const AsyncParallelBailHook = require("../lib/AsyncParallelBailHook");
const AsyncParallelHook = require("../lib/AsyncParallelHook");
const AsyncSeriesBailHook = require("../lib/AsyncSeriesBailHook");
const AsyncSeriesHook = require("../lib/AsyncSeriesHook");
const AsyncSeriesLoopHook = require("../lib/AsyncSeriesLoopHook");
const AsyncSeriesWaterfallHook = require("../lib/AsyncSeriesWaterfallHook");
const HookTest = require("../lib/Hook");
const SyncBailHook = require("../lib/SyncBailHook");
const SyncHook = require("../lib/SyncHook");
const SyncLoopHook = require("../lib/SyncLoopHook");
const SyncWaterfallHook = require("../lib/SyncWaterfallHook");

describe("Hook", () => {
	it("should throw when compile is not overridden", () => {
		const hook = new HookTest(["arg"]);
		assert.throws(
			() =>
				hook.compile({ taps: [], interceptors: [], args: [], type: "sync" }),
			/Abstract: should be overridden/
		);
	});

	it("should throw when tap options are not a string or object", () => {
		const hook = new SyncHook();
		assert.throws(
			() => hook.tap(42, () => {}),
			(err) => err.message === "Invalid tap options"
		);
		assert.throws(
			() => hook.tap(null, () => {}),
			(err) => err.message === "Invalid tap options"
		);
		assert.throws(
			() => hook.tap(undefined, () => {}),
			(err) => err.message === "Invalid tap options"
		);
		assert.throws(
			() => hook.tap(true, () => {}),
			(err) => err.message === "Invalid tap options"
		);
	});

	it("should expose name/isUsed/intercept/withOptions from withOptions wrapper", () => {
		const hook = new SyncHook(["a"], "myHook");
		const wrapped = hook.withOptions({ stage: 10 });

		assert.strictEqual(wrapped.name, "myHook");
		assert.strictEqual(wrapped.isUsed(), false);

		const interceptorCalls = [];
		wrapped.intercept({ call: (x) => interceptorCalls.push(x) });

		const calls = [];
		wrapped.tap("A", (x) => calls.push(["A", x]));
		wrapped.tap({ name: "B" }, (x) => calls.push(["B", x]));

		assert.strictEqual(wrapped.isUsed(), true);

		hook.call(1);
		assert.deepStrictEqual(calls, [
			["A", 1],
			["B", 1]
		]);
		assert.deepStrictEqual(interceptorCalls, [1]);
	});

	it("should not expose taps/interceptors on the withOptions wrapper", () => {
		const hook = new SyncHook(["a"]);
		const wrapped = hook.withOptions({ stage: 10 });

		wrapped.tap("A", () => {});
		wrapped.intercept({});

		assert.strictEqual(hook.taps.length, 1);
		assert.strictEqual(hook.interceptors.length, 1);
		assert.strictEqual(wrapped.taps, undefined);
		assert.strictEqual(wrapped.interceptors, undefined);
	});

	it("should allow nested withOptions to merge options", () => {
		const hook = new SyncHook();
		const nested = hook.withOptions({ stage: -5 }).withOptions({ before: "Z" });
		nested.tap("A", () => {});
		assert.strictEqual(hook.taps[0].stage, -5);
		assert.strictEqual(hook.taps[0].before, "Z");
	});

	it("should keep the tap options unchanged when an interceptor's register returns undefined", () => {
		const hook = new SyncHook();
		hook.intercept({ register: () => undefined });
		hook.tap("A", () => {});
		assert.strictEqual(hook.taps[0].name, "A");
	});

	it("should keep existing taps when an interceptor's register returns undefined", () => {
		const hook = new SyncHook();
		const calls = [];
		hook.tap("A", () => calls.push("A"));
		hook.intercept({ register: () => undefined });
		assert.strictEqual(hook.taps[0].name, "A");
		hook.call();
		assert.deepStrictEqual(calls, ["A"]);
	});

	it("should call an interceptor's register with the same this for existing and later taps", () => {
		const hook = new SyncHook();
		hook.tap("A", () => {});
		hook.tap("B", () => {});
		hook.intercept({
			nextId: 1,
			register(tap) {
				return { ...tap, id: this.nextId++ };
			}
		});
		hook.tap("C", () => {});
		hook.tap("D", () => {});
		assert.deepStrictEqual(
			hook.taps.map((tap) => tap.id),
			[1, 2, 3, 4]
		);
	});

	it("should call register of an interceptor added during register for the tap being registered", () => {
		const hook = new SyncHook();
		const registered = [];
		const wrapped = [];
		hook.intercept({
			register(tap) {
				if (tap.name === "B") {
					hook.intercept({
						register(tap) {
							registered.push(tap.name);
							const { fn } = tap;
							return {
								...tap,
								fn: () => {
									wrapped.push(tap.name);
									return fn();
								}
							};
						}
					});
				}
				return tap;
			}
		});
		hook.tap("A", () => {});
		hook.tap("B", () => {});
		hook.tap("C", () => {});
		hook.call();
		assert.deepStrictEqual(registered, ["A", "B", "C"]);
		assert.deepStrictEqual(wrapped, ["A", "B", "C"]);
	});

	it("should call the current taps through a reference to call saved before they changed", () => {
		const hook = new SyncHook(["arg"]);
		const calls = [];
		hook.tap("A", (arg) => calls.push(`A ${arg}`));
		hook.call(1);
		const saved = hook.call.bind(hook);

		hook.tap("B", (arg) => calls.push(`B ${arg}`));
		saved(2);
		hook.intercept({ call: (arg) => calls.push(`call ${arg}`) });
		saved(3);
		hook.call(4);
		saved(5);

		assert.deepStrictEqual(calls, [
			"A 1",
			"A 2",
			"B 2",
			"call 3",
			"A 3",
			"B 3",
			"call 4",
			"A 4",
			"B 4",
			"call 5",
			"A 5",
			"B 5"
		]);
	});

	it("should call a tap added while the arguments of the call are evaluated", () => {
		const hook = new SyncHook(["arg"]);
		const calls = [];
		hook.tap("A", (arg) => calls.push(`A ${arg}`));
		hook.call(1);
		const tapAndGetArgument = () => {
			hook.tap("B", (arg) => calls.push(`B ${arg}`));
			return 2;
		};
		// `hook.call` is read before `tapAndGetArgument()` is evaluated
		hook.call(tapAndGetArgument());

		assert.deepStrictEqual(calls, ["A 1", "A 2", "B 2"]);
	});

	it("should not call a tap as another type through saved references to callAsync and promise", async () => {
		const hook = new AsyncSeriesHook(["arg"]);
		const calls = [];
		hook.tap("A", (arg) => calls.push(`A ${arg}`));
		await new Promise((resolve) => {
			hook.callAsync(1, resolve);
		});
		await hook.promise(2);
		const savedCallAsync = hook.callAsync.bind(hook);
		const savedPromise = hook.promise.bind(hook);

		// B takes the index that the saved functions call as a sync tap
		hook.tapAsync({ name: "B", stage: -1 }, (arg, callback) => {
			calls.push(`B ${arg}`);
			setImmediate(callback);
		});
		// recompile, so that the hook holds the functions of the new taps
		await new Promise((resolve) => {
			hook.callAsync(3, resolve);
		});
		await hook.promise(4);
		await new Promise((resolve) => {
			savedCallAsync(5, resolve);
		});
		await savedPromise(6);

		assert.deepStrictEqual(calls, [
			"A 1",
			"A 2",
			"B 3",
			"A 3",
			"B 4",
			"A 4",
			"B 5",
			"A 5",
			"B 6",
			"A 6"
		]);
	});

	it("should pass the tap that runs to tap interceptors when a tap is inserted during a call", () => {
		const hookClasses = [
			SyncHook,
			SyncBailHook,
			SyncLoopHook,
			SyncWaterfallHook,
			AsyncParallelHook,
			AsyncParallelBailHook,
			AsyncSeriesHook,
			AsyncSeriesBailHook,
			AsyncSeriesLoopHook,
			AsyncSeriesWaterfallHook
		];

		for (const HookClass of hookClasses) {
			for (const options of [{ stage: -1 }, { before: "A" }]) {
				const hook = new HookClass(["arg"]);
				const announced = [];
				const executed = [];
				hook.intercept({ tap: (tap) => announced.push(tap.name) });
				hook.tap("A", () => {
					executed.push("A");
					if (hook.taps.length === 2) {
						// Sorts ahead of "A" and shifts the entries of `hook.taps`
						// while the compiled call is still running.
						hook.tap({ name: "Added", ...options }, () => {
							executed.push("Added");
						});
					}
				});
				hook.tap("B", () => {
					executed.push("B");
				});

				hook.callAsync(1, () => {});
				assert.deepStrictEqual(executed, ["A", "B"]);
				assert.deepStrictEqual(announced, executed);

				// The next call is recompiled and includes the added tap.
				announced.length = 0;
				executed.length = 0;
				hook.callAsync(1, () => {});
				assert.deepStrictEqual(executed, ["Added", "A", "B"]);
				assert.deepStrictEqual(announced, executed);
			}
		}
	});

	it("should throw when options.name is missing entirely on an object tap", () => {
		const hook = new SyncHook();
		assert.throws(
			() => hook.tap({}, () => {}),
			(err) => err.message === "Missing name for tap"
		);
	});

	it("should accept the optional hook name argument in the Hook constructor", () => {
		const hook = new SyncHook(["a"], "namedHook");
		assert.strictEqual(hook.name, "namedHook");
	});

	it("should allow to insert hooks before others and in stages", () => {
		const hook = new SyncHook();

		const calls = [];
		hook.tap("A", () => calls.push("A"));
		hook.tap(
			{
				name: "B",
				before: "A"
			},
			() => calls.push("B")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["B", "A"]);

		hook.tap(
			{
				name: "C",
				before: ["A", "B"]
			},
			() => calls.push("C")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["C", "B", "A"]);

		hook.tap(
			{
				name: "D",
				before: "B"
			},
			() => calls.push("D")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["C", "D", "B", "A"]);

		hook.tap(
			{
				name: "E",
				stage: -5
			},
			() => calls.push("E")
		);
		hook.tap(
			{
				name: "F",
				stage: -3
			},
			() => calls.push("F")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["E", "F", "C", "D", "B", "A"]);
	});

	it("should work with `withOptions`", () => {
		const hook = new SyncHook();

		const calls = [];

		hook
			.withOptions({
				stage: -10
			})
			.tap("A", () => calls.push("A"));

		hook.tap(
			{
				name: "B",
				stage: 0
			},
			() => calls.push("B")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["A", "B"]);
	});

	it("should throw without a valid name", () => {
		const hook = new SyncHook();
		assert.throws(
			() => hook.tap("", () => {}),
			(err) => err.message === "Missing name for tap"
		);
		assert.throws(
			() => hook.tap(" ", () => {}),
			(err) => err.message === "Missing name for tap"
		);
		assert.throws(
			() => hook.tap({ name: "" }, () => {}),
			(err) => err.message === "Missing name for tap"
		);
		assert.throws(
			() => hook.tap({ name: " " }, () => {}),
			(err) => err.message === "Missing name for tap"
		);
	});

	it("should not modify the options object passed to tap", () => {
		const hook = new SyncHook();
		const frozen = Object.freeze({ name: "A", stage: 10 });
		const padded = { name: " B ", stage: 20 };

		// Options with a key besides `name` go through the slow path, which
		// must put the trimmed name on its own copy of the options.
		assert.doesNotThrow(() => hook.tap(frozen, () => {}));
		hook.tap(padded, () => {});

		assert.deepStrictEqual(
			hook.taps.map((tap) => [tap.name, tap.stage]),
			[
				["A", 10],
				["B", 20]
			]
		);
		assert.deepStrictEqual(padded, { name: " B ", stage: 20 });
	});

	it("should preserve custom tap options (e.g. webpack's `additionalAssets`) on the tap descriptor", () => {
		const hook = new SyncHook();

		// Options with only `name` plus a custom property - used by webpack's
		// processAssets (`additionalAssets: true`). The fast-path in `_tap`
		// must not drop the custom property.
		hook.tap({ name: "A", additionalAssets: true }, () => {});
		// Options with `name`, `stage` and a custom property go through the
		// slow path - also checked for completeness.
		hook.tap({ name: "B", stage: 10, extra: "value" }, () => {});

		assert.strictEqual(hook.taps[0].name, "A");
		assert.strictEqual(hook.taps[0].additionalAssets, true);
		assert.strictEqual(hook.taps[1].name, "B");
		assert.strictEqual(hook.taps[1].extra, "value");
	});

	it("should preserve symbol-keyed custom tap options on the tap descriptor", () => {
		const hook = new SyncHook();
		const custom = Symbol("custom");
		/** @type {unknown[]} */
		const registered = [];
		hook.intercept({
			register: (tap) => {
				registered.push(tap[custom]);
				return tap;
			}
		});

		// Only `name` plus a symbol key - `for...in` can't see the symbol, so
		// the fast-path in `_tap` must check for it explicitly.
		hook.tap({ name: "A", [custom]: "value" }, () => {});
		// Slow path, for completeness.
		hook.tap({ name: "B", stage: 10, [custom]: "value" }, () => {});
		// Options merged by `withOptions` go through the same path.
		hook.withOptions({ [custom]: "value" }).tap("C", () => {});

		assert.deepStrictEqual(
			hook.taps.map((tap) => tap.name),
			["A", "C", "B"]
		);
		assert.deepStrictEqual(
			hook.taps.map((tap) => tap[custom]),
			["value", "value", "value"]
		);
		assert.deepStrictEqual(registered, ["value", "value", "value"]);
	});

	describe("instance shape (V8 hidden-class layout)", () => {
		// `Hook.js` ends with `Object.setPrototypeOf(Hook.prototype, null)` and
		// the constructor does `this.compile = this.compile` etc. Both are
		// load-bearing performance optimizations - the self-assignments force
		// the methods that subclasses overwrite (`compile`, `tap`, `tapAsync`,
		// `tapPromise`) to be own properties in a fixed insertion order, so
		// every Hook/SyncHook/AsyncSeriesHook/... lands in the same V8 hidden
		// class. These tests pin the contract so a future "cleanup" cannot
		// silently regress it.

		// Layout produced by the base `Hook` constructor.
		const baseOwnKeys = [
			"_args",
			"name",
			"taps",
			"interceptors",
			"_call",
			"call",
			"_callAsync",
			"callAsync",
			"_promise",
			"promise",
			"_x",
			"_taps",
			"_version",
			"compile",
			"tap",
			"tapAsync",
			"tapPromise"
		];

		// Subclass factories (`SyncHook(...)` etc.) tack `constructor` onto the
		// instance *after* the base layout is established, then overwrite a
		// few of the existing slots in place. So every subclass instance ends
		// up with the same shape, distinct from the bare `new Hook(...)` shape
		// but identical across all subclass families - which is the case that
		// matters in practice (users instantiate subclasses, not Hook).
		const subclassOwnKeys = [...baseOwnKeys, "constructor"];

		it("hook.prototype has a null prototype", () => {
			// `Object.setPrototypeOf(Hook.prototype, null)` keeps property
			// lookup at one hop and protects against prototype pollution.
			assert.strictEqual(Object.getPrototypeOf(HookTest.prototype), null);
		});

		it("makes compile/tap/tapAsync/tapPromise own properties on every Hook instance", () => {
			const hook = new HookTest(["arg"]);
			// Self-assignments in the constructor must produce own props,
			// not inherited ones - otherwise subclass overwrites would
			// trigger a hidden-class transition on every instance.
			assert.strictEqual(
				Object.prototype.hasOwnProperty.call(hook, "compile"),
				true
			);
			assert.strictEqual(
				Object.prototype.hasOwnProperty.call(hook, "tap"),
				true
			);
			assert.strictEqual(
				Object.prototype.hasOwnProperty.call(hook, "tapAsync"),
				true
			);
			assert.strictEqual(
				Object.prototype.hasOwnProperty.call(hook, "tapPromise"),
				true
			);
		});

		it("makes the call/_call/callAsync/_callAsync/promise/_promise pairs own properties", () => {
			const hook = new HookTest(["arg"]);
			// The split is the lazy-compile reset pattern: `_xxx` is the
			// delegate, `xxx` is the live slot that gets replaced with the
			// compiled function on first invocation.
			for (const key of [
				"_call",
				"call",
				"_callAsync",
				"callAsync",
				"_promise",
				"promise"
			]) {
				assert.strictEqual(
					Object.prototype.hasOwnProperty.call(hook, key),
					true
				);
			}
		});

		it("preserves the own-property insertion order on a base Hook", () => {
			const hook = new HookTest(["arg"]);
			assert.deepStrictEqual(Object.keys(hook), baseOwnKeys);
		});

		it("preserves the same own-property layout across every Hook subclass", () => {
			// Subclasses overwrite `compile`/`tapAsync`/`tapPromise` (and some
			// wipe `_call`/`call` to undefined), but they must not introduce
			// new own properties or change their order beyond the trailing
			// `constructor` assignment. Otherwise instances of different
			// subclasses end up in different hidden classes and shared call
			// sites turn polymorphic.
			const subclasses = [
				new SyncHook(["arg"]),
				new SyncBailHook(["arg"]),
				new SyncLoopHook(["arg"]),
				new SyncWaterfallHook(["arg"]),
				new AsyncParallelHook(["arg"]),
				new AsyncParallelBailHook(["arg"]),
				new AsyncSeriesHook(["arg"]),
				new AsyncSeriesBailHook(["arg"]),
				new AsyncSeriesLoopHook(["arg"]),
				new AsyncSeriesWaterfallHook(["arg"])
			];

			for (const hook of subclasses) {
				assert.deepStrictEqual(Object.keys(hook), subclassOwnKeys);
			}
		});

		it("does not change the own-property layout after taps/interceptors/calls", () => {
			// Once a hook is exercised end-to-end (tap, intercept, call) the
			// own-property set must still match the layout established by the
			// constructor. Anything new added by `_resetCompilation`,
			// `intercept`, the lazy compile, etc. would change the hidden
			// class for every hook that has ever been used.
			const hook = new SyncHook(["arg"]);
			hook.intercept({ call: () => {} });
			hook.tap("A", () => {});
			hook.call(1);

			assert.deepStrictEqual(Object.keys(hook), subclassOwnKeys);
		});

		it("keeps Async* hooks in the same layout even with call/_call set to undefined", () => {
			// Async* hooks set `hook.call = undefined; hook._call = undefined`
			// to disable the sync entrypoint. The slots must still exist as
			// own properties (just holding `undefined`) so the hidden class
			// matches the rest of the family.
			const hook = new AsyncSeriesHook(["arg"]);
			assert.strictEqual(
				Object.prototype.hasOwnProperty.call(hook, "call"),
				true
			);
			assert.strictEqual(
				Object.prototype.hasOwnProperty.call(hook, "_call"),
				true
			);
			assert.strictEqual(hook.call, undefined);
			assert.strictEqual(hook._call, undefined);
		});
	});

	it("should pass null as error to the callAsync callback on success", async () => {
		const hookClasses = [
			SyncHook,
			SyncBailHook,
			SyncLoopHook,
			SyncWaterfallHook,
			AsyncParallelHook,
			AsyncParallelBailHook,
			AsyncSeriesHook,
			AsyncSeriesBailHook,
			AsyncSeriesLoopHook,
			AsyncSeriesWaterfallHook
		];

		for (const HookClass of hookClasses) {
			const hook = new HookClass(["arg"]);
			const callAsync = () =>
				new Promise((resolve) => {
					hook.callAsync("value", (...args) => resolve(args));
				});
			// Only waterfall hooks complete with a result when no tap returns one
			const expected = HookClass.name.includes("Waterfall")
				? [null, "value"]
				: [null];

			assert.deepStrictEqual(await callAsync(), expected);

			hook.tap("sync", () => {});

			assert.deepStrictEqual(await callAsync(), expected);

			if (HookClass.name.startsWith("Async")) {
				hook.tapAsync("async", (arg, callback) => callback());
				hook.tapPromise("promise", () => Promise.resolve());

				assert.deepStrictEqual(await callAsync(), expected);
			}
		}
	});

	describe("instanceof", () => {
		// A plain hook's prototype is `Hook.prototype`, `Symbol.hasInstance`
		// makes `instanceof` follow the class hierarchy of `tapable.d.ts`.
		const syncSubclasses = [SyncBailHook, SyncLoopHook, SyncWaterfallHook];
		const asyncClasses = [
			AsyncParallelHook,
			AsyncParallelBailHook,
			AsyncSeriesHook,
			AsyncSeriesBailHook,
			AsyncSeriesLoopHook,
			AsyncSeriesWaterfallHook
		];
		const classes = [SyncHook, ...syncSubclasses, ...asyncClasses];

		it("should be true only for hooks created by the class", () => {
			for (const HookClass of classes) {
				const hook = new HookClass(["arg"]);

				for (const OtherClass of classes) {
					assert.strictEqual(
						hook instanceof OtherClass,
						OtherClass === HookClass ||
							(OtherClass === SyncHook && syncSubclasses.includes(HookClass))
					);
				}
			}
		});

		it("should treat the other sync hooks as subclasses of SyncHook", () => {
			for (const HookClass of syncSubclasses) {
				assert.strictEqual(new HookClass(["arg"]) instanceof SyncHook, true);
				assert.strictEqual(new SyncHook(["arg"]) instanceof HookClass, false);
			}
		});

		it("should be false for values that are not hooks", () => {
			const values = [
				null,
				undefined,
				0,
				"hook",
				{},
				() => {},
				{ constructor: SyncHook },
				new HookTest(["arg"]),
				new SyncHook().withOptions({ stage: 1 })
			];

			for (const HookClass of classes) {
				for (const value of values) {
					assert.strictEqual(value instanceof HookClass, false);
				}
			}
		});

		it("should use the default check for classes extending a hook class", () => {
			for (const HookClass of classes) {
				class NamedHook extends HookClass {}

				assert.strictEqual(new HookClass(["arg"]) instanceof NamedHook, false);
				assert.strictEqual({} instanceof NamedHook, false);

				const hook = new NamedHook(["arg"]);
				assert.strictEqual(hook instanceof NamedHook, true);
				assert.strictEqual(hook instanceof HookClass, true);
				assert.strictEqual(hook instanceof HookTest, true);
				assert.strictEqual(
					hook instanceof SyncHook,
					HookClass === SyncHook || syncSubclasses.includes(HookClass)
				);
				for (const OtherClass of classes) {
					if (OtherClass === HookClass || OtherClass === SyncHook) continue;
					assert.strictEqual(hook instanceof OtherClass, false);
				}
			}
		});
	});

	describe("subclassing", () => {
		const classes = [
			SyncHook,
			SyncBailHook,
			SyncLoopHook,
			SyncWaterfallHook,
			AsyncParallelHook,
			AsyncParallelBailHook,
			AsyncSeriesHook,
			AsyncSeriesBailHook,
			AsyncSeriesLoopHook,
			AsyncSeriesWaterfallHook
		];

		it("should keep plain hooks on the shared prototype", () => {
			for (const HookClass of classes) {
				class NamedHook extends HookClass {}
				assert.strictEqual(new NamedHook(["arg"]).constructor, NamedHook);
				const hook = new HookClass(["arg"]);
				assert.strictEqual(Object.getPrototypeOf(hook), HookTest.prototype);
				assert.strictEqual(hook.constructor, HookClass);
			}
		});

		it("should give a subclass instance the same own properties as a plain hook", () => {
			for (const HookClass of classes) {
				class NamedHook extends HookClass {}
				assert.deepStrictEqual(
					Object.keys(new NamedHook(["arg"])),
					Object.keys(new HookClass(["arg"]))
				);
			}
		});

		it("should use the subclass's methods, also through super", () => {
			class RecordingHook extends SyncHook {
				constructor(args, name) {
					super(args, name);
					this.recorded = [];
				}

				tap(options, fn) {
					this.recorded.push(
						typeof options === "string" ? options : options.name
					);
					super.tap(options, fn);
				}

				names() {
					return this.taps.map((tap) => tap.name);
				}
			}

			const hook = new RecordingHook(["a"], "recording");
			const calls = [];
			hook.tap("A", (a) => calls.push(`A${a}`));
			hook.withOptions({ stage: -1 }).tap("B", (a) => calls.push(`B${a}`));
			hook.call(1);
			assert.strictEqual(hook.name, "recording");
			assert.deepStrictEqual(hook.recorded, ["A", "B"]);
			assert.deepStrictEqual(hook.names(), ["B", "A"]);
			assert.deepStrictEqual(calls, ["B1", "A1"]);
			assert.throws(
				() => hook.tapPromise("C", async () => {}),
				/tapPromise is not supported on a SyncHook/
			);
		});

		it("should compile and call as the extended hook type", async () => {
			class Pipeline extends AsyncSeriesWaterfallHook {
				compile(options) {
					this.compiled = (this.compiled || 0) + 1;
					return super.compile(options);
				}
			}

			const hook = new Pipeline(["value"]);
			hook.tapPromise("double", async (value) => value * 2);
			hook.tap("inc", (value) => value + 1);
			assert.strictEqual(hook.call, undefined);
			assert.strictEqual(await hook.promise(3), 7);
			assert.strictEqual(hook.compiled, 1);
			assert.throws(
				() => new Pipeline([]),
				/Waterfall hooks must have at least one argument/
			);
		});

		it("should let a sync subclass reject async taps like its hook type", () => {
			class Checked extends SyncBailHook {}
			assert.throws(
				() => new Checked().tapAsync("A", () => {}),
				/tapAsync is not supported on a SyncBailHook/
			);
			assert.throws(
				() => Checked.prototype.tapPromise.call(new Checked(), "A", () => {}),
				/tapPromise is not supported on a SyncBailHook/
			);
		});

		it("should still create a plain hook when called without new", () => {
			// eslint-disable-next-line new-cap
			const hook = SyncHook(["value"]);
			const calls = [];
			hook.tap("A", (value) => calls.push(value));
			hook.call(1);
			assert.deepStrictEqual(calls, [1]);
			assert.ok(hook instanceof SyncHook);
			assert.strictEqual(
				Object.getPrototypeOf(hook),
				Object.getPrototypeOf(new SyncHook())
			);
		});

		it("should run a subclass's getter for a method on the instance", () => {
			class Getter extends SyncHook {
				get tap() {
					const tap = super.tap;
					return (options, fn) => {
						this.tapped = options;
						tap.call(this, options, fn);
					};
				}
			}
			const hook = new Getter(["value"]);
			const calls = [];
			hook.tap("A", (value) => calls.push(value));
			hook.call(1);
			assert.strictEqual(hook.tapped, "A");
			assert.deepStrictEqual(calls, [1]);
		});

		it("should reject a subclass overriding a compiled call method", () => {
			class CallOverride extends SyncHook {
				call() {}
			}
			class PromiseOverride extends AsyncSeriesHook {
				promise() {
					return Promise.resolve();
				}
			}
			assert.throws(
				() => new CallOverride(),
				/CallOverride cannot override call, which SyncHook replaces with its compiled function/
			);
			assert.throws(
				() => new PromiseOverride(),
				/PromiseOverride cannot override promise, which AsyncSeriesHook replaces with its compiled function/
			);
		});
	});

	it("should not ignore invalid before values", () => {
		// A plugin may use a hook that will never be executed
		const hook = new SyncHook();

		const calls = [];

		hook.tap("A", () => calls.push("A"));

		hook.tap(
			{
				name: "B",
				before: "C"
			},
			() => calls.push("B")
		);

		hook.tap(
			{
				name: "C",
				before: ["Y"]
			},
			() => calls.push("C")
		);

		hook.tap(
			{
				name: "D",
				before: {}
			},
			() => calls.push("D")
		);

		hook.tap(
			{
				name: "E",
				before: null
			},
			() => calls.push("E")
		);

		calls.length = 0;
		hook.call();
		// C goes to the front, as `Y` has no tap, but stays behind B, whose
		// `before` names C.
		assert.deepStrictEqual(calls, ["B", "C", "A", "D", "E"]);
	});

	it("should keep taps in front of a later tap named in their before (#168)", () => {
		const hook = new SyncHook();
		const calls = [];
		hook.tap({ name: "a", before: "b" }, () => calls.push("a"));
		hook.tap({ name: "b", before: "c" }, () => calls.push("b"));
		hook.tap("c", () => calls.push("c"));
		hook.call();
		assert.deepStrictEqual(calls, ["a", "b", "c"]);
	});

	it("should keep a chain of before options registered in order (#168)", () => {
		const hook = new SyncHook();
		const calls = [];
		hook.tap("x", () => calls.push("x"));
		hook.tap({ name: "a", before: ["b"] }, () => calls.push("a"));
		hook.tap({ name: "b", before: " c " }, () => calls.push("b"));
		hook.tap({ name: "c", before: "d" }, () => calls.push("c"));
		hook.tap("d", () => calls.push("d"));
		hook.call();
		assert.deepStrictEqual(calls, ["a", "b", "c", "x", "d"]);
	});

	it("should keep a tap with a before naming no tap at the front (webpack/webpack#20693)", () => {
		// HotModuleReplacementPlugin taps `before: "NodeStuffPlugin"`, which
		// doesn't tap the same hook, and relies on running first.
		const hook = new SyncHook();
		const calls = [];
		hook.tap("Other", () => calls.push("Other"));
		hook.tap(
			{ name: "HotModuleReplacementPlugin", before: "NodeStuffPlugin" },
			() => calls.push("HMR")
		);
		hook.tap("Later", () => calls.push("Later"));
		hook.call();
		assert.deepStrictEqual(calls, ["HMR", "Other", "Later"]);
	});

	it("should keep a tap behind a tap naming it in before even with a lower stage (#168)", () => {
		const hook = new SyncHook();
		const calls = [];
		hook.tap({ name: "a", before: "b" }, () => calls.push("a"));
		hook.tap({ name: "b", stage: -10 }, () => calls.push("b"));
		hook.tap({ name: "c", stage: -20 }, () => calls.push("c"));
		hook.call();
		assert.deepStrictEqual(calls, ["c", "a", "b"]);
	});

	it("should let the own before of a tap win when both before options can't hold", () => {
		const hook = new SyncHook();
		const calls = [];
		hook.tap({ name: "x", before: "n" }, () => calls.push("x"));
		hook.tap({ name: "y", before: "x" }, () => calls.push("y"));
		// x wants to run before n, n wants to run before y, y before x.
		hook.tap({ name: "n", before: "y" }, () => calls.push("n"));
		hook.call();
		assert.deepStrictEqual(calls, ["n", "y", "x"]);
	});

	it("should let the own before of a tap win when another name in it has no tap", () => {
		const hook = new SyncHook();
		const calls = [];
		hook.tap({ name: "x", before: "n" }, () => calls.push("x"));
		hook.tap({ name: "y", before: "x" }, () => calls.push("y"));
		hook.tap({ name: "n", before: ["y", "missing"] }, () => calls.push("n"));
		hook.call();
		assert.deepStrictEqual(calls, ["n", "y", "x"]);
	});

	it("should treat a NaN stage as the default stage", () => {
		const hook = new SyncHook();

		const calls = [];

		hook.tap({ name: "A", stage: 10 }, () => calls.push("A"));
		hook.tap({ name: "B", stage: Number.NaN }, () => calls.push("B"));
		// Taps registered after the NaN one must still be ordered by stage
		hook.tap("C", () => calls.push("C"));
		hook.tap({ name: "D", stage: 5 }, () => calls.push("D"));
		hook.tap({ name: "E", stage: -5 }, () => calls.push("E"));

		hook.call();
		assert.deepStrictEqual(calls, ["E", "B", "C", "D", "A"]);
	});

	it("should trim before values like tap names", () => {
		const hook = new SyncHook();

		const calls = [];

		hook.tap({ name: "First", stage: -10 }, () => calls.push("First"));
		hook.tap("A ", () => calls.push("A"));
		hook.tap({ name: " B" }, () => calls.push("B"));

		hook.tap(
			{
				name: "C",
				before: "A "
			},
			() => calls.push("C")
		);

		hook.tap(
			{
				name: "D",
				before: [" B", " A "]
			},
			() => calls.push("D")
		);

		hook.tap(
			{
				name: "E",
				before: [" B", 1]
			},
			() => calls.push("E")
		);

		hook.call();
		assert.deepStrictEqual(calls, ["E", "First", "C", "D", "A", "B"]);
	});

	it("should insert before all taps sharing a name used in before", () => {
		const hook = new SyncHook();

		const calls = [];

		hook.tap("X", () => calls.push("X"));
		hook.tap("A", () => calls.push("A1"));
		hook.tap("Y", () => calls.push("Y"));
		hook.tap("A", () => calls.push("A2"));

		hook.tap(
			{
				name: "B",
				before: "A"
			},
			() => calls.push("B")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["X", "B", "A1", "Y", "A2"]);

		hook.tap(
			{
				name: "C",
				before: ["A", "Y"],
				stage: 5
			},
			() => calls.push("C")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["X", "B", "C", "A1", "Y", "A2"]);

		hook.tap(
			{
				name: "D",
				before: "A",
				stage: -5
			},
			() => calls.push("D")
		);

		calls.length = 0;
		hook.call();
		assert.deepStrictEqual(calls, ["D", "X", "B", "C", "A1", "Y", "A2"]);
	});

	it("should keep every tap when an interceptor's register taps the same hook", () => {
		const hook = new SyncHook();

		const calls = [];
		hook.tap("A", () => calls.push("A"));
		hook.tap("B", () => calls.push("B"));
		hook.tap("C", () => calls.push("C"));

		const registered = [];
		let tapped = false;
		hook.intercept({
			register: (tap) => {
				registered.push(tap.name);
				if (tap.name === "B" && !tapped) {
					tapped = true;
					// lands in front of the tap that is being visited
					hook.tap({ name: "First", stage: -1 }, () => calls.push("First"));
					// lands exactly where the tap that is being visited was
					hook.tap({ name: "BeforeB", before: "B" }, () =>
						calls.push("BeforeB")
					);
					// lands behind the taps that are still to be visited
					hook.tap("Last", () => calls.push("Last"));
				}
				return { ...tap, seen: true };
			}
		});

		assert.deepStrictEqual(registered, [
			"A",
			"B",
			"First",
			"BeforeB",
			"Last",
			"C"
		]);
		assert.deepStrictEqual(
			hook.taps.map((tap) => tap.name),
			["First", "A", "BeforeB", "B", "C", "Last"]
		);
		assert.strictEqual(
			hook.taps.every((tap) => tap.seen),
			true
		);

		hook.call();
		assert.deepStrictEqual(calls, ["First", "A", "BeforeB", "B", "C", "Last"]);
	});

	it("should keep the outer register results when register calls intercept again", () => {
		const hook = new SyncHook();
		hook.tap("A", () => {});
		hook.tap("B", () => {});

		let nested = false;
		hook.intercept({
			register: (tap) => {
				if (!nested) {
					nested = true;
					hook.intercept({ register: (tap) => ({ ...tap, inner: true }) });
				}
				return { ...tap, outer: true };
			}
		});

		assert.deepStrictEqual(
			hook.taps.map((tap) => tap.name),
			["A", "B"]
		);
		// Every tap keeps the outer result. B was replaced by the nested
		// interceptor before the outer one saw it, so it has both.
		assert.deepStrictEqual(
			hook.taps.map((tap) => Boolean(tap.outer)),
			[true, true]
		);
		assert.strictEqual(hook.taps[1].inner, true);
	});

	it("should compile only once for a reference to call saved before the hook changed", () => {
		const hook = new SyncHook(["arg"]);
		const calls = [];
		hook.tap("A", (arg) => calls.push(`A ${arg}`));
		hook.call(1);
		const saved = hook.call.bind(hook);
		hook.tap("B", (arg) => calls.push(`B ${arg}`));

		const { compile } = hook;
		let compiled = 0;
		hook.compile = (options) => {
			compiled++;
			return compile.call(hook, options);
		};
		saved(2);
		saved(3);
		saved(4);

		assert.strictEqual(compiled, 1);
		assert.deepStrictEqual(calls, [
			"A 1",
			"A 2",
			"B 2",
			"A 3",
			"B 3",
			"A 4",
			"B 4"
		]);
	});

	it("should report a falsy value thrown by an interceptor as an error", async () => {
		for (const thrown of [undefined, null, 0, ""]) {
			const hook = new AsyncSeriesHook(["arg"]);
			hook.tap("A", () => {});
			hook.intercept({
				call: () => {
					throw thrown;
				}
			});
			const err = await new Promise((resolve) => {
				hook.callAsync(1, resolve);
			});
			assert.ok(err instanceof Error);
			assert.strictEqual(err.message, `Interceptor throws "${thrown}" value`);
		}
	});

	it("should report a falsy value thrown by a tap interceptor in AsyncParallelBailHook", async () => {
		const hook = new AsyncParallelBailHook(["arg"]);
		hook.tapAsync("A", (arg, callback) => callback());
		hook.intercept({
			tap: () => {
				// eslint-disable-next-line no-throw-literal
				throw undefined;
			}
		});
		const err = await new Promise((resolve) => {
			hook.callAsync(1, resolve);
		});
		assert.ok(err instanceof Error);
	});

	it("should pass a tapPromise result with a non-function then to the callback as an error", async () => {
		const hook = new AsyncSeriesHook();
		// eslint-disable-next-line unicorn/no-thenable
		hook.tapPromise("A", () => ({ then: true }));
		const err = await new Promise((resolve) => {
			hook.callAsync(resolve);
		});
		assert.ok(err instanceof Error);
		assert.ok(/did not return promise/.test(err.message));
	});

	it("should insert taps in the same order as the shift-based insert", () => {
		// The insert before it was moved to `insertSlow` and `splice`.
		const referenceInsert = (taps, item) => {
			const stage = (typeof item.stage === "number" && item.stage) || 0;
			let before;
			if (typeof item.before === "string") {
				before = new Set([item.before.trim()]);
			} else if (Array.isArray(item.before)) {
				before = new Set(
					item.before.map((name) =>
						typeof name === "string" ? name.trim() : name
					)
				);
			}
			let first = taps.length;
			if (before) {
				for (let j = 0; j < taps.length && before.size > 0; j++) {
					if (before.delete(taps[j].name) && j < first) first = j;
				}
			}
			// How far right a name with a tap lets the item go.
			const limit = first;
			if (before && before.size > 0) first = 0;
			let i = taps.length;
			while (i > 0) {
				i--;
				const tap = taps[i];
				taps[i + 1] = tap;
				if (i >= first) continue;
				if ((tap.stage || 0) > stage) continue;
				i++;
				break;
			}
			// Taps whose `before` names the item stay in front of it, unless
			// the item's own `before` names a tap in front of them.
			const namesItem = (tap) =>
				(Array.isArray(tap.before) ? tap.before : [tap.before]).some(
					(name) => typeof name === "string" && name.trim() === item.name
				);
			taps.splice(i, 1);
			let last = -1;
			for (let j = 0; j < taps.length; j++) {
				if (namesItem(taps[j])) last = j;
			}
			if (last >= i) i = Math.min(last + 1, limit);
			taps.splice(i, 0, item);
		};

		// Deterministic pseudo-random numbers, so a failure can be reproduced.
		let seed = 1;
		const random = (max) => {
			seed = (seed * 16807) % 2147483647;
			return seed % max;
		};
		const tapNames = ["A", "B", "C", "D", "E"];
		const stages = [undefined, 0, -1, 1, 2, -5, Number.NaN];

		for (let run = 0; run < 200; run++) {
			const hook = new SyncHook();
			const expected = [];
			for (let k = 0; k < 20; k++) {
				const options = { name: tapNames[random(5)], id: k };
				const stage = stages[random(stages.length)];
				if (stage !== undefined) options.stage = stage;
				const kind = random(4);
				if (kind === 1) {
					options.before = tapNames[random(5)];
				} else if (kind === 2) {
					options.before = [tapNames[random(5)], ` ${tapNames[random(5)]} `];
				} else if (kind === 3) {
					options.before = "missing";
				}
				hook.tap(options, () => {});
				referenceInsert(
					expected,
					hook.taps.find((tap) => tap.id === k)
				);
			}
			assert.deepStrictEqual(
				hook.taps.map((tap) => tap.id),
				expected.map((tap) => tap.id)
			);
		}
	});
});
