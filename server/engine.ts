import { QUESTIONS, durationFor, type Question } from "../content/questions";
import { AVATAR_IDS } from "../lib/avatars";
import type { PublicState } from "../lib/types";
import { pointsFor } from "./score";

const COUNTDOWN_MS = 3000;
/** Long enough for the correct answer, the coins and the race to finish. */
const REVEAL_MS = 5400;
const POLL_REVEAL_MS = 10_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Player = {
  id: string;
  name: string;
  avatarId: string;
  score: number;
  connected: boolean;
  choice: number | null;
  lastGain: number;
  streak: number;
  joinedAt: number;
};

type Room = {
  code: string;
  hostId: string;
  phase: PublicState["phase"];
  players: Player[];
  questionIndex: number;
  endsAt: number | null;
  scoredIndex: number | null;
  durationMs: number;
  questionStartedAt: number;
  createdAt: number;
  touchedAt: number;
};

export type JoinInput = {
  id: string;
  name: string;
  avatarId: string;
};

const rooms = new Map<string, Room>();
const timers = new Map<string, NodeJS.Timeout>();
let joinSeq = 0;
let afterChange: (code: string) => void = () => {};

export function setAfterChange(fn: (code: string) => void) {
  afterChange = fn;
}

function touch(room: Room) {
  room.touchedAt = Date.now();
}

function clearTimer(code: string) {
  const timer = timers.get(code);
  if (timer) clearTimeout(timer);
  timers.delete(code);
}

export function arm(code: string) {
  clearTimer(code);
  const room = rooms.get(code);
  if (!room?.endsAt) return;
  if (room.phase !== "countdown" && room.phase !== "question" && room.phase !== "reveal") return;
  const wait = Math.max(0, room.endsAt - Date.now());
  timers.set(
    code,
    setTimeout(() => {
      handleDue(code);
      afterChange(code);
    }, wait),
  );
}

function newCode() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  throw new Error("אין קוד פנוי");
}

export function createRoom() {
  const now = Date.now();
  const room: Room = {
    code: newCode(),
    hostId: crypto.randomUUID(),
    phase: "lobby",
    players: [],
    questionIndex: -1,
    endsAt: null,
    scoredIndex: null,
    durationMs: 0,
    questionStartedAt: 0,
    createdAt: now,
    touchedAt: now,
  };
  rooms.set(room.code, room);
  return { code: room.code, hostId: room.hostId };
}

export function getRoom(code: string) {
  return rooms.get(code);
}

export function hostMatches(code: string, hostId: string) {
  const room = rooms.get(code);
  return Boolean(room && UUID_RE.test(hostId) && room.hostId === hostId);
}

function cleanName(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 16);
}

export function joinPlayer(code: string, input: JoinInput) {
  const room = rooms.get(code);
  if (!room) return { ok: false as const, error: "לא מצאנו חדר עם הקוד הזה" };
  const name = cleanName(input.name);
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(input.id)) {
    return { ok: false as const, error: "לא הצלחנו לזהות את הטלפון" };
  }
  if (name.length < 1) return { ok: false as const, error: "חסר שם" };
  if (!AVATAR_IDS.has(input.avatarId)) return { ok: false as const, error: "בוחרים דמות" };

  const existing = room.players.find((player) => player.id === input.id);
  if (!existing && room.phase !== "lobby") {
    return { ok: false as const, error: "המשחק כבר התחיל" };
  }
  if (!existing && room.players.length >= 24) {
    return { ok: false as const, error: "החדר מלא" };
  }

  if (existing) {
    existing.connected = true;
    if (room.phase === "lobby") {
      existing.name = name;
      existing.avatarId = input.avatarId;
    }
  } else {
    joinSeq += 1;
    room.players.push({
      id: input.id,
      name,
      avatarId: input.avatarId,
      score: 0,
      connected: true,
      choice: null,
      lastGain: 0,
      streak: 0,
      joinedAt: joinSeq,
    });
  }
  touch(room);
  return { ok: true as const };
}

export function markDisconnected(code: string, playerId: string) {
  const room = rooms.get(code);
  const player = room?.players.find((item) => item.id === playerId);
  if (!room || !player) return;
  player.connected = false;
  touch(room);
}

function currentQuestion(room: Room): Question | undefined {
  return QUESTIONS[room.questionIndex];
}

function beginQuestion(room: Room, index: number) {
  const question = QUESTIONS[index];
  if (!question) return;
  room.phase = "question";
  room.questionIndex = index;
  room.questionStartedAt = Date.now();
  room.durationMs = durationFor(question);
  room.endsAt = room.questionStartedAt + room.durationMs;
  for (const player of room.players) {
    player.choice = null;
    player.lastGain = 0;
  }
  touch(room);
}

function reveal(room: Room) {
  if (room.phase !== "question") return;
  const question = currentQuestion(room);
  if (!question) return;
  if (room.scoredIndex !== room.questionIndex) {
    const elapsed = Date.now() - room.questionStartedAt;
    for (const player of room.players) {
      if (question.poll) {
        player.lastGain = 0;
        continue;
      }
      const ok = player.choice === question.correct;
      const gain = pointsFor(ok, elapsed, room.durationMs, Boolean(question.double));
      player.lastGain = gain;
      player.score += gain;
      player.streak = ok ? player.streak + 1 : 0;
    }
    room.scoredIndex = room.questionIndex;
  }
  room.phase = "reveal";
  room.endsAt = Date.now() + (question.poll ? POLL_REVEAL_MS : REVEAL_MS);
  touch(room);
}

