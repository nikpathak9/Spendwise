"use client";
import { useEffect, useState } from "react";
import { browserDb, hasSupabase } from "@/lib/supabase";
import type { WorkspaceUser } from "@/types/workspace";
import { reconcileWorkspaceUser } from "@/lib/auth/user-profile";
import { loadSignedInProfile } from "@/services/auth-client";

export function useWorkspaceSession() {
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [sessionReady, setSessionReady] = useState(!hasSupabase);
  useEffect(() => {
    if (!hasSupabase) return;
    const {
      data: { subscription },
    } = browserDb().auth.onAuthStateChange((event, session) => {
      // Token refreshes should not erase data or restart the workspace loader.
      setUser((previous) =>
        reconcileWorkspaceUser(
          previous,
          session?.user || null,
          event !== "USER_UPDATED",
        ),
      );
      setSessionReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  const owner = user?.id;
  const hasName = Boolean(user?.name);
  useEffect(() => {
    if (!owner || hasName) return;
    let cancelled = false;
    // Keep async Auth calls outside onAuthStateChange's synchronous callback.
    void loadSignedInProfile()
      .then((profile) => {
        if (cancelled || profile?.id !== owner) return;
        setUser((previous) =>
          previous?.id === owner && !previous.name
            ? reconcileWorkspaceUser(previous, profile)
            : previous,
        );
      })
      .catch(() => {
        // A temporary profile failure leaves the usable session/email intact.
      });
    return () => {
      cancelled = true;
    };
  }, [owner, hasName]);
  return { user, sessionReady };
}
