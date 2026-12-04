/*
	MIT License https://www.opensource.org/licenses/mit-license.php
	Author Tobias Koppers @sokra
*/
"use strict";

/** @import { EXPECTED_ANY } from "./Hook.js" */

// The types of the public API, re-exported from the entry point. `@import`
// only brings a type into a file, so they are declared with `@typedef`.
/**
 * @template {number} T
 * @template U
 * @typedef {import("./Hook").FixedSizeArray<T, U>} FixedSizeArray
 */
/**
 * @template {number} T
 * @typedef {import("./Hook").Measure<T>} Measure
 */
/**
 * @template {EXPECTED_ANY[]} T
 * @template U
 * @typedef {import("./Hook").Append<T, U>} Append
 */
/**
 * @template T
 * @typedef {import("./Hook").AsArray<T>} AsArray
 */
/** @typedef {import("./Hook").UnsetAdditionalOptions} UnsetAdditionalOptions */
/**
 * @template X
 * @typedef {import("./Hook").IfSet<X>} IfSet
 */
/**
 * @template E
 * @template T
 * @typedef {import("./Hook").Callback<E, T>} Callback
 */
/**
 * @template E
 * @template T
 * @typedef {import("./Hook").InnerCallback<E, T>} InnerCallback
 */
/** @typedef {import("./Hook").FullTap} FullTap */
/** @typedef {import("./Hook").Tap} Tap */
/** @typedef {import("./Hook").TapOptions} TapOptions */
/**
 * @template T
 * @template R
 * @template [AdditionalOptions=UnsetAdditionalOptions]
 * @typedef {import("./Hook").HookInterceptor<T, R, AdditionalOptions>} HookInterceptor
 */
/**
 * @template {EXPECTED_ANY[]} T
 * @typedef {import("./Hook").ArgumentNames<T>} ArgumentNames
 */
/**
 * @template H
 * @template [K=EXPECTED_ANY]
 * @typedef {import("./HookMap").HookFactory<H, K>} HookFactory
 */
/**
 * @template H
 * @template [K=EXPECTED_ANY]
 * @typedef {import("./HookMap").HookMapInterceptor<H, K>} HookMapInterceptor
 */

module.exports.AsyncParallelBailHook = require("./AsyncParallelBailHook");
module.exports.AsyncParallelHook = require("./AsyncParallelHook");
module.exports.AsyncSeriesBailHook = require("./AsyncSeriesBailHook");
module.exports.AsyncSeriesHook = require("./AsyncSeriesHook");
module.exports.AsyncSeriesLoopHook = require("./AsyncSeriesLoopHook");
module.exports.AsyncSeriesWaterfallHook = require("./AsyncSeriesWaterfallHook");
module.exports.HookMap = require("./HookMap");
module.exports.MultiHook = require("./MultiHook");
module.exports.SyncBailHook = require("./SyncBailHook");
module.exports.SyncHook = require("./SyncHook");
module.exports.SyncLoopHook = require("./SyncLoopHook");
module.exports.SyncWaterfallHook = require("./SyncWaterfallHook");
module.exports.__esModule = true;

// `__esModule` makes a default import transpiled to CommonJS read `default`.
// Not enumerable, so the exports stay serializable and list only the hooks.
Object.defineProperty(module.exports, "default", { value: module.exports });
