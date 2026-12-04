/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const SyncLoopHook = require("../lib/SyncLoopHook");
const HookTester = require("./HookTester.test");

describe("SyncLoopHook", () => {
	it("should throw on tapAsync", () => {
		const hook = new SyncLoopHook(["a"]);
		expect(() => hook.tapAsync("A", () => {})).toThrow(
			/tapAsync is not supported on a SyncLoopHook/
		);
	});

	it("should throw on tapPromise", () => {
		const hook = new SyncLoopHook(["a"]);
		expect(() => hook.tapPromise("A", () => {})).toThrow(
			/tapPromise is not supported on a SyncLoopHook/
		);
	});

	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new SyncLoopHook(args));

		const result = await tester.runForLoop(true);

		expect(result).toMatchSnapshot();
	}, 15000);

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
		expect(firstCalls).toBeGreaterThanOrEqual(3);
		expect(secondCalls).toBeGreaterThanOrEqual(2);
	});

	it("should call the error interceptor when a tap throws in call()", () => {
		const hook = new SyncLoopHook(["counter"]);
		const error = new Error("boom");
		let firstCalls = 0;

		const mockError = jest.fn();
		const mockDone = jest.fn();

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

		expect(() => hook.call()).toThrow(error);

		expect(firstCalls).toBe(3);
		expect(mockError).toHaveBeenCalledTimes(1);
		expect(mockError).toHaveBeenLastCalledWith(error);
		expect(mockDone).not.toHaveBeenCalled();
	});

	it("should call the result interceptor when a tap restarts the loop", () => {
		const hook = new SyncLoopHook(["arg"]);
		const mockLoop = jest.fn();
		const mockResult = jest.fn();
		const mockDone = jest.fn();
		let count = 2;
		hook.intercept({ loop: mockLoop, result: mockResult, done: mockDone });
		hook.tap("A", () => {});
		hook.tap("B", () => (count-- > 0 ? `again${count}` : undefined));

		hook.call(1);

		expect(mockLoop).toHaveBeenCalledTimes(3);
		expect(mockResult.mock.calls).toEqual([["again1"], ["again0"]]);
		expect(mockDone).toHaveBeenCalledTimes(1);
	});

	it("should not call the result interceptor when no tap returns a value", () => {
		const hook = new SyncLoopHook();
		const mockResult = jest.fn();
		hook.intercept({ result: mockResult });
		hook.tap("A", () => {});

		hook.call();

		expect(mockResult).not.toHaveBeenCalled();
	});

	it("should be callable without arguments using default args", () => {
		const hook = new SyncLoopHook();
		const mock = jest.fn();
		hook.tap("A", mock);
		hook.call();
		expect(mock).toHaveBeenCalledTimes(1);
	});
});
