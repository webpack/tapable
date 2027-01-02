/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const AsyncParallelHook = require("../lib/AsyncParallelHook");
const HookTester = require("./helpers/HookTester");
const { getCalls } = require("./helpers/mocks");
const snapshot = require("./helpers/snapshot");

describe("AsyncParallelHook", () => {
	it("should call the callback once when a tap interceptor throws", async () => {
		const hook = new AsyncParallelHook([]);
		const mockTap = mock.fn();
		const mockCallback = mock.fn();
		hook.intercept({
			tap: (tap) => {
				if (tap.name === "second") throw new Error("interceptor error");
			}
		});
		hook.tapAsync("first", (callback) => setTimeout(callback, 1));
		hook.tapAsync("second", mockTap);
		hook.tapAsync("third", mockTap);
		hook.callAsync(mockCallback);
		await new Promise((resolve) => {
			setTimeout(resolve, 10);
		});

		assert.strictEqual(mockTap.mock.callCount(), 0);
		assert.strictEqual(mockCallback.mock.callCount(), 1);
		assert.strictEqual(
			getCalls(mockCallback)[0][0].message,
			"interceptor error"
		);
	});

	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new AsyncParallelHook(args));

		const result = await tester.run();

		snapshot(t, result);
	});

	it("should call the callback only once when it makes a pending tap fail", () => {
		const hook = new AsyncParallelHook([]);
		/** @type {() => void} */
		let fail = () => {};
		/** @type {() => void} */
		let cancel = () => {};
		/** @type {string[]} */
		const calls = [];

		hook.tapAsync("failing", (callback) => {
			fail = () => callback(new Error("failed"));
		});
		hook.tapAsync("cancellable", (callback) => {
			cancel = () => {
				cancel = () => {};
				callback(new Error("cancelled"));
			};
		});
		hook.callAsync((err) => {
			calls.push(/** @type {Error} */ (err).message);
			cancel();
		});
		fail();

		assert.deepStrictEqual(calls, ["failed"]);
	});

	it("should report only the first error when an error interceptor makes a pending tap fail", async () => {
		const hook = new AsyncParallelHook([]);
		/** @type {() => void} */
		let fail = () => {};
		/** @type {() => void} */
		let cancel = () => {};
		/** @type {string[]} */
		const errors = [];

		hook.intercept({
			error: (err) => {
				errors.push(err.message);
				cancel();
			}
		});
		hook.tapAsync("failing", (callback) => {
			fail = () => callback(new Error("failed"));
		});
		hook.tapAsync("cancellable", (callback) => {
			cancel = () => {
				cancel = () => {};
				callback(new Error("cancelled"));
			};
		});
		const promise = hook.promise();
		fail();

		await assert.rejects(() => promise, /failed/);
		assert.deepStrictEqual(errors, ["failed"]);
	});

	it("should report a synchronous throw from tapAsync once, through the callback", (t, done) => {
		const hook = new AsyncParallelHook([]);
		hook.tapAsync("first", (callback) =>
			setTimeout(() => callback(new Error("late error")), 1)
		);
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});
		const callback = mock.fn();

		assert.doesNotThrow(() => hook.callAsync(callback));

		setTimeout(() => {
			assert.strictEqual(callback.mock.callCount(), 1);
			assert.strictEqual(getCalls(callback)[0][0].message, "sync throw");
			done();
		}, 20);
	});
});
