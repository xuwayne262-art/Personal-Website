/** Regular trading hours. Used to say open or closed even when no price feed is connected. */
type X = "NASDAQ" | "NYSE" | "KRX";
const US = { tz: "America/New_York", open: 570, close: 960 }, KR = { tz: "Asia/Seoul", open: 540, close: 930 };
// Full-day closures (NYSE published calendar) and early closes at 1 pm.
const US_OFF = new Set(["2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"]);
const KR_OFF = new Set(["2026-12-25", "2026-12-31", "2027-01-01", "2027-02-08", "2027-02-09", "2027-03-01", "2027-05-03", "2027-05-05", "2027-05-13", "2027-07-19", "2027-08-16", "2027-09-14", "2027-09-15", "2027-09-16", "2027-10-04", "2027-10-11", "2027-12-27", "2027-12-31"]);
export interface MarketState { open: boolean; tz: string; label: "open" | "pre" | "closed"; clock: string }
export function marketState(x: X, now = new Date()): MarketState {
  const h = x === "KRX" ? KR : US, off = x === "KRX" ? KR_OFF : US_OFF;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: h.tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((y) => [y.type, y.value]));
  const min = +p.hour * 60 + +p.minute, day = !["Sat", "Sun"].includes(p.weekday) && !off.has(`${p.year}-${p.month}-${p.day}`), open = day && min >= h.open && min < h.close;
  return { open, tz: h.tz, label: open ? "open" : day && min < h.open ? "pre" : "closed", clock: `${p.hour}:${p.minute}` };
}
