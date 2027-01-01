/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it } = require("node:test");
const AsyncSeriesBailHook = require("../lib/AsyncSeriesBailHook");
const HookTester = require("./helpers/HookTester");
const snapshot = require("./helpers/snapshot");

describe("AsyncSeriesBailHook", () => {
	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new AsyncSeriesBailHook(args));

		const result = await tester.run();

		snapshot(t, result);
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

		await assert.rejects(() => hook.promise(), /interceptor error/);
	});

	it("should not crash with many plugins", async () => {
		const hook = new AsyncSeriesBailHook(["x"]);
		for (let i = 0; i < 1000; i++) {
			hook.tap("Test", () => 42);
		}
		hook.tapAsync("Test", (x, callback) => callback(null, 42));
		hook.tapPromise("Test", (_x) => Promise.resolve(42));
		assert.strictEqual(await hook.promise(), 42);
	});
});
