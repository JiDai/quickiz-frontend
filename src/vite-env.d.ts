/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly VITE_SUPABASE_ID: string;
	readonly VITE_SUPABASE_KEY: string;
	readonly VITE_API_URL: string;
	readonly CHANNEL: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
