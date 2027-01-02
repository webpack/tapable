/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const SyncWaterfallHook = require("../lib/SyncWaterfallHook");
const HookTester = require("./helpers/HookTester");
const { getCalls, getLastCall } = require("./helpers/mocks");
const snapshot = require("./helpers/snapshot");

/**
 * @param {(callback: (err: Error | null, result?: unknown) => void) => void} fn function taking a callback
 * @returns {Promise<unknown>} result passed to the callback
 */
function pify(fn) {
	return new Promise((resolve, reject) => {
		fn((err, result) => {
			if (err) reject(err);
			else resolve(result);
		});
	});
}

describe("SyncWaterfallHook", () => {
	it("should throw an error when hook has no argument", () => {
		assert.throws(
			() => new SyncWaterfallHook(),
			/Waterfall hooks must have at least one argument/
		);
	});

	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new SyncWaterfallHook(args));

		const result = await tester.run(true);

		snapshot(t, result);
	});

	it("should work", () => {
		const hook = new SyncWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("string", () => "str");
		hook.tap("false", () => false);
		return assert.strictEqual(hook.call(), false);
	});

	it("should work with undefined", async () => {
		const hook = new SyncWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => undefined);
		return assert.strictEqual(hook.call(), 42);
	});

	it("should work with void", async () => {
		const hook = new SyncWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => {});
		return assert.strictEqual(hook.call(), 42);
	});

	it("should work with undefined and number again", async () => {
		const hook = new SyncWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => {});
		hook.tap("number-again", () => 43);
		return assert.strictEqual(hook.call(), 43);
	});

	it("should work with null", async () => {
		const hook = new SyncWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => null);
		return assert.strictEqual(hook.call(), null);
	});

	it("should work with different types", async () => {
		const hook = new SyncWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("string", () => "string");
		return assert.strictEqual(hook.call(), "string");
	});

	it("should allow to create sync hooks", async () => {
		const hook = new SyncWaterfallHook(["arg1", "arg2"]);

		const mock0 = mock.fn((arg) => `${arg},0`);
		const mock1 = mock.fn((arg) => `${arg},1`);
		const mock2 = mock.fn((arg) => `${arg},2`);
		hook.tap("A", mock0);
		hook.tap("B", mock1);
		hook.tap("C", mock2);

		const returnValue0 = hook.call("sync", "a2");
		assert.strictEqual(returnValue0, "sync,0,1,2");
		assert.deepStrictEqual(getLastCall(mock0), ["sync", "a2"]);
		assert.deepStrictEqual(getLastCall(mock1), ["sync,0", "a2"]);
		assert.deepStrictEqual(getLastCall(mock2), ["sync,0,1", "a2"]);

		const returnValue1 = await new Promise((resolve) => {
			hook.callAsync("async", "a2", (...args) => resolve(args));
		});

		assert.deepStrictEqual(returnValue1, [null, "async,0,1,2"]);
		assert.deepStrictEqual(getLastCall(mock0), ["async", "a2"]);
		assert.deepStrictEqual(getLastCall(mock1), ["async,0", "a2"]);
		assert.deepStrictEqual(getLastCall(mock2), ["async,0,1", "a2"]);

		const returnValue2 = await hook.promise("promise", "a2");

		assert.strictEqual(returnValue2, "promise,0,1,2");
		assert.deepStrictEqual(getLastCall(mock0), ["promise", "a2"]);
		assert.deepStrictEqual(getLastCall(mock1), ["promise,0", "a2"]);
		assert.deepStrictEqual(getLastCall(mock2), ["promise,0,1", "a2"]);
	});

	it("should allow to intercept calls", () => {
		const hook = new SyncWaterfallHook(["arg1", "arg2"]);

		const mockCall = mock.fn();
		const mock0 = mock.fn(() => "mock0");
		const mockRegister = mock.fn((_x) => ({
			name: "huh",
			type: "sync",
			fn: mock0
		}));

		const mock1 = mock.fn(() => "mock1");
		hook.tap("Test1", mock1);

		hook.intercept({
			call: mockCall,
			register: mockRegister
		});

		const mock2 = mock.fn(() => "mock2");
		hook.tap("Test2", mock2);

		const returnValue = hook.call(1, 2);

		assert.strictEqual(returnValue, "mock0");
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
		assert.deepStrictEqual(getCalls(mock0), [
			[1, 2],
			["mock0", 2]
		]);
	});

	it("should allow to create waterfall hooks", async () => {
		const h1 = new SyncWaterfallHook(["a"]);
		const h2 = new SyncWaterfallHook(["a", "b"]);

		assert.strictEqual(h1.call(1), 1);

		h1.tap("A", (_a) => undefined);
		h2.tap("A", (a, b) => [a, b]);

		assert.strictEqual(h1.call(1), 1);
		assert.strictEqual(await h1.promise(1), 1);
		assert.strictEqual(await pify((cb) => h1.callAsync(1, cb)), 1);
		assert.deepStrictEqual(h2.call(1, 2), [1, 2]);
		assert.deepStrictEqual(await h2.promise(1, 2), [1, 2]);
		assert.deepStrictEqual(await pify((cb) => h2.callAsync(1, 2, cb)), [1, 2]);

		let count = 1;
		count = h1.call(count + ++count); // 1 + 2 => 3
		count = h1.call(count + ++count); // 3 + 4 => 7
		count = h1.call(count + ++count); // 7 + 8 => 15
		assert.strictEqual(count, 15);
	});

	it("should throw when args have length less than 1", () => {
		assert.throws(() => {
			// eslint-disable-next-line no-new
			new SyncWaterfallHook([]);
		}, /Waterfall/);
	});

	it("should allow to intercept calls #2", () => {
		const hook = new SyncWaterfallHook(["x"]);

		const mockCall = mock.fn();
		const mockTap = mock.fn((x) => x);

		hook.intercept({
			call: mockCall,
			tap: mockTap
		});

		hook.call(5);

		assert.deepStrictEqual(getLastCall(mockCall), [5]);
		assert.strictEqual(mockTap.mock.callCount(), 0);

		hook.tap("test", () => 10);

		hook.call(7);

		assert.deepStrictEqual(getLastCall(mockCall), [7]);
		assert.ok(mockTap.mock.callCount() > 0);
	});

	it("should call the error interceptor when a tap throws in call()", () => {
		const hook = new SyncWaterfallHook(["x"]);
		const error = new Error("boom");

		const mockError = mock.fn();
		const mockResult = mock.fn();

		hook.intercept({
			error: mockError,
			result: mockResult
		});

		hook.tap("test1", (x) => x + 1);
		hook.tap("test2", () => {
			throw error;
		});

		assert.throws(
			() => hook.call(5),
			(err) => err === error
		);

		assert.strictEqual(mockError.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(mockError), [error]);
		assert.strictEqual(mockResult.mock.callCount(), 0);
	});

	it("should throw on tapAsync", () => {
		const hook = new SyncWaterfallHook(["x"]);
		assert.throws(() => hook.tapAsync(), /tapAsync/);
	});

	it("should throw on tapPromise", () => {
		const hook = new SyncWaterfallHook(["x"]);
		assert.throws(() => hook.tapPromise(), /tapPromise/);
	});
});
