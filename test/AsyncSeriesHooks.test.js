/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const AsyncSeriesHook = require("../lib/AsyncSeriesHook");
const HookTester = require("./helpers/HookTester");
const { getCalls } = require("./helpers/mocks");
const snapshot = require("./helpers/snapshot");

describe("AsyncSeriesHook", () => {
	it("should not have call method", () => {
		const hook = new AsyncSeriesHook([]);
		assert.strictEqual(hook.call, undefined);
		assert.strictEqual(typeof hook.callAsync, "function");
		assert.strictEqual(typeof hook.promise, "function");
	});

	it("should have tap method", (t, done) => {
		const hook = new AsyncSeriesHook([]);
		const mockTap = mock.fn();
		hook.tap("somePlugin", mockTap);
		hook.callAsync(() => done());
		assert.strictEqual(mockTap.mock.callCount(), 1);
	});

	it("should have promise method", (t, done) => {
		const hook = new AsyncSeriesHook([]);
		const mockTap = mock.fn();
		hook.tap("somePlugin", mockTap);
		hook.promise().then(() => done());
		assert.strictEqual(mockTap.mock.callCount(), 1);
	});

	it("should pass the same error to error interceptors and the callback when a promise rejects with a falsy value", async () => {
		const hook = new AsyncSeriesHook([]);
		const firstInterceptor = mock.fn();
		const secondInterceptor = mock.fn();
		hook.intercept({ error: firstInterceptor });
		hook.intercept({ error: secondInterceptor });
		// eslint-disable-next-line prefer-promise-reject-errors
		hook.tapPromise("somePlugin", () => Promise.reject(undefined));

		const error = await new Promise((resolve) => {
			hook.callAsync(resolve);
		});

		assert.ok(error instanceof Error);
		assert.strictEqual(
			error.message,
			'Tap function (tapPromise) rejects "undefined" value'
		);
		assert.strictEqual(getCalls(firstInterceptor)[0][0], error);
		assert.strictEqual(getCalls(secondInterceptor)[0][0], error);
	});

	it("should pass the same error to error interceptors and the promise when a promise rejects with a falsy value", async () => {
		const hook = new AsyncSeriesHook([]);
		const errorInterceptor = mock.fn();
		hook.intercept({ error: errorInterceptor });
		// eslint-disable-next-line prefer-promise-reject-errors
		hook.tapPromise("somePlugin", () => Promise.reject(null));

		const error = await hook.promise().catch((err) => err);

		assert.ok(error instanceof Error);
		assert.strictEqual(
			error.message,
			'Tap function (tapPromise) rejects "null" value'
		);
		assert.strictEqual(getCalls(errorInterceptor)[0][0], error);
	});

	it("should reject when an error interceptor throws after a promise tap", async () => {
		const hook = new AsyncSeriesHook([]);
		hook.intercept({
			error: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tapPromise("somePlugin", () => Promise.reject(new Error("tap error")));

		await assert.rejects(() => hook.promise(), /interceptor error/);
	});

	it("should pass an error thrown by a done interceptor after an async tap to the callback", (t, done) => {
		const hook = new AsyncSeriesHook([]);
		hook.intercept({
			done: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tapAsync("somePlugin", (callback) => setTimeout(callback, 1));
		hook.callAsync((err) => {
			assert.strictEqual(err.message, "interceptor error");
			done();
		});
	});

	it("should not call a tap when its tap interceptor throws", () => {
		const hook = new AsyncSeriesHook([]);
		const mockTap = mock.fn();
		const mockCallback = mock.fn();
		hook.intercept({
			tap: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tap("somePlugin", mockTap);
		hook.callAsync(mockCallback);
		assert.strictEqual(mockTap.mock.callCount(), 0);
		assert.strictEqual(mockCallback.mock.callCount(), 1);
		assert.strictEqual(
			getCalls(mockCallback)[0][0].message,
			"interceptor error"
		);
	});

	it("should not catch an error thrown by the callback", () => {
		const hook = new AsyncSeriesHook([]);
		const mockCallback = mock.fn(() => {
			throw new Error("callback error");
		});
		hook.intercept({ tap: () => {}, done: () => {} });
		hook.tap("somePlugin", () => {});
		assert.throws(() => hook.callAsync(mockCallback), /callback error/);
		assert.strictEqual(mockCallback.mock.callCount(), 1);
	});

	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new AsyncSeriesHook(args));

		const result = await tester.run();

		snapshot(t, result);
	});

	it("should report a synchronous throw from tapAsync after an async tap", async () => {
		const hook = new AsyncSeriesHook([]);
		const onError = mock.fn();
		hook.intercept({ error: onError });
		hook.tapPromise("first", () => Promise.resolve());
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});

		await assert.rejects(() => hook.promise(), /sync throw/);
		assert.strictEqual(onError.mock.callCount(), 1);
	});

	it("should report a synchronous throw from tapPromise after an async tap", async () => {
		const hook = new AsyncSeriesHook([]);
		hook.tapAsync("first", (callback) => setTimeout(callback, 1));
		hook.tapPromise("second", () => {
			throw new Error("sync throw");
		});

		await assert.rejects(() => hook.promise(), /sync throw/);
	});

	it("should report a tapPromise that does not return a promise after an async tap", async () => {
		const hook = new AsyncSeriesHook([]);
		hook.tapPromise("first", () => Promise.resolve());
		hook.tapPromise("second", () => "this is not a promise");

		await assert.rejects(
			() => hook.promise(),
			/Tap function \(tapPromise\) did not return promise/
		);
	});

	it("should pass a synchronous throw from tapAsync to the callAsync callback", () => {
		const hook = new AsyncSeriesHook([]);
		const third = mock.fn();
		hook.tapAsync("first", (callback) => callback());
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});
		hook.tap("third", third);
		const callback = mock.fn();

		hook.callAsync(callback);

		assert.strictEqual(callback.mock.callCount(), 1);
		assert.strictEqual(getCalls(callback)[0][0].message, "sync throw");
		assert.strictEqual(third.mock.callCount(), 0);
	});

	it("should not call the callback again when the callback itself throws", () => {
		const hook = new AsyncSeriesHook([]);
		hook.tapAsync("first", (callback) => callback());
		hook.tapAsync("second", (callback) => callback());
		const callback = mock.fn(() => {
			throw new Error("callback throw");
		});

		assert.throws(() => hook.callAsync(callback), /callback throw/);
		assert.strictEqual(callback.mock.callCount(), 1);
	});
});
