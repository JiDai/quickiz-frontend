import { createClient } from '@supabase/supabase-js';

console.log(`import.meta.env.VITE_SUPABASE_ID: `, import.meta.env.VITE_SUPABASE_ID);
const supabase = createClient(
	`https://${import.meta.env.VITE_SUPABASE_ID}.supabase.co`,
	import.meta.env.VITE_SUPABASE_KEY,
);

export default supabase;
