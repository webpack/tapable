/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const SyncHook = require("./SyncHook");
const defineHookType = require("./defineHookType");

/** @import { ContentOptions } from "./HookCodeFactory.js" */

/** @import { SyncLoopHook as SyncLoopHookType } from "../tapable.js" */

class SyncLoopHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onDone, rethrowIfPossible }) {
		return this.callTapsLooping({
			onError: (i, err) => onError(err),
			onDone,
			rethrowIfPossible
		});
	}
}

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof SyncLoopHookType} */
const SyncLoopHook = defineHookType({
	name: "SyncLoopHook",
	factory: new SyncLoopHookCodeFactory(),
	sync: true,
	parent: SyncHook
});

module.exports = SyncLoopHook;
