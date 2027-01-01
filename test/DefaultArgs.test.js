/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const AsyncParallelBailHook = require("../lib/AsyncParallelBailHook");
const AsyncParallelHook = require("../lib/AsyncParallelHook");
const AsyncSeriesBailHook = require("../lib/AsyncSeriesBailHook");
const AsyncSeriesHook = require("../lib/AsyncSeriesHook");
const AsyncSeriesLoopHook = require("../lib/AsyncSeriesLoopHook");
const AsyncSeriesWaterfallHook = require("../lib/AsyncSeriesWaterfallHook");
const SyncBailHook = require("../lib/SyncBailHook");
const SyncHook = require("../lib/SyncHook");
const SyncLoopHook = require("../lib/SyncLoopHook");
const SyncWaterfallHook = require("../lib/SyncWaterfallHook");

describe("Hooks without explicit args", () => {
	it("should construct SyncHook without args", () => {
		const hook = new SyncHook();
		const mockFn = mock.fn();
		hook.tap("A", mockFn);
		hook.call();
		assert.strictEqual(mockFn.mock.callCount(), 1);
	});

	it("should construct SyncBailHook without args", () => {
		const hook = new SyncBailHook();
		hook.tap("A", () => "bailed");
		assert.strictEqual(hook.call(), "bailed");
	});

	it("should construct SyncLoopHook without args", () => {
		const hook = new SyncLoopHook();
		let count = 0;
		hook.tap("A", () => {
			if (count++ < 2) return true;
		});
		hook.call();
		assert.ok(count >= 3);
	});

	it("should throw if SyncWaterfallHook is constructed without args", () => {
		assert.throws(
			() => new SyncWaterfallHook(),
			/Waterfall hooks must have at least one argument/
		);
		assert.throws(
			() => new SyncWaterfallHook([]),
			/Waterfall hooks must have at least one argument/
		);
	});

	it("should throw if AsyncSeriesWaterfallHook is constructed without args", () => {
		assert.throws(
			() => new AsyncSeriesWaterfallHook(),
			/Waterfall hooks must have at least one argument/
		);
		assert.throws(
			() => new AsyncSeriesWaterfallHook([]),
			/Waterfall hooks must have at least one argument/
		);
	});

	it("should construct AsyncParallelHook without args", async () => {
		const hook = new AsyncParallelHook();
		const mockFn = mock.fn((cb) => cb());
		hook.tapAsync("A", mockFn);
		await new Promise((resolve) => {
			hook.callAsync(() => resolve());
		});
		assert.strictEqual(mockFn.mock.callCount(), 1);
	});

	it("should construct AsyncParallelBailHook without args", async () => {
		const hook = new AsyncParallelBailHook();
		const mockFn = mock.fn((cb) => cb());
		hook.tapAsync("A", mockFn);
		await new Promise((resolve) => {
			hook.callAsync(() => resolve());
		});
		assert.strictEqual(mockFn.mock.callCount(), 1);
	});

	it("should construct AsyncSeriesHook without args", async () => {
		const hook = new AsyncSeriesHook();
		const mockFn = mock.fn((cb) => cb());
		hook.tapAsync("A", mockFn);
		await new Promise((resolve) => {
			hook.callAsync(() => resolve());
		});
		assert.strictEqual(mockFn.mock.callCount(), 1);
	});

	it("should construct AsyncSeriesBailHook without args", async () => {
		const hook = new AsyncSeriesBailHook();
		const mockFn = mock.fn((cb) => cb());
		hook.tapAsync("A", mockFn);
		await new Promise((resolve) => {
			hook.callAsync(() => resolve());
		});
		assert.strictEqual(mockFn.mock.callCount(), 1);
	});

	it("should construct AsyncSeriesLoopHook without args", () => {
		const hook = new AsyncSeriesLoopHook();
		let calls = 0;
		hook.tapAsync("A", (cb) => {
			calls++;
			cb();
		});
		return new Promise((resolve) => {
			hook.callAsync(() => resolve());
		}).then(() => {
			assert.ok(calls >= 1);
		});
	});
});
