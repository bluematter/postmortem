import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: BRAND.name, description: BRAND.tagline };

const NAV = [
  ["/", "Dashboard"],
  ["/subscribers", "Subscribers"],
  ["/campaigns", "Campaigns"],
  ["/flows", "Flows"],
  ["/messages", "Messages"],
  ["/consent", "Consent log"],
  ["/settings", "Settings"],
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const dry = config.smsProvider === "dryrun";
  return (
    <html lang="en">
      <body>
        <header className="top">
          <Link href="/" className="logo">
            {BRAND.name}
          </Link>
          <nav>
            {NAV.map(([href, label]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </nav>
          <span className={dry ? "pill warn" : "pill ok"}>{dry ? "Dry run: nothing is really sent" : "Twilio live"}</span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
