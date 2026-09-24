import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
	`https://${import.meta.env.VITE_SUPABASE_ID}.supabase.co`,
	import.meta.env.VITE_SUPABASE_KEY,
	{
		// Supabase auth is not used (anonymous access only). Disabling session
		// persistence avoids the Navigator LockManager errors inside Twitch iframes.
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			detectSessionInUrl: false,
			lock: (_name, _acquireTimeout, fn) => fn(),
		},
	},
);

export default supabase;
