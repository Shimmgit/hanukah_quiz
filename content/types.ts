export type Question = {
  id: string;
  night: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  prompt: string;
  choices: string[];
  /** Ignored when `poll` is set. */
  correct: number;
  /** A vote with no right answer and no points. */
  poll?: boolean;
  double?: boolean;
  durationMs?: number;
  note?: string;
};
