"use client";
import { ExternalLink } from "lucide-react";
import { site } from "@/config/site";
import { useT } from "@/store/ui";
import { Experience } from "./Experience";
import { Avatar, Header } from "./ui";
export default function LinkedIn() {
  const t = useT(), p = site.person;
  return <div className="app gh"><Header title="LinkedIn" /><div className="scroll"><div className="gh-in"><div className="gh-me"><Avatar /><div><h1>{p.name}</h1><p>{t.l(p.role)}</p><p>{t.l(p.schoolLong)}</p></div></div>{site.links.linkedin && <a className="btn pri" href={site.links.linkedin} target="_blank" rel="noreferrer">{t("View the full profile", "查看完整主页")}<ExternalLink /></a>}<h2 className="xp-h">{t("Experience", "经历")}</h2><Experience /></div></div></div>;
}
