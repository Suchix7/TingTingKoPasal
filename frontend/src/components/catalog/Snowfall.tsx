"use client";

import type { CSSProperties } from "react";

// Deterministic snowflake presets (no Math.random() -> zero SSR hydration mismatch)
const FLAKES = [
  { left: 2, size: 6, dur: 10, delay: -1, sway: 18, opacity: 0.9 },
  { left: 6, size: 4, dur: 13, delay: -6, sway: -14, opacity: 0.75 },
  { left: 10, size: 7, dur: 11, delay: -3, sway: 22, opacity: 0.95 },
  { left: 15, size: 5, dur: 14, delay: -9, sway: -18, opacity: 0.8 },
  { left: 19, size: 6, dur: 9.5, delay: -2, sway: 16, opacity: 0.9 },
  { left: 24, size: 4, dur: 15, delay: -7, sway: -12, opacity: 0.7 },
  { left: 29, size: 7, dur: 12, delay: -4, sway: 20, opacity: 0.95 },
  { left: 34, size: 5, dur: 10.5, delay: -8, sway: -16, opacity: 0.85 },
  { left: 39, size: 6, dur: 13.5, delay: -1, sway: 15, opacity: 0.9 },
  { left: 44, size: 4, dur: 11.5, delay: -5, sway: -20, opacity: 0.75 },
  { left: 49, size: 7, dur: 12.5, delay: -10, sway: 18, opacity: 0.95 },
  { left: 54, size: 5, dur: 9.8, delay: -2, sway: -14, opacity: 0.85 },
  { left: 59, size: 6, dur: 13, delay: -11, sway: 20, opacity: 0.9 },
  { left: 64, size: 4, dur: 14.5, delay: -4, sway: -16, opacity: 0.75 },
  { left: 69, size: 7, dur: 10.8, delay: -7, sway: 14, opacity: 0.95 },
  { left: 74, size: 5, dur: 13, delay: -1, sway: -18, opacity: 0.85 },
  { left: 79, size: 6, dur: 11.5, delay: -9, sway: 16, opacity: 0.9 },
  { left: 84, size: 4, dur: 14, delay: -5, sway: -14, opacity: 0.75 },
  { left: 89, size: 7, dur: 12, delay: -10, sway: 20, opacity: 0.95 },
  { left: 94, size: 5, dur: 10.5, delay: -3, sway: -16, opacity: 0.85 },
  { left: 98, size: 6, dur: 13, delay: -6, sway: 14, opacity: 0.85 },
];

export default function Snowfall() {
  return (
    <div
      aria-hidden
      data-ambient="true"
      className="pointer-events-none fixed inset-x-0 top-0 h-dvh z-[45] overflow-hidden"
    >
      {/* Subtle falling New Year champagne-gold & silver starlight */}
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              background:
                i % 2 === 0
                  ? "radial-gradient(circle, #fde68a 0%, #f59e0b 65%, transparent 100%)"
                  : "radial-gradient(circle, #ffffff 0%, #cbd5e1 65%, transparent 100%)",
              "--snow-dur": `${f.dur}s`,
              "--snow-delay": `${f.delay}s`,
              "--snow-sway": `${f.sway}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
