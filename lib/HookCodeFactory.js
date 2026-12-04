/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

/** @typedef {import("./Hook").EXPECTED_ANY} EXPECTED_ANY */
/** @typedef {import("./Hook").EXPECTED_OBJECT} EXPECTED_OBJECT */
/** @typedef {import("./Hook").EXPECTED_FUNCTION} EXPECTED_FUNCTION */
/** @typedef {import("./Hook").FullTap} FullTap */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */

/**
 * @template T, R, AdditionalOptions
 * @typedef {import("./Hook").HookInterceptor<T, R, AdditionalOptions>} HookInterceptor
 */

/**
 * @template T, R, AdditionalOptions
 * @typedef {import("./Hook")<T, R, AdditionalOptions>} Hook
 */

/**
 * @typedef {(error: string) => string} OnErrorCallback
 */

/**
 * @typedef {(result: string) => string} OnResultCallback
 */

/**
 * @typedef {() => string} OnDoneCallback
 */

/**
 * @typedef {object} ContentOptions
 * @property {OnErrorCallback} onError generates code for handling an error
 * @property {OnResultCallback} onResult generates code for handling a result
 * @property {OnDoneCallback} onDone generates code for completion
 * @property {boolean=} resultReturns true if the generated function returns a result
 * @property {boolean=} doneReturns true if the generated function returns when done
 * @property {boolean=} rethrowIfPossible true to rethrow errors when safe
 */

/**
 * @typedef {object} CallTapOptions
 * @property {OnErrorCallback} onError generates code for handling an error
 * @property {OnResultCallback=} onResult generates code for handling a result
 * @property {OnDoneCallback=} onDone generates code for completion
 * @property {boolean=} rethrowIfPossible true to rethrow errors when safe
 */

/**
 * @typedef {object} CallInterceptorsOptions
 * @property {OnErrorCallback} onError generates code for handling an error
 * @property {OnDoneCallback} onDone generates code for completion
 * @property {boolean=} rethrowIfPossible true to rethrow errors when safe
 */

/**
 * @typedef {object} CallTapsOptions
 * @property {((tapIndex: number, error: string, next: () => string, doneBreak: (skipDone: boolean) => string) => string)} onError generates code for handling an error
 * @property {((tapIndex: number, result: string, next: () => string, doneBreak: (skipDone: boolean) => string) => string)=} onResult generates code for handling a result
 * @property {OnDoneCallback} onDone generates code for completion
 * @property {boolean=} rethrowIfPossible true to rethrow errors when safe
 * @property {boolean=} doneReturns true if the generated function returns when done
 * @property {boolean=} resultReturns true if the generated function returns a result
 */

/**
 * How deep `tapAsync` taps that call back synchronously may nest in a series
 * before the next tap is deferred to a loop further up the stack.
 */
const MAX_SYNC_DEPTH = 100;

/*
 * State of the generated trampoline of a series:
 * - `_budget` is how many more `tapAsync` taps may still call the next one
 *   directly. Counting it down keeps the check in each callback to a single
 *   decrement.
 * - `_deferred` is `undefined` while a loop further up the stack runs the
 *   steps (the series block itself, or `_resume`), the step left to that loop
 *   if there is one, and `null` when no such loop runs, i.e. once the series
 *   block has returned. `_budget` is 1 then, so the next callback calls
 *   `_resume`.
 */

/** Generated code that runs the steps deferred while the current one ran. */
const DRAIN_DEFERRED =
	"while(_deferred !== undefined) {\n" +
	"var _step = _deferred;\n" +
	"_deferred = undefined;\n" +
	`_budget = ${MAX_SYNC_DEPTH};\n` +
	"_step();\n" +
	"}\n";

/** Generated code that marks the series block or `_resume` as returned. */
const STOP_TRAMPOLINE = "_deferred = null;\n_budget = 1;\n";

