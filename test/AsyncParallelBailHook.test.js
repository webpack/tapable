/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const AsyncParallelBailHook = require("../lib/AsyncParallelBailHook");
const HookTester = require("./helpers/HookTester");
const { getLastCall } = require("./helpers/mocks");
const snapshot = require("./helpers/snapshot");

describe("AsyncParallelBailHook", () => {
	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new AsyncParallelBailHook(args));

		const result = await tester.run();

		snapshot(t, result);
	});

	it("should reject when a sync tap throws a falsy value", async () => {
		for (const value of [null, undefined, 0, false, ""]) {
			const hook = new AsyncParallelBailHook();
			const mockFn = mock.fn();
			hook.tap("A", () => {
				throw value;
			});
			hook.tap("B", mockFn);

			await assert.rejects(
				() => hook.promise(),
				(err) =>
					err.message.includes(`Tap function (tap) throws "${value}" value`)
			);
			assert.strictEqual(mockFn.mock.callCount(), 0);
		}
	});

	it("should check each non-bailing result only once", () => {
		const hook = new AsyncParallelBailHook();
		for (let i = 0; i < 100; i++) hook.tap(`Plugin${i}`, () => undefined);
		const callback = mock.fn();
		// the first call compiles the hook
		hook.callAsync(callback);

		// A non-bailing slot is `{ result: undefined }`, so checking it reads the
		// missing `error` property, which makes the checks countable from here
		let checks = 0;
		// eslint-disable-next-line no-extend-native
		Object.defineProperty(Object.prototype, "error", {
			configurable: true,
			get() {
				if (Object.prototype.hasOwnProperty.call(this, "result")) checks++;
				return undefined;
			}
		});
		try {
			hook.callAsync(callback);
		} finally {
			delete Object.prototype.error;
		}

		assert.strictEqual(checks, 100);
		assert.strictEqual(callback.mock.callCount(), 2);
		assert.deepStrictEqual(getLastCall(callback), [null]);
	});

	it("should bail with the first result when taps finish out of order", () => {
		const hook = new AsyncParallelBailHook();
		/** @type {((err?: Error | null, result?: string) => void)[]} */
		const callbacks = [];
		for (let i = 0; i < 5; i++) {
			hook.tapAsync(`Plugin${i}`, (callback) => callbacks.push(callback));
		}
		const callback = mock.fn();
		hook.callAsync(callback);

		callbacks[1]();
		callbacks[4](null, "4");
		callbacks[3](new Error("3"));
		callbacks[0]();
		assert.strictEqual(callback.mock.callCount(), 0);
		callbacks[2](null, "2");

		assert.strictEqual(callback.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(callback), [null, "2"]);
	});

	it("should not change the outcome when a tap calls back twice", () => {
		const hook = new AsyncParallelBailHook();
		/** @type {((err?: Error | null, result?: string) => void)[]} */
		const callbacks = [];
		for (let i = 0; i < 3; i++) {
			hook.tapAsync(`Plugin${i}`, (callback) => callbacks.push(callback));
		}
		const callback = mock.fn();
		hook.callAsync(callback);

		callbacks[0]();
		callbacks[1]();
		// unsupported, but the slot is checked again as it always was
		callbacks[0](null, "0");

		assert.strictEqual(callback.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(callback), [null, "0"]);
	});

	it("should complete once when a tapAsync throws synchronously while an earlier tap is pending", (t, done) => {
		const hook = new AsyncParallelBailHook([]);
		hook.tapAsync("first", (callback) =>
			setTimeout(() => callback(null, "first result"), 1)
		);
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});
		const callback = mock.fn();

		assert.doesNotThrow(() => hook.callAsync(callback));

		setTimeout(() => {
			assert.strictEqual(callback.mock.callCount(), 1);
			assert.deepStrictEqual(getLastCall(callback), [null, "first result"]);
			done();
		}, 20);
	});
});
