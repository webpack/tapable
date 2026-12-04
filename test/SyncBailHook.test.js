/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const SyncBailHook = require("../lib/SyncBailHook");
const HookTester = require("./HookTester.test");

function pify(fn) {
	return new Promise((resolve, reject) => {
		fn((err, result) => {
			if (err) reject(err);
			else resolve(result);
		});
	});
}

describe("SyncBailHook", () => {
	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new SyncBailHook(args));

		const result = await tester.run(true);

		expect(result).toMatchSnapshot();
	}, 15000);

	it("should allow to create sync bail hooks", async () => {
		const h1 = new SyncBailHook(["a"]);
		const h2 = new SyncBailHook(["a", "b"]);

		const r = h1.call(1);
		expect(r).toBeUndefined();

		h1.tap("A", (_a) => undefined);
		h2.tap("A", (a, b) => [a, b]);

		expect(h1.call(1)).toBeUndefined();
		expect(await h1.promise(1)).toBeUndefined();
		expect(await pify((cb) => h1.callAsync(1, cb))).toBeUndefined();
		expect(h2.call(1, 2)).toEqual([1, 2]);
		expect(await h2.promise(1, 2)).toEqual([1, 2]);
		expect(await pify((cb) => h2.callAsync(1, 2, cb))).toEqual([1, 2]);

		h1.tap("B", (a) => `ok${a}`);
		h2.tap("B", (_a, _b) => "wrong");

		expect(h1.call(10)).toBe("ok10");
		expect(await h1.promise(10)).toBe("ok10");
		expect(await pify((cb) => h1.callAsync(10, cb))).toBe("ok10");
		expect(h2.call(10, 20)).toEqual([10, 20]);
		expect(await h2.promise(10, 20)).toEqual([10, 20]);
		expect(await pify((cb) => h2.callAsync(10, 20, cb))).toEqual([10, 20]);
	});

	it("should bail on non-null return", async () => {
		const h1 = new SyncBailHook(["a"]);
		const mockCall1 = jest.fn();
		const mockCall2 = jest.fn(() => "B");
		const mockCall3 = jest.fn(() => "C");
		h1.tap("A", mockCall1);
		h1.tap("B", mockCall2);
		h1.tap("C", mockCall3);
		expect(h1.call()).toBe("B");
		expect(mockCall1).toHaveBeenCalledTimes(1);
		expect(mockCall2).toHaveBeenCalledTimes(1);
		expect(mockCall3).not.toHaveBeenCalled();
	});

	it("should allow to intercept calls", () => {
		const hook = new SyncBailHook(["x"]);

		const mockCall = jest.fn();
		const mockTap = jest.fn((x) => x);

		hook.intercept({
			call: mockCall,
			tap: mockTap
		});

		hook.call(5);

		expect(mockCall).toHaveBeenLastCalledWith(5);
		expect(mockTap).not.toHaveBeenCalled();

		hook.tap("test", () => 10);

		hook.call(7);

		expect(mockCall).toHaveBeenLastCalledWith(7);
		expect(mockTap).toHaveBeenCalled();
	});

	it("should call the error interceptor when a tap throws in call()", () => {
		const hook = new SyncBailHook(["x"]);
		const error = new Error("boom");

		const mockError = jest.fn();
		const mockResult = jest.fn();

		hook.intercept({
			error: mockError,
			result: mockResult
		});

		hook.tap("test1", () => undefined);
		hook.tap("test2", () => {
			throw error;
		});
		hook.tap("test3", () => 10);

		expect(() => hook.call(5)).toThrow(error);

		expect(mockError).toHaveBeenCalledTimes(1);
		expect(mockError).toHaveBeenLastCalledWith(error);
		expect(mockResult).not.toHaveBeenCalled();
	});

	it("should throw on tapAsync", () => {
		const hook = new SyncBailHook(["x"]);
		expect(() => hook.tapAsync()).toThrow(/tapAsync/);
	});

	it("should throw on tapPromise", () => {
		const hook = new SyncBailHook(["x"]);
		expect(() => hook.tapPromise()).toThrow(/tapPromise/);
	});

	it("should not crash with many plugins", () => {
		const hook = new SyncBailHook(["x"]);
		for (let i = 0; i < 1000; i++) {
			hook.tap("Test", () => 42);
		}
		expect(hook.call()).toBe(42);
	});
});
