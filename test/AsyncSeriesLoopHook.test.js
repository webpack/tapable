/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const AsyncSeriesLoopHook = require("../lib/AsyncSeriesLoopHook");
const HookTester = require("./HookTester.test");

describe("AsyncSeriesLoopHook", () => {
	it("should reject when a loop interceptor throws in a later iteration", async () => {
		const hook = new AsyncSeriesLoopHook([]);
		const mockTap = jest.fn(() => Promise.resolve(true));
		let iterations = 0;
		hook.intercept({
			loop: () => {
				if (++iterations === 2) throw new Error("interceptor error");
			}
		});
		hook.tapPromise("somePlugin", mockTap);

		await expect(hook.promise()).rejects.toThrow("interceptor error");
		expect(mockTap).toHaveBeenCalledTimes(1);
	});

	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new AsyncSeriesLoopHook(args));

		const result = await tester.runForLoop();

		expect(result).toMatchSnapshot();
	});

	it("should report a synchronous throw from tapAsync in a later iteration", async () => {
		const hook = new AsyncSeriesLoopHook([]);
		let calls = 0;
		hook.tapAsync("async", (callback) => {
			if (++calls === 2) throw new Error("sync throw");
			setTimeout(() => callback(null, true), 1);
		});

		await expect(hook.promise()).rejects.toThrow("sync throw");
		expect(calls).toBe(2);
	});

	it("should call the result interceptor when a tap restarts the loop", async () => {
		const hook = new AsyncSeriesLoopHook(["arg"]);
		const mockLoop = jest.fn();
		const mockResult = jest.fn();
		const mockDone = jest.fn();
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

		expect(mockLoop).toHaveBeenCalledTimes(4);
		expect(mockResult.mock.calls).toEqual([["sync"], ["async"], ["promise"]]);
		expect(mockDone).toHaveBeenCalledTimes(1);
	});
});
