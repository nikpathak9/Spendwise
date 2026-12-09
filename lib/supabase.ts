import { createBrowserClient } from "@supabase/ssr";
import { publicSupabaseConfig } from "./config/supabase";
export { hasSupabase } from "./config/supabase";
export function browserDb() {
  const { url, key } = publicSupabaseConfig();
  return createBrowserClient(url, key);
}
