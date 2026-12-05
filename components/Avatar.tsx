"use client";

import { useId } from "react";

const DREIDELS: Record<string, { letter: string; color: string }> = {
  "dreidel-nun": { letter: "נ", color: "#6aafff" },
  "dreidel-gimel": { letter: "ג", color: "#f07171" },
  "dreidel-hei": { letter: "ה", color: "#f0c14a" },
  "dreidel-pe": { letter: "פ", color: "#3cba8b" },
};

export function Avatar({ id }: { id: string }) {
  const uid = useId().replace(/:/g, "");
  const dreidel = DREIDELS[id];
  return (
    <svg className="avatar-svg" viewBox="0 0 80 80" aria-hidden>
      <defs>
        <radialGradient id={`${uid}-bg`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#2a4066" />
          <stop offset="100%" stopColor="#101a2c" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="37" fill={`url(#${uid}-bg)`} stroke="#e6c68a" strokeWidth="1.6" />
      {dreidel ? <Dreidel letter={dreidel.letter} color={dreidel.color} /> : null}
      {id === "donut-jam" ? <Donut glaze="#fff7ef" hole="#d23b55" /> : null}
      {id === "donut-chocolate" ? <Donut glaze="#5c3a2a" hole="#3a2418" /> : null}
      {id === "donut-pink" ? <Donut glaze="#ff8fab" hole="#fff" /> : null}
      {id === "latke" ? <Latke /> : null}
      {id === "jug" ? <Jug /> : null}
      {id === "shamash" ? <Shamash /> : null}
      {id === "gelt" ? <Gelt /> : null}
      {id === "olive" ? <Olive /> : null}
      {id === "lion" ? <Lion /> : null}
      {id === "flame" ? <FlameFace /> : null}
      {id === "star" ? <Star /> : null}
      {id === "gift" ? <Gift /> : null}
    </svg>
  );
}

function Dreidel({ letter, color }: { letter: string; color: string }) {
  return (
    <g>
      <rect x="36" y="14" width="8" height="12" rx="2" fill="#e6c68a" />
      <polygon points="40,28 58,46 40,64 22,46" fill={color} />
      <polygon points="40,32 52,46 40,60 28,46" fill="#1b140c" opacity="0.18" />
      <text x="40" y="51" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1b140c" fontFamily="Rubik, Arial, sans-serif">
        {letter}
      </text>
    </g>
  );
}

function Donut({ glaze, hole }: { glaze: string; hole: string }) {
  return (
    <g>
      <ellipse cx="40" cy="58" rx="16" ry="4" fill="#000" opacity="0.25" />
      <circle cx="40" cy="40" r="18" fill="#f2c08a" />
      <path d="M24 38c2-10 30-12 34 0 1 8-6 10-17 8-10-1-18 0-17-8z" fill={glaze} />
      <circle cx="40" cy="40" r="6" fill={hole} />
      <circle cx="30" cy="34" r="1.2" fill="#fff" />
      <circle cx="48" cy="36" r="1.2" fill="#fff" />
      <circle cx="36" cy="30" r="1.1" fill="#fff" />
    </g>
  );
}

function Latke() {
  return (
    <g>
      <ellipse cx="40" cy="50" rx="18" ry="10" fill="#c47a2c" />
      <ellipse cx="40" cy="44" rx="18" ry="10" fill="#e39b3a" />
      <ellipse cx="40" cy="38" rx="16" ry="9" fill="#f0c36a" />
      <ellipse cx="40" cy="36" rx="6" ry="3.5" fill="#f7f4ef" />
    </g>
  );
}

function Jug() {
  return (
    <g>
      <path d="M32 22h16v6c6 2 10 8 10 16 0 12-8 20-18 20s-18-8-18-20c0-8 4-14 10-16z" fill="#d7a15e" />
      <path d="M36 22h8v8h-8z" fill="#f3d7a1" />
      <path d="M34 36c2 8 4 12 6 18" stroke="#f6e2b8" strokeWidth="2" fill="none" />
      <ellipse cx="56" cy="30" rx="3" ry="4" fill="#e8c17a" />
    </g>
  );
}

function Shamash() {
  return (
    <g>
      <rect x="34" y="28" width="12" height="32" rx="3" fill="#f6e7cf" />
      <rect x="30" y="56" width="20" height="8" rx="2" fill="#e2b25d" />
      <ellipse cx="40" cy="20" rx="6" ry="10" fill="#ff9a3c" />
      <ellipse cx="40" cy="21" rx="2.4" ry="5" fill="#fff4d2" />
    </g>
  );
}

function Gelt() {
  return (
    <g>
      <circle cx="40" cy="42" r="18" fill="#e2b25d" />
      <circle cx="40" cy="42" r="13" fill="none" stroke="#8c6230" strokeWidth="2" />
      <text x="40" y="48" textAnchor="middle" fontSize="16" fontWeight="700" fill="#5c3d16" fontFamily="Rubik, Arial, sans-serif">
        ג
      </text>
    </g>
  );
}

function Olive() {
  return (
    <g>
      <path d="M24 46c8-16 18-18 28-6" fill="none" stroke="#3f8f5a" strokeWidth="3" />
      <ellipse cx="30" cy="34" rx="8" ry="4" transform="rotate(-30 30 34)" fill="#3f8f5a" />
      <ellipse cx="48" cy="30" rx="8" ry="4" transform="rotate(20 48 30)" fill="#2f6d44" />
      <ellipse cx="46" cy="48" rx="6" ry="8" fill="#6d8a32" />
    </g>
  );
}

function Lion() {
  return (
    <g>
      <circle cx="40" cy="42" r="18" fill="#e2b25d" />
      <circle cx="40" cy="44" r="11" fill="#f3d7b0" />
      <circle cx="22" cy="32" r="5" fill="#e2b25d" />
      <circle cx="58" cy="32" r="5" fill="#e2b25d" />
      <circle cx="36" cy="43" r="1.4" fill="#1b140c" />
      <circle cx="44" cy="43" r="1.4" fill="#1b140c" />
      <path d="M38 48h4l-2 2z" fill="#c47a2c" />
    </g>
  );
}

function FlameFace() {
  return (
    <g>
      <path d="M40 14c8 10 16 16 16 28a16 16 0 0 1-32 0c0-12 8-18 16-28z" fill="#ff9a3c" />
      <path d="M40 28c4 6 8 8 8 14a8 8 0 0 1-16 0c0-6 4-8 8-14z" fill="#fff4d2" />
      <circle cx="35" cy="42" r="1.3" fill="#1b140c" />
      <circle cx="45" cy="42" r="1.3" fill="#1b140c" />
    </g>
  );
}

function Star() {
  return (
    <g fill="none" stroke="#f2d48a" strokeWidth="3" strokeLinejoin="round">
      <path d="M40 18 L52 44 H28 Z" />
      <path d="M40 50 L28 24 H52 Z" />
    </g>
  );
}

function Gift() {
  return (
    <g>
      <rect x="24" y="32" width="32" height="24" rx="3" fill="#f0c36a" />
      <rect x="36" y="32" width="8" height="24" fill="#d24b4b" />
      <path d="M40 32c-6-10-16-6-12 0" fill="none" stroke="#d24b4b" strokeWidth="2" />
      <path d="M40 32c6-10 16-6 12 0" fill="none" stroke="#d24b4b" strokeWidth="2" />
    </g>
  );
}
