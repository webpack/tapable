/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const tapable = require("../lib");

describe("index", () => {
	it("should expose the exports as the default export", () => {
		expect(tapable.__esModule).toBe(true);
		expect(tapable.default).toBe(tapable);
		expect(Object.keys(tapable)).not.toContain("default");
		expect(() => JSON.stringify(tapable)).not.toThrow();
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
		expect(calls).toEqual(["world"]);
	});
});
