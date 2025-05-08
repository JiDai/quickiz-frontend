/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_ID: string
  readonly VITE_SUPABASE_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
