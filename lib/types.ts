export type Phase = "lobby" | "countdown" | "question" | "reveal" | "podium";

export type PublicPlayer = {
  id: string;
  name: string;
  avatarId: string;
  score: number;
  connected: boolean;
  locked: boolean;
  streak: number;
  lastGain: number;
  choice: number | null;
  correct: boolean | null;
};

export type PublicQuestion = {
  id: string;
  night: number;
  prompt: string;
  choices: string[];
  double: boolean;
  poll: boolean;
  index: number;
  total: number;
  durationMs: number;
  note?: string;
  correct?: number;
};

export type PublicState = {
  code: string;
  phase: Phase;
  players: PublicPlayer[];
  question: PublicQuestion | null;
  candles: number;
  pulseCandle: boolean;
  endsAt: number | null;
  serverNow: number;
  questionCount: number;
  self: { id: string; choice: number | null } | null;
};

export type NetInfo = {
  host: string | null;
  port: number;
};
