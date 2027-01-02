/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const AsyncSeriesLoopHook = require("../lib/AsyncSeriesLoopHook");
const HookTester = require("./helpers/HookTester");
const { getCalls } = require("./helpers/mocks");
const snapshot = require("./helpers/snapshot");

describe("AsyncSeriesLoopHook", () => {
	it("should reject when a loop interceptor throws in a later iteration", async () => {
		const hook = new AsyncSeriesLoopHook([]);
		const mockTap = mock.fn(() => Promise.resolve(true));
		let iterations = 0;
		hook.intercept({
			loop: () => {
				if (++iterations === 2) throw new Error("interceptor error");
			}
		});
		hook.tapPromise("somePlugin", mockTap);

		await assert.rejects(() => hook.promise(), /interceptor error/);
		assert.strictEqual(mockTap.mock.callCount(), 1);
	});

	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new AsyncSeriesLoopHook(args));

		const result = await tester.runForLoop();

		snapshot(t, result);
	});

	it("should report a synchronous throw from tapAsync in a later iteration", async () => {
		const hook = new AsyncSeriesLoopHook([]);
		let calls = 0;
		hook.tapAsync("async", (callback) => {
			if (++calls === 2) throw new Error("sync throw");
			setTimeout(() => callback(null, true), 1);
		});

		await assert.rejects(() => hook.promise(), /sync throw/);
		assert.strictEqual(calls, 2);
	});

	it("should call the result interceptor when a tap restarts the loop", async () => {
		const hook = new AsyncSeriesLoopHook(["arg"]);
		const mockLoop = mock.fn();
		const mockResult = mock.fn();
		const mockDone = mock.fn();
		const remaining = { sync: 1, async: 1, promise: 1 };
		hook.intercept({ loop: mockLoop, result: mockResult, done: mockDone });
		hook.tap("A", () => (remaining.sync-- > 0 ? "sync" : undefined));
		hook.tapAsync("B", (arg, callback) =>
			callback(null, remaining.async-- > 0 ? "async" : undefined)
		);
		hook.tapPromise("C", async () =>
			remaining.promise-- > 0 ? "promise" : undefined
		);

		await hook.promise(1);

		assert.strictEqual(mockLoop.mock.callCount(), 4);
		assert.deepStrictEqual(getCalls(mockResult), [
			["sync"],
			["async"],
			["promise"]
		]);
		assert.strictEqual(mockDone.mock.callCount(), 1);
	});
});
