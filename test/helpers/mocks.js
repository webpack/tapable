/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

/** @typedef {{ mock: { calls: { arguments: unknown[] }[] } }} MockFunction */

/**
 * @param {MockFunction} fn mock function
 * @returns {unknown[][]} arguments of every call
 */
const getCalls = (fn) => fn.mock.calls.map((call) => call.arguments);

/**
 * @param {MockFunction} fn mock function
 * @returns {unknown[] | undefined} arguments of the last call, if there was one
 */
const getLastCall = (fn) => getCalls(fn).pop();

module.exports = { getCalls, getLastCall };
