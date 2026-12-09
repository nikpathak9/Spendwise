"use client";
import { useCallback, useState } from "react";
import { today } from "@/lib/domain";
import { offsetMonth } from "@/lib/dates";
import type { WorkspacePeriod } from "@/types/workspace";

export function useWorkspacePeriod(): WorkspacePeriod {
  const [month, setMonth] = useState(today().slice(0, 7));
  const shiftMonth = useCallback(
    (offset: number) => setMonth((current) => offsetMonth(current, offset)),
    [],
  );
  return { month, setMonth, shiftMonth };
}
