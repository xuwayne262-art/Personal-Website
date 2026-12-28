"use client";
import { Copy, ExternalLink, FileText, Send } from "lucide-react";
import { useState } from "react";
import { site } from "@/config/site";
import { copy, mailto } from "@/lib/contact";
import { useT, useUI } from "@/store/ui";
import { asset } from "@/lib/asset";
import { GH } from "./About";
import { Header } from "./ui";

let kept = { s: "", b: "" }; // the draft stays while the page is open
/** Writes a draft, then hands it to the visitor's own mail app. Nothing is sent or stored by this site. */
export default function Mail() {
  const t = useT(), l = site.links, [s, setS] = useState(kept.s), [b, setB] = useState(kept.b), notify = useUI((x) => x.notify);
  const ideas = [[t("An opportunity", "工作机会"), t("A role you might like", "一个你可能感兴趣的机会")], ["UCSDPlans", t("About UCSDPlans", "关于 UCSDPlans")], [t("Just saying hi", "打个招呼"), t("Hello from your website", "从你的网站打个招呼")]];
  kept = { s, b };
  return (
    <div className="app mail"><Header title={t("New Message", "新邮件")} right={<a className="send" aria-label={t("Continue in your mail app", "在邮件应用中继续")} href={mailto(s, b)} onClick={() => notify(t("Draft handed to your mail app", "草稿已交给邮件应用"), t("Send it from there when you are ready.", "准备好后从那里发送。"), "mail")}><Send /></a>} />
      <div className="scroll"><div className="ml">
        <div className="ml-row"><span>{t("To:", "收件人：")}</span><button className="who" onClick={() => copy(l.email, t("Email copied", "邮箱已复制"), "mail")}>{site.person.name} &lt;{l.email}&gt;<Copy /></button></div>
        <label className="ml-row"><span>{t("Subject:", "主题：")}</span><input value={s} onChange={(e) => setS(e.target.value)} /></label>
        <div className="chips">{ideas.map(([k, v]) => <button key={k} onClick={() => setS(v)}>{k}</button>)}</div>
        <textarea value={b} onChange={(e) => setB(e.target.value)} placeholder={t("Write here. The button at the top opens this draft in your own mail app.", "在此输入。点按上方按钮，会在你的邮件应用中打开这封草稿。")} aria-label={t("Message", "正文")} rows={9} />
        <div className="ml-alt"><button onClick={() => copy(l.email, t("Email copied", "邮箱已复制"), "mail")}><Copy />{t("Copy address", "复制邮箱地址")}</button>{l.linkedin && <a href={l.linkedin} target="_blank" rel="noreferrer"><b>in</b>LinkedIn</a>}{l.github && <a href={l.github} target="_blank" rel="noreferrer"><GH />GitHub</a>}<a href={l.ucsdplans} target="_blank" rel="noreferrer"><ExternalLink />UCSDPlans</a>{l.resume && <a href={asset(l.resume)} target="_blank" rel="noreferrer"><FileText />{t("Résumé", "简历")}</a>}</div>
      </div></div></div>
  );
}
