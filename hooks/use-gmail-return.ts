"use client";
import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { Notify, WorkspaceTab } from "@/types/workspace";
export function useGmailReturn(
  notify: Notify,
  setTab: Dispatch<SetStateAction<WorkspaceTab>>,
) {
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("connected")) {
      setTab("Connections");
      notify("Gmail connected. Run your first sync to import alerts.");
    }
    if (params.get("connection_error")) {
      setTab("Connections");
      notify(params.get("connection_error")!);
    }
    if (params.has("connected") || params.has("connection_error"))
      history.replaceState({}, "", location.pathname);
  }, [notify, setTab]);
}
