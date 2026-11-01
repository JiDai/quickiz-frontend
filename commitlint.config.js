export default {
	extends: ['@commitlint/config-conventional'],
	rules: {
		// "debug" is used for temporary diagnostics (logs, Sentry probes)
		'type-enum': [
			2,
			'always',
			[
				'build',
				'chore',
				'ci',
				'debug',
				'docs',
				'feat',
				'fix',
				'perf',
				'refactor',
				'revert',
				'style',
				'test',
			],
		],
	},
};
