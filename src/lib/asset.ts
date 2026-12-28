/**
 * Pictures, models and sounds carry a fingerprint of their contents in their address, so a browser
 * can keep them for a year and still never pair a new page with a file it kept from an older one.
 * next.config.ts reads /public and makes the list on every build.
 */
const prints = JSON.parse(process.env.NEXT_PUBLIC_PRINTS || "{}") as Record<string, string>;
export const asset = (path: string) => (prints[path] ? `${path}?v=${prints[path]}` : path);
