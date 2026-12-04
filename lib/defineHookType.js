/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

const Hook = require("./Hook");
const { unsupportedTap } = require("./unsupportedTap");

/** @import { EXPECTED_ANY, EXPECTED_FUNCTION } from "./Hook.js" */
/** @import HookCodeFactory from "./HookCodeFactory.js" */
/** @typedef {import("./Hook").CompileOptions<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} CompileOptions */

/**
 * @typedef {object} HookTypeOptions
 * @property {string} name the name of the hook type, e.g. `SyncHook`
 * @property {HookCodeFactory} factory generates the code that calls the taps
 * @property {boolean} sync true for a hook that takes only `tap` and has no `callAsync` or `promise`
 * @property {boolean=} waterfall true for a waterfall hook, which needs at least one argument name
 * @property {EXPECTED_FUNCTION=} parent the hook type that `instanceof` treats as the parent, e.g. `SyncHook` for `SyncBailHook`
 */

// The methods the `Hook` constructor copies onto every hook. They stay own
// properties for a fixed layout, so a subclass's versions are copied in too.
const OWN_METHODS = /** @type {const} */ ([
	"compile",
	"tap",
	"tapAsync",
	"tapPromise"
]);

// The methods a hook replaces with its compiled function on the first call.
// A subclass's own versions would never run.
const COMPILED_METHODS = /** @type {const} */ ([
	"call",
	"callAsync",
	"promise"
]);

/**
 * Finds a property on a prototype chain that ends in `Hook.prototype`, which
 * defines every one of `OWN_METHODS`.
 * @param {object} prototype the prototype to look on, with its chain
 * @param {string} key one of `OWN_METHODS`
 * @returns {PropertyDescriptor} the property's descriptor
 */
const findDescriptor = (prototype, key) => {
	let current = prototype;
	let descriptor = Object.getOwnPropertyDescriptor(current, key);
	while (descriptor === undefined) {
		current = Object.getPrototypeOf(current);
		descriptor = Object.getOwnPropertyDescriptor(current, key);
	}
	return descriptor;
};

/**
 * Builds the constructor of a hook type, such as `SyncHook`.
 *
 * Every hook it creates is a `Hook` with the same own properties in the same
 * order, whichever type it is, so V8 gives all of them one hidden class and
 * the code they share sees a single shape. The type sets only `constructor`,
 * `compile` and the methods it does not support, and an async type removes
 * `call`.
 *
 * A class can extend the type. Only its instances get its prototype, so
 * their own methods apply, and plain hooks keep the shared shape.
 * @param {HookTypeOptions} options the hook type
 * @returns {EXPECTED_FUNCTION} the constructor
 */
