"use client";

type MenorahProps = {
  candles: number;
  pulse?: boolean;
  shamash?: boolean;
  className?: string;
};

/**
 * צילום חנוכיית 770 + אור שעולה מתוך הגביעים.
 * הקואורדינטות באחוזים מתמונה 1024×940 אחרי הסרת רקע.
 */
const CUPS = [
  { night: 8, x: 8.98, y: 10.85 },
  { night: 7, x: 17.58, y: 10.96 },
  { night: 6, x: 26.56, y: 10.64 },
  { night: 5, x: 35.25, y: 10.53 },
  { night: 4, x: 62.4, y: 10.64 },
  { night: 3, x: 70.8, y: 10.53 },
  { night: 2, x: 79.79, y: 10.64 },
  { night: 1, x: 87.21, y: 11.06 },
] as const;

const SHAMASH = { x: 47.56, y: 5.11 };

export function Menorah({ candles, pulse = false, shamash = true, className }: MenorahProps) {
  return (
    <div
      className={["menorah", "menorah-hero", className].filter(Boolean).join(" ")}
      role="img"
      aria-label="חנוכייה בדגם 770"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="menorah-art" src="/menorah-770.png" alt="" draggable={false} />

      {CUPS.map((cup) => {
        const lit = cup.night <= candles;
        if (!lit) return null;
        return (
          <span
            key={cup.night}
            className={pulse && cup.night === candles ? "cup-light pulse" : "cup-light"}
            style={{ left: `${cup.x}%`, top: `calc(${cup.y}% + 0.35%)` }}
            aria-hidden
          />
        );
      })}

      {shamash ? (
        <span className="cup-light shamash" style={{ left: `${SHAMASH.x}%`, top: `${SHAMASH.y}%` }} aria-hidden />
      ) : null}
    </div>
  );
}

export function CandleMeter({ candles }: { candles: number }) {
  return (
    <div className="meter" dir="ltr" aria-hidden>
      {Array.from({ length: 8 }, (_, index) => (
        <span key={index} className={8 - index <= candles ? "on" : ""} />
      ))}
    </div>
  );
}
