"use client";
import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { site } from "@/config/site";
import { Ctx } from "@/os/ctx";
import { asset } from "@/lib/asset";

/** The small round picture: the photo when there is one, the monogram when there is not. */
export function Avatar() {
  const { avatar, monogram } = site.person;
  return <span className="wx" aria-hidden="true">{avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={asset(avatar)} alt="" draggable={false} /> : monogram}</span>;
}

/** Live width of an app's own window, so a small floating window behaves like a phone. */
export function useSize(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null), device = useContext(Ctx), [w, set] = useState(() => device?.w ?? (typeof window === "undefined" ? 1000 : Math.min(1000, window.innerWidth)));
  useLayoutEffect(() => { const e = ref.current!; set(e.clientWidth); const o = new ResizeObserver(() => set(e.clientWidth)); o.observe(e); return () => o.disconnect(); }, []);
  return [ref, w];
}
export function Header({ title, sub, left, right, large }: { title: ReactNode; sub?: ReactNode; left?: ReactNode; right?: ReactNode; large?: boolean }) {
  return <header className="bar" data-drag data-large={large || undefined}><div className="bar-l">{left}</div>{large ? <h1>{title}{sub && <small>{sub}</small>}</h1> : <div className="bar-t">{title}</div>}<div className="bar-r">{right}</div></header>;
}
