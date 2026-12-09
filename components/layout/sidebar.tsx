"use client";
import {
  ChevronDown,
  ChevronRight,
  Wallet,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { WorkspaceTab as Tab, WorkspaceUser } from "@/types/workspace";
import { NAV } from "@/lib/presentation";
import { navigationSection } from "@/lib/workspace-navigation";
import { userDisplayName, userInitial } from "@/lib/auth/user-profile";
export default function Sidebar({
  tab,
  mobile,
  user,
  reviewCount,
  duplicateCount,
  navigate,
  onSignIn,
  onSignOut,
  onClose,
}: {
  tab: Tab;
  mobile: boolean;
  user: WorkspaceUser | null;
  reviewCount: number;
  duplicateCount: number;
  navigate: (tab: Tab) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}) {
  return (
    <>
      {mobile && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside className={`sidebar accounts-sidebar ${mobile ? "open" : ""}`}>
        <a className="brand" href="/" aria-label="Spendwise home">
          <span className="brand-mark">
            <Wallet size={22} />
          </span>
          spendwise<span className="brand-dot">.</span>
        </a>
        <div className="workspace-label">PERSONAL WORKSPACE</div>
        <nav aria-label="Main navigation">
          {NAV.map(({ name, tab: destination, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${name === "Budgets" ? "nav-secondary" : ""} ${navigationSection(tab) === name ? "active" : ""}`}
              aria-current={
                navigationSection(tab) === name ? "page" : undefined
              }
              onClick={() => navigate(destination)}
            >
              <Icon size={19} />
              {name}
              {name === "Review" && reviewCount + duplicateCount > 0 && (
                <span
                  className="nav-count"
                  aria-label={`${reviewCount} payments and ${duplicateCount} possible duplicate pairs`}
                >
                  {reviewCount + duplicateCount}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">
              <ShieldCheck size={19} />
            </span>
            <strong>Your money. Your space.</strong>
            <p>
              {user
                ? "Your expenses stay in your private account."
                : "Explore freely with sample data. Your Gmail isn't connected."}
            </p>
            <button onClick={() => navigate("Connections")}>
              Manage connections <ChevronRight size={14} />
            </button>
          </div>
          <button className="profile" onClick={user ? onSignOut : onSignIn}>
            <span className="avatar">{userInitial(user)}</span>
            <span>
              <strong title={userDisplayName(user)}>
                {userDisplayName(user)}
              </strong>
              <small>
                {user ? "Signed in · Sign out" : "Demo mode · Sign in"}
              </small>
            </span>
            {user ? <LogOut size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </aside>
    </>
  );
}
