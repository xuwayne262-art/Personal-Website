import type { NextConfig } from "next";
// On Vercel the production address is known, so links and previews are right before a custom domain is set.
const url = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
const config: NextConfig = {
  ...(url && { env: { NEXT_PUBLIC_SITE_URL: url } }),
  reactStrictMode: true, poweredByHeader: false, experimental: { optimizePackageImports: ["lucide-react", "motion"] },
  outputFileTracingIncludes: { "/api/notes": ["./content/notes/*.md"] },
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] },
      { source: "/(models|audio|img|files)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    ];
  },
};
export default config;
