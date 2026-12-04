/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const AsyncSeriesHook = require("../lib/AsyncSeriesHook");
const HookTester = require("./HookTester.test");

describe("AsyncSeriesHook", () => {
	it("should not have call method", () => {
		const hook = new AsyncSeriesHook([]);
		expect(hook.call).toBeUndefined();
		expect(typeof hook.callAsync).toBe("function");
		expect(typeof hook.promise).toBe("function");
	});

	it("should have tap method", (done) => {
		const hook = new AsyncSeriesHook([]);
		const mockTap = jest.fn();
		hook.tap("somePlugin", mockTap);
		hook.callAsync(() => done());
		expect(mockTap).toHaveBeenCalledTimes(1);
	});

	it("should have promise method", (done) => {
		const hook = new AsyncSeriesHook([]);
		const mockTap = jest.fn();
		hook.tap("somePlugin", mockTap);
		hook.promise().then(() => done());
		expect(mockTap).toHaveBeenCalledTimes(1);
	});

	it("should pass the same error to error interceptors and the callback when a promise rejects with a falsy value", async () => {
		const hook = new AsyncSeriesHook([]);
		const firstInterceptor = jest.fn();
		const secondInterceptor = jest.fn();
		hook.intercept({ error: firstInterceptor });
		hook.intercept({ error: secondInterceptor });
		// eslint-disable-next-line prefer-promise-reject-errors
		hook.tapPromise("somePlugin", () => Promise.reject(undefined));

		const error = await new Promise((resolve) => {
			hook.callAsync(resolve);
		});

		expect(error).toBeInstanceOf(Error);
		expect(error.message).toBe(
			'Tap function (tapPromise) rejects "undefined" value'
		);
		expect(firstInterceptor.mock.calls[0][0]).toBe(error);
		expect(secondInterceptor.mock.calls[0][0]).toBe(error);
	});

	it("should pass the same error to error interceptors and the promise when a promise rejects with a falsy value", async () => {
		const hook = new AsyncSeriesHook([]);
		const errorInterceptor = jest.fn();
		hook.intercept({ error: errorInterceptor });
		// eslint-disable-next-line prefer-promise-reject-errors
		hook.tapPromise("somePlugin", () => Promise.reject(null));

		const error = await hook.promise().catch((err) => err);

		expect(error).toBeInstanceOf(Error);
		expect(error.message).toBe(
			'Tap function (tapPromise) rejects "null" value'
		);
		expect(errorInterceptor.mock.calls[0][0]).toBe(error);
	});

	it("should reject when an error interceptor throws after a promise tap", async () => {
		const hook = new AsyncSeriesHook([]);
		hook.intercept({
			error: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tapPromise("somePlugin", () => Promise.reject(new Error("tap error")));

		await expect(hook.promise()).rejects.toThrow("interceptor error");
	});

	it("should pass an error thrown by a done interceptor after an async tap to the callback", (done) => {
		const hook = new AsyncSeriesHook([]);
		hook.intercept({
			done: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tapAsync("somePlugin", (callback) => setTimeout(callback, 1));
		hook.callAsync((err) => {
			expect(err.message).toBe("interceptor error");
			done();
		});
	});

	it("should not call a tap when its tap interceptor throws", () => {
		const hook = new AsyncSeriesHook([]);
		const mockTap = jest.fn();
		const mockCallback = jest.fn();
		hook.intercept({
			tap: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tap("somePlugin", mockTap);
		hook.callAsync(mockCallback);
		expect(mockTap).not.toHaveBeenCalled();
		expect(mockCallback).toHaveBeenCalledTimes(1);
		expect(mockCallback.mock.calls[0][0].message).toBe("interceptor error");
	});

	it("should not catch an error thrown by the callback", () => {
		const hook = new AsyncSeriesHook([]);
		const mockCallback = jest.fn(() => {
			throw new Error("callback error");
		});
		hook.intercept({ tap: () => {}, done: () => {} });
		hook.tap("somePlugin", () => {});
		expect(() => hook.callAsync(mockCallback)).toThrow("callback error");
		expect(mockCallback).toHaveBeenCalledTimes(1);
	});

	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new AsyncSeriesHook(args));

		const result = await tester.run();

		expect(result).toMatchSnapshot();
	});

	it("should report a synchronous throw from tapAsync after an async tap", async () => {
		const hook = new AsyncSeriesHook([]);
		const onError = jest.fn();
		hook.intercept({ error: onError });
		hook.tapPromise("first", () => Promise.resolve());
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});

		await expect(hook.promise()).rejects.toThrow("sync throw");
		expect(onError).toHaveBeenCalledTimes(1);
	});

	it("should report a synchronous throw from tapPromise after an async tap", async () => {
		const hook = new AsyncSeriesHook([]);
		hook.tapAsync("first", (callback) => setTimeout(callback, 1));
		hook.tapPromise("second", () => {
			throw new Error("sync throw");
		});

		await expect(hook.promise()).rejects.toThrow("sync throw");
	});

	it("should report a tapPromise that does not return a promise after an async tap", async () => {
		const hook = new AsyncSeriesHook([]);
		hook.tapPromise("first", () => Promise.resolve());
		hook.tapPromise("second", () => "this is not a promise");

		await expect(hook.promise()).rejects.toThrow(
			"Tap function (tapPromise) did not return promise"
		);
	});

	it("should pass a synchronous throw from tapAsync to the callAsync callback", () => {
		const hook = new AsyncSeriesHook([]);
		const third = jest.fn();
		hook.tapAsync("first", (callback) => callback());
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});
		hook.tap("third", third);
		const callback = jest.fn();

		hook.callAsync(callback);

		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback.mock.calls[0][0].message).toBe("sync throw");
		expect(third).not.toHaveBeenCalled();
	});

	it("should not call the callback again when the callback itself throws", () => {
		const hook = new AsyncSeriesHook([]);
		hook.tapAsync("first", (callback) => callback());
		hook.tapAsync("second", (callback) => callback());
		const callback = jest.fn(() => {
			throw new Error("callback throw");
		});

		expect(() => hook.callAsync(callback)).toThrow("callback throw");
		expect(callback).toHaveBeenCalledTimes(1);
	});
});
