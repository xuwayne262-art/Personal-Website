import type { NextConfig } from "next";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
// On Vercel the production address is known, so links and previews are right before a custom domain is set.
const url = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
/** Every file in /public with a fingerprint of its contents. src/lib/asset.ts puts it in the address. */
const root = join(process.cwd(), "public");
const prints = Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith(".")).map((f) => {
  const path = join(f.parentPath, f.name);
  return [path.slice(root.length).replaceAll("\\", "/"), createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10)];
}).sort());
const forever = "public, max-age=31536000, immutable", fresh = "public, max-age=0, must-revalidate";
const config: NextConfig = {
  env: { ...(url && { NEXT_PUBLIC_SITE_URL: url }), NEXT_PUBLIC_PRINTS: JSON.stringify(prints) },
  reactStrictMode: true, poweredByHeader: false, experimental: { optimizePackageImports: ["lucide-react", "motion"] },
  outputFileTracingIncludes: { "/api/notes": ["./content/notes/*.md"] },
  async headers() {
    const files = "/(models|audio|img|files|photos|wallpapers)/:path*";
    return [
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] },
      { source: files, has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: forever }] },
      { source: files, missing: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: fresh }] },
    ];
  },
};
export default config;
