/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const utilBrowserTest = require("../lib/util-browser");
const { getLastCall } = require("./helpers/mocks");

describe("util-browser", () => {
	it("should warn only once and forward arguments", () => {
		const warn = mock.method(console, "warn", () => {});
		const inner = mock.fn((...args) => args.reduce((a, b) => a + b, 0));
		const wrapped = utilBrowserTest.deprecate(inner, "do not use");

		assert.strictEqual(wrapped(1, 2, 3), 6);
		assert.strictEqual(wrapped(4, 5), 9);

		assert.strictEqual(inner.mock.callCount(), 2);
		assert.strictEqual(warn.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(warn), [
			"DeprecationWarning: do not use"
		]);

		warn.mock.restore();
	});

	it("should preserve `this` when invoked as a method", () => {
		const warn = mock.method(console, "warn", () => {});
		const obj = {
			value: 42,
			run: utilBrowserTest.deprecate(function run() {
				return this.value;
			}, "method deprecated")
		};
		assert.strictEqual(obj.run(), 42);
		warn.mock.restore();
	});
});
