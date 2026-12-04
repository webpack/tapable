/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

/** @import { AsyncSeriesHook as AsyncSeriesHookType } from "../tapable.js" */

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

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof AsyncSeriesHookType} */
const AsyncSeriesHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "AsyncSeriesHook",
		factory: new AsyncSeriesHookCodeFactory(),
		sync: false
	})
);

module.exports = AsyncSeriesHook;
