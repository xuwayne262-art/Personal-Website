// TEST ONLY. Invented numbers and headlines, so the Stocks and News layouts can be checked offline.
// Used only when TWELVEDATA_BASE_URL / NEWS_FEED_PROXY point here; nothing in the site refers to it.
import http from "node:http";
const base = { NVDA: 100, MU: 110, AMD: 120, AAPL: 130, MSFT: 140, TSLA: 150, TSM: 160, "000660:KRX": 200000, "005930:KRX": 70000 };
const noise = (i, s) => Math.sin(i * 0.31 + s) * 0.9 + Math.sin(i * 0.083 + s * 2) * 1.6 + Math.sin(i * 1.7 + s) * 0.35;
http.createServer((q, r) => {
  const u = new URL(q.url, "http://x"), send = (b, t = "application/json") => { r.setHeader("content-type", t); r.end(t.includes("json") ? JSON.stringify(b) : b); };
  if (u.pathname === "/quote") return send(Object.fromEntries(u.searchParams.get("symbol").split(",").map((s, i) => { const b = base[s], c = b * (i % 3 ? 0.012 : -0.008); return [s, { close: String(b + c), previous_close: String(b), change: String(c), percent_change: String((c / b) * 100), open: String(b * 1.002), high: String(b * 1.018), low: String(b * 0.991), volume: "41200000", timestamp: Math.floor(Date.now() / 1000) - 3600 }]; })));
  if (u.pathname === "/time_series") { const s = u.searchParams.get("symbol"), n = Math.min(+u.searchParams.get("outputsize"), 240), iv = u.searchParams.get("interval"), step = { "5min": 300, "30min": 1800, "1day": 86400, "1week": 604800, "1month": 2592000 }[iv], now = Math.floor(Date.now() / 1000), b = base[s] ?? 100;
    return send({ values: Array.from({ length: n }, (_, i) => ({ datetime: new Date((now - (n - 1 - i) * step) * 1000).toISOString().slice(0, 19).replace("T", " "), close: String(b * (1 + noise(i, b) / 100 + ((i - n) / n) * 0.03)) })) }); }
  const src = u.searchParams.get("u") ?? "", k = src.length, item = (i) => `<item><title>Test headline ${i + 1}: a placeholder about HBM, chips and AI (${k})</title><link>https://example.com/${k}/${i}</link><pubDate>${new Date(Date.now() - (i * 3 + (k % 9)) * 3600e3).toUTCString()}</pubDate><description>Placeholder text for layout testing only. It stands in for a publisher’s own summary.</description></item>`;
  send(`<rss version="2.0"><channel>${Array.from({ length: 4 }, (_, i) => item(i)).join("")}</channel></rss>`, "text/xml");
}).listen(3199);
