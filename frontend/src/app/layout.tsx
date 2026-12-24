import type { Metadata } from "next";
import { landingFont } from "@/lib/landingFont";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Switch: know what’s safe to spend", template: "%s · Switch" },
  description: "Your balance, minus the bills due before payday and the money you never want to touch, with the working shown.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={landingFont.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
