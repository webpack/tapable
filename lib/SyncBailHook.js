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

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof SyncBailHookType} */
const SyncBailHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "SyncBailHook",
		factory: new SyncBailHookCodeFactory(),
		sync: true,
		parent: SyncHook
	})
);

module.exports = SyncBailHook;
