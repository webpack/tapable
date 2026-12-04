/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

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

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof AsyncSeriesBailHookType} */
const AsyncSeriesBailHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "AsyncSeriesBailHook",
		factory: new AsyncSeriesBailHookCodeFactory(),
		sync: false
	})
);

module.exports = AsyncSeriesBailHook;
