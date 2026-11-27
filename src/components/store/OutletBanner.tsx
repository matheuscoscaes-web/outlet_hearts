"use client";

import { useEffect, useState, useCallback } from "react";

export function OutletBanner() {
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  const fetchTimer = useCallback(async () => {
    try {
      const res = await fetch("/api/outlet-timer");
      const data = await res.json();
      if (data.startedAt) {
        const ends = new Date(data.startedAt).getTime() + data.durationMinutes * 60 * 1000;
        setExpiresAt(ends);
      } else {
        setExpiresAt(null);
      }
    } catch {
      // silencioso — banner só some se não conseguir carregar
    }
  }, []);

  useEffect(() => {
    fetchTimer();
    const poll = setInterval(fetchTimer, 60000);
    return () => clearInterval(poll);
  }, [fetchTimer]);

  useEffect(() => {
    if (!expiresAt) {
      setSeconds(null);
      return;
    }
    const tick = () => setSeconds(Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (seconds === null || seconds <= 0) return null;

  const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");

  return (
    <div className="w-full border-b border-gray-100 bg-black">
      <div className="mx-auto max-w-7xl px-4 py-2 flex items-center justify-center gap-3 text-[11px] sm:text-xs uppercase tracking-[0.2em] text-gray-500">
        <span className="truncate">Black Friday termina em</span>
        <span className="font-mono text-sm sm:text-base font-semibold tabular-nums tracking-wider text-brand-500">{h}:{m}:{s}</span>
      </div>
    </div>
  );
}
