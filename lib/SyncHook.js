/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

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

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof SyncHookType} */
const SyncHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "SyncHook",
		factory: new SyncHookCodeFactory(),
		sync: true
	})
);

module.exports = SyncHook;
