module.exports = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	roots: ['<rootDir>/tests'],
	testMatch: ['**/*.test.ts'],
	transform: {
		'^.+\\.ts$': 'ts-jest',
	},
	globals: {
		'ts-jest': {
			// Use tsconfig but relax some rules for tests and include jest types
			tsconfig: {
				// Inherit compiler options but override noisy ones for tests
				module: 'CommonJS',
				types: ['node', 'jest'],
				noUnusedLocals: false,
				noUnusedParameters: false,
			},
			diagnostics: false,
		},
	},
	collectCoverageFrom: [
		'utils/**/*.ts',
		'credentials/**/*.ts',
		'nodes/**/*.ts',
		'!**/*.test.ts',
		'!**/node_modules/**',
	],
	coverageDirectory: 'coverage',
	coverageReporters: ['text', 'lcov', 'html'],
};
