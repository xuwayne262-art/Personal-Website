"use client";
import { motion } from "motion/react";
import { useCar, type CarPart } from "@/scene/car";
import { feedback } from "@/lib/sound";
import { useT } from "@/store/ui";

const ICON: Record<CarPart, string> = {
  doors: "M3.500 13V8.500L7 4h7.500v11H5.500zM3.500 8.500h11M11 11.500h1.500",
  nose: "M2 14h16M4 14l1.500-3.500L15 9M15 9 6 3.500",
  cover: "M2 14.500h16M4 11h5v3.500M11 11.500h4M16 8 6.500 3.500",
  lamps: "M9 5c-4 0-6 2-6 5s2 5 6 5zM12.500 6l4-1M12.500 10H17M12.500 14l4 1",
};
/** What you can do to the car while you stand next to it. */
export function CarCard() {
  const t = useT(), { open, toggle } = useCar(), item: [CarPart, string][] = [["doors", t("Doors", "车门")], ["nose", t("Front", "前盖")], ["cover", t("Engine", "引擎")], ["lamps", t("Lights", "车灯")]];
  return (
    <motion.section className="car-tag glass-lite" aria-label={t("Ferrari F40", "法拉利 F40")} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.7 } }} exit={{ opacity: 0 }}>
      <p><b>{t("Ferrari F40", "法拉利 F40")}</b><span>{t("Drag to look around", "拖动可环视")}</span></p>
      <div className="car-do">{item.map(([id, name]) => <button key={id} aria-pressed={open[id]} onClick={() => { feedback(); toggle(id); }}><svg viewBox="0 0 20 18" aria-hidden="true"><path d={ICON[id]} /></svg>{name}</button>)}</div>
      <small>{t("LEGO set 10248. LDraw model by", "乐高 10248，LDraw 模型作者")} <a href="https://library.ldraw.org/omr" target="_blank" rel="noreferrer">Magnus Forsberg</a>, CC{"\u00a0"}BY{"\u00a0"}2.0</small>
    </motion.section>
  );
}
