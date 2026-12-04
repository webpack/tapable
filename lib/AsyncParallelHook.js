/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

/** @import { AsyncParallelHook as AsyncParallelHookType } from "../tapable.js" */

class AsyncParallelHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onDone }) {
		return this.callTapsParallel({
			// close the `_counter` guard before reporting the error, so a tap
			// that fails while the error is reported can't report a second one
			onError: (i, err, done, doneBreak) => doneBreak(true) + onError(err),
			onDone
		});
	}
}

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof AsyncParallelHookType} */
const AsyncParallelHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "AsyncParallelHook",
		factory: new AsyncParallelHookCodeFactory(),
		sync: false
	})
);

module.exports = AsyncParallelHook;
