/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const util = require("util");
const { getUnsupportedReason } = require("./unsupportedTap");

// eslint-disable-next-line jsdoc/reject-function-type
/** @typedef {Function} EXPECTED_FUNCTION */

/**
 * @template T
 * @typedef {T extends unknown[] ? T : [T]} AsArray
 */

/**
 * @template {number} T
 * @typedef {T extends 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 ? T : never} Measure
 */

/**
 * @template {unknown[]} T
 * @template U
 * @typedef {{
 * 0: [U],
 * 1: [T[0], U],
 * 2: [T[0], T[1], U],
 * 3: [T[0], T[1], T[2], U],
 * 4: [T[0], T[1], T[2], T[3], U],
 * 5: [T[0], T[1], T[2], T[3], T[4], U],
 * 6: [T[0], T[1], T[2], T[3], T[4], T[5], U],
 * 7: [T[0], T[1], T[2], T[3], T[4], T[5], T[6], U],
 * 8: [T[0], T[1], T[2], T[3], T[4], T[5], T[6], T[7], U],
 * }[Measure<Required<T>["length"]>]} Append
 */

/* eslint-disable jsdoc/ts-no-empty-object-type */
/**
 * @template X
 * @typedef {X extends UnsetAdditionalOptions ? {  } : X} IfSet
 */
/* eslint-enable jsdoc/ts-no-empty-object-type */

/**
 * @template {number} T
 * @template U
 * @typedef {T extends 0 ? void[] : ReadonlyArray<U> & { 0: U, length: T }} FixedSizeArray
 */

/**
 * @template {unknown[]} T
 * @typedef {FixedSizeArray<T["length"], string>} ArgumentNames
 */

/**
 * @typedef {object} TapOptions
 * @property {(string | string[])=} before name(s) of earlier taps to insert this tap before
 * @property {number=} stage stage to schedule the tap in (lower runs earlier)
 */

/**
 * @typedef {TapOptions & { name: string }} Tap
 */

/**
 * @typedef {Tap & { type: "sync" | "async" | "promise", fn: EXPECTED_FUNCTION }} FullTap
 */

/**
 * @template E, T
 * @typedef {(error: E | null, result?: T) => void} Callback
 */

/**
 * @template E, T
 * @typedef {(error?: E | null | false, result?: T) => void} InnerCallback
 */

// TODO remove context in the next major release, deprecated
/**
 * @template T
 * @template R
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @typedef {object} HookInterceptor
 * @property {string=} name optional name of the interceptor
 * @property {((tap: FullTap & IfSet<AdditionalOptions>) => void)=} tap called for each tap before it runs
 * @property {((...args: AsArray<T>) => void)=} call called when the hook is called
 * @property {((...args: AsArray<T>) => void)=} loop called for each loop iteration of looping hooks
 * @property {((err: Error) => void)=} error called when an error occurs
 * @property {((result: R) => void)=} result called with the hook's result
 * @property {(() => void)=} done called when the hook is fully done
 * @property {((tap: FullTap & IfSet<AdditionalOptions>) => (FullTap & IfSet<AdditionalOptions>) | void)=} register called whenever a tap is registered, returning nothing keeps the tap
 * @property {boolean=} context true to pass a `_context` argument to interceptor callbacks
 */

/**
 * @typedef {object} UnsetAdditionalOptions
 * @property {true} _UnsetAdditionalOptions unset
 */

/**
 * @template T
 * @template R
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @typedef {object} CompileOptions
 * @property {FullTap[]} taps the registered taps
 * @property {HookInterceptor<T, R, AdditionalOptions>[]} interceptors the registered interceptors
 * @property {ArgumentNames<AsArray<T>>} args names of the hook arguments (used for code generation)
 * @property {"sync" | "async" | "promise"} type call type
 * @property {number=} version version of the hook's taps and interceptors the function is compiled for
 */

const deprecateContext = util.deprecate(
	() => {},
	"Hook.context is deprecated and will be removed"
);

/**
 * @template T, R
 * @typedef {(...args: AsArray<T>) => R} CallDelegate
 */

/**
 * @template T, R
 * @typedef {(...args: Append<AsArray<T>, Callback<Error, R>>) => void} CallAsyncDelegate
 */

/**
 * @template T, R
 * @typedef {(...args: AsArray<T>) => Promise<R>} PromiseDeledate
 */

