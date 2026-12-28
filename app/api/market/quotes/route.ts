import { NextResponse } from "next/server";
import { chartsConfigured, configured, quotes } from "@/lib/server/market";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!configured()) return NextResponse.json({ configured: false, charts: false, quotes: {}, missing: [] }, { headers: { "Cache-Control": "public, s-maxage=300" } });
  const r = await quotes();
  return NextResponse.json({ configured: true, charts: chartsConfigured(), ...r }, { headers: { "Cache-Control": Object.keys(r.quotes).length ? "public, s-maxage=60, stale-while-revalidate=300" : "no-store" } });
}
