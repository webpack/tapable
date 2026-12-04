/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const Hook = require("./Hook");
const HookCodeFactory = require("./HookCodeFactory");
const SyncBailHook = require("./SyncBailHook");
const SyncLoopHook = require("./SyncLoopHook");
const SyncWaterfallHook = require("./SyncWaterfallHook");
const { unsupportedTap } = require("./unsupportedTap");

/** @import { EXPECTED_ANY, EXPECTED_FUNCTION, UnsetAdditionalOptions, AsArray, ArgumentNames } from "./Hook.js" */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

// Mirror of the `SyncHook` class declared in `tapable.d.ts` for use as the
// factory function's return type, so `new SyncHook(...)` resolves to the
// specific subclass type instead of the generic `Hook`.
/** @import { SyncHook as SyncHookType } from "../tapable.js" */

class SyncHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onDone, rethrowIfPossible }) {
		return this.callTapsSeries({
			onError: (i, err) => onError(err),
			onDone,
			rethrowIfPossible
		});
	}
}

const factory = new SyncHookCodeFactory();

const TAP_ASYNC = unsupportedTap("tapAsync is not supported on a SyncHook");

const TAP_PROMISE = unsupportedTap("tapPromise is not supported on a SyncHook");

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
 * @template [R=void]
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @param {ArgumentNames<AsArray<T>>=} args argument names of the hook
 * @param {string=} name name of the hook
 * @returns {SyncHookType<T, R, AdditionalOptions>} a new SyncHook instance
 */
function SyncHook(
	args = /** @type {ArgumentNames<AsArray<T>>} */ (/** @type {unknown} */ ([])),
	name = undefined
) {
	const hook = new Hook(args, name);
	hook.constructor = SyncHook;
	hook.tapAsync = TAP_ASYNC;
	hook.tapPromise = TAP_PROMISE;
	hook.compile = COMPILE;
	return /** @type {SyncHookType<T, R, AdditionalOptions>} */ (
		/** @type {unknown} */ (hook)
	);
}

/** @type {EXPECTED_ANY} */
SyncHook.prototype = null;

// `prototype` is null, so the default `instanceof` would throw a TypeError.
// `tapable.d.ts` declares the other sync hooks as subclasses of `SyncHook`.
// eslint-disable-next-line n/no-unsupported-features/es-builtins
Object.defineProperty(SyncHook, Symbol.hasInstance, {
	/**
	 * @this {EXPECTED_FUNCTION}
	 * @param {unknown} hook value to check
	 * @returns {boolean} true when `hook` was created by `SyncHook`
	 */
	value(hook) {
		// A class extending this one inherits this method, it gets the
		// default check.
		if (this !== SyncHook) {
			// eslint-disable-next-line n/no-unsupported-features/es-builtins
			return Function.prototype[Symbol.hasInstance].call(this, hook);
		}
		return (
			hook instanceof Hook &&
			(hook.constructor === SyncHook ||
				hook.constructor === SyncBailHook ||
				hook.constructor === SyncLoopHook ||
				hook.constructor === SyncWaterfallHook)
		);
	}
});

module.exports = SyncHook;
