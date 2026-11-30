import type { Metadata } from "next";
import Link from "next/link";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";
import { Crumbs, Nav, Shortcuts } from "@/components/Shell";
import { Icon } from "@/components/ui";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: BRAND.name, description: BRAND.tagline };

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const dry = config.smsProvider === "dryrun";
  const store = config.storeName;
  const initials = store.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <div className="app">
          <aside className="side">
            <Link href="/" className="brand">
              <span className="brand-mark">
                <Icon name="pulse" size={18} stroke={2.4} />
              </span>
              <span>
                <div className="brand-name">{BRAND.name}</div>
                <div className="brand-sub">SMS for Shopify</div>
              </span>
            </Link>
            <div className="store">
              <span className="store-logo">{initials}</span>
              <span className="store-meta">
                <b>{store}</b>
                <span className="store-status">
                  <i className={`dot ${dry ? "warn" : ""}`} />
                  {dry ? "Dry run" : "Live"}
                </span>
              </span>
            </div>
            <Nav />
            <div className="side-foot">
              <div className="selfhost">
                <b>
                  <Icon name="server" size={14} />
                  Self-hosted
                </b>
                Your data lives in one SQLite file on your server. No vendor in the middle.
              </div>
              <div className="side-keys">
                <span className="kbd">?</span> Keyboard shortcuts
              </div>
            </div>
          </aside>
          <div className="main">
            <header className="topbar">
              <Crumbs store={store} />
              <div className="spacer" />
              <form action="/subscribers" className="search">
                <Icon name="search" size={14} />
                <input name="q" placeholder="Search subscribers" data-search autoComplete="off" />
                <span className="kbd">/</span>
              </form>
              {dry ? (
                <Link href="/settings" className="pill dry" title="No Twilio keys. Nothing leaves this machine.">
                  <i className="dot warn pulse" style={{ color: "var(--warn)" }} />
                  Dry run: nothing is sent
                </Link>
              ) : (
                <span className="pill live">
                  <i className="dot pulse" style={{ color: "var(--accent)" }} />
                  Live on Twilio
                </span>
              )}
            </header>
            <main className="page">{children}</main>
          </div>
        </div>
        <Shortcuts />
      </body>
    </html>
  );
}
