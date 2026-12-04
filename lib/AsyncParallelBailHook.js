/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const HookCodeFactory = require("./HookCodeFactory");
const defineHookType = require("./defineHookType");

/** @import { EXPECTED_ANY } from "./Hook.js" */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */
/** @import { ContentOptions } from "./HookCodeFactory.js" */

/** @import { AsyncParallelBailHook as AsyncParallelBailHookType } from "../tapable.js" */

class AsyncParallelBailHookCodeFactory extends HookCodeFactory {
	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated body code
	 */
	content({ onError, onResult, onDone }) {
		const opts = /** @type {CompileOptions} */ (this.options);
		let code = "";
		code += `var _results = new Array(${opts.taps.length});\n`;
		// slots before _checked are settled without a result or an error, they
		// can't decide the outcome anymore, so resume the scan after them
		// (or at the slot just written, when a tap reports a second time)
		code += "var _checked = 0;\n";
		code += "var _checkDone = function(index) {\n";
		code += "if(index < _checked) _checked = index;\n";
		code += "for(var i = _checked; i < _results.length; i++) {\n";
		code += "var item = _results[i];\n";
		code += "if(item === undefined) break;\n";
		code += "if(item.result !== undefined) {\n";
		code += onResult("item.result");
		code += "return true;\n";
		code += "}\n";
		code += "if(item.error) {\n";
		code += onError("item.error");
		code += "return true;\n";
		code += "}\n";
		code += "}\n";
		code += "_checked = i;\n";
		code += "return false;\n";
		code += "}\n";
		code += this.callTapsParallel({
			onError: (i, err, done, doneBreak) => {
				let code = "";
				code += `if(${i} < _results.length && ((_results.length = ${
					i + 1
				}), (_results[${i}] = { error: ${err} }), _checkDone(${i}))) {\n`;
				code += doneBreak(true);
				code += "} else {\n";
				code += done();
				code += "}\n";
				return code;
			},
			onResult: (i, result, done, doneBreak) => {
				let code = "";
				code += `if(${i} < _results.length && (${result} !== undefined && (_results.length = ${
					i + 1
				}), (_results[${i}] = { result: ${result} }), _checkDone(${i}))) {\n`;
				code += doneBreak(true);
				code += "} else {\n";
				code += done();
				code += "}\n";
				return code;
			},
			onTap: (i, run, done, _doneBreak) => {
				let code = "";
				if (i > 0) {
					code += `if(${i} >= _results.length) {\n`;
					code += done();
					code += "} else {\n";
				}
				code += run();
				if (i > 0) code += "}\n";
				return code;
			},
			onDone
		});
		return code;
	}
}

// The constructor; its type is the class `tapable.d.ts` declares.
/** @type {typeof AsyncParallelBailHookType} */
const AsyncParallelBailHook = /** @type {EXPECTED_ANY} */ (
	defineHookType({
		name: "AsyncParallelBailHook",
		factory: new AsyncParallelBailHookCodeFactory(),
		sync: false
	})
);

module.exports = AsyncParallelBailHook;
