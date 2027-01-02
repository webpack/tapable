/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const SyncBailHook = require("../lib/SyncBailHook");
const HookTester = require("./helpers/HookTester");
const { getLastCall } = require("./helpers/mocks");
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

describe("SyncBailHook", () => {
	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new SyncBailHook(args));

		const result = await tester.run(true);

		snapshot(t, result);
	});

	it("should allow to create sync bail hooks", async () => {
		const h1 = new SyncBailHook(["a"]);
		const h2 = new SyncBailHook(["a", "b"]);

		const r = h1.call(1);
		assert.strictEqual(r, undefined);

		h1.tap("A", (_a) => undefined);
		h2.tap("A", (a, b) => [a, b]);

		assert.strictEqual(h1.call(1), undefined);
		assert.strictEqual(await h1.promise(1), undefined);
		assert.strictEqual(await pify((cb) => h1.callAsync(1, cb)), undefined);
		assert.deepStrictEqual(h2.call(1, 2), [1, 2]);
		assert.deepStrictEqual(await h2.promise(1, 2), [1, 2]);
		assert.deepStrictEqual(await pify((cb) => h2.callAsync(1, 2, cb)), [1, 2]);

		h1.tap("B", (a) => `ok${a}`);
		h2.tap("B", (_a, _b) => "wrong");

		assert.strictEqual(h1.call(10), "ok10");
		assert.strictEqual(await h1.promise(10), "ok10");
		assert.strictEqual(await pify((cb) => h1.callAsync(10, cb)), "ok10");
		assert.deepStrictEqual(h2.call(10, 20), [10, 20]);
		assert.deepStrictEqual(await h2.promise(10, 20), [10, 20]);
		assert.deepStrictEqual(
			await pify((cb) => h2.callAsync(10, 20, cb)),
			[10, 20]
		);
	});

	it("should bail on non-null return", async () => {
		const h1 = new SyncBailHook(["a"]);
		const mockCall1 = mock.fn();
		const mockCall2 = mock.fn(() => "B");
		const mockCall3 = mock.fn(() => "C");
		h1.tap("A", mockCall1);
		h1.tap("B", mockCall2);
		h1.tap("C", mockCall3);
		assert.strictEqual(h1.call(), "B");
		assert.strictEqual(mockCall1.mock.callCount(), 1);
		assert.strictEqual(mockCall2.mock.callCount(), 1);
		assert.strictEqual(mockCall3.mock.callCount(), 0);
	});

	it("should allow to intercept calls", () => {
		const hook = new SyncBailHook(["x"]);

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
		const hook = new SyncBailHook(["x"]);
		const error = new Error("boom");

		const mockError = mock.fn();
		const mockResult = mock.fn();

		hook.intercept({
			error: mockError,
			result: mockResult
		});

		hook.tap("test1", () => undefined);
		hook.tap("test2", () => {
			throw error;
		});
		hook.tap("test3", () => 10);

		assert.throws(
			() => hook.call(5),
			(err) => err === error
		);

		assert.strictEqual(mockError.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(mockError), [error]);
		assert.strictEqual(mockResult.mock.callCount(), 0);
	});

	it("should throw on tapAsync", () => {
		const hook = new SyncBailHook(["x"]);
		assert.throws(() => hook.tapAsync(), /tapAsync/);
	});

	it("should throw on tapPromise", () => {
		const hook = new SyncBailHook(["x"]);
		assert.throws(() => hook.tapPromise(), /tapPromise/);
	});

	it("should not crash with many plugins", () => {
		const hook = new SyncBailHook(["x"]);
		for (let i = 0; i < 1000; i++) {
			hook.tap("Test", () => 42);
		}
		assert.strictEqual(hook.call(), 42);
	});
});