/**
 * Generated function that takes over a step the callback of a `tapAsync`
 * tap can't call directly: when the stack is too deep the step is left to
 * the loop that runs, otherwise it starts such a loop itself.
 */
const RESUME_FUNCTION =
	"function _resume(_next) {\n" +
	"if(_deferred !== null) {\n" +
	"_deferred = _next;\n" +
	"_budget = 1;\n" +
	"return;\n" +
	"}\n" +
	"_deferred = undefined;\n" +
	`_budget = ${MAX_SYNC_DEPTH};\n` +
	"try {\n" +
	`_next();\n${DRAIN_DEFERRED}` +
	`} finally {\n${STOP_TRAMPOLINE}}\n` +
	"}\n";

/**
 * @param {string} next name of the generated function of the next step
 * @returns {string} generated code that calls the next step from the callback of a `tapAsync` tap
 */
const continueDeferrable = (next) =>
	`if(--_budget !== 0) ${next}();\nelse _resume(${next});\n`;

/**
 * @typedef {object} CallTapsParallelOptions
 * @property {((tapIndex: number, error: string, next: () => string, doneBreak: (skipDone: boolean) => string) => string)} onError generates code for handling an error
 * @property {((tapIndex: number, result: string, next: () => string, doneBreak: (skipDone: boolean) => string) => string)=} onResult generates code for handling a result
 * @property {(tapIndex: number, run: () => string, done: () => string, doneBreak: (skipDone: boolean) => string) => string=} onTap options
 * @property {OnDoneCallback=} onDone generates code for completion
 * @property {boolean=} rethrowIfPossible true to rethrow errors when safe
 */

class HookCodeFactory {
	constructor() {
		/** @type {CompileOptions | undefined} */
		this.options = undefined;
		/** @type {string[] | undefined} */
		this._args = undefined;
		/** @type {number} */
		this._interceptorGuards = 0;
		/**
		 * Names of variables the series being generated declares.
		 * @type {string[] | undefined}
		 */
		this._declarations = undefined;
	}

	/**
	 * @param {CompileOptions} options compile options
	 * @returns {EXPECTED_FUNCTION} the compiled hook function
	 */
	create(options) {
		this.init(options);
		/** @type {EXPECTED_FUNCTION} */
		let fn;
		switch (options.type) {
			case "sync":
				fn = new Function(
					this.args(),
					`"use strict";\n${this.header()}${this.contentWithInterceptors({
						onError: (err) => `throw ${err};\n`,
						onResult: (result) => `return ${result};\n`,
						onDone: () => "",
						resultReturns: true,
						rethrowIfPossible: true
					})}`
				);
				break;
			case "async":
				fn = new Function(
					this.args({
						after: "_callback"
					}),
					`"use strict";\n${this.header()}${this.contentWithInterceptors({
						onError: (err) => `_callback(${err});\n`,
						onResult: (result) => `_callback(null, ${result});\n`,
						onDone: () => "_callback(null);\n"
					})}`
				);
				break;
			case "promise": {
				let errorHelperUsed = false;
				const content = this.contentWithInterceptors({
					onError: (err) => {
						errorHelperUsed = true;
						return `_error(${err});\n`;
					},
					onResult: (result) => `_resolve(${result});\n`,
					onDone: () => "_resolve();\n"
				});
				let code = "";
				code += '"use strict";\n';
				code += this.header();
				code += "return new Promise((function(_resolve, _reject) {\n";
				if (errorHelperUsed) {
					code += "var _sync = true;\n";
					code += "function _error(_err) {\n";
					code += "if(_sync)\n";
					code +=
						"_resolve(Promise.resolve().then((function() { throw _err; })));\n";
					code += "else\n";
					code += "_reject(_err);\n";
					code += "};\n";
				}
				code += content;
				if (errorHelperUsed) {
					code += "_sync = false;\n";
				}
				code += "}));\n";
				fn = new Function(this.args(), code);
				break;
			}
		}
		this.deinit();
		return fn;
	}

