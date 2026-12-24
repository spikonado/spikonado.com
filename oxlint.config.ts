const config = {
	ignorePatterns: [
		'.agent/**',
		'.agents/**',
		'.claude/**',
		'.codex/**',
		'.continue/**',
		'.cursor/**',
		'.gemini/**',
		'.opencode/**',
		'.pi/**',
		'.roo/**',
		'.windsurf/**',
		'.worktrees/**',
		'tools/oxlint/anti-slop/**'
	],
	plugins: ['typescript', 'unicorn', 'oxc', 'react', 'jsx-a11y'],
	categories: { correctness: 'error' },
	jsPlugins: [{ name: 'anti-slop', specifier: './tools/oxlint/anti-slop/index.ts' }],
	rules: {
		'typescript/no-confusing-non-null-assertion': 'error',
		'oxc/no-accumulating-spread': 'error',
		'anti-slop/no-array-filter-map': 'error',
		'anti-slop/no-reduce-accumulator-copy': 'error',
		'anti-slop/no-chained-type-assertions': 'error',
		'anti-slop/no-conditional-empty-object-spread': 'error',
		'anti-slop/no-known-value-widening': 'error',
		'anti-slop/no-module-mocking': 'error',
		'anti-slop/no-object-parameters': 'error',
		'anti-slop/no-reflect-apply': 'error',
		'anti-slop/no-reflect-get': 'error',
		'anti-slop/no-runtime-typeof': 'error',
		'anti-slop/no-shape-in-symbol-names': 'error',
		'anti-slop/no-unknown-parameters': 'error',
		'anti-slop/no-unknown-returns': 'error',
		'anti-slop/no-unknown-type-aliases': 'error',
		'anti-slop/no-unsafe-dictionary-type': 'error',
		'anti-slop/no-widen-then-assert': 'error',
		'anti-slop/require-readable-spacing': 'error',
		'anti-slop/require-safety-comment-for-type-assertion': 'error',
		'no-unmodified-loop-condition': ['error', { checkConditionalExpressions: true }],
		'no-case-declarations': 'error',
		'no-empty': ['error', { allowEmptyCatch: true }],
		'no-fallthrough': 'error',
		'no-prototype-builtins': 'error',
		'no-regex-spaces': 'error',
		'no-useless-assignment': 'error',
		'preserve-caught-error': 'error',
		'no-var': 'error',
		'prefer-const': 'error',
		'prefer-rest-params': 'error',
		'prefer-spread': 'error',
		'no-array-constructor': 'error',
		// Empty options drop oxlint's default `^_` ignore patterns, matching ESLint.
		'no-unused-vars': ['error', {}],
		'no-restricted-imports': [
			'error',
			{
				paths: [
					{
						name: 'posthog-js',
						message: 'Use track() from @/lib/analytics/client to keep event properties typed.'
					}
				]
			}
		],
		'typescript/ban-ts-comment': [
			'error',
			{ 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true }
		],
		'typescript/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
		'typescript/no-empty-object-type': 'error',
		'typescript/no-explicit-any': 'error',
		'typescript/no-namespace': 'error',
		'typescript/no-require-imports': 'error',
		'typescript/no-unnecessary-type-constraint': 'error',
		'typescript/no-unsafe-function-type': 'error',
		'react/rules-of-hooks': 'error',
		'react/exhaustive-deps': 'error'
	},
	overrides: [{ files: ['src/lib/analytics/**'], rules: { 'no-restricted-imports': 'off' } }]
};

export default config;
