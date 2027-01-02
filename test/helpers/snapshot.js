/*
	MIT License https://www.opensource.org/licenses/mit-license.php
*/
"use strict";

/**
 * Strings (generated code) are kept readable, `undefined` is kept visible, which
 * plain JSON would drop.
 * @param {unknown} value value to serialize
 * @returns {string} serialized value
 */
const serialize = (value) =>
	typeof value === "string"
		? value
		: JSON.stringify(
				value,
				(_key, item) => (item === undefined ? "[undefined]" : item),
				2
			);

/**
 * @param {import("node:test").TestContext} t test context
 * @param {unknown} value value to compare with the snapshot
 * @returns {void}
 */
const snapshot = (t, value) => {
	t.assert.snapshot(value, { serializers: [serialize] });
};

module.exports = snapshot;