function advance(room: Room) {
  const next = room.questionIndex + 1;
  if (next >= QUESTIONS.length) podium(room);
  else beginQuestion(room, next);
}

function startCountdown(room: Room) {
  room.phase = "countdown";
  room.questionIndex = -1;
  room.endsAt = Date.now() + COUNTDOWN_MS;
  room.scoredIndex = null;
  touch(room);
}

function podium(room: Room) {
  room.phase = "podium";
  room.endsAt = null;
  touch(room);
}

export function handleDue(code: string) {
  const room = rooms.get(code);
  if (!room || room.endsAt == null) return;
  if (Date.now() + 25 < room.endsAt) return;
  if (room.phase === "countdown") {
    beginQuestion(room, 0);
    return;
  }
  if (room.phase === "question") reveal(room);
  else if (room.phase === "reveal") advance(room);
}

export function hostNext(code: string) {
  const room = rooms.get(code);
  if (!room) return { ok: false as const, error: "החדר לא נמצא" };
  if (room.phase === "lobby") {
    if (!room.players.some((player) => player.connected)) {
      return { ok: false as const, error: "מחכים לפחות לאדם אחד" };
    }
    startCountdown(room);
    return { ok: true as const };
  }
  if (room.phase === "countdown") return { ok: true as const };
  if (room.phase === "question") {
    reveal(room);
    return { ok: true as const };
  }
  if (room.phase === "reveal") {
    advance(room);
    return { ok: true as const };
  }
  return { ok: true as const };
}

export function restart(code: string) {
  const room = rooms.get(code);
  if (!room) return;
  clearTimer(code);
  room.phase = "lobby";
  room.questionIndex = -1;
  room.endsAt = null;
  room.scoredIndex = null;
  room.durationMs = 0;
  room.questionStartedAt = 0;
  for (const player of room.players) {
    player.score = 0;
    player.streak = 0;
    player.choice = null;
    player.lastGain = 0;
    player.connected = player.connected;
  }
  touch(room);
}

export function submitAnswer(code: string, playerId: string, choice: number) {
  const room = rooms.get(code);
  if (!room || room.phase !== "question") return false;
  const question = currentQuestion(room);
  if (!question) return false;
  if (!Number.isInteger(choice) || choice < 0 || choice >= question.choices.length) return false;
  if (room.endsAt != null && Date.now() > room.endsAt) return false;
  const player = room.players.find((item) => item.id === playerId);
  if (!player || !player.connected || player.choice !== null) return false;
  player.choice = choice;
  const active = room.players.filter((item) => item.connected);
  if (active.length > 0 && active.every((item) => item.choice !== null)) {
    room.endsAt = Date.now() + 450;
  }
  touch(room);
  return true;
}

export function debugExpire(code: string) {
  const room = rooms.get(code);
  if (!room) return;
  room.endsAt = Date.now() - 1;
  handleDue(code);
}

export function expireOld(maxAgeMs: number) {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (now - room.touchedAt > maxAgeMs) {
      clearTimer(room.code);
      rooms.delete(room.code);
    }
  }
}

export function toPublic(room: Room, viewer?: { playerId?: string }): PublicState {
  const question = currentQuestion(room);
  const showQuestion = room.phase === "question" || room.phase === "reveal";
  const revealPhase = room.phase === "reveal";
  const ordered =
    room.phase === "podium"
      ? [...room.players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
      : room.players;

  return {
    code: room.code,
    phase: room.phase,
    players: ordered.map((player) => ({
      id: player.id,
      name: player.name,
      avatarId: player.avatarId,
      score: player.score,
      connected: player.connected,
      locked: room.phase === "question" && player.choice !== null,
      streak: player.streak,
      lastGain: revealPhase ? player.lastGain : 0,
      choice: revealPhase ? player.choice : null,
      correct:
        revealPhase && !question?.poll && player.choice !== null && question
          ? player.choice === question.correct
          : null,
    })),
    question:
      showQuestion && question
        ? {
            id: question.id,
            night: question.night,
            prompt: question.prompt,
            choices: [...question.choices],
            double: Boolean(question.double),
            poll: Boolean(question.poll),
            index: room.questionIndex,
            total: QUESTIONS.length,
            durationMs: room.durationMs,
            ...(revealPhase && !question.poll ? { correct: question.correct } : {}),
            ...(revealPhase && question.note ? { note: question.note } : {}),
          }
        : null,
    candles: room.phase === "podium" ? 8 : showQuestion && question ? question.night : 0,
    pulseCandle: revealPhase && room.questionIndex % 2 === 1,
    endsAt: room.endsAt,
    serverNow: Date.now(),
    questionCount: QUESTIONS.length,
    self: viewer?.playerId
      ? {
          id: viewer.playerId,
          choice: room.players.find((player) => player.id === viewer.playerId)?.choice ?? null,
        }
      : null,
  };
}