	/**
	 * @param {Hook<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} instance the hook instance to attach the resolved tap function array to
	 * @param {CompileOptions} options compile options containing the taps
	 * @returns {void}
	 */
	setup(instance, options) {
		const { taps } = options;
		const { length } = taps;
		/** @type {EXPECTED_FUNCTION[]}} */
		const fns = Array.from({ length });
		for (let i = 0; i < length; i++) {
			fns[i] = taps[i].fn;
		}
		instance._x = fns;
		// `tap` interceptors receive `_taps[i]` right before `_x[i]` runs, so
		// both must describe the same compilation. `hook.taps` is shifted in
		// place when a tap is registered with `stage` / `before` while a call
		// is still running - snapshot it here, only when it will be read.
		instance._taps = options.interceptors.length > 0 ? [...taps] : undefined;
	}

	/**
	 * @param {CompileOptions} options compile options
	 * @returns {void}
	 */
	init(options) {
		this.options = options;
		// `_args` is only read (length / join / [0]) - never mutated - so we
		// can share the caller's array directly instead of paying for a copy
		// on every compile.
		this._args = /** @type {string[]} */ (
			/** @type {unknown} */ (options.args)
		);
		/** @type {string | undefined} */
		this._joinedArgs = undefined;
		this._interceptorGuards = 0;
	}

	/**
	 * @returns {void}
	 */
	deinit() {
		this.options = undefined;
		this._args = undefined;
		this._joinedArgs = undefined;
	}

	/**
	 * @param {ContentOptions} options content generation options
	 * @returns {string} generated code with interceptor calls wrapped around content
	 */
	contentWithInterceptors(options) {
		if (/** @type {CompileOptions} */ (this.options).interceptors.length > 0) {
			const { onError, onResult, onDone } = options;
			let { rethrowIfPossible } = options;
			let code = "";
			const opts = /** @type {CompileOptions} */ (this.options);
			for (let i = 0; i < opts.interceptors.length; i++) {
				const interceptor = opts.interceptors[i];
				if (interceptor.call) {
					code += `${this.getInterceptor(i)}.call(${this.args({
						before: interceptor.context ? "_context" : undefined
					})});\n`;
				}
				// With an `error` interceptor `onError` is no longer a plain
				// rethrow, so a sync tap needs its try/catch to reach it.
				if (interceptor.error) rethrowIfPossible = false;
			}
			// `content` is intentionally not declared on the base class - it's
			// abstract and provided by every subclass. Skipping the runtime
			// stub keeps the prototype chain mononomorphic on the hot compile
			// path: subclass `content` is the only one V8 sees, no shadowing.
			// @ts-expect-error abstract method, provided by subclasses for performance reasons
			const content = this.content(
				Object.assign(options, {
					rethrowIfPossible,
					onError:
						onError &&
						/** @type {OnErrorCallback} */
						(
							(err) => {
								let code = "";
								for (let i = 0; i < opts.interceptors.length; i++) {
									const interceptor = opts.interceptors[i];
									if (interceptor.error) {
										code += `${this.getInterceptor(i)}.error(${err});\n`;
									}
								}
								return this.callInterceptors(code, {
									onError,
									onDone: () => onError(err),
									rethrowIfPossible
								});
							}
						),
					onResult:
						onResult &&
						/** @type {OnResultCallback} */
						(
							(result) => {
								let code = "";
								for (let i = 0; i < opts.interceptors.length; i++) {
									const interceptor = opts.interceptors[i];
									if (interceptor.result) {
										code += `${this.getInterceptor(i)}.result(${result});\n`;
									}
								}
								return this.callInterceptors(code, {
									onError,
									onDone: () => onResult(result),
									rethrowIfPossible
								});
							}
						),
					onDone:
						onDone &&
						/** @type {OnDoneCallback} */
						(
							() => {
								let code = "";
								for (let i = 0; i < opts.interceptors.length; i++) {
									const interceptor = opts.interceptors[i];
									if (interceptor.done) {
										code += `${this.getInterceptor(i)}.done();\n`;
									}
								}
								return this.callInterceptors(code, {
									onError,
									onDone: () => onDone(),
									rethrowIfPossible
								});
							}
						)
				})
			);
			return this.callInterceptors(code, {
				onError,
				onDone: () => content,
				rethrowIfPossible
			});
		}
		// @ts-expect-error abstract method, provided by subclasses for performance reasons
		return this.content(options);
	}

