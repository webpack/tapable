/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const SyncLoopHook = require("../lib/SyncLoopHook");
const HookTester = require("./helpers/HookTester");
const { getCalls, getLastCall } = require("./helpers/mocks");
const snapshot = require("./helpers/snapshot");

describe("SyncLoopHook", () => {
	it("should throw on tapAsync", () => {
		const hook = new SyncLoopHook(["a"]);
		assert.throws(
			() => hook.tapAsync("A", () => {}),
			/tapAsync is not supported on a SyncLoopHook/
		);
	});

	it("should throw on tapPromise", () => {
		const hook = new SyncLoopHook(["a"]);
		assert.throws(
			() => hook.tapPromise("A", () => {}),
			/tapPromise is not supported on a SyncLoopHook/
		);
	});

	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new SyncLoopHook(args));

		const result = await tester.runForLoop(true);

		snapshot(t, result);
	});

	it("should loop through taps until all return undefined", () => {
		const hook = new SyncLoopHook(["counter"]);
		let firstCalls = 0;
		let secondCalls = 0;
		hook.tap("first", () => {
			if (firstCalls++ < 2) return true;
		});
		hook.tap("second", () => {
			if (secondCalls++ < 1) return true;
		});
		hook.call();
		assert.ok(firstCalls >= 3);
		assert.ok(secondCalls >= 2);
	});

	it("should call the error interceptor when a tap throws in call()", () => {
		const hook = new SyncLoopHook(["counter"]);
		const error = new Error("boom");
		let firstCalls = 0;

		const mockError = mock.fn();
		const mockDone = mock.fn();

		hook.intercept({
			error: mockError,
			done: mockDone
		});

		hook.tap("first", () => {
			if (firstCalls++ < 2) return true;
		});
		hook.tap("second", () => {
			throw error;
		});

		assert.throws(
			() => hook.call(),
			(err) => err === error
		);

		assert.strictEqual(firstCalls, 3);
		assert.strictEqual(mockError.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(mockError), [error]);
		assert.strictEqual(mockDone.mock.callCount(), 0);
	});

	it("should call the result interceptor when a tap restarts the loop", () => {
		const hook = new SyncLoopHook(["arg"]);
		const mockLoop = mock.fn();
		const mockResult = mock.fn();
		const mockDone = mock.fn();
		let count = 2;
		hook.intercept({ loop: mockLoop, result: mockResult, done: mockDone });
		hook.tap("A", () => {});
		hook.tap("B", () => (count-- > 0 ? `again${count}` : undefined));

		hook.call(1);

		assert.strictEqual(mockLoop.mock.callCount(), 3);
		assert.deepStrictEqual(getCalls(mockResult), [["again1"], ["again0"]]);
		assert.strictEqual(mockDone.mock.callCount(), 1);
	});

	it("should not call the result interceptor when no tap returns a value", () => {
		const hook = new SyncLoopHook();
		const mockResult = mock.fn();
		hook.intercept({ result: mockResult });
		hook.tap("A", () => {});

		hook.call();

		assert.strictEqual(mockResult.mock.callCount(), 0);
	});

	it("should be callable without arguments using default args", () => {
		const hook = new SyncLoopHook();
		const mockFn = mock.fn();
		hook.tap("A", mockFn);
		hook.call();
		assert.strictEqual(mockFn.mock.callCount(), 1);
	});
});
