import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secretKey =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const missing = [
  ["NEXT_PUBLIC_SUPABASE_URL", url],
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publicKey],
  ["SUPABASE_SECRET_KEY", secretKey],
]
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missing.length) {
  console.error(
    `Supabase setup is incomplete. Fill these settings in .env.local:\n${missing.map((name) => `- ${name}`).join("\n")}`,
  );
  process.exitCode = 1;
} else {
  try {
    const target = new URL(url);
    const hosted =
      target.protocol === "https:" && target.hostname.endsWith(".supabase.co");
    const local = ["127.0.0.1", "localhost"].includes(target.hostname);
    if (
      (!hosted && !local) ||
      target.username ||
      target.password ||
      target.search ||
      target.hash
    ) {
      throw new Error(
        "Use your Supabase project's HTTPS URL (https://<project-ref>.supabase.co), or a local Supabase URL.",
      );
    }
    if (publicKey.startsWith("sb_secret_"))
      throw new Error(
        "A secret key was placed in the public-key setting. Move it to SUPABASE_SECRET_KEY before starting the app.",
      );
    const client = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(15000) }),
      },
    });
    for (const table of ["transactions", "preferences", "gmail_connections"]) {
      const { error } = await client
        .from(table)
        .select("*", { head: true })
        .limit(0);
      if (error) {
        // Error responses can contain project-specific details. Print a code, not credentials or records.
        throw new Error(
          `Could not check ${table} (${error.code || "connection error"}). Check your keys and run supabase/migrations/001_initial.sql in the SQL editor.`,
        );
      }
      console.log(`OK: ${table} is available.`);
    }
    console.log(
      "Supabase connection and required tables are ready. Authentication redirects and per-user access still need a sign-in test.",
    );
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "Supabase connection check failed.",
    );
    process.exitCode = 1;
  }
}
