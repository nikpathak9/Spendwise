"use client";
import { useEffect, useState } from "react";

export function useLandingAuthError() {
  const [error, setError] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has("auth_error")) return;
    setError("Google sign-in could not finish. Please try again.");
    params.delete("auth_error");
    const search = params.toString();
    history.replaceState(
      {},
      "",
      `${location.pathname}${search ? `?${search}` : ""}${location.hash}`,
    );
  }, []);
  return error;
}
