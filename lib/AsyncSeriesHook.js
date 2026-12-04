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
 * @template {EXPECTED_ANY[]} T
 * @typedef {import("./Hook").ArgumentNames<T>} ArgumentNames
 */
/**
 * @template T
 * @typedef {import("./Hook").AsArray<T>} AsArray
 */

/**
 * Mirror of the `AsyncSeriesHook` class declared in `tapable.d.ts` for use
 * as the factory function's return type, so `new AsyncSeriesHook(...)`
 * resolves to the specific subclass type instead of the generic `Hook`.
 * @template T
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @typedef {import("../tapable").AsyncSeriesHook<T, AdditionalOptions>} AsyncSeriesHookType
 */

class AsyncSeriesHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onDone }) {
		return this.callTapsSeries({
			onError: (i, err, next, doneBreak) => onError(err) + doneBreak(true),
			onDone
		});
	}
}

const factory = new AsyncSeriesHookCodeFactory();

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
 * @returns {AsyncSeriesHookType<T, AdditionalOptions>} a new AsyncSeriesHook instance
 */
function AsyncSeriesHook(
	args = /** @type {ArgumentNames<AsArray<T>>} */ (/** @type {unknown} */ ([])),
	name = undefined
) {
	const hook = new Hook(args, name);
	hook.constructor = AsyncSeriesHook;
	hook.compile = COMPILE;
	// @ts-expect-error for performance reasons
	hook._call = undefined;
	hook.call = undefined;
	return /** @type {AsyncSeriesHookType<T, AdditionalOptions>} */ (
		/** @type {unknown} */ (hook)
	);
}

/** @type {EXPECTED_ANY} */
AsyncSeriesHook.prototype = null;

// `prototype` is null, so the default `instanceof` would throw a TypeError.
// eslint-disable-next-line n/no-unsupported-features/es-builtins
Object.defineProperty(AsyncSeriesHook, Symbol.hasInstance, {
	/**
	 * @this {EXPECTED_FUNCTION}
	 * @param {unknown} hook value to check
	 * @returns {boolean} true when `hook` was created by `AsyncSeriesHook`
	 */
	value(hook) {
		// A class extending this one inherits this method, it gets the
		// default check.
		if (this !== AsyncSeriesHook) {
			// eslint-disable-next-line n/no-unsupported-features/es-builtins
			return Function.prototype[Symbol.hasInstance].call(this, hook);
		}
		return hook instanceof Hook && hook.constructor === AsyncSeriesHook;
	}
});

module.exports = AsyncSeriesHook;