const defineHookType = ({ name, factory, sync, waterfall, parent }) => {
	/**
	 * @this {Hook<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>}
	 * @param {CompileOptions} options compile options
	 * @returns {EXPECTED_FUNCTION} the compiled call function
	 */
	function compile(options) {
		factory.setup(this, options);
		return factory.create(options);
	}

	const tapAsync = sync
		? unsupportedTap(`tapAsync is not supported on a ${name}`)
		: undefined;
	const tapPromise = sync
		? unsupportedTap(`tapPromise is not supported on a ${name}`)
		: undefined;

	/**
	 * Moves a subclass's instance onto the subclass's prototype. Only
	 * subclasses and calls without `new` get here, so plain hooks keep the
	 * shared shape.
	 * @param {EXPECTED_ANY} hook the new hook
	 * @param {EXPECTED_FUNCTION | undefined} Subclass the class extending the type, if any
	 * @returns {EXPECTED_ANY} the hook
	 */
	const extend = (hook, Subclass) => {
		// Called without `new`.
		if (Subclass === undefined) return hook;
		for (const key of COMPILED_METHODS) {
			if (key in Subclass.prototype) {
				throw new Error(
					`${Subclass.name} cannot override ${key}, which ${name} replaces with its compiled function; override compile or add an interceptor instead`
				);
			}
		}
		hook.constructor = Subclass;
		Object.setPrototypeOf(hook, Subclass.prototype);
		for (const key of OWN_METHODS) {
			const descriptor = findDescriptor(Subclass.prototype, key);
			if (descriptor.get !== undefined) {
				// An accessor runs on the instance, as it would without the
				// own slot.
				delete hook[key];
			} else {
				hook[key] = Subclass.prototype[key];
			}
		}
		return hook;
	};

	// One constructor per kind keeps the hot path free of branches. Each
	// refers to itself by its own name, which needs no TDZ check.
	/**
	 * @param {readonly string[]=} args argument names of the hook
	 * @param {string=} hookName name of the hook
	 * @returns {Hook<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} a new hook
	 */
	function SyncHookType(args = [], hookName = undefined) {
		if (waterfall && args.length < 1) {
			throw new Error("Waterfall hooks must have at least one argument");
		}
		const hook = /** @type {EXPECTED_ANY} */ (
			new Hook(/** @type {EXPECTED_ANY} */ (args), hookName)
		);
		hook.constructor = SyncHookType;
		hook.tapAsync = tapAsync;
		hook.tapPromise = tapPromise;
		hook.compile = compile;
		if (new.target !== SyncHookType) {
			return extend(hook, new.target);
		}
		return hook;
	}

	/**
	 * @param {readonly string[]=} args argument names of the hook
	 * @param {string=} hookName name of the hook
	 * @returns {Hook<EXPECTED_ANY, EXPECTED_ANY, EXPECTED_ANY>} a new hook
	 */
	function AsyncHookType(args = [], hookName = undefined) {
		if (waterfall && args.length < 1) {
			throw new Error("Waterfall hooks must have at least one argument");
		}
		const hook = /** @type {EXPECTED_ANY} */ (
			new Hook(/** @type {EXPECTED_ANY} */ (args), hookName)
		);
		hook.constructor = AsyncHookType;
		hook.compile = compile;
		hook._call = undefined;
		hook.call = undefined;
		if (new.target !== AsyncHookType) {
			return extend(hook, new.target);
		}
		return hook;
	}

	const HookType = sync ? SyncHookType : AsyncHookType;

	Object.defineProperty(HookType, "name", { value: name });

	const parentPrototype = parent ? parent.prototype : Hook.prototype;
	// Holds what each hook gets as own properties, so a subclass's `super`
	// calls reach the same methods.
	HookType.prototype = Object.create(parentPrototype, {
		constructor: { value: HookType, writable: true, configurable: true },
		compile: { value: compile, writable: true, configurable: true }
	});
	if (sync) {
		HookType.prototype.tapAsync = tapAsync;
		HookType.prototype.tapPromise = tapPromise;
	}

	// A plain hook's prototype is `Hook.prototype`, so the default check
	// would miss it; it is told apart by its `constructor`. A class
	// extending the type inherits this method and gets the default check.
	// eslint-disable-next-line n/no-unsupported-features/es-builtins
	Object.defineProperty(HookType, Symbol.hasInstance, {
		/**
		 * @this {EXPECTED_FUNCTION}
		 * @param {unknown} hook value to check
		 * @returns {boolean} true when `hook` was created by this type or a type below it
		 */
		value(hook) {
			if (this !== HookType) {
				// eslint-disable-next-line n/no-unsupported-features/es-builtins
				return Function.prototype[Symbol.hasInstance].call(this, hook);
			}
			if (!(hook instanceof Hook)) return false;
			const Type = /** @type {EXPECTED_ANY} */ (hook).constructor;
			return (
				Type === HookType ||
				(typeof Type === "function" &&
					Object.prototype.isPrototypeOf.call(
						HookType.prototype,
						Type.prototype
					))
			);
		}
	});

	return HookType;
};

module.exports = defineHookType;
