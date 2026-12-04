/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const { getUnsupportedReason } = require("./unsupportedTap");

/** @import { Tap, TapOptions, AsArray, Append, InnerCallback, HookInterceptor } from "./Hook.js" */

/**
 * @template T
 * @template [R=void]
 * @template [AdditionalOptions=object]
 * @typedef {import("./Hook")<T, R, AdditionalOptions>} Hook
 */

/**
 * A hook or a group of hooks, as far as the check reads it.
 * @typedef {object} HookLike
 * @property {unknown=} hooks the hooks of a group
 * @property {string=} name name of the hook
 * @property {unknown=} tapAsync the hook's `tapAsync`
 * @property {unknown=} tapPromise the hook's `tapPromise`
 */

/**
 * Looks into nested groups too, as their own check would only run once the
 * hooks before them are tapped. A group is anything with a `hooks` array, so a
 * `MultiHook` from another copy of tapable counts as one.
 * @param {HookLike[]} hooks the hooks of the group
 * @param {string | undefined} groupName name of the group
 * @param {"tapAsync" | "tapPromise"} method the tap method about to be called
 * @returns {string | undefined} why a hook cannot take the tap, if one cannot
 */
const getGroupUnsupportedReason = (hooks, groupName, method) => {
	for (let i = 0; i < hooks.length; i++) {
		const hook = hooks[i];
		const reason = Array.isArray(hook.hooks)
			? getGroupUnsupportedReason(hook.hooks, hook.name, method)
			: getUnsupportedReason(hook[method], method);
		if (reason !== undefined) {
			const { name } = hook;
			return `${reason} (hook ${i}${name ? ` "${name}"` : ""} of MultiHook${
				groupName ? ` "${groupName}"` : ""
			})`;
		}
	}
};

/**
 * @template {Hook<never, unknown>} H
 */
class MultiHook {
	/**
	 * @param {H[]} hooks the underlying hooks to multiplex tap calls across
	 * @param {string=} name name of the multi hook
	 */
	constructor(hooks, name = undefined) {
		/** @type {H[]} */
		this.hooks = hooks;
		/** @type {string | undefined} */
		this.name = name;
	}

	/**
	 * @template T, R
	 * @param {string | Tap} options tap name or full tap options
	 * @param {(...args: AsArray<T>) => R} fn the function to register
	 * @returns {void}
	 */
	tap(options, fn) {
		const { hooks } = this;
		for (let i = 0; i < hooks.length; i++) {
			hooks[i].tap(options, fn);
		}
	}

	/**
	 * @template T, R
	 * @param {string | Tap} options tap name or full tap options
	 * @param {(...args: Append<AsArray<T>, InnerCallback<Error, R>>) => void} fn the function to register
	 * @returns {void}
	 */
	tapAsync(options, fn) {
		const { hooks } = this;
		this._checkSupported("tapAsync");
		for (let i = 0; i < hooks.length; i++) {
			hooks[i].tapAsync(options, fn);
		}
	}

	/**
	 * @template T, R
	 * @param {string | Tap} options tap name or full tap options
	 * @param {(...args: AsArray<T>) => Promise<R>} fn the function to register
	 * @returns {void}
	 */
	tapPromise(options, fn) {
		const { hooks } = this;
		this._checkSupported("tapPromise");
		for (let i = 0; i < hooks.length; i++) {
			hooks[i].tapPromise(options, fn);
		}
	}

	/**
	 * Throws before any hook is tapped when one of them cannot take the tap,
	 * so a failed call leaves every hook as it was.
	 * @private
	 * @param {"tapAsync" | "tapPromise"} method the tap method about to be called
	 * @returns {void}
	 */
	_checkSupported(method) {
		const reason = getGroupUnsupportedReason(this.hooks, this.name, method);
		if (reason !== undefined) {
			throw new Error(`${reason}; no hook was tapped`);
		}
	}

	/**
	 * @returns {boolean} true if any of the underlying hooks reports usage
	 */
	isUsed() {
		const { hooks } = this;
		for (let i = 0; i < hooks.length; i++) {
			if (hooks[i].isUsed()) {
				return true;
			}
		}
		return false;
	}

	/**
	 * @param {HookInterceptor<never, unknown, unknown>} interceptor the interceptor to register
	 * @returns {void}
	 */
	intercept(interceptor) {
		const { hooks } = this;
		for (let i = 0; i < hooks.length; i++) {
			hooks[i].intercept(interceptor);
		}
	}

	/**
	 * @param {TapOptions} options the options to merge into each tap
	 * @returns {MultiHook<H>} a new MultiHook wrapping each underlying hook with the options
	 */
	withOptions(options) {
		return /** @type {MultiHook<H>} */ (
			new MultiHook(
				this.hooks.map(
					(hook) =>
						/** @type {H} */ (
							/** @type {unknown} */ (hook.withOptions(options))
						)
				),
				this.name
			)
		);
	}
}

module.exports = MultiHook;
