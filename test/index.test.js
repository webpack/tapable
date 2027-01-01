/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const assert = require("assert");
const { describe, it } = require("node:test");
const tapable = require("../lib");

describe("index", () => {
	it("should expose the exports as the default export", () => {
		assert.strictEqual(tapable.__esModule, true);
		assert.strictEqual(tapable.default, tapable);
		assert.ok(!Object.keys(tapable).includes("default"));
		assert.doesNotThrow(() => JSON.stringify(tapable));
	});

	it("should support a default import transpiled to CommonJS", () => {
		// The interop helper emitted by TypeScript and Babel
		const interopDefault = (mod) =>
			mod && mod.__esModule ? mod : { default: mod };
		const { SyncHook } = interopDefault(tapable).default;
		const hook = new SyncHook(["name"]);
		const calls = [];
		hook.tap("Greeter", (name) => calls.push(name));
		hook.call("world");
		assert.deepStrictEqual(calls, ["world"]);
	});
});