/**
 * A hook of any argument and result type, as the delegates see it.
 * @typedef {Hook<unknown[], unknown>} AnyHook
 */

/**
 * The delegates below are shared by hooks of every argument and result type.
 * Each compiles the hook's function on the first call, puts it in its place
 * and calls it.
 * @typedef {(this: AnyHook, ...args: unknown[]) => unknown} Delegate
 */

/** @type {Delegate} */
function CALL_DELEGATE(...args) {
	this.call = /** @type {CallDelegate<unknown[], unknown>} */ (
		this._createCall("sync")
	);
	return this.call(...args);
}

/** @type {Delegate} */
function CALL_ASYNC_DELEGATE(...args) {
	// `Append` can't take an argument list of unknown length.
	const callAsync = /** @type {Delegate} */ (this._createCall("async"));
	this.callAsync = /** @type {CallAsyncDelegate<unknown[], unknown>} */ (
		callAsync
	);
	return callAsync.apply(this, args);
}

/** @type {Delegate} */
function PROMISE_DELEGATE(...args) {
	this.promise = /** @type {PromiseDeledate<unknown[], unknown>} */ (
		this._createCall("promise")
	);
	return this.promise(...args);
}

/**
 * @param {FullTap} tap a registered tap
 * @param {string} name a tap name
 * @returns {boolean} true when `before` of `tap` names `name`
 */
const namesInBefore = (tap, name) => {
	const { before } = tap;
	if (typeof before === "string") return before.trim() === name;
	if (Array.isArray(before)) {
		for (const item of before) {
			if (typeof item === "string" && item.trim() === name) return true;
		}
	}
	return false;
};

/**
 * Inserts a tap that does not simply go at the end of the list. Kept out of
 * `Hook#_insert` so that the common append path stays small enough to inline.
 * @param {FullTap[]} taps the ordered taps list
 * @param {FullTap} item the tap to insert
 * @param {number} stage the stage of the tap, NaN already replaced with 0
 * @param {unknown} before the `before` option of the tap
 * @returns {void}
 */
const insertSlow = (taps, item, stage, before) => {
	const n = taps.length;
	// `i` starts at the furthest right the item may go: before the first
	// tap named in `before`, or at the very front if one of the names has
	// no tap (yet). Names are trimmed like tap names. `limit` is how far
	// right `before` lets the item go: a name with no tap doesn't limit it.
	let i = n;
	let limit = n;
	if (typeof before === "string") {
		const name = before.trim();
		i = 0;
		for (let j = 0; j < n; j++) {
			if (taps[j].name === name) {
				i = j;
				limit = j;
				break;
			}
		}
	} else if (Array.isArray(before) && before.length > 0) {
		const names = new Set(
			before.map((name) => (typeof name === "string" ? name.trim() : name))
		);
		i = 0;
		let first = -1;
		for (let j = 0; j < n; j++) {
			const { name } = taps[j];
			if (names.has(name)) {
				if (first === -1) first = j;
				names.delete(name);
				if (names.size === 0) {
					i = first;
					break;
				}
			}
		}
		// A name with a tap limits the item even when another name has none.
		if (first !== -1) limit = first;
	}

	// From there, move left past taps of a higher stage.
	while (i > 0 && (taps[i - 1].stage || 0) > stage) i--;

	// Taps registered earlier with this tap in their `before` stay in front
	// of it. Its own `before`, when it names a tap, still wins: then both
	// can't hold.
	for (let j = n - 1; j >= i; j--) {
		if (namesInBefore(taps[j], item.name)) {
			i = Math.min(j + 1, limit);
			break;
		}
	}

	if (i === n) {
		taps[n] = item;
	} else {
		taps.splice(i, 0, item);
	}
};

/**
 * Descriptors replaced by `Hook#intercept` calls that are still running, so
 * that a nested call on the same hook can't lose the result of an outer one:
 * pairs of a hook and its replaced descriptor -> replacement map, innermost
 * last. It is only as long as `intercept` calls are nested, and a plain array
 * is cheaper to update than a `WeakMap`.
 * @type {unknown[]}
 */
const TAP_REPLACEMENTS = [];

/**
 * @param {Map<FullTap, FullTap>} replacements replaced descriptor -> its replacement
 * @param {FullTap} tap a tap descriptor
 * @returns {FullTap} the descriptor that currently stands for `tap`
 */
