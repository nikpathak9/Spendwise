// Only public settings belong here: this module is also used in the browser.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabasePublicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const hasSupabase = Boolean(supabaseUrl && supabasePublicKey);

export function publicSupabaseConfig() {
  if (!supabaseUrl || !supabasePublicKey) {
    throw new Error(
      "Supabase is not configured. Add the project URL and publishable key to .env.local.",
    );
  }
  return { url: supabaseUrl, key: supabasePublicKey };
}
