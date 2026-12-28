const month = (s: string, locale: string) => new Date(s + "-15T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
/** "May 2025 – Present". A job that has not ended leaves `to` empty. */
export const span = (x: { from: string; to: string }, locale: string) => `${month(x.from, locale)} – ${x.to ? month(x.to, locale) : locale.startsWith("zh") ? "至今" : "Present"}`;
