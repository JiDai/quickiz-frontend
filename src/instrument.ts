import * as Sentry from '@sentry/react';

// Must be imported first in every page entry so errors during startup are captured
Sentry.init({
	dsn:
		import.meta.env.VITE_SENTRY_DSN ??
		'https://c8d8c9b196bfce898236fbd01c9b95f2@o4512356551229440.ingest.de.sentry.io/4512357704532048',
	environment: import.meta.env.MODE,

	integrations: [Sentry.browserTracingIntegration()],

	// 100% in dev, 10% in production
	tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
	// Propagate traces to the backend API so frontend and backend spans link up
	tracePropagationTargets: ['localhost', import.meta.env.VITE_API_URL].filter(Boolean),
});
