// Type tests for `tapable.d.ts`, checked by `npm run lint:types`.
// Every `@ts-expect-error` must still be an error, and everything else must
// type-check, so a change to the typings that breaks existing usage, or that
// stops rejecting wrong usage, fails the lint.
// Findings of the tapable-20261129-005 scan are referenced by their id.

import tapable, {
	AsyncParallelBailHook,
	AsyncParallelHook,
	AsyncSeriesBailHook,
	AsyncSeriesHook,
	AsyncSeriesLoopHook,
	AsyncSeriesWaterfallHook,
	type CompileOptions,
	type HookInterceptor,
	HookMap,
	MultiHook,
	SyncBailHook,
	SyncHook,
	SyncLoopHook,
	SyncWaterfallHook,
	type Tap,
	type TypedHookMap
} from "../../tapable";

/** Fails to compile unless `A` and `B` are the same type. */
type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
const assertType = <T extends true>(): T => true as T;

// --- Common usage keeps working -------------------------------------------

{
	const hook = new SyncHook<[number, string]>(["a", "b"], "name");
	hook.tap("A", (a, b) => {
		assertType<Equal<typeof a, number>>();
		assertType<Equal<typeof b, string>>();
	});
	hook.tap({ name: "B", stage: -1, before: "A" }, () => {});
	hook.call(1, "x");
	// @ts-expect-error wrong argument type
	hook.call("1", "x");
	// @ts-expect-error tapAsync on a sync hook
	hook.tapAsync("C", () => {});
}

{
	const hook = new AsyncSeriesHook<[string]>(["a"]);
	hook.tapAsync("A", (a, callback) => callback());
	hook.tapPromise("B", async () => {});
	hook.tap("C", () => {});
	hook.callAsync("x", (err) => {
		// VAN9OSWX: the callback is called with `null` on success
		assertType<Equal<typeof err, Error | null>>();
	});
	const promise: Promise<void> = hook.promise("x");
}

{
	const hook = new SyncWaterfallHook<[number]>(["n"]);
	hook.tap("A", (n) => n + 1);
	// A tap that returns `undefined` keeps the value.
	hook.tap("Keep", () => undefined);
	hook.tap("Log", (n) => {
		console.log(n);
	});
	// @ts-expect-error the value is a number
	hook.tap("Wrong", () => "1");
	const result: number = hook.call(1);
}

{
	const hook = new AsyncSeriesWaterfallHook<[string, number]>(["s", "n"]);
	hook.tapPromise("A", async (s) => s);
	hook.tapPromise("Keep", async () => undefined);
	hook.tapAsync("KeepAsync", (s, n, callback) => callback());
	hook.tap("KeepSync", () => undefined);
	// @ts-expect-error the value is a string
	hook.tapPromise("Wrong", async () => 1);
	hook.promise("x", 1).then((s: string) => s);
}

{
	const hooks = new HookMap((key: string) => new SyncHook<[number]>(["n"]));
	hooks.for("a").tap("A", (n: number) => {});
	const maybe: SyncHook<[number]> | undefined = hooks.get("a");
}

{
	const typed = null as unknown as TypedHookMap<{
		a: SyncHook<[number]>;
		b: AsyncSeriesHook<[string]>;
	}>;
	typed.for("a").call(1);
	typed.for("b").callAsync("x", () => {});
}

{
	new SyncHook();
	new SyncHook<[]>([]);
	new AsyncParallelHook<[]>();
	new SyncLoopHook<[]>();
	new AsyncSeriesBailHook<[number], string>(["n"]);
}

// --- Bail hooks (80Z0PS4F) -------------------------------------------------

{
	const hook = new SyncBailHook<[number], string>(["n"]);
	// Nothing bails when no tap returns a value.
	assertType<Equal<ReturnType<typeof hook.call>, string | undefined>>();
	const async = new AsyncParallelBailHook<[number], string>(["n"]);
	async.callAsync(1, (err, result) => {
		assertType<Equal<typeof result, string | undefined>>();
	});
}

// --- A `void` result stays `void` -----------------------------------------

{
	// A hook that ignores what its taps return takes a tap returning a value,
	// as a function type returning `void` does.
	const bail = new SyncBailHook<[number], void>(["n"]);
	bail.tap("A", () => true);
	assertType<Equal<ReturnType<typeof bail.call>, void>>();
	const maybe = new SyncBailHook<[number], boolean | void>(["n"]);
	maybe.tap("A", () => true);
	assertType<Equal<ReturnType<typeof maybe.call>, boolean | void>>();
	const asyncBail = new AsyncSeriesBailHook<[number], void>(["n"]);
	asyncBail.tap("A", () => true);
	const waterfall = new SyncWaterfallHook<[number], void>(["n"]);
	waterfall.tap("A", () => true);
	// A result that does not allow `undefined` still gains it.
	const strict = new SyncBailHook<[number], string>(["n"]);
	// @ts-expect-error a tap cannot return a number
	strict.tap("A", () => 1);
}

