"use client";
import { motion } from "motion/react";
import { ROCKET_STAGES, launch, skip, useFlight } from "@/scene/rocket";
import { useT } from "@/store/ui";

export function RocketCard() {
  const t = useT(), { stage, flown } = useFlight(), fly = stage >= 0;
  return (
    <motion.div className="car-tag rk-tag glass-lite" data-fly={fly} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.7 } }} exit={{ opacity: 0 }}>
      <div><b>{t("Starship V3", "星舰 V3")}</b>
        <p role="status">{fly ? t(ROCKET_STAGES[stage][1], ROCKET_STAGES[stage][2]) : t("Flight 16, launched 21 December 2026. The first time the tower caught both stages.", "第 16 次试飞，2026 年 12 月 21 日发射，发射塔首次接住两级火箭。")}</p>
        <small>{t("1:500, time compressed. An unofficial model.", "1:500 模型，时间已压缩。非官方制作。")}</small></div>
      <button onClick={fly ? skip : launch}>{fly ? t("Skip", "跳过") : flown ? t("Launch again", "再次发射") : t("Launch", "发射")}</button>
    </motion.div>
  );
}
