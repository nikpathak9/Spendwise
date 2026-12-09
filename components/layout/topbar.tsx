"use client";
import { ChevronRight, Menu, Settings2 } from "lucide-react";
import type { ReactNode } from "react";
import type { WorkspaceTab as Tab, WorkspaceUser } from "@/types/workspace";
import { navigationSection } from "@/lib/workspace-navigation";
import { userDisplayName, userInitial } from "@/lib/auth/user-profile";
export default function Topbar({
  tab,
  user,
  navigate,
  onMenu,
  syncIndicator,
}: {
  tab: Tab;
  user: WorkspaceUser | null;
  navigate: (tab: Tab) => void;
  onMenu: () => void;
  syncIndicator?: ReactNode;
}) {
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <button
          className="icon-button mobile-menu"
          onClick={() => onMenu()}
          aria-label="Open navigation"
        >
          <Menu size={21} />
        </button>
        <span>Workspace</span>
        <ChevronRight size={14} />
        <strong>{navigationSection(tab)}</strong>
      </div>
      <div className="topbar-right">
        {syncIndicator}
        <span className={`mode-badge ${user ? "live" : ""}`}>
          <span className="tiny-dot" />
          {user ? "Personal account" : "Demo workspace"}
        </span>
        <button
          className="icon-button"
          aria-label="Connection settings"
          onClick={() => navigate("Connections")}
        >
          <Settings2 size={19} />
        </button>
        <span className="avatar small" title={userDisplayName(user)}>
          {userInitial(user)}
        </span>
      </div>
    </header>
  );
}