	/**
	 * @param {string} calls generated code that calls interceptor handlers
	 * @param {CallInterceptorsOptions} options content generation options
	 * @returns {string} generated code that runs the handlers and continues, or reports the error one of them has thrown
	 */
	callInterceptors(calls, { onError, onDone, rethrowIfPossible }) {
		if (calls === "" || rethrowIfPossible) return calls + onDone();
		// Guards can be nested (e.g. `tap` -> `error`), so every one of them
		// gets its own variables.
		const id = this._interceptorGuards++;
		let code = "";
		code += `var _hasInterceptorError${id} = false;\n`;
		code += "try {\n";
		code += calls;
		code += `} catch(_interceptorError${id}) {\n`;
		code += `_hasInterceptorError${id} = true;\n`;
		// Like a falsy tap error, a falsy value thrown by an interceptor
		// would read as success to the error consumers.
		code += `if(!_interceptorError${id}) _interceptorError${id} = new Error('Interceptor throws "' + _interceptorError${id} + '" value');\n`;
		code += onError(`_interceptorError${id}`);
		code += "}\n";
		code += `if(!_hasInterceptorError${id}) {\n`;
		code += onDone();
		code += "}\n";
		return code;
	}

	/**
	 * @returns {string} generated header preamble shared across all call types
	 */
	header() {
		const { type, version, interceptors } =
			/** @type {CompileOptions} */
			(this.options);
		let code = "";
		if (typeof version === "number") {
			// This function is specialised for the taps it was compiled for,
			// but a reference to it can outlive them (`hook.call.bind(hook)`).
			// Once the hook has changed, defer to the hook's public method: it
			// is the trampoline, which compiles for the current taps once and
			// replaces itself, so later stale calls reach the compiled code.
			const delegate =
				type === "sync"
					? `call(${this.args()})`
					: type === "async"
						? `callAsync(${this.args({ after: "_callback" })})`
						: `promise(${this.args()})`;
			code += `if(this._version !== ${version}) return this.${delegate};\n`;
		}
		code += this.needContext() ? "var _context = {};\n" : "var _context;\n";
		code += "var _x = this._x;\n";
		if (interceptors.length > 0) {
			code += "var _taps = this._taps;\n";
			code += "var _interceptors = this.interceptors;\n";
		}
		return code;
	}

	/**
	 * @returns {boolean} true if any tap requested a `_context`
	 */
	needContext() {
		const { taps } = /** @type {CompileOptions} */ (this.options);
		for (let i = 0; i < taps.length; i++) {
			if (/** @type {{ context?: boolean }} */ (taps[i]).context) return true;
		}
		return false;
	}

	/**
	 * @param {string} name name of a variable of the generated code
	 * @returns {string} generated code that starts an assignment to a new variable, declared further up when a series collects declarations
	 */
	declare(name) {
		if (this._declarations === undefined) return `var ${name}`;
		this._declarations.push(name);
		return name;
	}

