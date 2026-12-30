import type { NextConfig } from "next";

/**
 * Next.js rejects a form action unless the page's address matches the server's. GitHub Codespaces
 * sits in between and can report either one as localhost, so testing accepts both. Production doesn't.
 */
function testingOrigins(): string[] {
  const { APP_ENV, APP_URL } = process.env;
  if (APP_ENV !== "development" || !APP_URL) return [];
  return [new URL(APP_URL).host, "localhost:3000"];
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Send each page's title with the page, not after it, so screen readers always have one to announce.
  htmlLimitedBots: /.*/,
  // Large enough for a photo from a phone. See src/server/services/photos.ts.
  experimental: { serverActions: { allowedOrigins: testingOrigins(), bodySizeLimit: "9mb" } },
};
export default nextConfig;
