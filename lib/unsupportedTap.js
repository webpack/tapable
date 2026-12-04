/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

/** @import { EXPECTED_ANY } from "./Hook.js" */

/**
 * Marks the tap methods a hook cannot take with the message they throw. Lets
 * `MultiHook` check every hook before it registers on any, and lets
 * `withOptions` hand such a method on unchanged. A registered symbol, so
 * hooks from another copy of tapable are recognized as well.
 */
const UNSUPPORTED = Symbol.for("tapable.unsupportedTap");

/**
 * @param {string} message the error message
 * @returns {() => never} a tap method that always throws
 */
const unsupportedTap = (message) => {
	const fn = () => {
		throw new Error(message);
	};
	/** @type {EXPECTED_ANY} */ (fn)[UNSUPPORTED] = message;
	return fn;
};

/**
 * @param {unknown} fn a hook's tap method
 * @param {string} method the method's name
 * @returns {string | undefined} why the method cannot take a tap, if it cannot
 */
const getUnsupportedReason = (fn, method) => {
	if (typeof fn !== "function") return `${method} is not a function`;
	const reason = /** @type {EXPECTED_ANY} */ (fn)[UNSUPPORTED];
	return typeof reason === "string" ? reason : undefined;
};

module.exports.getUnsupportedReason = getUnsupportedReason;
module.exports.unsupportedTap = unsupportedTap;
