import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase is OPTIONAL for this app: every tool works without login.
 * The client only exists when the project keys are configured via env.
 * No keys exist yet — QFA needs its own dedicated Supabase project
 * (do NOT reuse the Prop Flex project). Until then, auth pages show a
 * clear "sign-in isn't set up yet" state.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) {
    client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}

/** Referral code for a user: first 8 chars of their auth user id. */
export function referralCodeFor(userId: string): string {
  return userId.replace(/-/g, "").slice(0, 8);
}

export function inviteLinkFor(code: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/signup?ref=${code}`;
}
