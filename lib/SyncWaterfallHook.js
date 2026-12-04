/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const SyncHook = require("./SyncHook");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

/** @import { SyncWaterfallHook as SyncWaterfallHookType } from "../tapable.js" */

class SyncWaterfallHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onResult, resultReturns, rethrowIfPossible }) {
		return this.callTapsSeries({
			onError: (i, err) => onError(err),
			onResult: (i, result, next) => {
				let code = "";
				code += `if(${result} !== undefined) {\n`;
				code += `${/** @type {string[]} */ (this._args)[0]} = ${result};\n`;
				code += "}\n";
				code += next();
				return code;
			},
			onDone: () => onResult(/** @type {string[]} */ (this._args)[0]),
			doneReturns: resultReturns,
			rethrowIfPossible
		});
	}
}

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof SyncWaterfallHookType} */
const SyncWaterfallHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "SyncWaterfallHook",
		factory: new SyncWaterfallHookCodeFactory(),
		sync: true,
		waterfall: true,
		parent: SyncHook
	})
);

module.exports = SyncWaterfallHook;
