import type { NextConfig } from "next";
import { localOriginRedirects } from "./lib/auth/local-origin";
const config: NextConfig = {
  poweredByHeader: false,
  redirects: () =>
    process.env.NODE_ENV === "development"
      ? localOriginRedirects(process.env.APP_URL)
      : [],
};
export default config;
