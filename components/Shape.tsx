import type { ShapeName } from "@/lib/answers";

export function Shape({ name, ink = "#fff" }: { name: ShapeName; ink?: string }) {
  if (name === "triangle") {
    return (
      <svg viewBox="0 0 64 64" aria-hidden>
        <path d="M32 8 L56 52 H8 Z" fill={ink} />
      </svg>
    );
  }
  if (name === "diamond") {
    return (
      <svg viewBox="0 0 64 64" aria-hidden>
        <path d="M32 6 L58 32 L32 58 L6 32 Z" fill={ink} />
      </svg>
    );
  }
  if (name === "circle") {
    return (
      <svg viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="22" fill={ink} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" aria-hidden>
      <rect x="12" y="12" width="40" height="40" rx="6" fill={ink} />
    </svg>
  );
}
