/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const assert = require("assert");
const { describe, it, mock } = require("node:test");
const AsyncSeriesHook = require("../lib/AsyncSeriesHook");
const HookMapTest = require("../lib/HookMap");
const SyncHook = require("../lib/SyncHook");
const { getCalls, getLastCall } = require("./helpers/mocks");

describe("HookMap", () => {
	it("should return undefined from get when the key is unknown", () => {
		const map = new HookMapTest(() => new SyncHook());
		assert.strictEqual(map.get("missing"), undefined);
	});

	it("should lazily create hooks through for(...) and cache them", () => {
		const factory = mock.fn(() => new SyncHook(["a"]));
		const map = new HookMapTest(factory, "myMap");

		assert.strictEqual(map.name, "myMap");

		const hook1 = map.for("key1");
		const hook2 = map.for("key1");
		const hook3 = map.for("key2");

		assert.strictEqual(hook1, hook2);
		assert.notStrictEqual(hook1, hook3);
		assert.strictEqual(factory.mock.callCount(), 2);
		assert.deepStrictEqual(getCalls(factory)[0], ["key1"]);
		assert.deepStrictEqual(getCalls(factory)[1], ["key2"]);

		assert.strictEqual(map.get("key1"), hook1);
	});

	it("should apply interceptor factories when creating hooks", () => {
		const map = new HookMapTest(() => new SyncHook());
		const wrapped = new SyncHook();

		map.intercept({
			factory: (key, hook) => {
				assert.strictEqual(key, "foo");
				assert.notStrictEqual(hook, undefined);
				return wrapped;
			}
		});

		assert.strictEqual(map.for("foo"), wrapped);
	});

	it("should default the interceptor factory to pass-through", () => {
		const map = new HookMapTest(() => new SyncHook());
		map.intercept({});
		const hook = map.for("bar");
		assert.notStrictEqual(hook, undefined);
		assert.strictEqual(map.get("bar"), hook);
	});

	it("should keep the hook cached by a nested for(...) from an interceptor", () => {
		const map = new HookMapTest(() => new SyncHook(["a"]));
		const mockFn = mock.fn();
		const installed = new Set();

		map.intercept({
			factory: (key, hook) => {
				if (!installed.has(key)) {
					installed.add(key);
					map.for(key).tap("lazy", mockFn);
				}
				return hook;
			}
		});

		const hook = map.for("k");
		assert.strictEqual(map.get("k"), hook);
		assert.strictEqual(map.for("k"), hook);

		hook.call(1);
		assert.strictEqual(mockFn.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(mockFn), [1]);
	});

	it("should keep the hook cached by a nested for(...) from the factory", () => {
		const mockFn = mock.fn();
		let nested = false;
		const map = new HookMapTest((key) => {
			if (!nested) {
				nested = true;
				map.for(key).tap("lazy", mockFn);
			}
			return new SyncHook(["a"]);
		});

		const hook = map.for("k");
		assert.strictEqual(map.get("k"), hook);

		hook.call(1);
		assert.strictEqual(mockFn.mock.callCount(), 1);
		assert.deepStrictEqual(getLastCall(mockFn), [1]);
	});

	it("should treat an undefined interceptor factory as pass-through", () => {
		const created = new SyncHook();
		const map = new HookMapTest(() => created);
		const factory = mock.fn((key, hook) => hook);

		map.intercept({ factory: undefined });
		map.intercept({ factory });

		assert.strictEqual(map.for("bar"), created);
		assert.strictEqual(map.get("bar"), created);
		assert.deepStrictEqual(getLastCall(factory), ["bar", created]);
	});

	it("should forward deprecated tap helpers to the underlying hook", async () => {
		const warn = mock.method(console, "warn", () => {});
		const map = new HookMapTest(() => new SyncHook(["a"]));

		const syncMock = mock.fn();
		map.tap("k", "plugin-sync", syncMock);
		map.for("k").call(1);
		assert.deepStrictEqual(getLastCall(syncMock), [1]);

		const asyncMap = new HookMapTest(() => new AsyncSeriesHook(["a"]));
		const asyncMock = mock.fn((_a, cb) => cb());
		asyncMap.tapAsync("k", "plugin-async", asyncMock);
		await new Promise((resolve) => {
			asyncMap.for("k").callAsync(2, resolve);
		});
		assert.strictEqual(asyncMock.mock.callCount(), 1);
		assert.strictEqual(getLastCall(asyncMock)[0], 2);

		const promiseMap = new HookMapTest(() => new AsyncSeriesHook(["a"]));
		const promiseMock = mock.fn(() => Promise.resolve());
		promiseMap.tapPromise("k", "plugin-promise", promiseMock);
		await promiseMap.for("k").promise(3);
		assert.deepStrictEqual(getLastCall(promiseMock), [3]);

		warn.mock.restore();
	});
});
