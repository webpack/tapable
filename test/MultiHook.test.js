/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it } = require("node:test");
const AsyncParallelHook = require("../lib/AsyncParallelHook");
const AsyncSeriesHook = require("../lib/AsyncSeriesHook");
const MultiHookTest = require("../lib/MultiHook");
const SyncBailHook = require("../lib/SyncBailHook");
const SyncHook = require("../lib/SyncHook");
const SyncLoopHook = require("../lib/SyncLoopHook");
const SyncWaterfallHook = require("../lib/SyncWaterfallHook");

describe("MultiHook", () => {
	const redirectedMethods = ["tap", "tapAsync", "tapPromise"];
	for (const name of redirectedMethods) {
		it(`should redirect ${name}`, () => {
			const calls = [];
			const fakeHook = {
				[name]: (options, fn) => {
					calls.push({ options, fn });
				}
			};
			new MultiHookTest([fakeHook, fakeHook])[name]("options", "fn");
			assert.deepStrictEqual(calls, [
				{ options: "options", fn: "fn" },
				{ options: "options", fn: "fn" }
			]);
		});
	}

	it("should redirect intercept", () => {
		const calls = [];
		const fakeHook = {
			intercept: (interceptor) => {
				calls.push(interceptor);
			}
		};
		new MultiHookTest([fakeHook, fakeHook]).intercept("interceptor");
		assert.deepStrictEqual(calls, ["interceptor", "interceptor"]);
	});

	it("should redirect withOptions", () => {
		const calls = [];
		const fakeHook = {
			withOptions: (options) => {
				calls.push(options);
				return {
					tap: (options, fn) => {
						calls.push({ options, fn });
					}
				};
			}
		};
		const newHook = new MultiHookTest([fakeHook, fakeHook]).withOptions(
			"options"
		);
		newHook.tap("options", "fn");
		assert.deepStrictEqual(calls, [
			"options",
			"options",
			{ options: "options", fn: "fn" },
			{ options: "options", fn: "fn" }
		]);
	});

	it("should redirect isUsed", () => {
		const fakeHook1 = {
			isUsed: () => true
		};
		const fakeHook2 = {
			isUsed: () => false
		};
		assert.strictEqual(
			new MultiHookTest([fakeHook1, fakeHook1]).isUsed(),
			true
		);
		assert.strictEqual(
			new MultiHookTest([fakeHook1, fakeHook2]).isUsed(),
			true
		);
		assert.strictEqual(
			new MultiHookTest([fakeHook2, fakeHook1]).isUsed(),
			true
		);
		assert.strictEqual(
			new MultiHookTest([fakeHook2, fakeHook2]).isUsed(),
			false
		);
	});

	describe("with sync and async hooks", () => {
		it("should tap and call every hook with tap", async () => {
			const sync = new SyncHook(["a"]);
			const async = new AsyncSeriesHook(["a"]);
			const calls = [];
			new MultiHookTest([sync, async]).tap("A", (a) => {
				calls.push(a);
			});
			sync.call(1);
			await async.promise(2);
			assert.deepStrictEqual(calls, [1, 2]);
		});

		it("should forward intercept to every hook", () => {
			const sync = new SyncHook();
			const async = new AsyncParallelHook();
			const interceptor = { call: () => {} };
			new MultiHookTest([sync, async]).intercept(interceptor);
			assert.strictEqual(sync.interceptors.length, 1);
			assert.strictEqual(async.interceptors.length, 1);
		});

		for (const SyncType of [
			SyncHook,
			SyncBailHook,
			SyncLoopHook,
			SyncWaterfallHook
		]) {
			for (const method of ["tapAsync", "tapPromise"]) {
				it(`should tap no hook when ${method} meets a ${SyncType.name}`, () => {
					// The sync hook comes last, so a hook before it would be
					// tapped if the check ran while tapping.
					const async = new AsyncSeriesHook(["a"], "build");
					const sync = new SyncType(["a"], "progress");
					const registered = [];
					async.intercept({ register: (tap) => registered.push(tap.name) });
					const multi = new MultiHookTest([async, sync], "anyBuild");
					assert.throws(
						() => multi[method]("A", () => {}),
						(err) =>
							err.message.includes(
								`${method} is not supported on a ${SyncType.name} (hook 1 "progress" of MultiHook "anyBuild"); no hook was tapped`
							)
					);
					assert.deepStrictEqual(async.taps, []);
					assert.deepStrictEqual(sync.taps, []);
					assert.deepStrictEqual(registered, []);
				});
			}
		}

		it("should tap no hook through withOptions either", () => {
			const async = new AsyncSeriesHook();
			const sync = new SyncHook();
			const late = new MultiHookTest([async, sync]).withOptions({ stage: 10 });
			assert.throws(
				() => late.tapPromise("A", async () => {}),
				/tapPromise is not supported on a SyncHook \(hook 1 of MultiHook\); no hook was tapped/
			);
			assert.throws(
				() => late.withOptions({}).tapAsync("A", () => {}),
				/tapAsync is not supported on a SyncHook/
			);
			assert.deepStrictEqual(async.taps, []);
			late.tap("B", () => {});
			assert.deepStrictEqual(
				async.taps.map((tap) => tap.stage),
				[10]
			);
			assert.deepStrictEqual(
				sync.taps.map((tap) => tap.stage),
				[10]
			);
		});

		it("should still tapPromise and tapAsync when every hook is async", async () => {
			const series = new AsyncSeriesHook(["a"]);
			const parallel = new AsyncParallelHook(["a"]);
			const multi = new MultiHookTest([series, parallel]).withOptions({
				stage: 1
			});
			const calls = [];
			multi.tapPromise("P", async (a) => {
				calls.push(`P${a}`);
			});
			multi.tapAsync("C", (a, callback) => {
				calls.push(`C${a}`);
				callback();
			});
			await series.promise(1);
			await parallel.promise(2);
			assert.deepStrictEqual(calls, ["P1", "C1", "P2", "C2"]);
			assert.deepStrictEqual(
				series.taps.map((tap) => tap.stage),
				[1, 1]
			);
		});

		it("should tap no hook when a nested MultiHook holds a sync hook", () => {
			const async = new AsyncSeriesHook();
			const sync = new SyncHook([], "progress");
			const inner = new MultiHookTest([sync], "inner");
			const multi = new MultiHookTest([async, inner], "outer");
			for (const method of ["tapAsync", "tapPromise"]) {
				assert.throws(
					() => multi[method]("A", () => {}),
					(err) =>
						err.message.includes(
							`${method} is not supported on a SyncHook (hook 0 "progress" of MultiHook "inner") (hook 1 "inner" of MultiHook "outer"); no hook was tapped`
						)
				);
				assert.throws(
					() => multi.withOptions({})[method]("A", () => {}),
					(err) =>
						err.message.includes(`${method} is not supported on a SyncHook`)
				);
			}
			assert.deepStrictEqual(async.taps, []);

			const nestedAsync = new AsyncSeriesHook();
			new MultiHookTest([async, new MultiHookTest([nestedAsync])]).tapPromise(
				"B",
				async () => {}
			);
			assert.deepStrictEqual(
				async.taps.map((tap) => tap.name),
				["B"]
			);
			assert.deepStrictEqual(
				nestedAsync.taps.map((tap) => tap.name),
				["B"]
			);
		});

		it("should tap no hook when the sync hook comes from another copy of tapable", () => {
			// Another copy shares only `Symbol.for("tapable.unsupportedTap")` on
			// its unsupported tap methods and the `hooks` array of its groups.
			const marked = (message) =>
				Object.assign(
					() => {
						throw new Error(message);
					},
					{ [Symbol.for("tapable.unsupportedTap")]: message }
				);
			const otherSync = {
				name: "progress",
				taps: [],
				tap(options) {
					this.taps.push(options);
				},
				tapAsync: marked("tapAsync is not supported on a SyncHook"),
				tapPromise: marked("tapPromise is not supported on a SyncHook")
			};
			const otherGroup = {
				name: "other",
				hooks: [otherSync],
				tapAsync(options, fn) {
					for (const hook of this.hooks) hook.tapAsync(options, fn);
				},
				tapPromise(options, fn) {
					for (const hook of this.hooks) hook.tapPromise(options, fn);
				}
			};
			const async = new AsyncSeriesHook();
			assert.throws(
				() =>
					new MultiHookTest([async, otherSync], "outer").tapPromise(
						"A",
						async () => {}
					),
				/tapPromise is not supported on a SyncHook \(hook 1 "progress" of MultiHook "outer"\); no hook was tapped/
			);
			assert.throws(
				() =>
					new MultiHookTest([async, otherGroup], "outer").tapAsync(
						"A",
						() => {}
					),
				/tapAsync is not supported on a SyncHook \(hook 0 "progress" of MultiHook "other"\) \(hook 1 "other" of MultiHook "outer"\); no hook was tapped/
			);
			assert.deepStrictEqual(async.taps, []);

			// The marks this copy puts on its own sync hooks are the shared ones.
			const sync = new SyncHook();
			assert.strictEqual(
				sync.tapPromise[Symbol.for("tapable.unsupportedTap")],
				"tapPromise is not supported on a SyncHook"
			);
		});

		it("should tap no hook when a hook has no such method", () => {
			const calls = [];
			const fakeHook = {
				tapPromise: (options) => calls.push(options)
			};
			const multi = new MultiHookTest([fakeHook, { tap: () => {} }]);
			assert.throws(
				() => multi.tapPromise("A", async () => {}),
				/tapPromise is not a function \(hook 1 of MultiHook\); no hook was tapped/
			);
			assert.deepStrictEqual(calls, []);
		});
	});
});
