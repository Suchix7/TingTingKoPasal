"use client";

import { useEffect, useRef, useState } from "react";
import { Music, Volume2, VolumeX } from "lucide-react";

// Soft music-box notes (Hz) for ABBA's "Happy New Year" chorus in A major (440–784 Hz)
// Format: [frequencyHz (0 = rest), durationBeats]
const MELODY: [number, number][] = [
  // Hap-py New Year (C#5-C#5-B4-A4) + chime fill (B4-C#5-E5)
  [554.37, 0.5], [554.37, 0.5], [493.88, 0.5], [440.0, 1.5],
  [493.88, 0.5], [554.37, 0.5], [659.25, 1.5], [0, 0.5],
  // Hap-py New Year (C#5-C#5-B4-A4) + chime fill (B4-C#5-F#5)
  [554.37, 0.5], [554.37, 0.5], [493.88, 0.5], [440.0, 1.5],
  [493.88, 0.5], [554.37, 0.5], [739.99, 1.5], [0, 0.5],
  // May we all have a vi-sion now and then
  [739.99, 0.5], [739.99, 0.5], [659.25, 0.5], [587.33, 0.5],
  [554.37, 0.5], [493.88, 0.5], [554.37, 0.5], [587.33, 2], [0, 0.5],
  // Of a world where ev-'ry neigh-bor is a friend
  [587.33, 0.5], [587.33, 0.5], [554.37, 0.5], [493.88, 0.5],
  [554.37, 0.5], [587.33, 0.5], [659.25, 0.5], [554.37, 2], [0, 0.5],
  // Hap-py New Year + fill
  [554.37, 0.5], [554.37, 0.5], [493.88, 0.5], [440.0, 1.5],
  [493.88, 0.5], [554.37, 0.5], [659.25, 1.5], [0, 0.5],
  // Hap-py New Year + fill
  [554.37, 0.5], [554.37, 0.5], [493.88, 0.5], [440.0, 1.5],
  [493.88, 0.5], [554.37, 0.5], [739.99, 1.5], [0, 0.5],
  // May we all have our hopes, our will to try
  [739.99, 0.5], [739.99, 0.5], [659.25, 0.5], [587.33, 0.5],
  [554.37, 0.5], [493.88, 0.5], [554.37, 0.5], [587.33, 2], [0, 0.5],
  // If we don't we might as well lay down and die, you and I
  [587.33, 0.5], [659.25, 0.5], [739.99, 0.5], [783.99, 0.5],
  [739.99, 0.5], [659.25, 0.5], [587.33, 0.5], [554.37, 0.5], [493.88, 1],
  [554.37, 0.75], [493.88, 0.75], [440.0, 3], [0, 1.5],
];

const BEAT_MS = 460; // gentle, flowing New Year music-box tempo
const START_DELAY_MS = 2500; // wait ~2.5s after opening the website before starting music

