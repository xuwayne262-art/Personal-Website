import { NextResponse } from "next/server";
import { site } from "@/config/site";
export const dynamic = "force-dynamic";
const revalidate = 600;
/** Asks ucsdplans.com whether it allows being shown in a frame. If it ever says no, Safari shows the demo instead. */
export async function GET() {
  try {
    const r = await fetch(site.links.ucsdplans, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(7000), next: { revalidate } });
    const xfo = r.headers.get("x-frame-options"), csp = r.headers.get("content-security-policy") ?? "", fa = /frame-ancestors([^;]*)/i.exec(csp)?.[1].trim();
    return NextResponse.json({ // a bot check (401, 403, 429) still means the site is up for people; 402, 404 and 5xx do not
      reachable: r.ok || [401, 403, 429].includes(r.status), allowed: !xfo && (!fa || fa === "*") });
  } catch { return NextResponse.json({ reachable: false, allowed: null }); }
}
