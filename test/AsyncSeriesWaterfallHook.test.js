/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const assert = require("assert");
const { describe, it } = require("node:test");
const AsyncSeriesWaterfallHook = require("../lib/AsyncSeriesWaterfallHook");
const HookTester = require("./helpers/HookTester");
const snapshot = require("./helpers/snapshot");

describe("AsyncSeriesWaterfallHook", () => {
	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new AsyncSeriesWaterfallHook(args));

		const result = await tester.run();

		snapshot(t, result);
	});

	it("should work with undefined", async () => {
		const hook = new AsyncSeriesWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => undefined);
		assert.strictEqual(await hook.promise(), 42);
	});

	it("should work with void", async () => {
		const hook = new AsyncSeriesWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => {});
		assert.strictEqual(await hook.promise(), 42);
	});

	it("should work with undefined and number again", async () => {
		const hook = new AsyncSeriesWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => {});
		hook.tap("number-again", () => 43);
		assert.strictEqual(await hook.promise(), 43);
	});

	it("should work with null", async () => {
		const hook = new AsyncSeriesWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("undefined", () => null);
		assert.strictEqual(await hook.promise(), null);
	});

	it("should work with different types", async () => {
		const hook = new AsyncSeriesWaterfallHook(["x"]);
		hook.tap("number", () => 42);
		hook.tap("string", () => "string");
		assert.strictEqual(await hook.promise(), "string");
	});
});
