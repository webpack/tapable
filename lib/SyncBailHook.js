/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const Hook = require("./Hook");
const HookCodeFactory = require("./HookCodeFactory");
const { unsupportedTap } = require("./unsupportedTap");

/** @import { EXPECTED_ANY, EXPECTED_FUNCTION, UnsetAdditionalOptions, AsArray, ArgumentNames } from "./Hook.js" */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

// Mirror of the `SyncBailHook` class declared in `tapable.d.ts` for use as
// the factory function's return type, so `new SyncBailHook(...)` resolves to
// the specific subclass type instead of the generic `Hook`.
/** @import { SyncBailHook as SyncBailHookType } from "../tapable.js" */

class SyncBailHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onResult, resultReturns, onDone, rethrowIfPossible }) {
		return this.callTapsSeries({
			onError: (i, err) => onError(err),
			onResult: (i, result, next) =>
				`if(${result} !== undefined) {\n${onResult(
					result
				)};\n} else {\n${next()}}\n`,
			resultReturns,
			onDone,
			rethrowIfPossible
		});
	}
}

const factory = new SyncBailHookCodeFactory();

const TAP_ASYNC = unsupportedTap("tapAsync is not supported on a SyncBailHook");

const TAP_PROMISE = unsupportedTap(
	"tapPromise is not supported on a SyncBailHook"
);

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
 * @returns {SyncBailHookType<T, R, AdditionalOptions>} a new SyncBailHook instance
 */
function SyncBailHook(
	args = /** @type {ArgumentNames<AsArray<T>>} */ (/** @type {unknown} */ ([])),
	name = undefined
) {
	const hook = new Hook(args, name);
	hook.constructor = SyncBailHook;
	hook.tapAsync = TAP_ASYNC;
	hook.tapPromise = TAP_PROMISE;
	hook.compile = COMPILE;
	return /** @type {SyncBailHookType<T, R, AdditionalOptions>} */ (
		/** @type {unknown} */ (hook)
	);
}

/** @type {EXPECTED_ANY} */
SyncBailHook.prototype = null;

// `prototype` is null, so the default `instanceof` would throw a TypeError.
// eslint-disable-next-line n/no-unsupported-features/es-builtins
Object.defineProperty(SyncBailHook, Symbol.hasInstance, {
	/**
	 * @this {EXPECTED_FUNCTION}
	 * @param {unknown} hook value to check
	 * @returns {boolean} true when `hook` was created by `SyncBailHook`
	 */
	value(hook) {
		// A class extending this one inherits this method, it gets the
		// default check.
		if (this !== SyncBailHook) {
			// eslint-disable-next-line n/no-unsupported-features/es-builtins
			return Function.prototype[Symbol.hasInstance].call(this, hook);
		}
		return hook instanceof Hook && hook.constructor === SyncBailHook;
	}
});

module.exports = SyncBailHook;
