export type Question = {
  id: string;
  night: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  prompt: string;
  choices: string[];
  correct: number;
  double?: boolean;
  durationMs?: number;
  note?: string;
};