const currentTap = (replacements, tap) => {
	if (replacements.size === 0) return tap;
	let next = replacements.get(tap);
	while (next !== undefined) {
		tap = next;
		next = replacements.get(tap);
	}
	return tap;
};

/**
 * @template T
 * @template R
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 */
class Hook {
	/**
	 * @param {ArgumentNames<AsArray<T>>=} args argument names of the hook (used for code generation)
	 * @param {string=} name name of the hook
	 */
	constructor(
		args = /** @type {ArgumentNames<AsArray<T>>} */ (
			/** @type {unknown} */ ([])
		),
		name = undefined
	) {
		/**
		 * @private
		 * @type {ArgumentNames<AsArray<T>>}
		 */
		this._args = args;
		/** @type {string | undefined} */
		this.name = name;
		/** @type {FullTap[]} */
		this.taps = [];
		/** @type {HookInterceptor<T, R, AdditionalOptions>[]} */
		this.interceptors = [];
		/**
		 * @private
		 * @type {CallDelegate<T, R> | undefined}
		 */
		this._call = /** @type {CallDelegate<T, R>} */ (CALL_DELEGATE);
		/** @type {CallDelegate<T, R> | undefined} */
		this.call = /** @type {CallDelegate<T, R>} */ (CALL_DELEGATE);
		/**
		 * @private
		 * @type {CallAsyncDelegate<T, R>}
		 */
		this._callAsync = /** @type {CallAsyncDelegate<T, R>} */ (
			CALL_ASYNC_DELEGATE
		);
		/** @type {CallAsyncDelegate<T, R>} */
		this.callAsync = /** @type {CallAsyncDelegate<T, R>} */ (
			CALL_ASYNC_DELEGATE
		);
		/**
		 * @private
		 * @type {PromiseDeledate<T, R>}
		 */
		this._promise = /** @type {PromiseDeledate<T, R>} */ (PROMISE_DELEGATE);
		/** @type {PromiseDeledate<T, R>} */
		this.promise = /** @type {PromiseDeledate<T, R>} */ (PROMISE_DELEGATE);
		/** @type {EXPECTED_FUNCTION[] | undefined} */
		this._x = undefined;
		/** @type {FullTap[] | undefined} */
		this._taps = undefined;
		/**
		 * Counts the changes to the taps and interceptors that a compiled
		 * function may have seen. Odd once a function is compiled, so that a
		 * change before that doesn't have to count.
		 * @private
		 * @type {number}
		 */
		this._version = 0;

		// eslint-disable-next-line no-self-assign
		this.compile = this.compile;
		// eslint-disable-next-line no-self-assign
		this.tap = this.tap;
		// eslint-disable-next-line no-self-assign
		this.tapAsync = this.tapAsync;
		// eslint-disable-next-line no-self-assign
		this.tapPromise = this.tapPromise;
	}

	/**
	 * @abstract
	 * @param {CompileOptions<T, R, AdditionalOptions>} _options compile options
	 * @returns {EXPECTED_FUNCTION} the compiled call function
	 */
	compile(_options) {
		throw new Error("Abstract: should be overridden");
	}

	/**
	 * Not private to TypeScript, as the delegates call it.
	 * @param {"sync" | "async" | "promise"} type the call type
	 * @returns {EXPECTED_FUNCTION} the compiled call function
	 */
	_createCall(type) {
		this._version |= 1;
		return this.compile({
			taps: this.taps,
			interceptors: this.interceptors,
			args: this._args,
			type,
			version: this._version
		});
	}

