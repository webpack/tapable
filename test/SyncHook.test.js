/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const SyncHookTest = require("../lib/SyncHook");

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

		const mock0 = jest.fn();
		h0.tap("A", mock0);

		h0.call();

		expect(mock0).toHaveBeenLastCalledWith();

		const mock1 = jest.fn();
		h0.tap("B", mock1);

		h0.call();

		expect(mock1).toHaveBeenLastCalledWith();

		const mock2 = jest.fn();
		const mock3 = jest.fn();
		const mock4 = jest.fn();
		const mock5 = jest.fn();

		h1.tap("C", mock2);
		h2.tap("D", mock3);
		h3.tap("E", mock4);
		h3.tap("F", mock5);

		h1.call("1");
		h2.call("1", 2);
		h3.call("1", 2, 3);

		expect(mock2).toHaveBeenLastCalledWith("1");
		expect(mock3).toHaveBeenLastCalledWith("1", 2);
		expect(mock4).toHaveBeenLastCalledWith("1", 2, 3);
		expect(mock5).toHaveBeenLastCalledWith("1", 2, 3);

		await new Promise((resolve) => {
			h1.callAsync("a", resolve);
		});
		await h2.promise("a", "b");
		await new Promise((resolve) => {
			h3.callAsync("a", "b", "c", resolve);
		});

		expect(mock2).toHaveBeenLastCalledWith("a");
		expect(mock3).toHaveBeenLastCalledWith("a", "b");
		expect(mock4).toHaveBeenLastCalledWith("a", "b", "c");
		expect(mock5).toHaveBeenLastCalledWith("a", "b", "c");

		await h3.promise("x", "y");

		expect(mock4).toHaveBeenLastCalledWith("x", "y", undefined);
		expect(mock5).toHaveBeenLastCalledWith("x", "y", undefined);
	});

	it("should sync execute hooks", () => {
		const h1 = new SyncHookTest(["a"]);
		const mockCall1 = jest.fn();
		const mockCall2 = jest.fn(() => "B");
		const mockCall3 = jest.fn(() => "C");
		h1.tap("A", mockCall1);
		h1.tap("B", mockCall2);
		h1.tap("C", mockCall3);
		expect(h1.call()).toBeUndefined();
		expect(mockCall1).toHaveBeenCalledTimes(1);
		expect(mockCall2).toHaveBeenCalledTimes(1);
		expect(mockCall3).toHaveBeenCalledTimes(1);
	});

	it("should allow to intercept calls", () => {
		const hook = new SyncHookTest(["arg1", "arg2"]);

		const mockCall = jest.fn();
		const mock0 = jest.fn();
		const mockRegister = jest.fn((_x) => ({
			name: "huh",
			type: "sync",
			fn: mock0
		}));

		const mock1 = jest.fn();
		hook.tap("Test1", mock1);

		hook.intercept({
			call: mockCall,
			register: mockRegister
		});

		const mock2 = jest.fn();
		hook.tap("Test2", mock2);

		hook.call(1, 2);

		expect(mockCall).toHaveBeenLastCalledWith(1, 2);
		expect(mockRegister).toHaveBeenLastCalledWith({
			type: "sync",
			name: "Test2",
			fn: mock2
		});
		expect(mock1).not.toHaveBeenLastCalledWith(1, 2);
		expect(mock2).not.toHaveBeenLastCalledWith(1, 2);
		expect(mock0).toHaveBeenLastCalledWith(1, 2);
	});

	it("should call the error interceptor when a tap throws in call()", () => {
		const hook = new SyncHookTest(["arg1"]);
		const error = new Error("boom");

		const mockError = jest.fn();
		const mockDone = jest.fn();
		const mock2 = jest.fn();

		hook.intercept({
			error: mockError,
			done: mockDone
		});

		hook.tap("Test1", () => {
			throw error;
		});
		hook.tap("Test2", mock2);

		expect(() => hook.call(1)).toThrow(error);

		expect(mockError).toHaveBeenCalledTimes(1);
		expect(mockError).toHaveBeenLastCalledWith(error);
		expect(mockDone).not.toHaveBeenCalled();
		expect(mock2).not.toHaveBeenCalled();
	});

	it("should report an error thrown by an interceptor", async () => {
		const hook = new SyncHookTest([]);
		const mockTap = jest.fn();
		const mockCallback = jest.fn();
		hook.intercept({
			call: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tap("Test", mockTap);

		expect(() => hook.call()).toThrow("interceptor error");
		hook.callAsync(mockCallback);
		expect(mockCallback).toHaveBeenCalledTimes(1);
		expect(mockCallback.mock.calls[0][0].message).toBe("interceptor error");
		await expect(hook.promise()).rejects.toThrow("interceptor error");
		expect(mockTap).not.toHaveBeenCalled();
	});

	it("should throw error on tapAsync", () => {
		const hook = new SyncHookTest(["arg1", "arg2"]);
		expect(() => hook.tapAsync()).toThrow(/tapAsync/);
	});

	it("should throw error on tapPromise", () => {
		const hook = new SyncHookTest(["arg1", "arg2"]);
		expect(() => hook.tapPromise()).toThrow(/tapPromise/);
	});

	it("should report an error in callAsync when a tap throws a falsy value", () => {
		for (const value of [null, undefined, 0, false, ""]) {
			const hook = new SyncHookTest();
			const mock = jest.fn();
			const error = jest.fn();
			const callback = jest.fn();
			hook.intercept({ error });
			hook.tap("A", () => {
				throw value;
			});
			hook.tap("B", mock);

			hook.callAsync(callback);

			expect(mock).not.toHaveBeenCalled();
			expect(callback).toHaveBeenCalledTimes(1);
			const [[err]] = callback.mock.calls;
			expect(err).toBeInstanceOf(Error);
			expect(err.message).toBe(`Tap function (tap) throws "${value}" value`);
			expect(error).toHaveBeenCalledWith(err);
		}
	});
});
