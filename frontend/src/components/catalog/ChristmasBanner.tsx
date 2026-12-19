"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Snowflake } from "lucide-react";

const DEFAULT_CHRISTMAS_END = "2026-12-25T23:59:59+05:45";

export default function ChristmasBanner({
  onExplore,
  endsAt = DEFAULT_CHRISTMAS_END,
}: {
  onExplore?: () => void;
  endsAt?: string | null;
}) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  } | null>(null);

  useEffect(() => {
    const deadline = new Date(endsAt || DEFAULT_CHRISTMAS_END).getTime();

    const update = () => {
      const diff = deadline - Date.now();
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        return;
      }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        isExpired: false,
      });
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  if (!timeLeft || timeLeft.isExpired) return null;

  const pad = (n: number) => String(n).padStart(2, "0");
  const isFinalDay = timeLeft.days === 0;

  return (
    <div
      role="region"
      aria-label="Christmas Sale"
      className="sticky top-0 z-40 w-full overflow-hidden border-b border-red-950/25 bg-gradient-to-r from-red-900 via-red-800 to-red-900 text-white shadow-sm pt-[env(safe-area-inset-top)]"
    >
      {/* Subtle frost shimmer sweep */}
      <div
        aria-hidden
        className="festive-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent"
      />

      <div className="relative mx-auto flex max-w-5xl flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-2.5">
        {/* Left: Christmas Sale badge */}
        <div
          onClick={onExplore}
          className="flex min-w-0 items-center justify-between sm:justify-start gap-2 cursor-pointer"
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-200 ring-1 ring-amber-200/35">
            <Snowflake className="h-3 w-3 animate-[spin_10s_linear_infinite] text-white" />
            <span>Christmas Sale</span>
          </span>
          <span
            className={`text-[11px] sm:text-xs truncate ${
              isFinalDay
                ? "font-semibold text-amber-200"
                : "font-medium text-white/90"
            }`}
          >
            {isFinalDay ? "Final Hours — Ends Tonight" : "Ends Dec 25"}
          </span>
        </div>

        {/* Right: Live countdown till end of Christmas + CTA */}
        <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2 sm:gap-3">
          <div className="flex items-center gap-1 font-mono text-[11px] sm:text-xs font-bold tabular-nums text-white min-w-0">
            {timeLeft.days > 0 && (
              <>
                <span className="rounded-md bg-black/25 ring-1 ring-white/20 px-1.5 py-0.5 shrink-0">
                  {pad(timeLeft.days)}d
                </span>
                <span className="text-white/60">:</span>
              </>
            )}
            <span
              className={`rounded-md bg-black/25 px-1.5 py-0.5 shrink-0 ${
                isFinalDay ? "ring-1 ring-amber-200/55" : "ring-1 ring-white/20"
              }`}
            >
              {pad(timeLeft.hours)}h
            </span>
            <span className="text-white/60">:</span>
            <span
              className={`rounded-md bg-black/25 px-1.5 py-0.5 shrink-0 ${
                isFinalDay ? "ring-1 ring-amber-200/55" : "ring-1 ring-white/20"
              }`}
            >
              {pad(timeLeft.minutes)}m
            </span>
            <span className="text-white/60">:</span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-extrabold shadow-xs shrink-0 ${
                isFinalDay
                  ? "bg-amber-200 text-red-950 ring-1 ring-amber-100/70"
                  : "bg-white text-red-900"
              }`}
            >
              {pad(timeLeft.seconds)}s
            </span>
          </div>

          {onExplore && (
            <button
              type="button"
              onClick={onExplore}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 sm:px-3 sm:py-1 text-[11px] sm:text-xs font-bold text-red-900 shadow-xs transition hover:bg-amber-50 active:scale-95"
            >
              <span>Shop</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Delicate twinkling Christmas fairy-light trim */}
      <div
        aria-hidden
        className="pointer-events-none flex items-center justify-around border-t border-white/10 bg-red-950/35 px-2 py-0.5"
      >
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${
              i % 2 === 0
                ? "light-twinkle-a bg-amber-200 shadow-[0_0_6px_rgba(253,230,138,0.9)]"
                : "light-twinkle-b bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            } ${i > 10 ? "hidden sm:inline-block" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}
