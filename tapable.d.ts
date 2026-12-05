type FixedSizeArray<T extends number, U> = T extends 0
	? void[]
	: ReadonlyArray<U> & {
			0: U;
			length: T;
		};
type Measure<T extends number> = T extends 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
	? T
	: never;
type Append<T extends any[], U> = {
	0: [U];
	1: [T[0], U];
	2: [T[0], T[1], U];
	3: [T[0], T[1], T[2], U];
	4: [T[0], T[1], T[2], T[3], U];
	5: [T[0], T[1], T[2], T[3], T[4], U];
	6: [T[0], T[1], T[2], T[3], T[4], T[5], U];
	7: [T[0], T[1], T[2], T[3], T[4], T[5], T[6], U];
	8: [T[0], T[1], T[2], T[3], T[4], T[5], T[6], T[7], U];
}[Measure<Required<T>["length"]>];
type AsArray<T> = T extends any[] ? T : [T];

declare class UnsetAdditionalOptions {
	_UnsetAdditionalOptions: true;
}
type IfSet<X> = X extends UnsetAdditionalOptions ? {} : X;

type Callback<E, T> = (error: E | null, result?: T) => void;
type InnerCallback<E, T> = (error?: E | null | false, result?: T) => void;

type FullTap = Tap & {
	type: "sync" | "async" | "promise";
	fn: Function;
};

type Tap = TapOptions & {
	name: string;
};

type TapOptions = {
	before?: string | string[];
	stage?: number;
};

interface HookInterceptor<T, R, AdditionalOptions = UnsetAdditionalOptions> {
	name?: string;
	tap?: (tap: FullTap & IfSet<AdditionalOptions>) => void;
	// Methods, so that a hook stays assignable to one with wider argument types.
	call?(...args: AsArray<T>): void;
	loop?(...args: AsArray<T>): void;
	error?: (err: Error) => void;
	result?: (result: R) => void;
	done?: () => void;
	// Returning nothing keeps the tap as it is.
	register?: (
		tap: FullTap & IfSet<AdditionalOptions>
	) => (FullTap & IfSet<AdditionalOptions>) | void;
}

// Optional arguments need names too: the generated function reads the
// callback of `callAsync` right after the named arguments.
type ArgumentNames<T extends any[]> = FixedSizeArray<
	Required<T>["length"],
	string
>;
// The argument names can only be omitted when the hook takes no arguments
// (`T` is `[]` or `void`) or is untyped (`T` is not given or `any`).
// `[any]` is ruled out first, as it would otherwise match `[void]`.
type ConstructorArguments<T> = unknown extends T
	? [args?: ArgumentNames<AsArray<T>>, name?: string]
	: unknown extends AsArray<T>[0]
		? [args: ArgumentNames<AsArray<T>>, name?: string]
		: AsArray<T> extends [] | [void]
			? [args?: ArgumentNames<AsArray<T>>, name?: string]
			: [args: ArgumentNames<AsArray<T>>, name?: string];

// `R`, or `R | undefined` when `R` does not already allow `undefined`. A
// `void` result stays `void`, so a tap returning a value still fits a hook
// that ignores it.
type OrUndefined<R> = undefined extends R ? R : R | undefined;

// What a hook passes to `compile`, which builds its `call`, `callAsync` or
// `promise` function.
type CompileOptions<T, R, AdditionalOptions = UnsetAdditionalOptions> = {
	// A tap registered by name alone has none of the additional options.
	taps: (FullTap & Partial<IfSet<AdditionalOptions>>)[];
	interceptors: HookInterceptor<T, R, AdditionalOptions>[];
	args: ArgumentNames<AsArray<T>>;
	type: "sync" | "async" | "promise";
	version?: number;
};

// What `withOptions` returns: only the methods that register taps.
type HookView<H> = Omit<
	H,
	"call" | "callAsync" | "promise" | "taps" | "interceptors" | "compile"
>;

declare class Hook<T, R, AdditionalOptions = UnsetAdditionalOptions> {
	constructor(...args: ConstructorArguments<T>);
	name: string | undefined;
	interceptors: HookInterceptor<T, R, AdditionalOptions>[];
	taps: FullTap[];
	intercept(interceptor: HookInterceptor<T, R, AdditionalOptions>): void;
	isUsed(): boolean;
	callAsync(...args: Append<AsArray<T>, Callback<Error, R>>): void;
	promise(...args: AsArray<T>): Promise<R>;
	tap(
		options: string | (Tap & IfSet<AdditionalOptions>),
		fn: (...args: AsArray<T>) => R
	): void;
	withOptions(options: TapOptions & IfSet<AdditionalOptions>): HookView<this>;
	// Builds the function a call runs; a class extending a hook can override it.
	compile(options: CompileOptions<T, R, AdditionalOptions>): Function;
}

export class SyncHook<
	T,
	R = void,
	AdditionalOptions = UnsetAdditionalOptions
> extends Hook<T, R, AdditionalOptions> {
	// A `SyncHook` ignores what its taps return, and its `call` returns
	// `undefined`; `R` matters for the hooks that extend it.
	call(...args: AsArray<T>): R;
}

export class SyncBailHook<
	T,
	R,
	AdditionalOptions = UnsetAdditionalOptions
