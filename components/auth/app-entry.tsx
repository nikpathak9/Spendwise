"use client";
import { useWorkspaceSession } from "@/hooks/use-workspace-session";
import { workspaceEntry } from "@/lib/workspace-navigation";
import LandingPage from "@/components/landing/landing-page";
import Workspace from "@/components/workspace/workspace";

export default function AppEntry({ demo = false }: { demo?: boolean }) {
  const { user, sessionReady } = useWorkspaceSession();
  const entry = workspaceEntry(sessionReady, Boolean(user), demo);
  if (entry === "loading")
    return (
      <div className="entry-loading" role="status">
        Opening Spendwise…
      </div>
    );
  if (entry === "landing") return <LandingPage />;
  return <Workspace key={demo ? "demo" : user?.id} user={demo ? null : user} />;
}
