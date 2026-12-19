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
      {/* Gentle snowfall */}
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
              "--snow-dur": `${f.dur}s`,
              "--snow-delay": `${f.delay}s`,
              "--snow-sway": `${f.sway}px`,
            } as CSSProperties
          }
        />
      ))}

      {/* Santa & reindeer sleigh gliding across periodically */}
      <div className="santa-sleigh-track absolute top-24 sm:top-20 left-0">
        <div className="santa-sleigh-bob drop-shadow-[0_3px_6px_rgba(127,29,29,0.28)]">
          <svg
            viewBox="0 0 180 54"
            className="w-28 sm:w-36 h-auto"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Golden magic dust trail */}
            <circle cx="8" cy="34" r="2" fill="#FBBF24" opacity="0.85" />
            <circle cx="17" cy="29" r="1.4" fill="#FDE68A" opacity="0.8" />
            <circle cx="24" cy="37" r="1.6" fill="#FBBF24" opacity="0.7" />

            {/* Sleigh runner (gold) */}
            <path
              d="M28 43 H76 C83 43 86 38 83 34"
              stroke="#F59E0B"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path d="M40 43 L43 35 M65 43 L62 35" stroke="#F59E0B" strokeWidth="2.2" />

            {/* Sleigh body (Christmas crimson) */}
            <path
              d="M32 23 C33 34 39 37 50 37 H71 C76 37 79 32 76 26 H64 C60 26 57 29 52 29 H41 L37 21 Z"
              fill="#B91C1C"
              stroke="#FDE68A"
              strokeWidth="1.2"
            />

            {/* Gift bag in back of sleigh */}
            <circle cx="42" cy="21" r="6" fill="#991B1B" />
            <rect x="38" y="15" width="8" height="4" rx="1.5" fill="#F59E0B" />

            {/* Santa */}
            <circle cx="56" cy="22" r="5" fill="#DC2626" />
            <circle cx="56" cy="14" r="3.8" fill="#FDE68A" />
            {/* Santa beard */}
            <path d="M53 15.5 C54 19.5 58 19.5 59 15.5 Z" fill="#FFFFFF" />
            {/* Santa hat */}
            <path d="M52 13 L56 6 L60 13 Z" fill="#B91C1C" />
            <circle cx="56" cy="6" r="1.5" fill="#FFFFFF" />

            {/* Reins */}
            <path d="M62 23 Q88 26 112 24 T144 22" stroke="#FDE68A" strokeWidth="1" opacity="0.85" />

            {/* Reindeer 1 (back) */}
            <ellipse cx="114" cy="27" rx="9" ry="5" fill="#78350F" />
            <path d="M120 24 L125 17" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="127" cy="16" r="3.2" fill="#78350F" />
            <path d="M125 13 L123 7 M125 10 L128 8" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M108 31 L104 39 M119 31 L124 38" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />

            {/* Reindeer 2 (lead Rudolph) */}
            <ellipse cx="148" cy="25" rx="9.5" ry="5.2" fill="#92400E" />
            <path d="M154 22 L160 15" stroke="#92400E" strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="162" cy="14" r="3.4" fill="#92400E" />
            {/* Glowing red nose */}
            <circle cx="166" cy="14.5" r="2" fill="#EF4444" />
            <circle cx="166" cy="14.5" r="3.8" fill="#EF4444" opacity="0.3" />
            <path d="M160 11 L158 5 M160 8 L163 6" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M141 29 L137 37 M153 29 L159 36" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
