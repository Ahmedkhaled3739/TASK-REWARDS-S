import { createClient } from '@supabase/supabase-js';

// Public client configuration for the existing TASK REWARDS Supabase project.
// Values can be overridden cleanly via Vite environment variables.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://nnlfmufjtqxqglfavitv.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_XRAZa5YUOVXpJGO4KvITrA_4uSir2y6';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});
