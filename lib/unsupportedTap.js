/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

/** @import { EXPECTED_FUNCTION } from "./Hook.js" */

/**
 * The tap methods a hook cannot take, mapped to the message they throw. Lets
 * `MultiHook` check every hook before it registers on any, and lets
 * `withOptions` hand such a method on unchanged.
 * @type {WeakMap<EXPECTED_FUNCTION, string>}
 */
const UNSUPPORTED = new WeakMap();

/**
 * @param {string} message the error message
 * @returns {() => never} a tap method that always throws
 */
const unsupportedTap = (message) => {
	const fn = () => {
		throw new Error(message);
	};
	UNSUPPORTED.set(fn, message);
	return fn;
};

/**
 * @param {unknown} fn a hook's tap method
 * @param {string} method the method's name
 * @returns {string | undefined} why the method cannot take a tap, if it cannot
 */
const getUnsupportedReason = (fn, method) =>
	typeof fn === "function"
		? UNSUPPORTED.get(/** @type {EXPECTED_FUNCTION} */ (fn))
		: `${method} is not a function`;

module.exports.getUnsupportedReason = getUnsupportedReason;
module.exports.unsupportedTap = unsupportedTap;
