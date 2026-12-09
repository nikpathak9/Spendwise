import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Spendwise — Your money, in perspective",
  description:
    "A personal expense workspace for UPI, cards, and bank payments across your Gmail inboxes.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
