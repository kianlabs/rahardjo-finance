import { createClient } from '@supabase/supabase-js';

import { parseEnv } from './env';

const env = parseEnv(import.meta.env);

// Catatan keamanan: Supabase anon key didesain aman dan publik untuk client-side browser.
// Keamanan data dan otorisasi sepenuhnya ditegakkan oleh Row Level Security (RLS) di database Supabase.
export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
