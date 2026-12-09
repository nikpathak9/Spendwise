import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Sidebar from "../components/layout/sidebar";
import {
  reconcileWorkspaceUser,
  userDisplayName,
  userInitial,
} from "../lib/auth/user-profile";

test("Google profile names replace the email prefix and supply the avatar initial", () => {
  const user = reconcileWorkspaceUser(null, {
    id: "one",
    email: "sampleuser@example.test",
    user_metadata: { full_name: "  Nora   Example " },
  });
  assert.equal(userDisplayName(user), "Nora Example");
  assert.equal(userInitial(user), "N");
  const markup = renderToStaticMarkup(
    createElement(Sidebar, {
      tab: "Overview",
      mobile: false,
      user,
      reviewCount: 0,
      duplicateCount: 0,
      navigate: () => {},
      onSignIn: () => {},
      onSignOut: () => {},
      onClose: () => {},
    }),
  );
  assert.match(markup, /Nora Example/);
  assert.doesNotMatch(markup, /sampleuser/);
});
test("unchanged token refreshes preserve object identity while updated names take effect", () => {
  const profile = {
    id: "one",
    email: "login@example.test",
    user_metadata: { name: "Ada Lovelace" },
  };
  const user = reconcileWorkspaceUser(null, profile);
  assert.equal(reconcileWorkspaceUser(user, profile), user);
  const updated = reconcileWorkspaceUser(user, {
    ...profile,
    user_metadata: { name: "Grace Hopper" },
  });
  assert.equal(userDisplayName(updated), "Grace Hopper");
  assert.equal(userInitial(updated), "G");
});
test("missing or malformed names use safe provider fields or the complete email address", () => {
  assert.equal(
    userDisplayName(
      reconcileWorkspaceUser(null, {
        id: "one",
        email: "mail@example.test",
        user_metadata: {
          full_name: {},
          name: " ",
          given_name: "Élodie",
          family_name: "Martin",
        },
      }),
    ),
    "Élodie Martin",
  );
  const user = reconcileWorkspaceUser(null, {
    id: "one",
    email: "mail@example.test",
    user_metadata: { full_name: 7 },
  });
  assert.equal(userDisplayName(user), "mail@example.test");
  assert.equal(userInitial({ id: "one", name: "Élodie" }), "É");
});
test("sign-out and account changes cannot retain the previous person's name", () => {
  const user = reconcileWorkspaceUser(null, {
    id: "one",
    user_metadata: { full_name: "First person" },
  });
  assert.equal(reconcileWorkspaceUser(user, null), null);
  const next = reconcileWorkspaceUser(user, {
    id: "two",
    email: "second@example.test",
  });
  assert.equal(userDisplayName(next), "second@example.test");
  assert.equal(userDisplayName(null), "Your workspace");
});

test("a current Auth profile repairs an older email-only session and survives token refresh", () => {
  const cachedSession = { id: "one", email: "login@example.test" };
  const cached = reconcileWorkspaceUser(null, cachedSession);
  assert.equal(userDisplayName(cached), "login@example.test");
  const loaded = reconcileWorkspaceUser(cached, {
    ...cachedSession,
    user_metadata: { full_name: "Nora example" },
  });
  assert.equal(userDisplayName(loaded), "Nora example");
  assert.equal(reconcileWorkspaceUser(loaded, cachedSession, true), loaded);
  // Explicit USER_UPDATED payloads may remove a name; token snapshots may not.
  assert.equal(
    userDisplayName(reconcileWorkspaceUser(loaded, cachedSession)),
    "login@example.test",
  );
  assert.equal(
    userDisplayName(
      reconcileWorkspaceUser(
        loaded,
        { id: "two", email: "next@example.test" },
        true,
      ),
    ),
    "next@example.test",
  );
});

test("Google identity names are supported without borrowing unrelated provider metadata", () => {
  const profile = {
    id: "one",
    email: "login@example.test",
    identities: [
      { provider: "email", identity_data: { name: "Unrelated" } },
      { provider: "google", identity_data: { name: "Google name" } },
    ],
  };
  assert.equal(
    userDisplayName(reconcileWorkspaceUser(null, profile)),
    "Google name",
  );
  assert.equal(
    userDisplayName(
      reconcileWorkspaceUser(null, {
        ...profile,
        user_metadata: { display_name: "Preferred name" },
      }),
    ),
    "Preferred name",
  );
});
