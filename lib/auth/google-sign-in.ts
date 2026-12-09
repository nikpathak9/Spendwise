export function googleSignInOptions(origin: string) {
  return {
    provider: "google" as const,
    options: {
      redirectTo: new URL("/auth/callback", origin).toString(),
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  };
}

export function validateGoogleProvider(settings: {
  external?: { google?: boolean };
}) {
  if (!settings.external?.google) {
    throw new Error(
      "Google sign-in is not enabled yet. Add your Google OAuth client ID and secret in Supabase → Authentication → Sign In / Providers → Google.",
    );
  }
}
