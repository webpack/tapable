/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const Hook = require("./Hook");
const HookCodeFactory = require("./HookCodeFactory");

/** @typedef {import("./Hook").EXPECTED_ANY} EXPECTED_ANY */
/** @typedef {import("./Hook").EXPECTED_FUNCTION} EXPECTED_FUNCTION */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */
/** @typedef {import("./Hook").UnsetAdditionalOptions} UnsetAdditionalOptions */
/** @typedef {import("./HookCodeFactory").ContentOptions} ContentOptions */
/**
 * @template T
 * @typedef {import("./Hook").AsArray<T>} AsArray
 */
/**
 * @template {EXPECTED_ANY[]} T
 * @typedef {import("./Hook").ArgumentNames<T>} ArgumentNames
 */

/**
 * Mirror of the `SyncLoopHook` class declared in `tapable.d.ts` for use as
 * the factory function's return type, so `new SyncLoopHook(...)` resolves
 * to the specific subclass type instead of the generic `Hook`.
 * @template T
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @typedef {import("../tapable").SyncLoopHook<T, AdditionalOptions>} SyncLoopHookType
 */

class SyncLoopHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onDone, rethrowIfPossible }) {
		return this.callTapsLooping({
			onError: (i, err) => onError(err),
			onDone,
			rethrowIfPossible
		});
	}
}

const factory = new SyncLoopHookCodeFactory();

const TAP_ASYNC = () => {
	throw new Error("tapAsync is not supported on a SyncLoopHook");
};

const TAP_PROMISE = () => {
	throw new Error("tapPromise is not supported on a SyncLoopHook");
};

/**
 * @this {Hook<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>}
 * @param {CompileOptions} options compile options
 * @returns {EXPECTED_FUNCTION} the compiled call function
 */
function COMPILE(options) {
	factory.setup(this, options);
	return factory.create(options);
}

/**
 * @constructor
 * @template T
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @param {ArgumentNames<AsArray<T>>=} args argument names of the hook
 * @param {string=} name name of the hook
 * @returns {SyncLoopHookType<T, AdditionalOptions>} a new SyncLoopHook instance
 */
function SyncLoopHook(
	args = /** @type {ArgumentNames<AsArray<T>>} */ (/** @type {unknown} */ ([])),
	name = undefined
) {
	const hook = new Hook(args, name);
	hook.constructor = SyncLoopHook;
	hook.tapAsync = TAP_ASYNC;
	hook.tapPromise = TAP_PROMISE;
	hook.compile = COMPILE;
	return /** @type {SyncLoopHookType<T, AdditionalOptions>} */ (
		/** @type {unknown} */ (hook)
	);
}

/** @type {EXPECTED_ANY} */
SyncLoopHook.prototype = null;

// `prototype` is null, so the default `instanceof` would throw a TypeError.
// eslint-disable-next-line n/no-unsupported-features/es-builtins
Object.defineProperty(SyncLoopHook, Symbol.hasInstance, {
	/**
	 * @this {EXPECTED_FUNCTION}
	 * @param {unknown} hook value to check
	 * @returns {boolean} true when `hook` was created by `SyncLoopHook`
	 */
	value(hook) {
		// A class extending this one inherits this method, it gets the
		// default check.
		if (this !== SyncLoopHook) {
			// eslint-disable-next-line n/no-unsupported-features/es-builtins
			return Function.prototype[Symbol.hasInstance].call(this, hook);
		}
		return hook instanceof Hook && hook.constructor === SyncLoopHook;
	}
});

module.exports = SyncLoopHook;
