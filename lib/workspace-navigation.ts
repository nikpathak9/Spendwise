import type { WorkspaceTab } from "../types/workspace";

export type NavigationSection =
  | "Overview"
  | "Spending"
  | "Accounts"
  | "Transactions"
  | "Review"
  | "Budgets"
  | "Settings";

export function navigationSection(tab: WorkspaceTab): NavigationSection {
  if (tab === "Bank accounts" || tab === "Credit cards") return "Accounts";
  if (tab === "Review inbox" || tab === "Duplicates") return "Review";
  if (tab === "Connections") return "Settings";
  return tab;
}

export function workspaceEntry(
  ready: boolean,
  signedIn: boolean,
  demo: boolean,
) {
  if (!ready) return "loading";
  if (signedIn || demo) return "workspace";
  return "landing";
}
