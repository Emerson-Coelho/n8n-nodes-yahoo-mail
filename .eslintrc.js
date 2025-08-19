module.exports = {
	root: true,
	env: {
		browser: false,
		es6: true,
		node: true,
	},
	parser: '@typescript-eslint/parser',
	parserOptions: {
		sourceType: 'module',
		ecmaVersion: 2022,
	},
	plugins: ['@typescript-eslint'],
	extends: [
		'eslint:recommended',
	],
	rules: {
		'no-unused-vars': 'warn',
		'no-console': 'warn',
		'prefer-const': 'error',
		'no-var': 'error',
		'semi': ['error', 'always'],
		'quotes': ['error', 'single'],
		'indent': ['error', 'tab'],
		'comma-trailing': 'off',
	},
	overrides: [
		{
			files: ['*.test.ts'],
			rules: {
				'no-console': 'off',
			},
		},
	],
};
