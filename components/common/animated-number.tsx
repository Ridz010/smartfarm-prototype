"use client";

import { useLayoutEffect, useRef } from "react";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Count-up in the spirit of React Bits' CountUp, without a motion library.
 * Purpose: a short 400 ms glide shows that a reading just changed without the
 * number jumping while someone reads it. Digits are tabular so width never shifts.
 * The text is written straight to the DOM per frame (no React re-render per frame),
 * and the glide is skipped under prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  digits = 0,
  className,
  durationMs = 400,
}: {
  value: number | null | undefined;
  digits?: number;
  className?: string;
  durationMs?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = value ?? null;
    const from = shown.current;
    const write = (v: number | null) => {
      el.textContent = fmt(v, digits);
      shown.current = v;
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (target === null || from === null || reduce || Math.abs(target - from) < 10 ** -digits) {
      write(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / durationMs);
      write(from + (target - from) * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, digits, durationMs]);

  return <span ref={ref} className={cn("num", className)} />;
}