	/**
	 * @param {number} tapIndex index of the tap to call
	 * @param {CallTapOptions} options content generation options
	 * @returns {string} generated code that invokes the tap
	 */
	callTap(tapIndex, { onError, onResult, onDone, rethrowIfPossible }) {
		let tapCalls = "";
		let hasTapCached = false;
		const opts = /** @type {CompileOptions} */ (this.options);
		for (let i = 0; i < opts.interceptors.length; i++) {
			const interceptor = opts.interceptors[i];
			if (interceptor.tap) {
				if (!hasTapCached) {
					tapCalls += `var _tap${tapIndex} = ${this.getTap(tapIndex)};\n`;
					hasTapCached = true;
				}
				tapCalls += `${this.getInterceptor(i)}.tap(${
					interceptor.context ? "_context, " : ""
				}_tap${tapIndex});\n`;
			}
		}
		let code = "";
		code += `var _fn${tapIndex} = ${this.getTapFn(tapIndex)};\n`;
		const tap =
			/** @type {FullTap & { context?: boolean }} */
			(opts.taps[tapIndex]);
		switch (tap.type) {
			case "sync":
				if (!rethrowIfPossible) {
					code += `var _hasError${tapIndex} = false;\n`;
					code += "try {\n";
				}
				if (onResult) {
					code += `var _result${tapIndex} = _fn${tapIndex}(${this.args({
						before: tap.context ? "_context" : undefined
					})});\n`;
				} else {
					code += `_fn${tapIndex}(${this.args({
						before: tap.context ? "_context" : undefined
					})});\n`;
				}
				if (!rethrowIfPossible) {
					code += "} catch(_err) {\n";
					code += `_hasError${tapIndex} = true;\n`;
					code +=
						"if(!_err) _err = new Error('Tap function (tap) throws \"' + _err + '\" value');\n";
					code += onError("_err");
					code += "}\n";
					code += `if(!_hasError${tapIndex}) {\n`;
				}
				if (onResult) {
					code += onResult(`_result${tapIndex}`);
				}
				if (onDone) {
					code += onDone();
				}
				if (!rethrowIfPossible) {
					code += "}\n";
				}
				break;
			case "async": {
				let cbCode = "";
				cbCode += onResult
					? `(function(_err${tapIndex}, _result${tapIndex}) {\n`
					: `(function(_err${tapIndex}) {\n`;
				if (!rethrowIfPossible) {
					// The tap threw after it scheduled this callback. That error
					// has been reported already, so the late call is ignored.
					// `_state` is 1 once the callback is called, 2 once the tap threw.
					cbCode += `if(_state${tapIndex} === 2) return;\n`;
					cbCode += `_state${tapIndex} = 1;\n`;
				}
				cbCode += `if(_err${tapIndex}) {\n`;
				cbCode += onError(`_err${tapIndex}`);
				cbCode += "} else {\n";
				if (onResult) {
					cbCode += onResult(`_result${tapIndex}`);
				}
				if (onDone) {
					cbCode += onDone();
				}
				cbCode += "}\n";
				cbCode += "})";
				if (!rethrowIfPossible) {
					code += `${this.declare(`_state${tapIndex}`)} = 0;\n`;
					code += "try {\n";
				}
				code += `_fn${tapIndex}(${this.args({
					before: tap.context ? "_context" : undefined,
					after: cbCode
				})});\n`;
				if (!rethrowIfPossible) {
					code += "} catch(_err) {\n";
					// A tap that calls back synchronously runs the rest of the hook
					// inside this try block. An error thrown from there (e.g. by
					// the final callback) is not an error of this tap, so it is
					// rethrown instead of being reported a second time.
					code += `if(_state${tapIndex} === 1) throw _err;\n`;
					code += `_state${tapIndex} = 2;\n`;
					code +=
						"if(!_err) _err = new Error('Tap function (tapAsync) throws \"' + _err + '\" value');\n";
					code += onError("_err");
					code += "}\n";
				}
				break;
			}
			case "promise":
				code += `${this.declare(`_hasResult${tapIndex}`)} = false;\n`;
				if (!rethrowIfPossible) {
					code += `var _hasError${tapIndex} = false;\n`;
					code += "try {\n";
				}
				code += `var _promise${tapIndex} = _fn${tapIndex}(${this.args({
					before: tap.context ? "_context" : undefined
				})});\n`;
				code += `if (!_promise${tapIndex} || typeof _promise${tapIndex}.then !== "function")\n`;
				code += `  throw new Error('Tap function (tapPromise) did not return promise (returned ' + _promise${tapIndex} + ')');\n`;
				if (!rethrowIfPossible) {
					code += "} catch(_err) {\n";
					code += `_hasError${tapIndex} = true;\n`;
					code +=
						"if(!_err) _err = new Error('Tap function (tapPromise) throws \"' + _err + '\" value');\n";
					code += onError("_err");
					code += "}\n";
					code += `if(!_hasError${tapIndex}) {\n`;
				}
				code += `_promise${tapIndex}.then((function(_result${tapIndex}) {\n`;
				code += `_hasResult${tapIndex} = true;\n`;
				if (onResult) {
					code += onResult(`_result${tapIndex}`);
				}
				if (onDone) {
					code += onDone();
				}
				code += `}), function(_err${tapIndex}) {\n`;
				code += `if(_hasResult${tapIndex}) throw _err${tapIndex};\n`;
				code += `if(!_err${tapIndex}) _err${tapIndex} = new Error('Tap function (tapPromise) rejects "' + _err${tapIndex} + '" value');\n`;
				code += onError(`_err${tapIndex}`);
				code += "});\n";
				if (!rethrowIfPossible) {
					code += "}\n";
				}
				break;
		}
		// A throwing `tap` interceptor is handled like an error of the tap.
		return this.callInterceptors(tapCalls, {
			onError,
			onDone: () => code,
			rethrowIfPossible
		});
	}

