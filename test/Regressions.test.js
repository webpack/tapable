/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

/* eslint-disable jest/prefer-lowercase-title -- tests are named by finding id */

// One test per finding of the tapable-20261129-005 scan (and the CodeRabbit
// review of its fixes), named by the finding id, so that a fix can't be lost
// without a test naming it failing. The typings findings are covered by
// `test/types/tapable.ts`, which `npm run lint:types` checks.

const fs = require("fs");
const path = require("path");
const tapable = require("../lib/index");

const {
	AsyncParallelBailHook,
	AsyncParallelHook,
	AsyncSeriesBailHook,
	AsyncSeriesHook,
	AsyncSeriesLoopHook,
	AsyncSeriesWaterfallHook,
	HookMap,
	SyncHook,
	SyncLoopHook,
	SyncWaterfallHook
} = tapable;

const names = (hook) => hook.taps.map((tap) => tap.name);

const callAsync = (hook, ...args) =>
	new Promise((resolve) => {
		hook.callAsync(...args, (...results) => resolve(results));
	});

const readme = fs.readFileSync(path.join(__dirname, "../README.md"), "utf8");

describe("scan tapable-20261129-005 regressions", () => {
	describe("tap ordering", () => {
		it("QPKCV8CE: a NaN stage doesn't break the order of later taps", () => {
			const hook = new SyncHook();
			hook.tap({ name: "A", stage: 5 }, () => {});
			hook.tap({ name: "N", stage: Number.NaN }, () => {});
			hook.tap({ name: "B", stage: 1 }, () => {});
			expect(names(hook)).toEqual(["N", "B", "A"]);
		});

		it("SWPLDAL3: names in before are trimmed like tap names", () => {
			const hook = new SyncHook();
			hook.tap("A", () => {});
			hook.tap("B", () => {});
			hook.tap({ name: "X", before: " B " }, () => {});
			expect(names(hook)).toEqual(["A", "X", "B"]);
		});

		it("ZC3BDDOH: before precedes every tap with that name", () => {
			const hook = new SyncHook();
			hook.tap("A", () => {});
			hook.tap("M", () => {});
			hook.tap("A", () => {});
			hook.tap({ name: "X", before: "A" }, () => {});
			expect(names(hook)).toEqual(["X", "A", "M", "A"]);
		});

		it("BQ3RTCB9: frozen tap options with keys besides name are accepted", () => {
			const hook = new SyncHook();
			const options = Object.freeze({ name: " F ", stage: 1 });
			hook.tap(options, () => {});
			expect(hook.taps[0].name).toBe("F");
			expect(options.name).toBe(" F ");
		});

		it("KLD9TXRV: symbol-keyed tap options are kept", () => {
			const hook = new SyncHook();
			const key = Symbol("key");
			hook.tap({ name: "S", [key]: 1 }, () => {});
			expect(hook.taps[0][key]).toBe(1);
		});

		it("OJBX1UNV: taps inserted at decreasing stages stay ordered", () => {
			const hook = new SyncHook();
			for (let i = 0; i < 1000; i++) {
				hook.tap({ name: `t${i}`, stage: -i }, () => {});
			}
			const stages = hook.taps.map((tap) => tap.stage);
			expect(stages).toEqual([...stages].sort((a, b) => a - b));
		});
	});

	describe("intercept and register", () => {
		it("3ZD91WF7: register is called with the same this for existing and new taps", () => {
			const hook = new SyncHook();
			hook.tap("A", () => {});
			const thisValues = [];
			const interceptor = {
				register(tap) {
					thisValues.push(this);
					return tap;
				}
			};
			hook.intercept(interceptor);
			hook.tap("B", () => {});
			expect(thisValues).toHaveLength(2);
			expect(thisValues[0]).toBe(thisValues[1]);
		});

		it("JB4E85PC: register that taps the same hook drops and duplicates nothing", () => {
			const hook = new SyncHook();
			hook.tap("A", () => {});
			hook.tap("B", () => {});
			let tapped = false;
			hook.intercept({
				register: (tap) => {
					if (!tapped) {
						tapped = true;
						hook.tap({ name: "X", stage: -1 }, () => {});
					}
					return tap;
				}
			});
			expect(names(hook)).toEqual(["X", "A", "B"]);
		});

		it("FLGC5OUG: register returning undefined keeps the existing taps", () => {
			const hook = new SyncHook();
			hook.tap("A", () => {});
			hook.tap("B", () => {});
			hook.intercept({ register: () => undefined });
			expect(names(hook)).toEqual(["A", "B"]);
		});

		it("1IZBS5VD: an interceptor added in register sees the tap being registered", () => {
			const hook = new SyncHook();
			const seen = [];
			let added = false;
			hook.intercept({
				register: (tap) => {
					if (!added) {
						added = true;
						hook.intercept({
							register: (inner) => {
								seen.push(inner.name);
								return inner;
							}
						});
					}
					return tap;
				}
			});
			hook.tap("A", () => {});
			expect(seen).toContain("A");
		});

		it("CodeRabbit #302: a nested intercept keeps the outer register results", () => {
			const hook = new SyncHook();
			hook.tap("A", () => {});
			hook.tap("B", () => {});
			let nested = false;
			hook.intercept({
				register: (tap) => {
					if (!nested) {
						nested = true;
						hook.intercept({
							register: (inner) => ({ ...inner, inner: true })
						});
					}
					return { ...tap, outer: true };
				}
			});
			expect(hook.taps.map((tap) => Boolean(tap.outer))).toEqual([true, true]);
		});

		it("CodeRabbit #302: a nested intercept through another hook keeps the outer register results", () => {
			const hook = new SyncHook();
			const other = new SyncHook();
			hook.tap("A", () => {});
			hook.tap("B", () => {});
			other.tap("C", () => {});
			let nested = false;
			hook.intercept({
				register: (tap) => {
					if (!nested) {
						nested = true;
						other.intercept({
							register: (otherTap) => {
								hook.intercept({
									register: (inner) => ({ ...inner, inner: true })
								});
								return otherTap;
							}
						});
					}
					return { ...tap, outer: true };
				}
			});
			// The outer result for A replaces the one of the nested interceptor,
			// B is registered with the nested one already.
			expect(hook.taps.map((tap) => [tap.name, tap.outer, tap.inner])).toEqual([
				["A", true, undefined],
				["B", true, true]
			]);
		});

		it("HGNK0CS2: calls saved after each recompilation run the current taps", () => {
			const hook = new SyncHook();
			const calls = [];
			hook.tap("A", () => calls.push("A"));
			hook.tap("B", () => calls.push("B"));
			hook.call();
			const first = hook.call.bind(hook);
			hook.tap("C", () => calls.push("C"));
			hook.call();
			const second = hook.call.bind(hook);
			hook.tap("D", () => calls.push("D"));
			calls.length = 0;
			first();
			second();
			expect(calls).toEqual(["A", "B", "C", "D", "A", "B", "C", "D"]);
		});
	});

	describe("HookMap", () => {
		it("6X4VCAJG: taps added through a nested for() on the same key are kept", () => {
			let nested = false;
			const map = new HookMap(() => {
				if (!nested) {
					nested = true;
					map.for("k").tap("inner", () => {});
				}
				return new SyncHook();
			});
			map.for("k").tap("outer", () => {});
			expect(names(map.for("k"))).toEqual(
				expect.arrayContaining(["inner", "outer"])
			);
		});

		it("YB2N8QI0: an interceptor with an undefined factory is skipped", () => {
			const map = new HookMap(() => new SyncHook());
			map.intercept({ factory: undefined });
			expect(map.for("a")).toBeInstanceOf(SyncHook);
		});
	});

	describe("compiled code", () => {
		it("HGNK0CS2: a saved call runs the current taps", () => {
			const hook = new SyncHook();
			const calls = [];
			hook.tap("A", () => calls.push("A"));
			hook.call();
			const saved = hook.call.bind(hook);
			hook.tap("B", () => calls.push("B"));
			saved();
			expect(calls).toEqual(["A", "A", "B"]);
		});

		it("14Z5OYXU: tap interceptors get the tap that runs when taps are inserted mid-call", () => {
			const hook = new SyncHook();
			const seen = [];
			hook.intercept({ tap: (tap) => seen.push(tap.name) });
			hook.tap("A", () => {
				hook.tap({ name: "Z", stage: -1 }, () => {});
			});
			hook.tap("B", () => {});
			hook.call();
			expect(seen).toEqual(["A", "B"]);
		});
	});

	describe("errors", () => {
		it("8F0KX04J: the hook completes when an interceptor throws after an async tap", async () => {
			const hook = new AsyncSeriesHook();
			hook.tapAsync("A", (callback) => setTimeout(callback, 1));
			hook.tapAsync("B", (callback) => callback());
			hook.intercept({
				tap: (tap) => {
					if (tap.name === "B") throw new Error("interceptor");
				}
			});
			const [err] = await callAsync(hook);
			expect(err).toBeInstanceOf(Error);
			expect(err.message).toBe("interceptor");
		});

		it("5YS1090Y: interceptor and callback get the same Error for a falsy rejection", async () => {
			const hook = new AsyncSeriesHook();
			// eslint-disable-next-line prefer-promise-reject-errors
			hook.tapPromise("A", () => Promise.reject(undefined));
			let intercepted;
			hook.intercept({
				error: (err) => {
					intercepted = err;
				}
			});
			const [err] = await callAsync(hook);
			expect(err).toBeInstanceOf(Error);
			expect(intercepted).toBe(err);
		});

		it("Z67B8EWG: the error interceptor is called when a tap throws in call()", () => {
			const hook = new SyncHook();
			let intercepted;
			hook.intercept({
				error: (err) => {
					intercepted = err;
				}
			});
			const error = new Error("tap");
			hook.tap("A", () => {
				throw error;
			});
			expect(() => hook.call()).toThrow(error);
			expect(intercepted).toBe(error);
		});

		it("2U9O9BWC: callAsync reports an error when a sync tap throws a falsy value", async () => {
			const hook = new AsyncSeriesHook();
			hook.tap("A", () => {
				// eslint-disable-next-line no-throw-literal
				throw undefined;
			});
			const [err] = await callAsync(hook);
			expect(err).toBeInstanceOf(Error);
		});

		it("GR7XOCAN: a sync throw in tapAsync is passed to the callback", async () => {
			const hook = new AsyncSeriesHook();
			hook.tapAsync("A", () => {
				throw new Error("sync");
			});
			const [err] = await callAsync(hook);
			expect(err).toBeInstanceOf(Error);
			expect(err.message).toBe("sync");
		});

		it("VAN9OSWX: the callAsync callback gets null as error on success", async () => {
			const hook = new AsyncSeriesHook();
			hook.tap("A", () => {});
			const [err] = await callAsync(hook);
			expect(err).toBeNull();
		});

		it("CodeRabbit #302: a falsy value thrown by an interceptor is reported as an Error", async () => {
			const hook = new AsyncSeriesHook();
			hook.tap("A", () => {});
			hook.intercept({
				call: () => {
					// eslint-disable-next-line no-throw-literal
					throw undefined;
				}
			});
			const [err] = await callAsync(hook);
			expect(err).toBeInstanceOf(Error);
		});

		it("CodeRabbit #302: a tapPromise result with a non-function then is an error", async () => {
			const hook = new AsyncSeriesHook();
			// eslint-disable-next-line unicorn/no-thenable
			hook.tapPromise("A", () => ({ then: true }));
			const [err] = await callAsync(hook);
			expect(err).toBeInstanceOf(Error);
		});
	});

	describe("interceptors", () => {
		it("Z9AJ4M38: the result interceptor is called on loop hooks", () => {
			const hook = new SyncLoopHook();
			let count = 0;
			let results = 0;
			hook.intercept({
				result: () => {
					results++;
				}
			});
			hook.tap("A", () => (count++ < 1 ? true : undefined));
			hook.call();
			expect(results).toBeGreaterThan(0);
		});

		it("ZMX8WT14: the README says waterfall hooks call result instead of done", () => {
			const hook = new SyncWaterfallHook(["value"]);
			const calls = [];
			hook.intercept({
				result: () => calls.push("result"),
				done: () => calls.push("done")
			});
			hook.tap("A", (value) => value);
			hook.call(1);
			expect(calls).toEqual(["result"]);
			expect(readme).toMatch(/Waterfall hooks always call `result` instead/);
		});
	});

	describe("parallel hooks", () => {
		it("5RZSHBUN: AsyncParallelHook calls back once when a tap fails during the callback", async () => {
			const hook = new AsyncParallelHook();
			let pending;
			hook.tapAsync("A", (callback) => {
				pending = callback;
			});
			hook.tapAsync("B", (callback) => callback(new Error("B")));
			let calls = 0;
			hook.callAsync(() => {
				calls++;
				if (calls === 1) pending(new Error("A"));
			});
			await new Promise((resolve) => {
				setTimeout(resolve, 10);
			});
			expect(calls).toBe(1);
		});

		it("AFQYM375: AsyncParallelBailHook still bails with the first result in order", async () => {
			const hook = new AsyncParallelBailHook();
			for (let i = 0; i < 100; i++) {
				hook.tapAsync(`t${i}`, (callback) =>
					setTimeout(() => callback(null, i >= 50 ? i : undefined), 100 - i)
				);
			}
			const [err, result] = await callAsync(hook);
			expect(err).toBeNull();
			expect(result).toBe(50);
		});

		it("71TFZCRC: the README says taps not started yet are not started after an error", () => {
			expect(readme).toMatch(/taps that have not been started yet/);
		});
	});

	describe("exports", () => {
		it("XCVXZRR2: instanceof works for the hook classes", () => {
			expect(new SyncHook() instanceof SyncHook).toBe(true);
		});

		it("PTP9QZXI: the default export is the module itself", () => {
			expect(tapable.default).toBe(tapable);
		});
	});

	describe("deep series", () => {
		const TAPS = 20000;

		it("FA8QSNNB: AsyncSeries hooks with many taps that call back synchronously don't overflow the stack", async () => {
			const hook = new AsyncSeriesHook(["value"]);
			const count = { calls: 0 };
			for (let i = 0; i < TAPS; i++) {
				hook.tapAsync(`t${i}`, (value, callback) => {
					count.calls++;
					callback();
				});
			}
			const [err] = await callAsync(hook, 1);
			expect(err).toBeNull();
			expect(count.calls).toBe(TAPS);
			await hook.promise(1);
			expect(count.calls).toBe(TAPS * 2);
		});

		it("FA8QSNNB: AsyncSeriesWaterfallHook and AsyncSeriesBailHook don't overflow the stack", async () => {
			const waterfall = new AsyncSeriesWaterfallHook(["value"]);
			const bail = new AsyncSeriesBailHook(["value"]);
			for (let i = 0; i < TAPS; i++) {
				waterfall.tapAsync(`t${i}`, (value, callback) =>
					callback(null, value + 1)
				);
				bail.tapAsync(`t${i}`, (value, callback) =>
					callback(null, i === TAPS - 1 ? "last" : undefined)
				);
			}
			expect(await waterfall.promise(0)).toBe(TAPS);
			expect(await bail.promise(0)).toBe("last");
		});

		it("FA8QSNNB: AsyncSeriesLoopHook doesn't overflow the stack", async () => {
			const hook = new AsyncSeriesLoopHook();
			let loops = 0;
			for (let i = 0; i < TAPS; i++) {
				hook.tapAsync(`t${i}`, (callback) => callback());
			}
			hook.tapAsync("restart", (callback) =>
				callback(null, loops++ < 2 ? true : undefined)
			);
			await hook.promise();
			expect(loops).toBe(3);
		});

		it("FA8QSNNB: an error deep in the series still ends the hook", async () => {
			const hook = new AsyncSeriesHook();
			const count = { calls: 0 };
			for (let i = 0; i < TAPS; i++) {
				hook.tapAsync(`t${i}`, (callback) => {
					count.calls++;
					callback(i === TAPS / 2 ? new Error("deep") : undefined);
				});
			}
			const [err] = await callAsync(hook);
			expect(err.message).toBe("deep");
			expect(count.calls).toBe(TAPS / 2 + 1);
		});

		it("FA8QSNNB: an error thrown by the final callback still reaches the caller", () => {
			const hook = new AsyncSeriesHook();
			for (let i = 0; i < TAPS; i++) {
				hook.tapAsync(`t${i}`, (callback) => callback());
			}
			expect(() =>
				hook.callAsync(() => {
					throw new Error("final");
				})
			).toThrow("final");
		});

		it("FA8QSNNB: taps that call back synchronously still run in order", () => {
			const hook = new AsyncSeriesHook();
			const order = [];
			for (let i = 0; i < 500; i++) {
				hook.tapAsync(`t${i}`, (callback) => {
					order.push(i);
					callback();
				});
			}
			let done = false;
			hook.callAsync(() => {
				done = true;
			});
			expect(done).toBe(true);
			expect(order).toEqual(Array.from({ length: 500 }, (_, i) => i));
		});

		it("FA8QSNNB: a short series keeps calling the next tap from the callback", () => {
			// Below the depth limit, nothing is deferred: the next tap still
			// runs before the code after `callback()`.
			const hook = new AsyncSeriesHook();
			const order = [];
			for (let i = 0; i < 3; i++) {
				hook.tapAsync(`t${i}`, (callback) => {
					callback();
					order.push(`after ${i}`);
				});
			}
			hook.callAsync(() => order.push("done"));
			expect(order).toEqual(["done", "after 2", "after 1", "after 0"]);
		});

		it("FA8QSNNB: a series mixing sync and async callbacks completes", async () => {
			const hook = new AsyncSeriesHook();
			const count = { calls: 0 };
			for (let i = 0; i < 5000; i++) {
				if (i % 1000 === 0) {
					hook.tapAsync(`t${i}`, (callback) => {
						count.calls++;
						setTimeout(callback, 0);
					});
				} else if (i % 3 === 0) {
					hook.tap(`t${i}`, () => {
						count.calls++;
					});
				} else {
					hook.tapAsync(`t${i}`, (callback) => {
						count.calls++;
						callback();
					});
				}
			}
			const [err] = await callAsync(hook);
			expect(err).toBeNull();
			expect(count.calls).toBe(5000);
		});
	});
});
