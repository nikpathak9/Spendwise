import { test } from "node:test";
import assert from "node:assert/strict";
import { localOriginRedirects } from "../lib/auth/local-origin";

test("localhost visits use the same origin as the configured callback", () => {
  assert.deepEqual(localOriginRedirects("http://127.0.0.1:3003"), [
    {
      source: "/:path*",
      destination: "http://127.0.0.1:3003/:path*",
      has: [{ type: "host", value: "localhost" }],
      permanent: false,
    },
  ]);
});
test("a localhost canonical origin redirects only the numeric alias", () => {
  assert.equal(
    localOriginRedirects("http://localhost:3003")[0].has[0].value,
    "127.0.0.1",
  );
});
test("local sign-in redirects never send users or callback codes to remote hosts", () => {
  for (const value of [
    undefined,
    "invalid",
    "https://example.com",
    "http://127.0.0.1.evil.test:3003",
    "http://user:secret@127.0.0.1:3003",
    "http://127.0.0.1:3003/other",
    "http://127.0.0.1:3003/?next=elsewhere",
  ])
    assert.deepEqual(localOriginRedirects(value), []);
});