export default function ChristmasMusic() {
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepRef = useRef(0);
  const mutedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("xmas-music-muted") === "1";
      mutedRef.current = saved;
      setMuted(saved);
    } catch {}
  }, []);

  useEffect(() => {
    mutedRef.current = muted;
    try {
      sessionStorage.setItem("xmas-music-muted", muted ? "1" : "0");
    } catch {}
  }, [muted]);

  useEffect(() => {
    let cancelled = false;

    const playNote = (ctx: AudioContext, freq: number, durationSec: number) => {
      if (freq <= 0 || ctx.state !== "running") return;
      const now = ctx.currentTime;

      // Soft music-box chime: fundamental sine + gentle octave shimmer
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, now);

      // Soft but clearly audible music-box volume at normal device volume
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(durationSec * 1.35, 0.45));

      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.exponentialRampToValueAtTime(0.022, now + 0.015);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      overtone.start(now);
      const stopAt = now + Math.max(durationSec * 1.4, 0.5);
      osc.stop(stopAt);
      overtone.stop(stopAt);
    };

    const stopLoop = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const scheduleNext = () => {
      if (cancelled || mutedRef.current || document.hidden) return;
      const ctx = ctxRef.current;
      if (!ctx || ctx.state !== "running") return;

      const [freq, beats] = MELODY[stepRef.current % MELODY.length];
      stepRef.current = (stepRef.current + 1) % MELODY.length;
      const ms = beats * BEAT_MS;
      playNote(ctx, freq, ms / 1000);
      timerRef.current = setTimeout(scheduleNext, ms);
    };

    const ensureContext = () => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctxRef.current) {
        ctxRef.current = new AudioCtx();
      }
      return ctxRef.current;
    };

    const primeIosAudio = (ctx: AudioContext) => {
      try {
        // Playing a 1-sample silent buffer synchronously inside touchend/click
        // activates the iOS WebKit audio session reliably.
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
      } catch {}
    };

    const startAudio = async (fromGesture = false) => {
      if (cancelled || mutedRef.current) return;
      const ctx = ensureContext();
      if (!ctx) return;

      if (fromGesture) {
        primeIosAudio(ctx);
      }

      if (ctx.state !== "running") {
        try {
          await ctx.resume();
        } catch {
          return;
        }
      }

      if (!cancelled && !mutedRef.current && ctx.state === "running" && !timerRef.current) {
        setPlaying(true);
        scheduleNext();
      }
    };

    let delayElapsed = false;

    // Wait 2.5s after opening the website before starting playback
    const delayTimer = setTimeout(() => {
      delayElapsed = true;
      if (!cancelled && !mutedRef.current) {
        startAudio(false);
      }
    }, START_DELAY_MS);

    const unlock = async () => {
      if (mutedRef.current) return;
      if (!delayElapsed) {
        // Still unlock/prime iOS AudioContext synchronously during the gesture,
        // but hold off starting the melody until START_DELAY_MS has elapsed.
        const ctx = ensureContext();
        if (ctx) {
          primeIosAudio(ctx);
          if (ctx.state !== "running") {
            try {
              await ctx.resume();
            } catch {}
          }
        }
        return;
      }
      startAudio(true);
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
        ctxRef.current?.suspend().catch(() => {});
      } else if (delayElapsed && !mutedRef.current) {
        startAudio(false);
      }
    };

    window.addEventListener("touchend", unlock, { passive: true });
    window.addEventListener("click", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      clearTimeout(delayTimer);
      stopLoop();
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", onVisibility);
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    };
  }, []);

  const toggleMute = async () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;

    if (nextMuted) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setPlaying(false);
      await ctxRef.current?.suspend().catch(() => {});
    } else {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctxRef.current) ctxRef.current = new AudioCtx();
      try {
        await ctxRef.current.resume();
      } catch {}
      if (ctxRef.current.state === "running" && !timerRef.current) {
        setPlaying(true);
        const tick = () => {
          if (mutedRef.current || !ctxRef.current || ctxRef.current.state !== "running") return;
          const [freq, beats] = MELODY[stepRef.current % MELODY.length];
          stepRef.current = (stepRef.current + 1) % MELODY.length;
          const ms = beats * BEAT_MS;
          if (freq > 0) {
            const now = ctxRef.current.currentTime;
            const osc = ctxRef.current.createOscillator();
            const gain = ctxRef.current.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max((ms / 1000) * 1.35, 0.45));
            osc.connect(gain);
            gain.connect(ctxRef.current.destination);
            osc.start(now);
            osc.stop(now + Math.max((ms / 1000) * 1.4, 0.5));
          }
          timerRef.current = setTimeout(tick, ms);
        };
        tick();
      }
    }
  };

  return (
    <button
      type="button"
      onClick={toggleMute}
      aria-label={muted ? "Play New Year music" : "Mute New Year music"}
      title={muted ? "Play New Year music" : "Mute New Year music"}
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-900/90 px-3 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-amber-300/45 backdrop-blur-xs transition hover:bg-slate-800 active:scale-95 sm:bottom-6 sm:left-6"
    >
      {muted ? (
        <>
          <VolumeX className="h-3.5 w-3.5 text-white/80" />
          <span className="hidden sm:inline">Music Off</span>
        </>
      ) : (
        <>
          {playing ? (
            <Volume2 className="h-3.5 w-3.5 text-amber-300 animate-pulse" />
          ) : (
            <Music className="h-3.5 w-3.5 text-amber-300" />
          )}
          <span className="hidden sm:inline">
            {playing ? "Happy New Year" : "Tap for Music"}
          </span>
        </>
      )}
    </button>
  );
}