	/**
	 * @param {CallTapsOptions} options series-call options
	 * @returns {string} generated code calling all taps in series
	 */
	callTapsSeries({
		onError,
		onResult,
		resultReturns,
		onDone,
		doneReturns,
		rethrowIfPossible
	}) {
		const { taps } = /** @type {CompileOptions} */ (this.options);
		const tapsLength = taps.length;
		if (tapsLength === 0) return onDone();
		// Inlined findIndex to avoid the callback allocation.
		let firstAsync = -1;
		for (let i = 0; i < tapsLength; i++) {
			if (taps[i].type !== "sync") {
				firstAsync = i;
				break;
			}
		}
		const somethingReturns = resultReturns || doneReturns;
		// doneBreak doesn't depend on the loop variable - hoist to allocate once.
		/**
		 * @param {boolean} skipDone true when need to skip done, otherwise false
		 * @returns {string} code
		 */
		const doneBreak = (skipDone) => {
			if (skipDone) return "";
			return onDone();
		};
		let code = "";
		// A `tapAsync` tap that calls back synchronously calls the next tap
		// from inside its own callback, so every such tap deepens the stack.
		// The next step is called directly up to a fixed depth, which keeps
		// the order of calls as it is. Deeper than that, it is left to a loop
		// further up the stack, so the stack stops growing. Only steps that
		// nothing returns from can be deferred, so not for hooks that return a
		// result.
		let trampoline = false;
		if (!somethingReturns) {
			for (let i = 0; i < tapsLength; i++) {
				if (taps[i].type === "async") {
					trampoline = true;
					break;
				}
			}
		}
		// The callbacks of the taps capture their state variables. Declared
		// here instead of in the `_next` functions, they live in the context
		// the series already has, and the `_next` functions need none.
		const outerDeclarations = this._declarations;
		/** @type {string[]} */
		const declarations = [];
		this._declarations = declarations;
		let usesRun = false;
		let current = onDone;
		let unrollCounter = 0;
		for (let j = tapsLength - 1; j >= 0; j--) {
			const i = j;
			const unroll =
				current !== onDone && (taps[i].type !== "sync" || unrollCounter++ > 20);
			if (unroll) {
				unrollCounter = 0;
				code += `function _next${i}() {\n`;
				code += current();
				code += "}\n";
				if (trampoline && taps[i].type === "async") {
					usesRun = true;
					current = () => continueDeferrable(`_next${i}`);
				} else {
					current = () => `${somethingReturns ? "return " : ""}_next${i}();\n`;
				}
			}
			const done = current;
			const content = this.callTap(i, {
				onError: (error) => onError(i, error, done, doneBreak),
				onResult:
					onResult && ((result) => onResult(i, result, done, doneBreak)),
				onDone: !onResult ? done : undefined,
				rethrowIfPossible:
					rethrowIfPossible && (firstAsync < 0 || i < firstAsync)
			});
			current = () => content;
		}
		code += current();
		this._declarations = outerDeclarations;
		if (declarations.length > 0) {
			code = `var ${declarations.join(", ")};\n${code}`;
		}
		if (!usesRun) return code;
		// The series block itself drains the steps deferred while it runs. A
		// callback called after it has returned drains its own steps.
		let wrapped = "";
		wrapped += `var _budget = ${MAX_SYNC_DEPTH};\n`;
		// Initialized explicitly, a loop hook runs this block more than once.
		wrapped += "var _deferred = undefined;\n";
		wrapped += RESUME_FUNCTION;
		wrapped += "try {\n";
		wrapped += code;
		wrapped += DRAIN_DEFERRED;
		wrapped += "} finally {\n";
		wrapped += STOP_TRAMPOLINE;
		wrapped += "}\n";
		return wrapped;
	}

