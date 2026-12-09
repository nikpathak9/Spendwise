export class GmailImportError extends Error {}

export function gmailFailureCode(error: unknown): string {
  if (typeof error !== "object" || !error || !("code" in error)) return "";
  const code = String(error.code);
  if (
    /^[1-5]\d{2}$/.test(code) ||
    [
      "ECONNRESET",
      "ETIMEDOUT",
      "EAI_AGAIN",
      "ENOTFOUND",
      "ECONNREFUSED",
    ].includes(code)
  )
    return code;
  return "";
}

export function gmailFailureReason(error: unknown): string {
  if (typeof error !== "object" || !error) return "";
  const candidate = error as {
    errors?: { reason?: unknown }[];
    response?: { data?: { error?: { errors?: { reason?: unknown }[] } } };
  };
  const reasons = [
    ...(Array.isArray(candidate.errors) ? candidate.errors : []),
    ...(Array.isArray(candidate.response?.data?.error?.errors)
      ? candidate.response!.data!.error!.errors!
      : []),
  ];
  const approved = [
    "rateLimitExceeded",
    "userRateLimitExceeded",
    "dailyLimitExceeded",
    "domainPolicy",
    "insufficientPermissions",
    "backendError",
  ];
  return (
    (reasons
      .map((item) => item?.reason)
      .find(
        (reason) => typeof reason === "string" && approved.includes(reason),
      ) as string) || ""
  );
}

export async function readGmailWithRetry<T>(
  read: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      const code = gmailFailureCode(error);
      const rateLimited =
        code === "403" &&
        ["rateLimitExceeded", "userRateLimitExceeded"].includes(
          gmailFailureReason(error),
        );
      if (
        attempt >= 3 ||
        (!rateLimited &&
          ![
            "429",
            "500",
            "502",
            "503",
            "504",
            "ECONNRESET",
            "ETIMEDOUT",
            "EAI_AGAIN",
          ].includes(code))
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}
