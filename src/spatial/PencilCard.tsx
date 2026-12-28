"use client";
import { motion } from "motion/react";
import { INKS, usePencil, wipe } from "@/scene/pencil";
import { useT } from "@/store/ui";

export function PencilCard() {
  const t = useT(), { ink, marked } = usePencil(), names = [t("Black", "黑色"), t("Blue", "蓝色"), t("Red", "红色"), t("Green", "绿色"), t("Yellow", "黄色")];
  return (
    <motion.div className="car-tag pc-tag glass-lite" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.6 } }} exit={{ opacity: 0 }}>
      <b>{t("Draw on the desk", "在桌面上画画")}</b>
      <div role="radiogroup" aria-label={t("Colour", "颜色")}>{INKS.map((c, i) => <button key={c} role="radio" aria-checked={ink === c} aria-label={names[i]} style={{ ["--c" as string]: c }} onClick={() => usePencil.setState({ ink: c })}><i /></button>)}</div>
      <button className="pc-wipe" disabled={!marked} onClick={wipe}>{t("Wipe clean", "擦除")}</button>
    </motion.div>
  );
}
