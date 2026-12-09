"use client";
import { useCallback, useEffect, useState } from "react";
export function useToast() {
  const [toast, setToast] = useState("");
  const notify = useCallback((text: string) => setToast(text), []);
  const dismiss = useCallback(() => setToast(""), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismiss, 8000);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);
  return { toast, notify, dismiss };
}
