import * as Sentry from '@sentry/react';
import { z } from 'zod';

// Twitch's CSP forbids eval: skip zod's `new Function` probe, which otherwise logs a CSP violation
z.config({ jitless: true });

// Must be imported first in every page entry so errors during startup are captured
if (import.meta.env.VITE_SENTRY_DSN) {
	Sentry.init({
		dsn: import.meta.env.VITE_SENTRY_DSN,
		environment: import.meta.env.MODE,

		integrations: [Sentry.browserTracingIntegration()],

		// 100% in dev, 10% in production
		tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
		// Propagate traces to the backend API so frontend and backend spans link up
		tracePropagationTargets: ['localhost', import.meta.env.VITE_API_URL].filter(Boolean),
	});
}
