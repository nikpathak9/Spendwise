import type { WorkspaceUser } from "../../types/workspace";

type AuthProfile = {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  identities?: {
    provider: string;
    identity_data?: Record<string, unknown>;
  }[];
};
const cleanText = (value: unknown) =>
  typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, 120)
    : "";

function profileName(metadata: Record<string, unknown> = {}) {
  return (
    cleanText(metadata.full_name) ||
    cleanText(metadata.name) ||
    cleanText(metadata.display_name) ||
    [cleanText(metadata.given_name), cleanText(metadata.family_name)]
      .filter(Boolean)
      .join(" ")
  );
}

export function reconcileWorkspaceUser(
  previous: WorkspaceUser | null,
  profile: AuthProfile | null,
  preserveMissingName = false,
): WorkspaceUser | null {
  if (!profile) return null;
  const name =
    profileName(profile.user_metadata) ||
    profileName(
      profile.identities?.find((identity) => identity.provider === "google")
        ?.identity_data,
    ) ||
    (preserveMissingName && previous?.id === profile.id
      ? previous.name
      : undefined) ||
    undefined;
  const next = { id: profile.id, email: profile.email, name };
  return previous?.id === next.id &&
    previous.email === next.email &&
    previous.name === next.name
    ? previous
    : next;
}

export function userDisplayName(user: WorkspaceUser | null) {
  return (
    cleanText(user?.name) ||
    user?.email?.trim() ||
    (user ? "Your account" : "Your workspace")
  );
}

export function userInitial(user: WorkspaceUser | null) {
  if (!user) return "N";
  const label = cleanText(user.name) || user.email?.trim();
  return label ? Array.from(label)[0].toUpperCase() : "?";
}
