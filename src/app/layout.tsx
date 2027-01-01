import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Osprey Quest", template: "%s | Osprey Quest" },
  description: "Fly from nest to nest and find out how college works.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#000000" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages must be rendered per request for the security nonce to match.
  await headers();
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-sun focus:p-3 focus:text-black">
          Skip to content
        </a>
        <SiteHeader />
        {/* Clipped so that nothing animated can widen the page: phones then misplace every tap. */}
        <main id="main" className="flex-1 overflow-x-clip">
          {children}
        </main>
        <footer className="bg-black py-6 text-sm text-muted">
          <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-x-8 px-5 gap-y-2">
            <p>Sample content for testing. Playing never affects admission, scholarships or aid.</p>
            <p className="flex gap-6">
              <a className="link" href="/accessibility">
                Accessibility
              </a>
              <a className="link" href="/privacy">
                Privacy
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
