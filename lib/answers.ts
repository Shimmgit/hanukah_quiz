export const ANSWERS = [
  { name: "אדום", color: "#ef4b4b", ink: "#fff8f4", shape: "triangle" },
  { name: "כחול", color: "#3b78f0", ink: "#f4f8ff", shape: "diamond" },
  { name: "צהוב", color: "#f0b429", ink: "#2a2112", shape: "circle" },
  { name: "ירוק", color: "#1ea871", ink: "#f3fff9", shape: "square" },
] as const;

export type ShapeName = (typeof ANSWERS)[number]["shape"];
