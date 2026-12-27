import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ThinkFlow Backup Manager",
  description: "Encrypted ThinkFlow backup overview and restore readiness.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
