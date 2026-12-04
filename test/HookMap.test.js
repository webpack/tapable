/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

const HookMapTest = require("../lib/HookMap");
const SyncHook = require("../lib/SyncHook");

describe("HookMap", () => {
	it("should return undefined from get when the key is unknown", () => {
		const map = new HookMapTest(() => new SyncHook());
		expect(map.get("missing")).toBeUndefined();
	});

	it("should lazily create hooks through for(...) and cache them", () => {
		const factory = jest.fn(() => new SyncHook(["a"]));
		const map = new HookMapTest(factory, "myMap");

		expect(map.name).toBe("myMap");

		const hook1 = map.for("key1");
		const hook2 = map.for("key1");
		const hook3 = map.for("key2");

		expect(hook1).toBe(hook2);
		expect(hook1).not.toBe(hook3);
		expect(factory).toHaveBeenCalledTimes(2);
		expect(factory).toHaveBeenNthCalledWith(1, "key1");
		expect(factory).toHaveBeenNthCalledWith(2, "key2");

		expect(map.get("key1")).toBe(hook1);
	});

	it("should apply interceptor factories when creating hooks", () => {
		const map = new HookMapTest(() => new SyncHook());
		const wrapped = new SyncHook();

		map.intercept({
			factory: (key, hook) => {
				expect(key).toBe("foo");
				expect(hook).toBeDefined();
				return wrapped;
			}
		});

		expect(map.for("foo")).toBe(wrapped);
	});

	it("should default the interceptor factory to pass-through", () => {
		const map = new HookMapTest(() => new SyncHook());
		map.intercept({});
		const hook = map.for("bar");
		expect(hook).toBeDefined();
		expect(map.get("bar")).toBe(hook);
	});

	it("should keep the hook cached by a nested for(...) from an interceptor", () => {
		const map = new HookMapTest(() => new SyncHook(["a"]));
		const mock = jest.fn();
		const installed = new Set();

		map.intercept({
			factory: (key, hook) => {
				if (!installed.has(key)) {
					installed.add(key);
					map.for(key).tap("lazy", mock);
				}
				return hook;
			}
		});

		const hook = map.for("k");
		expect(map.get("k")).toBe(hook);
		expect(map.for("k")).toBe(hook);

		hook.call(1);
		expect(mock).toHaveBeenCalledTimes(1);
		expect(mock).toHaveBeenCalledWith(1);
	});

	it("should keep the hook cached by a nested for(...) from the factory", () => {
		const mock = jest.fn();
		let nested = false;
		const map = new HookMapTest((key) => {
			if (!nested) {
				nested = true;
				map.for(key).tap("lazy", mock);
			}
			return new SyncHook(["a"]);
		});

		const hook = map.for("k");
		expect(map.get("k")).toBe(hook);

		hook.call(1);
		expect(mock).toHaveBeenCalledTimes(1);
		expect(mock).toHaveBeenCalledWith(1);
	});

	it("should treat an undefined interceptor factory as pass-through", () => {
		const created = new SyncHook();
		const map = new HookMapTest(() => created);
		const factory = jest.fn((key, hook) => hook);

		map.intercept({ factory: undefined });
		map.intercept({ factory });

		expect(map.for("bar")).toBe(created);
		expect(map.get("bar")).toBe(created);
		expect(factory).toHaveBeenCalledWith("bar", created);
	});

	it("should forward deprecated tap helpers to the underlying hook", () => {
		const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
		const map = new HookMapTest(() => new SyncHook(["a"]));

		const syncMock = jest.fn();
		map.tap("k", "plugin-sync", syncMock);
		map.for("k").call(1);
		expect(syncMock).toHaveBeenCalledWith(1);

		const asyncMap = new HookMapTest(
			() => new (require("../lib/AsyncSeriesHook"))(["a"])
		);
		const asyncMock = jest.fn((_a, cb) => cb());
		asyncMap.tapAsync("k", "plugin-async", asyncMock);

		return new Promise((resolve) => {
			asyncMap.for("k").callAsync(2, () => {
				expect(asyncMock).toHaveBeenCalled();

				const promiseMap = new HookMapTest(
					() => new (require("../lib/AsyncSeriesHook"))(["a"])
				);
				const promiseMock = jest.fn(() => Promise.resolve());
				promiseMap.tapPromise("k", "plugin-promise", promiseMock);

				promiseMap
					.for("k")
					.promise(3)
					.then(() => {
						expect(promiseMock).toHaveBeenCalledWith(3);
						warn.mockRestore();
						resolve();
					});
			});
		});
	});
});