	/**
	 * @private
	 * @param {"sync" | "async" | "promise"} type the tap type
	 * @param {string | (Tap & IfSet<AdditionalOptions>)} options name or full tap options
	 * @param {EXPECTED_FUNCTION} fn callback registered with the tap
	 * @returns {void}
	 */
	_tap(type, options, fn) {
		if (typeof options === "string") {
			// Fast path: a string options ("name") is by far the most common
			// case. Build the final descriptor in a single allocation instead
			// of creating `{ name }` and then `Object.assign`ing it.
			const name = options.trim();
			if (name === "") {
				throw new Error("Missing name for tap");
			}
			options =
				/** @type {FullTap & IfSet<AdditionalOptions>} */
				({ type, fn, name });
		} else {
			if (typeof options !== "object" || options === null) {
				throw new Error("Invalid tap options");
			}
			let { name } = options;
			if (typeof name === "string") {
				name = name.trim();
			}
			if (typeof name !== "string" || name === "") {
				throw new Error("Missing name for tap");
			}
			if (
				typeof (/** @type {{ context?: unknown }} */ (options).context) !==
				"undefined"
			) {
				deprecateContext();
			}
			// Fast path: only `name` is set. Build the descriptor as a literal
			// so `_insert` and downstream consumers see the same hidden class
			// as the string-options path, avoiding a polymorphic call site.
			// Scan with `for...in` (cheaper than allocating `Object.keys`)
			// to verify no other user-provided properties exist - e.g.
			// webpack's `additionalAssets` - otherwise they'd be dropped.
			// `for...in` doesn't visit symbol keys, but `Object.assign` below
			// copies them, so they have to be checked for separately.
			let onlyName = true;
			for (const key in options) {
				if (key !== "name") {
					onlyName = false;
					break;
				}
			}
			if (onlyName && Object.getOwnPropertySymbols(options).length === 0) {
				options =
					/** @type {FullTap & IfSet<AdditionalOptions>} */
					({ type, fn, name });
			} else {
				// Preserve previous precedence: user-provided keys win over the internal `type`/`fn`.
				options = Object.assign({ type, fn }, options);
				// Set the trimmed name on the copy, never on the caller's object
				// (it may be frozen, and it is not ours to modify).
				options.name = name;
			}
		}
		options = this._runRegisterInterceptors(
			/** @type {FullTap & IfSet<AdditionalOptions>} */
			(options)
		);
		this._insert(
			/** @type {FullTap & IfSet<AdditionalOptions>} */
			(options)
		);
	}

	/**
	 * @param {string | (Tap & IfSet<AdditionalOptions>)} options tap name or full tap options
	 * @param {(...args: AsArray<T>) => R} fn the function to register
	 * @returns {void}
	 */
	tap(options, fn) {
		this._tap("sync", options, fn);
	}

	/**
	 * @param {string | (Tap & IfSet<AdditionalOptions>)} options tap name or full tap options
	 * @param {(...args: Append<AsArray<T>, InnerCallback<Error, R>>) => void} fn the function to register
	 * @returns {void}
	 */
	tapAsync(options, fn) {
		this._tap("async", options, fn);
	}

	/**
	 * @param {string | (Tap & IfSet<AdditionalOptions>)} options tap name or full tap options
	 * @param {(...args: AsArray<T>) => Promise<R>} fn the function to register
	 * @returns {void}
	 */
	tapPromise(options, fn) {
		this._tap("promise", options, fn);
	}

	/**
	 * @private
	 * @param {FullTap & IfSet<AdditionalOptions>} options the tap descriptor
	 * @returns {FullTap & IfSet<AdditionalOptions>} possibly transformed options
	 */
	_runRegisterInterceptors(options) {
		const { interceptors } = this;
		// Common case: no interceptors.
		if (interceptors.length === 0) return options;
		// Don't cache `length`: a `register` may call `intercept` on this hook,
		// and the new interceptor has to see the tap being registered too.
		for (let i = 0; i < interceptors.length; i++) {
			const interceptor = interceptors[i];
			if (interceptor.register) {
				const newOptions = interceptor.register(options);
				if (newOptions !== undefined) {
					options = newOptions;
				}
			}
		}
		return options;
	}

	/**
	 * @param {TapOptions & IfSet<AdditionalOptions>} options the options to merge into each tap
	 * @returns {Omit<this, "call" | "callAsync" | "promise" | "taps" | "interceptors">} a wrapper that pre-applies the options
	 */
	withOptions(options) {
		/**
		 * @param {string | (TapOptions & IfSet<AdditionalOptions>)} opt options
		 * @returns {Tap & IfSet<AdditionalOptions>} merged options
		 */
		const mergeOptions = (opt) =>
			/** @type {Tap & IfSet<AdditionalOptions>} */ (
				Object.assign(
					{},
					options,
					typeof opt === "string" ? { name: opt } : opt
				)
			);

		return /** @type {Omit<this, "call" | "callAsync" | "promise" | "taps" | "interceptors">} */ ({
			name: this.name,
			tap: (opt, fn) => this.tap(mergeOptions(opt), fn),
			// A method that cannot take a tap is handed on as it is, so a
			// `MultiHook` over views still sees it before registering anything.
			tapAsync:
				getUnsupportedReason(this.tapAsync, "tapAsync") === undefined
					? (opt, fn) => this.tapAsync(mergeOptions(opt), fn)
					: this.tapAsync,
			tapPromise:
				getUnsupportedReason(this.tapPromise, "tapPromise") === undefined
					? (opt, fn) => this.tapPromise(mergeOptions(opt), fn)
					: this.tapPromise,
			intercept: (interceptor) => this.intercept(interceptor),
			isUsed: () => this.isUsed(),
			withOptions: (opt) => this.withOptions(mergeOptions(opt))
		});
	}

