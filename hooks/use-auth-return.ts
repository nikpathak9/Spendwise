"use client";
import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { Notify, WorkspaceDialog } from "@/types/workspace";

export function useAuthReturn(
  notify: Notify,
  setDialog: Dispatch<SetStateAction<WorkspaceDialog>>,
) {
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const error = params.get("auth_error");
    if (!error) return;
    setDialog({ type: "sign-in" });
    notify(error);
    params.delete("auth_error");
    const search = params.toString();
    history.replaceState(
      {},
      "",
      `${location.pathname}${search ? `?${search}` : ""}${location.hash}`,
    );
  }, [notify, setDialog]);
}