	/**
	 * @param {CallTapsOptions} options looping-call options
	 * @returns {string} generated code that calls taps in a loop
	 */
	callTapsLooping({ onError, onDone, rethrowIfPossible }) {
		const opts = /** @type {CompileOptions} */ (this.options);
		if (opts.taps.length === 0) return onDone();
		const syncOnly = opts.taps.every((t) => t.type === "sync");
		let code = "";
		if (!syncOnly) {
			code += "var _looper = (function() {\n";
			code += "var _loopAsync = false;\n";
		}
		code += "var _loop;\n";
		code += "do {\n";
		code += "_loop = false;\n";
		let loopCalls = "";
		for (let i = 0; i < opts.interceptors.length; i++) {
			const interceptor = opts.interceptors[i];
			if (interceptor.loop) {
				loopCalls += `${this.getInterceptor(i)}.loop(${this.args({
					before: interceptor.context ? "_context" : undefined
				})});\n`;
			}
		}
		const content = this.callTapsSeries({
			onError,
			onResult: (i, result, next, doneBreak) => {
				let resultCalls = "";
				for (let j = 0; j < opts.interceptors.length; j++) {
					const interceptor = opts.interceptors[j];
					if (interceptor.result) {
						resultCalls += `${this.getInterceptor(j)}.result(${result});\n`;
					}
				}
				let code = "";
				code += `if(${result} !== undefined) {\n`;
				// A throwing `result` interceptor is handled like an error of
				// the tap, `_loop` is not set and so the loop ends.
				code += this.callInterceptors(resultCalls, {
					onError: (err) => onError(i, err, next, doneBreak),
					onDone: () => {
						let code = "";
						code += "_loop = true;\n";
						if (!syncOnly) code += "if(_loopAsync) _looper();\n";
						code += doneBreak(true);
						return code;
					},
					rethrowIfPossible: rethrowIfPossible && syncOnly
				});
				code += "} else {\n";
				code += next();
				code += "}\n";
				return code;
			},
			onDone:
				onDone &&
				(() => {
					let code = "";
					code += "if(!_loop) {\n";
					code += onDone();
					code += "}\n";
					return code;
				}),
			rethrowIfPossible: rethrowIfPossible && syncOnly
		});
		// A throwing `loop` interceptor is handled like an error of the first
		// tap, `_loop` is still false here and so the loop ends.
		code += this.callInterceptors(loopCalls, {
			onError: (err) =>
				onError(
					0,
					err,
					() => content,
					(skipDone) => (skipDone ? "" : onDone())
				),
			onDone: () => content,
			rethrowIfPossible: rethrowIfPossible && syncOnly
		});
		code += "} while(_loop);\n";
		if (!syncOnly) {
			code += "_loopAsync = true;\n";
			code += "});\n";
			code += "_looper();\n";
		}
		return code;
	}

