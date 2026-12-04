/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const AsyncParallelBailHook = require("../lib/AsyncParallelBailHook");
const HookTester = require("./HookTester.test");

describe("AsyncParallelBailHook", () => {
	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new AsyncParallelBailHook(args));

		const result = await tester.run();

		expect(result).toMatchSnapshot();
	}, 15000);

	it("should reject when a sync tap throws a falsy value", async () => {
		for (const value of [null, undefined, 0, false, ""]) {
			const hook = new AsyncParallelBailHook();
			const mock = jest.fn();
			hook.tap("A", () => {
				throw value;
			});
			hook.tap("B", mock);

			await expect(hook.promise()).rejects.toThrow(
				`Tap function (tap) throws "${value}" value`
			);
			expect(mock).not.toHaveBeenCalled();
		}
	});

	it("should check each non-bailing result only once", () => {
		const hook = new AsyncParallelBailHook();
		for (let i = 0; i < 100; i++) hook.tap(`Plugin${i}`, () => undefined);
		const callback = jest.fn();
		// the first call compiles the hook
		hook.callAsync(callback);

		// A non-bailing slot is `{ result: undefined }`, so checking it reads the
		// missing `error` property, which makes the checks countable from here
		let checks = 0;
		// eslint-disable-next-line no-extend-native
		Object.defineProperty(Object.prototype, "error", {
			configurable: true,
			get() {
				if (Object.prototype.hasOwnProperty.call(this, "result")) checks++;
				return undefined;
			}
		});
		try {
			hook.callAsync(callback);
		} finally {
			delete Object.prototype.error;
		}

		expect(checks).toBe(100);
		expect(callback).toHaveBeenCalledTimes(2);
		expect(callback).toHaveBeenLastCalledWith(null);
	});

	it("should bail with the first result when taps finish out of order", () => {
		const hook = new AsyncParallelBailHook();
		/** @type {((err?: Error | null, result?: string) => void)[]} */
		const callbacks = [];
		for (let i = 0; i < 5; i++) {
			hook.tapAsync(`Plugin${i}`, (callback) => callbacks.push(callback));
		}
		const callback = jest.fn();
		hook.callAsync(callback);

		callbacks[1]();
		callbacks[4](null, "4");
		callbacks[3](new Error("3"));
		callbacks[0]();
		expect(callback).not.toHaveBeenCalled();
		callbacks[2](null, "2");

		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(null, "2");
	});

	it("should not change the outcome when a tap calls back twice", () => {
		const hook = new AsyncParallelBailHook();
		/** @type {((err?: Error | null, result?: string) => void)[]} */
		const callbacks = [];
		for (let i = 0; i < 3; i++) {
			hook.tapAsync(`Plugin${i}`, (callback) => callbacks.push(callback));
		}
		const callback = jest.fn();
		hook.callAsync(callback);

		callbacks[0]();
		callbacks[1]();
		// unsupported, but the slot is checked again as it always was
		callbacks[0](null, "0");

		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(null, "0");
	});

	it("should complete once when a tapAsync throws synchronously while an earlier tap is pending", (done) => {
		const hook = new AsyncParallelBailHook([]);
		hook.tapAsync("first", (callback) =>
			setTimeout(() => callback(null, "first result"), 1)
		);
		hook.tapAsync("second", () => {
			throw new Error("sync throw");
		});
		const callback = jest.fn();

		expect(() => hook.callAsync(callback)).not.toThrow();

		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(null, "first result");
			done();
		}, 20);
	});
});
