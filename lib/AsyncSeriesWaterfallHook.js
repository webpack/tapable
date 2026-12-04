/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

/** @import { AsyncSeriesWaterfallHook as AsyncSeriesWaterfallHookType } from "../tapable.js" */

class AsyncSeriesWaterfallHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onResult }) {
		return this.callTapsSeries({
			onError: (i, err, next, doneBreak) => onError(err) + doneBreak(true),
			onResult: (i, result, next) => {
				let code = "";
				code += `if(${result} !== undefined) {\n`;
				code += `${/** @type {string[]} */ (this._args)[0]} = ${result};\n`;
				code += "}\n";
				code += next();
				return code;
			},
			onDone: () => onResult(/** @type {string[]} */ (this._args)[0])
		});
	}
}

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof AsyncSeriesWaterfallHookType} */
const AsyncSeriesWaterfallHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "AsyncSeriesWaterfallHook",
		factory: new AsyncSeriesWaterfallHookCodeFactory(),
		sync: false,
		waterfall: true
	})
);

module.exports = AsyncSeriesWaterfallHook;
