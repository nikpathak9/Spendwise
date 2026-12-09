export function authCallbackError(code: string | null) {
  if (code === "access_denied")
    return "Google sign-in was cancelled. You can try again when you’re ready.";
  if (code === "otp_expired")
    return "That old email link is no longer valid. Use Continue with Google to sign in.";
  return "Sign-in could not be completed. Try Continue with Google again in this browser.";
}
