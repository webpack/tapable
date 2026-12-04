/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const AsyncSeriesBailHook = require("../lib/AsyncSeriesBailHook");
const HookTester = require("./HookTester.test");

describe("AsyncSeriesBailHook", () => {
	it("should have to correct behavior", async () => {
		const tester = new HookTester((args) => new AsyncSeriesBailHook(args));

		const result = await tester.run();

		expect(result).toMatchSnapshot();
	});

	it("should reject when a result interceptor throws after an async tap", async () => {
		const hook = new AsyncSeriesBailHook([]);
		hook.intercept({
			result: () => {
				throw new Error("interceptor error");
			}
		});
		hook.tapAsync("Test", (callback) =>
			setTimeout(() => callback(null, 42), 1)
		);

		await expect(hook.promise()).rejects.toThrow("interceptor error");
	});

	it("should not crash with many plugins", () => {
		const hook = new AsyncSeriesBailHook(["x"]);
		for (let i = 0; i < 1000; i++) {
			hook.tap("Test", () => 42);
		}
		hook.tapAsync("Test", (x, callback) => callback(null, 42));
		hook.tapPromise("Test", (_x) => Promise.resolve(42));
		return expect(hook.promise()).resolves.toBe(42);
	});
});
