import { createClient } from "@supabase/supabase-js";
import { ORPCError } from "@orpc/server";

export function serverSupabase() {
  const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env as Record<
    string,
    string | undefined
  >;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export function requireSupabase() {
  const db = serverSupabase();
  if (!db) throw new ORPCError("SERVICE_UNAVAILABLE", { message: "Supabase is not configured." });
  return db;
}