// --- Argument names (DREFCUUB, CodeRabbit #302) ----------------------------

{
	// @ts-expect-error a hook with arguments needs their names
	new SyncHook<[number]>();
	// @ts-expect-error one name per argument
	new SyncHook<[number, string]>(["a"]);
	// @ts-expect-error optional arguments need names too
	new AsyncSeriesHook<[string?]>([]);
	const hook = new AsyncSeriesHook<[string?]>(["a"]);
	hook.callAsync(undefined, () => {});
	// @ts-expect-error DXWJNPQB: the callback goes after the optional argument
	hook.callAsync(() => {});
}

// --- `before` (OWD9BL25) ---------------------------------------------------

{
	const hook = new SyncHook<[]>();
	hook.tap({ name: "A", before: ["B", "C"] }, () => {});
	hook.withOptions({ before: ["B"] }).tap("D", () => {});
}

// --- AsyncSeriesLoopHook (1QPUZYBJ) ----------------------------------------

{
	const hook = new AsyncSeriesLoopHook<[]>();
	// A tap restarts the loop by returning something other than undefined.
	hook.tap("A", () => true);
	hook.tapPromise("B", async () => true);
	hook.tapAsync("C", (callback) => callback(null, true));
}

// --- Variance (Z925O699) ---------------------------------------------------

{
	// A hook stays assignable to one with wider argument types, as before
	// 2.3.4. Interceptor `call` and `loop` are methods for this reason.
	const narrow = new SyncHook<[string]>(["s"]);
	const wide: SyncHook<[string | number]> = narrow;
	const interceptor: HookInterceptor<[string], void> = {
		call(s) {
			assertType<Equal<typeof s, string>>();
		},
		loop(s) {}
	};
	narrow.intercept(interceptor);
	// Register may return nothing to keep the tap.
	narrow.intercept({ register: () => {} });
}

// --- withOptions (EBEMD7LO, CodeRabbit #302) -------------------------------

{
	const hook = new SyncHook<[number]>(["n"]);
	const view = hook.withOptions({ stage: 1 });
	view.tap("A", () => {});
	view.withOptions({}).tap("B", () => {});
	// @ts-expect-error the wrapper has no taps
	view.taps;
	// @ts-expect-error the wrapper has no interceptors
	view.interceptors;
	// @ts-expect-error the wrapper can't be called
	view.call(1);
}

// --- MultiHook (024AXIO7, CodeRabbit #302) ---------------------------------

{
	const multi = new MultiHook([new SyncHook<[number]>(["n"])]);
	multi.tap("A", () => {});
	// @ts-expect-error tap needs a callback
	multi.tap("A");
	multi.intercept({ call: () => {} });
	const used: boolean = multi.isUsed();
	multi.hooks[0].call(1);
	const view = multi.withOptions({ stage: 1 });
	view.hooks[0].tap("B", () => {});
	// @ts-expect-error the wrapped hooks can't be called
	view.hooks[0].call(1);
}

// --- Exports (PTP9QZXI, 788XYY5W, XCVXZRR2) --------------------------------

{
	// The default import is the module itself.
	const hook: SyncHook<[]> = new tapable.SyncHook<[]>();
	// The hook classes are classes at runtime too.
	const isHook: boolean = hook instanceof SyncHook;
	// @ts-expect-error `Hook` is a type, not a value
	tapable.Hook;
}

// --- Subclassing a hook class ----------------------------------------------

{
	class CountingHook extends SyncHook<[number], void> {
		count = 0;

		tap(options: string | Tap, fn: (n: number) => void): void {
			this.count++;
			super.tap(options, fn);
		}
	}

	const hook = new CountingHook(["n"], "counting");
	hook.tap("A", (n) => {});
	hook.call(1);
	const { count } = hook;
	const isCounting: boolean = hook instanceof CountingHook;
	// @ts-expect-error the argument is a number
	hook.call("1");
}

{
	// A class extending a hook can override `compile` and call the original.
	class TracingHook extends AsyncSeriesHook<[number]> {
		compiled: string[] = [];

		compile(options: CompileOptions<[number], void>) {
			this.compiled.push(options.type);
			return super.compile(options);
		}
	}

	const hook = new TracingHook(["n"]);
	hook.tapPromise("A", async () => {});
	hook.promise(1);
	// The registration-only view has no `compile`.
	// @ts-expect-error not on a view
	hook.withOptions({ stage: 1 }).compile;

	// Taps carry the additional options, and `version` is passed too.
	class LabelHook extends SyncHook<[number], void, { label: string }> {
		compile(options: CompileOptions<[number], void, { label: string }>) {
			const labels: string[] = options.taps.map((tap) => tap.label ?? tap.name);
			// @ts-expect-error a tap registered by name has no label
			const first: string = options.taps[0].label;
			const { version }: { version?: number } = options;
			return super.compile(options);
		}
	}
	new LabelHook(["n"]).tap({ name: "A", label: "x" }, () => {});
}
