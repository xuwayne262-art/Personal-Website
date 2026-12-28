import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Experience from "@/Experience";
import { site } from "@/config/site";

const APPS: Record<string, string> = { safari: "UCSDPlans in Safari", about: "About", stocks: "Stocks", news: "News", notes: "Notes", files: "Files", calendar: "Calendar", mail: "Contact", settings: "Settings", github: "GitHub", linkedin: "LinkedIn" };
const TOP: Record<string, string> = { market: "Markets", airpods: "AirPods", work: "Quick View", ipad: "iPad", iphone: "iPhone" };
type P = { params: Promise<{ path?: string[] }> };
const name = (path: string[] = []) => {
  if (!path.length) return "";
  if (path.length === 1) return TOP[path[0]];
  if (path.length === 2 && (path[0] === "ipad" || path[0] === "iphone") && (path[1] !== "linkedin" || site.links.linkedin)) return APPS[path[1]];
  return undefined;
};
export async function generateMetadata({ params }: P): Promise<Metadata> { const { path } = await params, n = name(path); return n ? { title: n, alternates: { canonical: `/${path!.join("/")}` } } : {}; }
export function generateStaticParams() { return [{ path: [] as string[] }, ...Object.keys(TOP).map((p) => ({ path: [p] })), ...["ipad", "iphone"].flatMap((d) => Object.keys(APPS).filter((a) => a !== "linkedin" || site.links.linkedin).map((a) => ({ path: [d, a] })))]; }

export default async function Page({ params }: P) {
  if (name((await params).path) === undefined) notFound();
  const p = site.person, ld = { "@context": "https://schema.org", "@type": "Person", name: p.name, url: site.url, jobTitle: p.role.en, address: { "@type": "PostalAddress", addressLocality: "San Diego", addressRegion: "CA" }, affiliation: { "@type": "CollegeOrUniversity", name: p.schoolLong.en }, sameAs: [site.links.ucsdplans, site.links.github, site.links.linkedin].filter(Boolean) };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    <picture className="poster" aria-hidden="true"><source media="(max-height:499px)" srcSet="/img/poster-land.webp" /><source media="(max-width:599px)" srcSet="/img/poster-phone.webp" /><source media="(max-aspect-ratio:102/100)" srcSet="/img/poster-tall.webp" />{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/img/poster-wide.webp" alt="" fetchPriority="high" /></picture>
    <Experience />
    <noscript><div className="nojs"><h1>{p.name}</h1><p>{site.intro.en.join(" ")}</p><p><a href={site.links.ucsdplans}>UCSDPlans</a> · <a href={site.links.github}>GitHub</a> · <a href={`mailto:${site.links.email}`}>{site.links.email}</a></p></div></noscript>
  </>;
}
