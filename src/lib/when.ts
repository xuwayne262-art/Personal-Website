const month = (s: string, locale: string) => new Date(s + "-15T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
export const span = (x: { from: string; to: string }, locale: string) => `${month(x.from, locale)} – ${month(x.to, locale)}`;
