import { browserDb } from "@/lib/supabase";
import { publicSupabaseConfig } from "@/lib/config/supabase";
import {
  googleSignInOptions,
  validateGoogleProvider,
} from "@/lib/auth/google-sign-in";

export async function signInWithGoogle() {
  const { url, key } = publicSupabaseConfig();
  const response = await fetch(new URL("/auth/v1/settings", url), {
    headers: { apikey: key },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(
      "Unable to check Google sign-in. Please try again shortly.",
    );
  validateGoogleProvider(await response.json());
  const { data, error } = await browserDb().auth.signInWithOAuth(
    googleSignInOptions(location.origin),
  );
  if (error) throw error;
  if (!data.url)
    throw new Error(
      "Google sign-in did not return a redirect URL. Please try again.",
    );
  // The first hop must be our configured Supabase Auth server, not an arbitrary URL.
  const destination = new URL(data.url);
  if (
    destination.origin !== new URL(url).origin ||
    destination.pathname !== "/auth/v1/authorize"
  ) {
    throw new Error("The Google sign-in destination could not be verified.");
  }
  location.assign(destination.toString());
}
export async function signOut() {
  const { error } = await browserDb().auth.signOut();
  if (error) throw error;
}

export async function loadSignedInProfile() {
  // getUser reads the current Auth record; session snapshots can predate Google linking.
  const { data, error } = await browserDb().auth.getUser();
  if (error) throw error;
  return data.user;
}
