type LocalOriginRedirect = {
  source: string;
  destination: string;
  has: { type: "host"; value: string }[];
  permanent: false;
};

/** Keep local OAuth/PKCE cookies on one host, even when a link uses its alias. */
export function localOriginRedirects(
  appUrl: string | undefined,
): LocalOriginRedirect[] {
  if (!appUrl) return [];
  let url: URL;
  try {
    url = new URL(appUrl);
  } catch {
    return [];
  }
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    return [];
  return [
    {
      source: "/:path*",
      destination: `${url.origin}/:path*`,
      has: [
        {
          type: "host",
          value: url.hostname === "localhost" ? "127.0.0.1" : "localhost",
        },
      ],
      permanent: false,
    },
  ];
}
