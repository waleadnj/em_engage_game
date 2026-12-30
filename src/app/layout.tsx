import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "College Quest", template: "%s | College Quest" },
  description: "Explore college life one short trail at a time.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#12332b" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages must be rendered per request for the security nonce to match.
  await headers();
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-blaze focus:p-3">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t border-line py-6 text-sm text-moss">
          <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-x-8 px-5 gap-y-2">
            <p>Sample content for testing. Playing never affects admission, scholarships or aid.</p>
            <a className="link" href="/privacy">
              Privacy
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