	/**
	 * @returns {boolean} true if the hook has any taps or interceptors registered
	 */
	isUsed() {
		return this.taps.length > 0 || this.interceptors.length > 0;
	}

	/**
	 * @param {HookInterceptor<T, R, AdditionalOptions>} interceptor the interceptor to register
	 * @returns {void}
	 */
	intercept(interceptor) {
		this._resetCompilation();
		// Use the stored copy, as later taps and the compiled code do.
		interceptor = Object.assign({}, interceptor);
		this.interceptors.push(interceptor);
		if (interceptor.register && this.taps.length > 0) {
			// `register` may tap this hook, which inserts into `this.taps`,
			// or call `intercept` again, which replaces descriptors in it.
			// Walk a snapshot and follow each tap to its current descriptor
			// and position. Taps added meanwhile are not visited again: `_tap`
			// has already passed them to this interceptor.
			/** @type {Map<FullTap, FullTap> | undefined} */
			let replaced;
			for (let i = TAP_REPLACEMENTS.length - 2; i >= 0; i -= 2) {
				if (TAP_REPLACEMENTS[i] === this) {
					replaced = /** @type {Map<FullTap, FullTap>} */ (
						TAP_REPLACEMENTS[i + 1]
					);
					break;
				}
			}
			const outermost = replaced === undefined;
			if (outermost) {
				replaced = new Map();
				TAP_REPLACEMENTS.push(this, replaced);
			}
			const replacements = /** @type {Map<FullTap, FullTap>} */ (replaced);
			const taps = [...this.taps];
			try {
				for (let i = 0; i < taps.length; i++) {
					const tap = currentTap(replacements, taps[i]);
					/** @type {FullTap | void} */
					const newTap = interceptor.register(
						/** @type {FullTap & IfSet<AdditionalOptions>} */ (tap)
					);
					// Same rule as in `_runRegisterInterceptors`: `undefined`
					// keeps the tap.
					if (newTap === undefined) continue;
					// `register` itself may have replaced the tap.
					const current = currentTap(replacements, tap);
					if (newTap === current) continue;
					const index =
						this.taps[i] === current ? i : this.taps.indexOf(current);
					if (index === -1) continue;
					this.taps[index] = newTap;
					// `newTap` has no entry of its own afterwards, so the
					// replacement chains can't form a cycle.
					replacements.delete(newTap);
					replacements.set(current, newTap);
				}
			} finally {
				if (outermost) TAP_REPLACEMENTS.length -= 2;
			}
		}
	}

	/**
	 * @private
	 * @returns {void}
	 */
	_resetCompilation() {
		// A function compiled earlier can still be referenced from outside
		// (`hook.call.bind(hook)`). It checks this version before it runs.
		if ((this._version & 1) !== 0) this._version++;
		this.call = this._call;
		this.callAsync = this._callAsync;
		this.promise = this._promise;
	}

	/**
	 * @private
	 * @param {FullTap & IfSet<AdditionalOptions>} item the tap to insert into the ordered taps list
	 * @returns {void}
	 */
	_insert(item) {
		this._resetCompilation();
		const { taps } = this;
		// `|| 0` turns a NaN stage into the default stage 0, the same way
		// the stages of the already inserted taps are read below.
		const stage = (typeof item.stage === "number" && item.stage) || 0;

		// Fast path: the overwhelmingly common `hook.tap("name", fn)` case
		// has no `before` and default stage 0. If the list is empty or the
		// last tap's stage is <= the new item's stage the item belongs at
		// the end - append in O(1). Everything else is in `insertSlow`, so
		// this stays small.
		if (!(typeof item.before === "string" || Array.isArray(item.before))) {
			const n = taps.length;
			if (n === 0 || (taps[n - 1].stage || 0) <= stage) {
				taps[n] = item;
				return;
			}
		}

		insertSlow(taps, item, stage, item.before);
	}
}

Object.setPrototypeOf(Hook.prototype, null);

module.exports = Hook;
