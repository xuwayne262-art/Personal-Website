"use client";
import { useEffect, useState } from "react";
/** Re-renders on the minute (or second). Starts null so server and client agree. */
export function useNow(every: "minute" | "second" = "minute") {
  const [now, set] = useState<Date | null>(null);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>; const step = every === "minute" ? 60000 : 1000;
    const tick = () => { set(new Date()); id = setTimeout(tick, step - (Date.now() % step) + 20); }; tick();
    return () => clearTimeout(id);
  }, [every]);
  return now;
}
