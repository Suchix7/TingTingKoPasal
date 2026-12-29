"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

const DEFAULT_NEW_YEAR_END = "2027-01-01T23:59:59+05:45";

export default function ChristmasBanner({
  onExplore,
  endsAt = DEFAULT_NEW_YEAR_END,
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
    const deadline = new Date(endsAt || DEFAULT_NEW_YEAR_END).getTime();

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
      aria-label="New Year Sale"
      className="sticky top-0 z-40 w-full overflow-hidden border-b border-amber-300/25 bg-slate-950 text-white shadow-sm pt-[env(safe-area-inset-top)]"
    >
      {/* Subtle champagne-gold shimmer sweep */}
      <div
        aria-hidden
        className="festive-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/10 to-transparent"
      />

      <div className="relative mx-auto flex max-w-5xl flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-2.5">
        {/* Left: New Year Sale badge */}
        <div
          onClick={onExplore}
          className="flex min-w-0 items-center justify-between sm:justify-start gap-2 cursor-pointer"
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-300/15 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-200 ring-1 ring-amber-300/45">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span>New Year Sale</span>
          </span>
          <span
            className={`text-[11px] sm:text-xs truncate ${
              isFinalDay
                ? "font-semibold text-amber-200"
                : "font-medium text-white/85"
            }`}
          >
            {isFinalDay ? "Final Hours — Ends Tonight" : "Ends Jan 1"}
          </span>
        </div>

        {/* Right: Live countdown till Jan 1 + CTA */}
        <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2 sm:gap-3">
          <div className="flex items-center gap-1 font-mono text-[11px] sm:text-xs font-bold tabular-nums text-white min-w-0">
            {timeLeft.days > 0 && (
              <>
                <span className="rounded-md bg-white/10 ring-1 ring-amber-200/25 px-1.5 py-0.5 shrink-0">
                  {pad(timeLeft.days)}d
                </span>
                <span className="text-white/50">:</span>
              </>
            )}
            <span
              className={`rounded-md bg-white/10 px-1.5 py-0.5 shrink-0 ${
                isFinalDay ? "ring-1 ring-amber-300/60" : "ring-1 ring-amber-200/25"
              }`}
            >
              {pad(timeLeft.hours)}h
            </span>
            <span className="text-white/50">:</span>
            <span
              className={`rounded-md bg-white/10 px-1.5 py-0.5 shrink-0 ${
                isFinalDay ? "ring-1 ring-amber-300/60" : "ring-1 ring-amber-200/25"
              }`}
            >
              {pad(timeLeft.minutes)}m
            </span>
            <span className="text-white/50">:</span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-extrabold shadow-xs shrink-0 ${
                isFinalDay
                  ? "bg-amber-300 text-slate-950 ring-1 ring-amber-100/70"
                  : "bg-amber-200 text-slate-950"
              }`}
            >
              {pad(timeLeft.seconds)}s
            </span>
          </div>

          {onExplore && (
            <button
              type="button"
              onClick={onExplore}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-amber-300 px-2.5 py-1 sm:px-3 sm:py-1 text-[11px] sm:text-xs font-bold text-slate-950 shadow-xs transition hover:bg-amber-200 active:scale-95"
            >
              <span>Shop</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Delicate twinkling champagne-gold & silver light trim */}
      <div
        aria-hidden
        className="pointer-events-none flex items-center justify-around border-t border-white/10 bg-slate-900/90 px-2 py-0.5"
      >
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${
              i % 2 === 0
                ? "light-twinkle-a bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]"
                : "light-twinkle-b bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            } ${i > 10 ? "hidden sm:inline-block" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}
