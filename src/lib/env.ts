const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";

export const supabaseConfig = {
  url: rawUrl.replace(/\/+$/, ""),
  anonKey: rawKey,
};

export const isSupabaseConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);

export const appName = "Attend";
export const collegeName = "Northfield Institute of Technology";
