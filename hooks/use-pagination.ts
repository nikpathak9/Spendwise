"use client";
import { useEffect, useState } from "react";
export function usePagination<T>(rows: T[], pageSize: number) {
  const [requestedPage, setPage] = useState(1);
  useEffect(() => setPage(1), [rows]);
  const page = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(rows.length / pageSize)),
  );
  return { page, setPage };
}
