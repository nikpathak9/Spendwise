export type EmailPart = {
  filename?: string | null;
  mimeType?: string | null;
  body?: { data?: string | null } | null;
  parts?: EmailPart[] | null;
};

export function decodeHtmlEntities(text: string): string {
  const entities: Record<string, string> = {
    nbsp: " ",
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    rupee: "₹",
  };
  return text.replace(
    /&(#x[\da-f]+|#\d+|nbsp|amp|lt|gt|quot|apos|rupee);/gi,
    (match, entity: string) => {
      if (entity[0] !== "#") return entities[entity.toLowerCase()] ?? match;
      const code =
        entity[1].toLowerCase() === "x"
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    },
  );
}

export function htmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<(style|script|head)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<\/?(?:td|th)\b[^>]*>/gi, "\t")
      .replace(/<\/?(?:p|div|tr|table|h[1-6]|li)\b[^>]*>|<br\s*\/?\s*>/gi, "\n")
      .replace(/<[^>]*>/g, " "),
  )
    .split("\n")
    .map((line) => line.replace(/ +/g, " ").replace(/\t+/g, "\t").trim())
    .filter(Boolean)
    .join("\n");
}

export function paymentEmailText(part: EmailPart | null | undefined): string {
  if (!part || part.filename) return "";
  if (part.mimeType === "text/plain" && part.body?.data)
    return Buffer.from(part.body.data, "base64url").toString("utf8");
  if (part.parts?.length) {
    const plain = part.parts
      .filter((child) => child.mimeType !== "text/html")
      .map(paymentEmailText)
      .filter((text) => text.trim())
      .join("\n");
    if (plain.trim()) return plain;
    return part.parts.map(paymentEmailText).join("\n");
  }
  if (part.mimeType === "text/html" && part.body?.data)
    return htmlToText(
      Buffer.from(part.body.data, "base64url").toString("utf8"),
    );
  return "";
}
