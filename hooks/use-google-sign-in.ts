"use client";
import { useRef, useState } from "react";
import { signInWithGoogle } from "@/services/auth-client";
import { errorMessage } from "@/lib/errors";

export function useGoogleSignIn() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  async function signIn() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await signInWithGoogle();
      // Keep the button disabled while the browser follows the OAuth redirect.
    } catch (error) {
      setError(errorMessage(error));
      setPending(false);
      inFlight.current = false;
    }
  }
  return { pending, error, signIn };
}
