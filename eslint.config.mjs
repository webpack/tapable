import { defineConfig } from "eslint/config";
import config from "eslint-config-webpack";

export default defineConfig([
	{
		ignores: [".changeset/", "types/"]
	},
	{
		extends: [config],
		rules: {
			"no-new-func": "off"
		}
	},
	{
		// The entry point re-exports the public types, which only `@typedef`
		// can do.
		files: ["lib/index.js"],
		rules: {
			"webpack/prefer-import-tag": "off"
		}
	},
	{
		// Tests use short names, and run on Node.js 8 and newer only: ES2018
		// syntax is the limit there.
		files: ["test/**/*"],
		languageOptions: {
			parserOptions: {
				ecmaVersion: 2018
			}
		},
		rules: {
			"id-length": "off",
			"no-console": "off",
			"n/no-unsupported-features/es-syntax": "off",
			"n/no-unsupported-features/node-builtins": "off"
		}
	},
	{
		// README code samples use `Function` and `Array<...>` to mirror the
		// public `tapable.d.ts` types. Disable the strict TypeScript rules
		// for README — they only activate when `typescript` is a direct
		// devDependency (added for type generation in `lib/`).
		files: ["**/*.md/*"],
		rules: {
			"@typescript-eslint/no-unsafe-function-type": "off",
			"@typescript-eslint/array-type": "off"
		}
	},
	{
		// Type tests only need to type-check: values are created for their
		// types, and callbacks are empty on purpose.
		files: ["test/types/**/*"],
		rules: {
			"no-new": "off",
			"no-lone-blocks": "off",
			"import-x/extensions": "off",
			"@typescript-eslint/no-unused-vars": "off",
			"@typescript-eslint/no-empty-function": "off",
			"@typescript-eslint/no-unused-expressions": "off"
		}
	},
	{
		files: ["benchmark/**/*"],
		languageOptions: {
			parserOptions: {
				ecmaVersion: 2022
			}
		},
		rules: {
			"no-console": "off",
			"import/namespace": "off",
			"n/hashbang": "off",
			"n/no-unsupported-features/es-syntax": "off",
			"n/no-unsupported-features/node-builtins": "off",
			"n/no-process-exit": "off",
			// Benchmark files predate strict JSDoc rules and use loose JSDoc.
			// The strict rules only activate when `typescript` is a direct
			// devDependency (added for type generation in `lib/`).
			"jsdoc/require-jsdoc": "off",
			"jsdoc/require-param-description": "off",
			"jsdoc/require-returns-description": "off",
			"jsdoc/no-restricted-syntax": "off",
			"jsdoc/reject-function-type": "off",
			"jsdoc/type-formatting": "off",
			"jsdoc/tag-lines": "off"
		}
	}
]);
