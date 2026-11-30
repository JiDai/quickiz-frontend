import { z } from 'zod';

// Must be imported first in every page entry, before any schema is built.
// Twitch's CSP forbids eval: skip zod's `new Function` probe, which otherwise logs a CSP violation
z.config({ jitless: true });
