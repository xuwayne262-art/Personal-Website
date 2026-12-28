import { NextResponse, type NextRequest } from "next/server";
import { watchlist } from "@/config/site";
import { chart, chartsConfigured, type Range } from "@/lib/server/market";
export const dynamic = "force-dynamic";
const RANGES = ["1D", "1W", "1M", "3M", "1Y", "5Y", "ALL"];
export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol") ?? "", range = req.nextUrl.searchParams.get("range") ?? "1D";
  // only the watchlist can be asked for, so nobody can spend the key's credits on anything else
  if (!watchlist.some((w) => w.symbol === symbol) || !RANGES.includes(range)) return NextResponse.json({ error: "unknown symbol or range" }, { status: 400 });
  if (!chartsConfigured()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  try { return NextResponse.json(await chart(symbol, range as Range), { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } }); }
  catch (e) { const busy = /credits|limit/i.test(String(e)); return NextResponse.json({ error: busy ? "busy" : "unavailable" }, { status: busy ? 429 : 502, headers: { "Cache-Control": "no-store" } }); }
}
