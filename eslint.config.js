import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
	{
		ignores: ['node_modules/**', '.svelte-kit/**', '.wrangler/**', 'build/**', 'dist/**', 'pnpm-lock.yaml']
	},
	js.configs.recommended,
	...tseslint.configs.recommended,
	...svelte.configs['flat/recommended'],
	{
		files: ['**/*.svelte'],
		languageOptions: { parserOptions: { parser: tseslint.parser } }
	},
	{
		files: ['**/*.ts', '**/*.js', '**/*.mjs', '**/*.svelte'],
		languageOptions: {
			globals: { ...globals.browser, ...globals.node, ...globals.worker }
		},
		rules: {
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
			'no-empty': ['error', { allowEmptyCatch: true }],
			'svelte/require-each-key': 'error'
		}
	}
);