> extends SyncHook<T, OrUndefined<R>, AdditionalOptions> {
	// `result` is only called with the value a tap bailed with, never `undefined`
	intercept(interceptor: HookInterceptor<T, R, AdditionalOptions>): void;
}
export class SyncLoopHook<
	T,
	AdditionalOptions = UnsetAdditionalOptions
> extends SyncHook<T, void, AdditionalOptions> {}
export class SyncWaterfallHook<
	T,
	R = AsArray<T>[0],
	AdditionalOptions = UnsetAdditionalOptions
> extends SyncHook<T, R, AdditionalOptions> {
	// A waterfall hook needs at least one argument.
	constructor(args: ArgumentNames<AsArray<T>>, name?: string);
	// A tap that returns `undefined` keeps the value for the next one.
	tap(
		options: string | (Tap & IfSet<AdditionalOptions>),
		fn: (...args: AsArray<T>) => OrUndefined<R>
	): void;
}

declare class AsyncHook<
	T,
	R,
	AdditionalOptions = UnsetAdditionalOptions,
	TapResult = R
> extends Hook<T, R, AdditionalOptions> {
	tapAsync(
		options: string | (Tap & IfSet<AdditionalOptions>),
		fn: (...args: Append<AsArray<T>, InnerCallback<Error, TapResult>>) => void
	): void;
	tapPromise(
		options: string | (Tap & IfSet<AdditionalOptions>),
		fn: (...args: AsArray<T>) => Promise<TapResult>
	): void;
}

export class AsyncParallelHook<
	T,
	AdditionalOptions = UnsetAdditionalOptions
> extends AsyncHook<T, void, AdditionalOptions> {}
export class AsyncParallelBailHook<
	T,
	R,
	AdditionalOptions = UnsetAdditionalOptions
> extends AsyncHook<T, OrUndefined<R>, AdditionalOptions> {
	// `result` is only called with the value a tap bailed with, never `undefined`
	intercept(interceptor: HookInterceptor<T, R, AdditionalOptions>): void;
}
export class AsyncSeriesHook<
	T,
	AdditionalOptions = UnsetAdditionalOptions
> extends AsyncHook<T, void, AdditionalOptions> {}
export class AsyncSeriesBailHook<
	T,
	R,
	AdditionalOptions = UnsetAdditionalOptions
> extends AsyncHook<T, OrUndefined<R>, AdditionalOptions> {
	// `result` is only called with the value a tap bailed with, never `undefined`
	intercept(interceptor: HookInterceptor<T, R, AdditionalOptions>): void;
}
export class AsyncSeriesLoopHook<
	T,
	AdditionalOptions = UnsetAdditionalOptions
> extends AsyncHook<T, void, AdditionalOptions, any> {}
export class AsyncSeriesWaterfallHook<
	T,
	R = AsArray<T>[0],
	AdditionalOptions = UnsetAdditionalOptions
> extends AsyncHook<T, R, AdditionalOptions, OrUndefined<R>> {
	// A waterfall hook needs at least one argument.
	constructor(args: ArgumentNames<AsArray<T>>, name?: string);
	// A tap that returns `undefined` keeps the value for the next one.
	tap(
		options: string | (Tap & IfSet<AdditionalOptions>),
		fn: (...args: AsArray<T>) => OrUndefined<R>
	): void;
}

type HookFactory<H, K = any> = (key: K) => H;

interface HookMapInterceptor<H, K = any> {
	factory?: (key: K, hook: H) => H;
}

export class HookMap<H> {
	constructor(factory: HookFactory<H>, name?: string);
	name: string | undefined;
	get(key: any): H | undefined;
	for(key: any): H;
	intercept(interceptor: HookMapInterceptor<H>): void;
}

/**
 * A `HookMap` whose keys are typed: each key `K` of `M` maps to the hook `M[K]`.
 * It is a type only, for annotating a `HookMap`; create one with `new HookMap()`.
 */
export interface TypedHookMap<M extends object> {
	name: string | undefined;
	get<K extends keyof M>(key: K): M[K] | undefined;
	for<K extends keyof M>(key: K): M[K];
	intercept(interceptor: HookMapInterceptor<M[keyof M], keyof M>): void;
}

export class MultiHook<H> {
	constructor(hooks: H[], name?: string);
	hooks: H[];
	name: string | undefined;
	tap(options: string | Tap, fn: Function): void;
	// `tapAsync` and `tapPromise` throw, tapping no hook, unless every hook
	// takes them: a sync hook takes only `tap`.
	tapAsync(options: string | Tap, fn: Function): void;
	tapPromise(options: string | Tap, fn: Function): void;
	isUsed(): boolean;
	intercept(interceptor: HookInterceptor<any, any, any>): void;
	// The hooks of the result are the registration-only views that each
	// hook's `withOptions` returns.
	withOptions(options: TapOptions): MultiHook<HookView<H>>;
}

// An export list turns off the implicit export of every declaration in this
// file. The helpers are exported as types only: `Hook`, `AsyncHook` and
// `UnsetAdditionalOptions` are classes here, but `lib/index.js` exports no such
// values.
export type {
	FixedSizeArray,
	Measure,
	Append,
	AsArray,
	UnsetAdditionalOptions,
	IfSet,
	Callback,
	InnerCallback,
	FullTap,
	Tap,
	TapOptions,
	HookInterceptor,
	ArgumentNames,
	CompileOptions,
	HookView,
	Hook,
	AsyncHook,
	HookFactory,
	HookMapInterceptor
};
