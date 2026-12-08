"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

function seeded(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

type Vars = CSSProperties & Record<`--${string}`, string>;

export function Confetti({ count = 46, seed = 7 }: { count?: number; seed?: number }) {
  const pieces = useMemo(() => {
    const rand = seeded(seed);
    const kinds = ["donut", "gelt", "gelt", "spark", "donut-pink"] as const;
    return Array.from({ length: count }, (_, index) => ({
      key: index,
      kind: kinds[Math.floor(rand() * kinds.length)] ?? "gelt",
      style: {
        left: `${rand() * 100}%`,
        animationDelay: `${rand() * 3.2}s`,
        animationDuration: `${3.4 + rand() * 2.6}s`,
        "--drift": `${(rand() - 0.5) * 160}px`,
        "--spin": `${(rand() > 0.5 ? 1 : -1) * (240 + rand() * 480)}deg`,
        "--size": `${18 + rand() * 22}px`,
      } as Vars,
    }));
  }, [count, seed]);
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((piece) => (
        <span key={piece.key} className={`confetto ${piece.kind}`} style={piece.style} />
      ))}
    </div>
  );
}

export function CoinBurst({ count = 12, delay = 0, seed = 3 }: { count?: number; delay?: number; seed?: number }) {
  const coins = useMemo(() => {
    const rand = seeded(seed);
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + rand() * 0.5;
      const reach = 90 + rand() * 140;
      return {
        key: index,
        style: {
          animationDelay: `${delay + rand() * 0.15}s`,
          "--dx": `${Math.cos(angle) * reach}px`,
          "--dy": `${Math.sin(angle) * reach * 0.7 - 60}px`,
          "--spin": `${(rand() - 0.5) * 900}deg`,
        } as Vars,
      };
    });
  }, [count, delay, seed]);
  return (
    <span className="coin-burst" aria-hidden>
      {coins.map((coin) => (
        <span key={coin.key} className="coin" style={coin.style} />
      ))}
    </span>
  );
}

export function Crown({ className }: { className?: string }) {
  return (
    <svg className={["crown", className].filter(Boolean).join(" ")} viewBox="0 0 64 40" aria-hidden>
      <path d="M4 34 L8 10 L20 22 L32 4 L44 22 L56 10 L60 34 Z" fill="#f2c94c" stroke="#a87a1e" strokeWidth="2" strokeLinejoin="round" />
      <rect x="4" y="32" width="56" height="6" rx="2" fill="#d9a832" stroke="#a87a1e" strokeWidth="1.5" />
      <circle cx="32" cy="20" r="3.4" fill="#3b78f0" />
      <circle cx="18" cy="26" r="2.6" fill="#ef4b4b" />
      <circle cx="46" cy="26" r="2.6" fill="#1ea871" />
    </svg>
  );
}

export function PollSplash() {
  const marks = ["#ef4b4b", "#3b78f0", "#f0c14a", "#1ea871"];
  return (
    <div className="dreidel-overlay is-poll" aria-hidden>
      <div className="poll-marks">
        {marks.map((color) => (
          <span key={color} style={{ background: color }} />
        ))}
      </div>
      <p className="dreidel-text">שאלה לכיף!</p>
      <p className="dreidel-sub">בלי ניקוד. כל תשובה נספרת</p>
    </div>
  );
}

export function DreidelSpin() {
  return (
    <div className="dreidel-overlay" aria-hidden>
      <div className="dreidel-stage">
        <svg className="dreidel-big" viewBox="0 0 120 160">
          <rect x="52" y="4" width="16" height="28" rx="5" fill="#e6c68a" />
          <path d="M18 34 H102 V98 L60 152 L18 98 Z" fill="#3b78f0" stroke="#1d3f86" strokeWidth="4" strokeLinejoin="round" />
          <path d="M18 34 H44 V112 L18 98 Z" fill="#2c5fc4" />
          <text x="66" y="92" textAnchor="middle" fontSize="52" fontWeight="800" fill="#fff8e6">
            ג
          </text>
        </svg>
      </div>
      <p className="dreidel-text">שאלה כפולה!</p>
      <p className="dreidel-sub">גימל – כל הנקודות כפולות</p>
    </div>
  );
}

export function useCountUp(target: number, { from, delay = 0, duration = 900 }: { from?: number; delay?: number; duration?: number } = {}) {
  const [value, setValue] = useState(from ?? target);
  const shown = useRef(from ?? target);
  useEffect(() => {
    const begin = shown.current;
    if (begin === target) return;
    let frame = 0;
    let started = 0;
    const timer = window.setTimeout(() => {
      const step = (time: number) => {
        if (!started) started = time;
        const progress = Math.min(1, (time - started) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        shown.current = Math.round(begin + (target - begin) * eased);
        setValue(shown.current);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, delay, duration]);
  return value;
}
