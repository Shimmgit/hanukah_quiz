"use client";

import { useEffect, useState } from "react";

export function useServerClock(serverNow: number, receivedAt: number) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  return now + (serverNow - receivedAt);
}

export function remainingMs(endsAt: number | null, clock: number) {
  if (!endsAt) return 0;
  return Math.max(0, endsAt - clock);
}
