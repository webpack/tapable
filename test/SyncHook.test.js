/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const SyncHookTest = require("../lib/SyncHook");
const { getCalls, getLastCall } = require("./helpers/mocks");

describe("SyncHook", () => {
	it("should allow to create sync hooks", async () => {
		const h0 = new SyncHookTest();
		const h1 = new SyncHookTest(["test"]);
		const h2 = new SyncHookTest(["test", "arg2"]);
		const h3 = new SyncHookTest(["test", "arg2", "arg3"]);

		h0.call();
		await h0.promise();
		await new Promise((resolve) => {
			h0.callAsync(resolve);
		});

		const mock0 = mock.fn();
		h0.tap("A", mock0);

		h0.call();

		assert.deepStrictEqual(getLastCall(mock0), []);

		const mock1 = mock.fn();
		h0.tap("B", mock1);

		h0.call();

		assert.deepStrictEqual(getLastCall(mock1), []);

		const mock2 = mock.fn();
		const mock3 = mock.fn();
		const mock4 = mock.fn();
		const mock5 = mock.fn();

		h1.tap("C", mock2);
		h2.tap("D", mock3);
		h3.tap("E", mock4);
		h3.tap("F", mock5);

		h1.call("1");
		h2.call("1", 2);
		h3.call("1", 2, 3);

		assert.deepStrictEqual(getLastCall(mock2), ["1"]);
		assert.deepStrictEqual(getLastCall(mock3), ["1", 2]);
		assert.deepStrictEqual(getLastCall(mock4), ["1", 2, 3]);
		assert.deepStrictEqual(getLastCall(mock5), ["1", 2, 3]);

		await new Promise((resolve) => {
			h1.callAsync("a", resolve);
		});
		await h2.promise("a", "b");
		await new Promise((resolve) => {
			h3.callAsync("a", "b", "c", resolve);
		});

		assert.deepStrictEqual(getLastCall(mock2), ["a"]);
		assert.deepStrictEqual(getLastCall(mock3), ["a", "b"]);
		assert.deepStrictEqual(getLastCall(mock4), ["a", "b", "c"]);
		assert.deepStrictEqual(getLastCall(mock5), ["a", "b", "c"]);

		await h3.promise("x", "y");

		assert.deepStrictEqual(getLastCall(mock4), ["x", "y", undefined]);
		assert.deepStrictEqual(getLastCall(mock5), ["x", "y", undefined]);
	});

	it("should sync execute hooks", () => {
		const h1 = new SyncHookTest(["a"]);
		const mockCall1 = mock.fn();
		const mockCall2 = mock.fn(() => "B");
		const mockCall3 = mock.fn(() => "C");
		h1.tap("A", mockCall1);
		h1.tap("B", mockCall2);
		h1.tap("C", mockCall3);
		assert.strictEqual(h1.call(), undefined);
		assert.strictEqual(mockCall1.mock.callCount(), 1);
		assert.strictEqual(mockCall2.mock.callCount(), 1);
		assert.strictEqual(mockCall3.mock.callCount(), 1);
	});

	it("should allow to intercept calls", () => {
		const hook = new SyncHookTest(["arg1", "arg2"]);

		const mockCall = mock.fn();
		const mock0 = mock.fn();
		const mockRegister = mock.fn((_x) => ({
			name: "huh",
			type: "sync",
			fn: mock0
		}));

		const mock1 = mock.fn();
		hook.tap("Test1", mock1);

		hook.intercept({
			call: mockCall,
			register: mockRegister
		});

		const mock2 = mock.fn();
		hook.tap("Test2", mock2);

		hook.call(1, 2);

		assert.deepStrictEqual(getLastCall(mockCall), [1, 2]);
		assert.deepStrictEqual(getLastCall(mockRegister), [
			{
				type: "sync",
				name: "Test2",
				fn: mock2
			}
		]);
		assert.notDeepStrictEqual(getLastCall(mock1), [1, 2]);
		assert.notDeepStrictEqual(getLastCall(mock2), [1, 2]);
		assert.deepStrictEqual(getLastCall(mock0), [1, 2]);
	});

	it("should call the error interceptor when a tap throws in call()", () => {
		const hook = new SyncHookTest(["arg1"]);
		const error = new Error("boom");

		const mockError = mock.fn();
		const mockDone = mock.fn();
		const mock2 = mock.fn();

		hook.intercept({
			error: mockError,
			done: mockDone
		});

		hook.tap("Test1", () => {
			throw error;
		});
		hook.tap("Test2", mock2);

		assert.throws(
			() => hook.call(1),
			(err) => err === error
		);

		assert.strictEqual(mockError.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(mockError), [error]);
		assert.strictEqual(mockDone.mock.callCount(), 0);
		assert.strictEqual(mock2.mock.callCount(), 0);
	});

	it("should report an error thrown by an interceptor", async () => {
		const hook = new SyncHookTest([]);
		const mockTap = mock.fn();
		const mockCallback = mock.fn();
		hook.intercept({
			call: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tap("Test", mockTap);

		assert.throws(() => hook.call(), /interceptor error/);
		hook.callAsync(mockCallback);
		assert.strictEqual(mockCallback.mock.callCount(), 1);
		assert.strictEqual(
			getCalls(mockCallback)[0][0].message,
			"interceptor error"
		);
		await assert.rejects(() => hook.promise(), /interceptor error/);
		assert.strictEqual(mockTap.mock.callCount(), 0);
	});

	it("should throw error on tapAsync", () => {
		const hook = new SyncHookTest(["arg1", "arg2"]);
		assert.throws(() => hook.tapAsync(), /tapAsync/);
	});

	it("should throw error on tapPromise", () => {
		const hook = new SyncHookTest(["arg1", "arg2"]);
		assert.throws(() => hook.tapPromise(), /tapPromise/);
	});

	it("should report an error in callAsync when a tap throws a falsy value", () => {
		for (const value of [null, undefined, 0, false, ""]) {
			const hook = new SyncHookTest();
			const mockFn = mock.fn();
			const error = mock.fn();
			const callback = mock.fn();
			hook.intercept({ error });
			hook.tap("A", () => {
				throw value;
			});
			hook.tap("B", mockFn);

			hook.callAsync(callback);

			assert.strictEqual(mockFn.mock.callCount(), 0);
			assert.strictEqual(callback.mock.callCount(), 1);
			const [[err]] = getCalls(callback);
			assert.ok(err instanceof Error);
			assert.strictEqual(
				err.message,
				`Tap function (tap) throws "${value}" value`
			);
			assert.deepStrictEqual(getLastCall(error), [err]);
		}
	});
});
