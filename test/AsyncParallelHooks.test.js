/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const AsyncParallelHook = require("../lib/AsyncParallelHook");
const HookTester = require("./HookTester.test");

describe("AsyncParallelHook", () => {
	it("should call the callback once when a tap interceptor throws", async () => {
		const hook = new AsyncParallelHook([]);
		const mockTap = jest.fn();
		const mockCallback = jest.fn();
		hook.intercept({
			tap: (tap) => {
				if (tap.name === "second") throw new Error("interceptor error");
			}
		});
		hook.tapAsync("first", (callback) => setTimeout(callback, 1));
		hook.tapAsync("second", mockTap);
		hook.tapAsync("third", mockTap);
		hook.callAsync(mockCallback);
		await new Promise((resolve) => {
			setTimeout(resolve, 10);
		});

		expect(mockTap).not.toHaveBeenCalled();
		expect(mockCallback).toHaveBeenCalledTimes(1);
		expect(mockCallback.mock.calls[0][0].message).toBe("interceptor error");
	});

	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new AsyncParallelHook(args));

		const result = await tester.run();

		expect(result).toMatchSnapshot();
	}, 15000);

	it("should call the callback only once when it makes a pending tap fail", () => {
		const hook = new AsyncParallelHook([]);
		/** @type {() => void} */
		let fail = () => {};
		/** @type {() => void} */
		let cancel = () => {};
		/** @type {string[]} */
		const calls = [];

		hook.tapAsync("failing", (callback) => {
			fail = () => callback(new Error("failed"));
		});
		hook.tapAsync("cancellable", (callback) => {
			cancel = () => {
				cancel = () => {};
				callback(new Error("cancelled"));
			};
		});
		hook.callAsync((err) => {
			calls.push(/** @type {Error} */ (err).message);
			cancel();
		});
		fail();

		expect(calls).toEqual(["failed"]);
	});

	it("should report only the first error when an error interceptor makes a pending tap fail", async () => {
		const hook = new AsyncParallelHook([]);
		/** @type {() => void} */
		let fail = () => {};
		/** @type {() => void} */
		let cancel = () => {};
		/** @type {string[]} */
		const errors = [];

		hook.intercept({
			error: (err) => {
				errors.push(err.message);
				cancel();
			}
		});
		hook.tapAsync("failing", (callback) => {
			fail = () => callback(new Error("failed"));
		});
		hook.tapAsync("cancellable", (callback) => {
			cancel = () => {
				cancel = () => {};
				callback(new Error("cancelled"));
			};
		});
		const promise = hook.promise();
		fail();

		await expect(promise).rejects.toThrow("failed");
		expect(errors).toEqual(["failed"]);
	});

	it("should report a synchronous throw from tapAsync once, through the callback", (done) => {
		const hook = new AsyncParallelHook([]);
		hook.tapAsync("first", (callback) =>
			setTimeout(() => callback(new Error("late error")), 1)
		);
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});
		const callback = jest.fn();

		expect(() => hook.callAsync(callback)).not.toThrow();

		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0].message).toBe("sync throw");
			done();
		}, 20);
	});
});
