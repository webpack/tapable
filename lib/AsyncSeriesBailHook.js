/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const Hook = require("./Hook");
const HookCodeFactory = require("./HookCodeFactory");

/** @import { EXPECTED_ANY, EXPECTED_FUNCTION, UnsetAdditionalOptions, ArgumentNames, AsArray } from "./Hook.js" */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

// Mirror of the `AsyncSeriesBailHook` class declared in `tapable.d.ts` for
// use as the factory function's return type, so `new AsyncSeriesBailHook(...)`
// resolves to the specific subclass type instead of the generic `Hook`.
/** @import { AsyncSeriesBailHook as AsyncSeriesBailHookType } from "../tapable.js" */

class AsyncSeriesBailHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onResult, resultReturns, onDone }) {
		return this.callTapsSeries({
			onError: (i, err, next, doneBreak) => onError(err) + doneBreak(true),
			onResult: (i, result, next) =>
				`if(${result} !== undefined) {\n${onResult(
					result
				)}\n} else {\n${next()}}\n`,
			resultReturns,
			onDone
		});
	}
}

const factory = new AsyncSeriesBailHookCodeFactory();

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
 * @template R
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @param {ArgumentNames<AsArray<T>>=} args argument names of the hook
 * @param {string=} name name of the hook
 * @returns {AsyncSeriesBailHookType<T, R, AdditionalOptions>} a new AsyncSeriesBailHook instance
 */
function AsyncSeriesBailHook(
	args = /** @type {ArgumentNames<AsArray<T>>} */ (/** @type {unknown} */ ([])),
	name = undefined
) {
	const hook = new Hook(args, name);
	hook.constructor = AsyncSeriesBailHook;
	hook.compile = COMPILE;
	// @ts-expect-error for performance reasons
	hook._call = undefined;
	hook.call = undefined;
	return /** @type {AsyncSeriesBailHookType<T, R, AdditionalOptions>} */ (
		/** @type {unknown} */ (hook)
	);
}

/** @type {EXPECTED_ANY} */
AsyncSeriesBailHook.prototype = null;

// `prototype` is null, so the default `instanceof` would throw a TypeError.
// eslint-disable-next-line n/no-unsupported-features/es-builtins
Object.defineProperty(AsyncSeriesBailHook, Symbol.hasInstance, {
	/**
	 * @this {EXPECTED_FUNCTION}
	 * @param {unknown} hook value to check
	 * @returns {boolean} true when `hook` was created by `AsyncSeriesBailHook`
	 */
	value(hook) {
		// A class extending this one inherits this method, it gets the
		// default check.
		if (this !== AsyncSeriesBailHook) {
			// eslint-disable-next-line n/no-unsupported-features/es-builtins
			return Function.prototype[Symbol.hasInstance].call(this, hook);
		}
		return hook instanceof Hook && hook.constructor === AsyncSeriesBailHook;
	}
});

module.exports = AsyncSeriesBailHook;
