"use client";
import { useEffect, useState } from "react";
import { today } from "@/lib/domain";

export function useIndiaDate() {
  const [date, setDate] = useState(today);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      const nextDate = today();
      setDate(nextDate);
      clearTimeout(timer);
      const midnight = Date.parse(`${nextDate}T00:00:00+05:30`) + 86400000;
      timer = setTimeout(refresh, Math.max(1000, midnight - Date.now() + 100));
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return date;
}
