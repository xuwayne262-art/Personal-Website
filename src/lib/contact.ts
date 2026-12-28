"use client";
import { site } from "@/config/site";
import { useUI, type AppId } from "@/store/ui";
export const mailto = (subject = "", body = "") => { const p = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join("&"); return `mailto:${site.links.email}${p ? "?" + p : ""}`; };
export async function copy(text: string, done: string, app?: AppId) {
  let ok = true; try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement("textarea"); a.value = text; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select(); ok = document.execCommand("copy"); a.remove(); }
  if (ok) useUI.getState().notify(done, text, app); return ok;
}
