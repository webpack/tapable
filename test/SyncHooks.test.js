/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const { describe, it } = require("node:test");
const SyncHook = require("../lib/SyncHook");
const HookTester = require("./helpers/HookTester");
const snapshot = require("./helpers/snapshot");

describe("SyncHook", () => {
	it("should have to correct behavior", async (t) => {
		const tester = new HookTester((args) => new SyncHook(args));

		const result = await tester.run(true);

		snapshot(t, result);
	});
});
