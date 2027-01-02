/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

// Runs the tests, which are written for `node:test`, under Jest on Node.js
// versions without a usable `node:test` (mapped in `jest.config.js`). Only the
// parts of the `node:test` API that the tests use are provided.
//
// Snapshots are read from the `node:test` snapshot files, so there is a single
// set of snapshots. They can only be updated with `node --test`.

const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

/** @type {string[]} */
const suiteNames = [];

/** @type {Record<string, string> | undefined} */
let snapshots;

/** @type {Map<string, number>} */
const snapshotCounts = new Map();

/**
 * @returns {Record<string, string>} snapshots of the running test file
 */
const readSnapshots = () => {
	if (snapshots === undefined) {
		const file = `${global.expect.getState().testPath}.snapshot`;
		snapshots = {};
		if (fs.existsSync(file)) {
			// A snapshot file is a CommonJS module assigning to `exports`.
			vm.runInNewContext(fs.readFileSync(file, "utf8"), {
				exports: snapshots
			});
		}
	}
	return snapshots;
};

/**
 * Same key and serialization as the `node:test` snapshot assertion.
 * @param {string} fullName full name of the test
 * @param {unknown} value value to compare with the snapshot
 * @param {{ serializers: ((value: unknown) => string)[] }} options options
 */
const assertSnapshot = (fullName, value, { serializers }) => {
	const count = snapshotCounts.get(fullName) || 1;
	snapshotCounts.set(fullName, count + 1);
	const key = `${fullName} ${count}`;
	const expected = readSnapshots()[key];
	if (expected === undefined) {
		throw new Error(
			`Missing snapshot "${key}". Update snapshots with \`npm run test:update-snapshots\`.`
		);
	}
	const actual = serializers.reduce((item, fn) => fn(item), value);
	assert.strictEqual(`\n${actual}\n`, expected);
};

/**
 * @param {string} name suite name
 * @param {() => void} fn suite body
 */
const describe = (name, fn) => {
	global.describe(name, () => {
		suiteNames.push(name);
		try {
			fn();
		} finally {
			suiteNames.pop();
		}
	});
};

/**
 * @param {string} name test name
 * @param {(t: object, done?: (err?: Error) => void) => void | Promise<void>} fn test body
 */
const it = (name, fn) => {
	const fullName = [...suiteNames, name].join(" > ");
	const context = {
		name,
		fullName,
		assert: {
			snapshot: (value, options) => assertSnapshot(fullName, value, options)
		}
	};
	// Jest takes a function with a parameter as callback-style, `node:test` one
	// with two parameters.
	global.it(
		name,
		fn.length > 1 ? (done) => fn(context, done) : () => fn(context)
	);
};

/**
 * @param {(...args: unknown[]) => unknown} implementation called by the mock
 * @returns {(...args: unknown[]) => unknown} mock function
 */
const createMock = (implementation = () => {}) => {
	const calls = [];
	/**
	 * @param {...unknown} args arguments of the call
	 * @returns {unknown} result of the implementation
	 */
	function mockFunction(...args) {
		// As in `node:test`, a call is recorded once it has returned or thrown.
		try {
			return implementation.apply(this, args);
		} finally {
			calls.push({ arguments: args });
		}
	}
	mockFunction.mock = { calls, callCount: () => calls.length };
	return mockFunction;
};

const mock = {
	fn: createMock,
	method: (object, name, implementation) => {
		const original = object[name];
		const mockFunction = createMock(implementation);
		mockFunction.mock.restore = () => {
			object[name] = original;
		};
		object[name] = mockFunction;
		return mockFunction;
	}
};

module.exports = { describe, it, mock, beforeEach: global.beforeEach };
