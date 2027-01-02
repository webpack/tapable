"use strict";

// Jest runs the tests on Node.js versions without a usable `node:test` (see
// `test:legacy` in package.json); newer versions use `node --test`. Jest is not a
// dev dependency: CI installs it where it is needed (see
// .github/workflows/test.yml).

/** @type {import("jest").Config} */
module.exports = {
	testEnvironment: "node",
	testTimeout: 15000,
	collectCoverageFrom: ["<rootDir>/lib/**/*.js"],
	// the tests only use syntax that Node.js 8 supports
	transform: {},
	moduleNameMapper: {
		"^node:test$": "<rootDir>/test/helpers/jest-node-test.js"
	}
};
