import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseConfig } from "@/lib/env";

if (!isSupabaseConfigured) {
  // The configuration screen is rendered instead of the app; this log helps
  // diagnose a deployment where the Vercel env vars were not applied.
  console.error("Supabase environment variables are missing.");
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    })
  : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  return supabase;
}
