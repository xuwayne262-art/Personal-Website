import type { Metadata } from "next";
import { site } from "@/config/site";
import { span } from "@/lib/when";
import "./resume.css";

export const metadata: Metadata = { title: { absolute: "Wayne Xu, Résumé" }, authors: [{ name: "Wayne Xu" }], robots: { index: false } };
const bare = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** The résumé as a sheet of Letter paper. tools/resume.mjs prints it to the PDF the site links to. */
export default function Resume() {
  const p = site.person, l = site.links;
  return (
    <main className="cv">
      <header><h1>{p.name}</h1><p>{p.location.en}</p><nav>{l.email && <a href={`mailto:${l.email}`}>{l.email}</a>}{[site.url.includes("localhost") ? "" : site.url, l.linkedin, l.github, l.ucsdplans].filter(Boolean).map((u) => <a key={u} href={u}>{bare(u)}</a>)}</nav></header>
      <section><h2>Experience</h2>{site.experience.map((x) => <article key={x.org.en}><div><h3>{x.role.en}, {x.org.en}</h3><time>{span(x, "en-US")}</time></div><small>{x.kind.en}, {x.place.en}</small><p>{x.did.en}{x.org.en === "UCSDPlans" && " Designed, built and run with Next.js, React, TypeScript and Supabase."}</p></article>)}</section>
      <section><h2>Education</h2><article><h3>{p.schoolLong.en}</h3><p>{p.major.en}, minor in {p.minor.en}</p></article></section>
      <section><h2>Skills</h2><p>{[...site.skills, site.skillsNote.en].join(", ")}</p></section>
      <section><h2>Interests</h2><p>{["Artificial intelligence", "equity research", "semiconductor manufacturing", "DRAM and HBM", "product development", "piano", "skiing"].join(", ")}</p></section>
    </main>
  );
}
