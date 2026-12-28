import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Experience from "@/Experience";
import { site } from "@/config/site";
import { asset } from "@/lib/asset";
import { span } from "@/lib/when";

const APPS: Record<string, string> = { safari: "UCSDPlans in Safari", about: "About", ideas: "Ideas", stocks: "Stocks", news: "News", notes: "Notes", files: "Files", calendar: "Calendar", mail: "Contact", settings: "Settings", github: "GitHub", linkedin: "LinkedIn", instagram: "Instagram", spotify: "Spotify", photos: "Photos" };
const TOP: Record<string, string> = { market: "Markets", airpods: "AirPods", car: "Ferrari F40", rocket: "Starship", pencil: "Pencil", work: "The work", ipad: "iPad", iphone: "iPhone" };
const has = (a: string) => (a === "photos" ? site.photos.length > 0 : a === "linkedin" || a === "instagram" || a === "spotify" ? !!site.links[a] : true);
type P = { params: Promise<{ path?: string[] }> };
const name = (path: string[] = []) => {
  if (!path.length) return "";
  if (path.length === 1) return TOP[path[0]];
  if (path.length === 2 && (path[0] === "ipad" || path[0] === "iphone") && has(path[1])) return APPS[path[1]];
  return undefined;
};
export async function generateMetadata({ params }: P): Promise<Metadata> { const { path } = await params, n = name(path); return n ? { title: n, alternates: { canonical: `/${path!.join("/")}` } } : {}; }
export function generateStaticParams() { return [{ path: [] as string[] }, ...Object.keys(TOP).map((p) => ({ path: [p] })), ...["ipad", "iphone"].flatMap((d) => Object.keys(APPS).filter(has).map((a) => ({ path: [d, a] })))]; }

export default async function Page({ params }: P) {
  if (name((await params).path) === undefined) notFound();
  const p = site.person, ld = { "@context": "https://schema.org", "@type": "Person", name: p.name, url: site.url, jobTitle: p.role.en, address: { "@type": "PostalAddress", addressLocality: "San Diego", addressRegion: "CA" }, affiliation: { "@type": "CollegeOrUniversity", name: p.schoolLong.en }, sameAs: [site.links.ucsdplans, site.links.github, site.links.linkedin, site.links.instagram].filter(Boolean) };
  // the same facts as words, for search engines, for a browser without scripts, and for when the desk never arrives
  const plain = <><h1>{p.name}</h1><p>{site.intro.en.join(" ")}</p><h2>Experience</h2><ul>{site.experience.map((x) => <li key={x.org.en}><b>{x.role.en}, {x.org.en}</b> ({span(x, "en-US")}). {x.did.en}</li>)}</ul><h2>Education</h2><p>{p.schoolLong.en}. {p.major.en}, minor in {p.minor.en}.</p><p><a href={site.links.ucsdplans}>UCSDPlans</a> · <a href={site.links.github}>GitHub</a> · {site.links.linkedin && <><a href={site.links.linkedin}>LinkedIn</a> · </>}{site.links.resume && <><a href={asset(site.links.resume)}>Résumé</a> · </>}<a href={`mailto:${site.links.email}`}>{site.links.email}</a></p></>;
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    <picture className="poster" aria-hidden="true"><source media="(max-height:499px)" srcSet={asset("/img/poster-land.webp")} /><source media="(max-width:599px) and (min-aspect-ratio:52/100)" srcSet={asset("/img/poster-short.webp")} /><source media="(max-width:599px)" srcSet={asset("/img/poster-phone.webp")} /><source media="(max-aspect-ratio:102/100)" srcSet={asset("/img/poster-tall.webp")} />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/poster-wide.webp")} alt="" fetchPriority="high" /></picture>
    <Experience />
    <div className="nojs late">{plain}</div>
    <noscript><style>{".late{animation:none!important;visibility:visible!important}"}</style></noscript>
  </>;
}
