import { test } from "node:test";
import assert from "node:assert/strict";
import {
  googleSignInOptions,
  validateGoogleProvider,
} from "../lib/auth/google-sign-in";
import { authCallbackError } from "../lib/auth/callback-error";

test("Google login returns to the existing app and keeps navigation controlled", () => {
  const options = googleSignInOptions("http://127.0.0.1:3000");
  assert.equal(options.provider, "google");
  assert.equal(
    options.options.redirectTo,
    "http://127.0.0.1:3000/auth/callback",
  );
  assert.equal(options.options.skipBrowserRedirect, true);
  assert.deepEqual(options.options.queryParams, { prompt: "select_account" });
  assert.equal(
    "scopes" in options.options,
    false,
    "App login must not request Gmail read permissions",
  );
});
test("disabled Google provider gives actionable setup instructions", () => {
  assert.throws(
    () => validateGoogleProvider({ external: { google: false } }),
    /Google sign-in is not enabled/,
  );
  assert.throws(() => validateGoogleProvider({}), /Supabase/);
  assert.doesNotThrow(() =>
    validateGoogleProvider({ external: { google: true } }),
  );
});
test("callback failures show useful login errors without echoing provider payloads", () => {
  assert.match(authCallbackError("access_denied"), /cancelled/);
  assert.match(authCallbackError("otp_expired"), /Continue with Google/);
  assert.match(authCallbackError(null), /in this browser/);
  assert.equal(
    authCallbackError("untrusted-private-provider-detail"),
    authCallbackError(null),
  );
});