	/**
	 * @param {CallTapsParallelOptions} options parallel-call options
	 * @returns {string} generated code that calls all taps in parallel
	 */
	callTapsParallel({
		onError,
		onResult,
		onDone,
		rethrowIfPossible,
		onTap = (i, run) => run()
	}) {
		const { taps } = /** @type {CompileOptions} */ (this.options);
		const tapsLength = taps.length;
		if (tapsLength <= 1) {
			return this.callTapsSeries({
				onError,
				onResult,
				// @ts-expect-error is it a bug?
				onDone,
				rethrowIfPossible
			});
		}
		// done and doneBreak don't depend on the loop variable - hoist them
		// so they're allocated once per compile instead of once per tap.
		const done = () => {
			if (onDone) return "if(--_counter === 0) _done();\n";
			return "--_counter;";
		};
		/**
		 * @param {boolean} skipDone true when need to skip done, otherwise false
		 * @returns {string} code
		 */
		const doneBreak = (skipDone) => {
			if (skipDone || !onDone) return "_counter = 0;\n";
			return "_counter = 0;\n_done();\n";
		};
		let code = "";
		code += "do {\n";
		code += `var _counter = ${tapsLength};\n`;
		if (onDone) {
			code += "var _done = (function() {\n";
			code += onDone();
			code += "});\n";
		}
		for (let i = 0; i < tapsLength; i++) {
			code += "if(_counter <= 0) break;\n";
			code += onTap(
				i,
				() =>
					this.callTap(i, {
						onError: (error) => {
							let code = "";
							code += "if(_counter > 0) {\n";
							code += onError(i, error, done, doneBreak);
							code += "}\n";
							return code;
						},
						onResult:
							onResult &&
							((result) => {
								let code = "";
								code += "if(_counter > 0) {\n";
								code += onResult(i, result, done, doneBreak);
								code += "}\n";
								return code;
							}),
						onDone: !onResult ? () => done() : undefined,
						rethrowIfPossible
					}),
				done,
				doneBreak
			);
		}
		code += "} while(false);\n";
		return code;
	}

	/**
	 * @param {{ before?: string, after?: string }=} options optional arguments to prepend or append
	 * @returns {string} comma-separated argument list as JS source
	 */
	args({ before, after } = {}) {
		// Hot during code generation. Join `_args` once and cache the result,
		// then build the customized variants via string concat instead of
		// allocating temporary `[before, ...allArgs]` / `[...allArgs, after]`
		// arrays and re-joining.
		let joined = this._joinedArgs;
		if (joined === undefined) {
			joined =
				/** @type {string[]} */ (this._args).length === 0
					? ""
					: /** @type {string[]} */ (this._args).join(", ");
			this._joinedArgs = joined;
		}
		if (!before && !after) return joined;
		if (joined.length === 0) {
			if (before && after) return `${before}, ${after}`;
			return /** @type {string} */ (before || after);
		}
		if (before && after) return `${before}, ${joined}, ${after}`;
		if (before) return `${before}, ${joined}`;
		return `${joined}, ${after}`;
	}

	/**
	 * @param {number} idx tap index
	 * @returns {string} JS expression that resolves to the registered tap function at index `idx`
	 */
	getTapFn(idx) {
		return `_x[${idx}]`;
	}

	/**
	 * @param {number} idx tap index
	 * @returns {string} JS expression that resolves to the tap descriptor at index `idx`
	 */
	getTap(idx) {
		return `_taps[${idx}]`;
	}

	/**
	 * @param {number} idx interceptor index
	 * @returns {string} JS expression that resolves to the interceptor at index `idx`
	 */
	getInterceptor(idx) {
		return `_interceptors[${idx}]`;
	}
}

module.exports = HookCodeFactory;
