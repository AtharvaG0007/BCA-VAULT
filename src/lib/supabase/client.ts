import { createClient } from "@supabase/supabase-js";
import { projectId, publicAnonKey as defaultAnonKey } from "../../../utils/supabase/info";

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || `https://${projectId}.supabase.co`;
export const publicAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || defaultAnonKey;

// Client for student UI (standard session persistence)
export const supabase = createClient(supabaseUrl, publicAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storageKey: "bca_student_auth",
  },
});

// Client for Super Admin UI (isolated admin session in localStorage under bca_admin_auth)
export const adminSupabase = createClient(supabaseUrl, publicAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storageKey: "bca_admin_auth",
  },
});
