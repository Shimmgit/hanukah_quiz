"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Socket } from "socket.io-client";
import { Avatar } from "@/components/Avatar";
import { CoinBurst, Confetti, Crown, useCountUp } from "@/components/Fx";
import { CandleMeter } from "@/components/Menorah";
import { Shape } from "@/components/Shape";
import { ANSWERS } from "@/lib/answers";
import { AVATARS } from "@/lib/avatars";
import { nightTitle } from "@/lib/copy";
import { makeId } from "@/lib/id";
import { remainingMs, useServerClock } from "@/lib/useClock";
import { useParty } from "@/lib/useParty";

type JoinPayload = {
  code: string;
  name: string;
  avatarId: string;
  id: string;
};

export function PlayerApp({ initialCode = "" }: { initialCode?: string }) {
  const payload = useRef<JoinPayload | null>(null);
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState("");
  const [avatarId, setAvatarId] = useState(AVATARS[0]?.id ?? "flame");
  const [me, setMe] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState<number | null>(null);

  const onConnect = useCallback((socket: Socket) => {
    if (payload.current) socket.emit("player:join", payload.current);
  }, []);
  const party = useParty(onConnect);
  const state = party.state;
  const clock = useServerClock(state?.serverNow ?? Date.now(), party.receivedAt);

  useEffect(() => {
    const savedName = window.localStorage.getItem("mosif-name");
    const savedAvatar = window.localStorage.getItem("mosif-avatar");
    if (savedName) setName(savedName);
    if (savedAvatar && AVATARS.some((avatar) => avatar.id === savedAvatar)) setAvatarId(savedAvatar);
    if (!initialCode) return;
    const raw = window.sessionStorage.getItem(`mosif-session-${initialCode}`);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { name?: string; avatarId?: string };
      if (!saved.name || !saved.avatarId) return;
      const next = {
        code: initialCode,
        name: saved.name,
        avatarId: saved.avatarId,
        id: ensurePlayerId(),
      };
      payload.current = next;
      setJoining(true);
      if (party.socket.current?.connected) party.socket.current.emit("player:join", next);
    } catch {
      window.sessionStorage.removeItem(`mosif-session-${initialCode}`);
    }
  }, [initialCode, party.socket]);

  useEffect(() => {
    if (state?.self?.id && payload.current && state.self.id === payload.current.id && state.code === payload.current.code) {
      setMe(state.self.id);
      setJoining(false);
    }
  }, [state]);

  useEffect(() => {
    if (party.notice) setJoining(false);
  }, [party.notice]);

  useEffect(() => {
    setPending(null);
  }, [state?.question?.id, state?.phase]);

  useEffect(() => {
    const socket = party.socket.current;
    if (!socket) return;
    const onReject = () => setPending(null);
    socket.on("answer:rejected", onReject);
    return () => {
      socket.off("answer:rejected", onReject);
    };
  }, [party.connected, party.socket]);

  function join(event: FormEvent) {
    event.preventDefault();
    const cleanCode = code.replace(/\D/g, "").slice(0, 4);
    const cleanName = name.replace(/\s+/g, " ").trim();
    if (cleanCode.length !== 4) {
      setFormError("מקלידים את הקוד בן ארבע הספרות");
      return;
    }
    if (cleanName.length < 1) {
      setFormError("חסר שם");
      return;
    }
    setFormError(null);
    const next = { code: cleanCode, name: cleanName, avatarId, id: ensurePlayerId() };
    payload.current = next;
    window.localStorage.setItem("mosif-name", cleanName);
    window.localStorage.setItem("mosif-avatar", avatarId);
    window.sessionStorage.setItem(
      `mosif-session-${cleanCode}`,
      JSON.stringify({ name: cleanName, avatarId }),
    );
    setJoining(true);
    party.socket.current?.emit("player:join", next);
  }

  const inRoom = Boolean(me && state && state.code === (payload.current?.code ?? code));

  if (!inRoom || !state || !me) {
    return (
      <main className="phone">
        <form className="join" onSubmit={join}>
          <p className="kicker">מוסיף והולך</p>
          <h1>נכנסים למשחק</h1>
          {initialCode ? (
            <p className="code-digits small" dir="ltr">
              {initialCode}
            </p>
          ) : (
            <input
              className="field code-input"
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="קוד"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
            />
          )}
          <input
            className="field"
            autoComplete="nickname"
            maxLength={16}
            placeholder="השם שלך"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="picks">
            {AVATARS.map((avatar) => (
              <button
                key={avatar.id}
                type="button"
                className={avatar.id === avatarId ? "pick on" : "pick"}
                aria-label={avatar.label}
                aria-pressed={avatar.id === avatarId}
                onClick={() => setAvatarId(avatar.id)}
              >
                <Avatar id={avatar.id} />
                <span>{avatar.short}</span>
              </button>
            ))}
          </div>
          {formError || party.notice ? <p className="banner">{formError || party.notice}</p> : null}
          <div className="join-bar">
            <button className="btn wide" type="submit" disabled={joining || !party.connected}>
              {joining ? "נכנסים…" : "נכנסים"}
            </button>
          </div>
        </form>
      </main>
    );
  }

  const self = state.players.find((player) => player.id === me);
  const question = state.question;
  const remain = remainingMs(state.endsAt, clock);
  const chosen = pending ?? (state.phase === "question" ? state.self?.choice ?? null : null);

  function choose(choice: number) {
    if (state?.phase !== "question" || chosen !== null) return;
    setPending(choice);
    navigator.vibrate?.(12);
    party.socket.current?.emit("player:answer", { choice });
  }

  return (
    <main className="phone play">
      <header className="phone-bar">
        <div className="me">
          <Avatar id={self?.avatarId ?? avatarId} />
          <div>
            <b>{self?.name}</b>
            <small dir="ltr">{(self?.score ?? 0).toLocaleString("he-IL")}</small>
          </div>
        </div>
        <CandleMeter candles={state.candles} />
      </header>

      {state.phase === "lobby" ? (
        <section className="wait">
          <h1>היי {self?.name}</h1>
          <p>מחכים שיתחילו על המסך הגדול.</p>
          <div className="mini-people">
            {state.players.map((player) => (
              <Avatar key={player.id} id={player.avatarId} />
            ))}
          </div>
        </section>
      ) : null}

      {state.phase === "countdown" ? (
        <section className="wait">
          <p className="kicker">עיניים למסך</p>
          <div key={Math.ceil(remain / 1000)} className="count-num">
            {Math.max(1, Math.ceil(remain / 1000))}
          </div>
        </section>
      ) : null}

      {state.phase === "question" && question ? (
        <section className="answering">
          <div className="phone-meta">
            <span>{nightTitle(question.night)}</span>
            {question.poll ? <span className="ribbon slim">לכיף</span> : null}
            {question.double ? <span className="ribbon slim">כפול</span> : null}
            <b dir="ltr">{Math.ceil(remain / 1000)}</b>
          </div>
          <div className={`timer${remain < 5000 ? " urgent" : ""}`}>
            <span style={{ width: `${Math.max(0, Math.min(1, remain / question.durationMs)) * 100}%` }} />
          </div>
          <p className="look">
            {chosen === null ? (question.poll ? "שאלה לכיף, בלי ניקוד. לוחצים צבע" : "מסתכלים על המסך, ולוחצים צבע") : "התשובה נעולה"}
          </p>
          <div className={`pad count-${question.choices.length}`} dir="ltr">
            {question.choices.map((choice, index) => {
              const tone = ANSWERS[index];
              if (!tone) return null;
              return (
                <button
                  key={`${tone.name}-${choice}`}
                  type="button"
                  className={chosen === index ? "hit locked" : "hit"}
                  style={{ background: tone.color, color: tone.ink }}
                  disabled={chosen !== null}
                  aria-label={`${tone.name}. ${choice}`}
                  onClick={() => choose(index)}
                >
                  <Shape name={tone.shape} ink={tone.ink} />
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {state.phase === "reveal" && question ? (
        <section className="wait result">
          <Result
            poll={question.poll}
            selfChoice={state.self?.choice ?? null}
            correct={question.correct}
            gain={self?.lastGain ?? 0}
            streak={self?.streak ?? 0}
          />
          {question.poll ? <p className="answer-line">שאלה לכיף, בלי ניקוד</p> : <p className="answer-line">{question.choices[question.correct ?? 0]}</p>}
          {question.note ? <p className="note">{question.note}</p> : null}
        </section>
      ) : null}

      {state.phase === "podium" ? (
        <section className="wait result podium-phone">
          {state.players.findIndex((player) => player.id === me) < 3 ? <Confetti count={26} /> : null}
          <p className="kicker">סיום</p>
          {state.players[0]?.id === me ? <Crown className="phone-crown" /> : null}
          <h1>{placeLabel(state.players.findIndex((player) => player.id === me) + 1)}</h1>
          <p className="points" dir="ltr">
            {(self?.score ?? 0).toLocaleString("he-IL")}
          </p>
          <p>חנוכה שמח</p>
        </section>
      ) : null}
    </main>
  );
}

function Result({
  poll,
  selfChoice,
  correct,
  gain,
  streak,
}: {
  poll: boolean;
  selfChoice: number | null;
  correct: number | undefined;
  gain: number;
  streak: number;
}) {
  const right = !poll && selfChoice !== null && selfChoice === correct;
  const shownGain = useCountUp(gain, { from: 0, delay: 350, duration: 800 });
  useEffect(() => {
    if (poll) return;
    if (right) navigator.vibrate?.([40, 60, 40, 60, 120]);
    else navigator.vibrate?.(220);
  }, [poll, right]);

  if (poll) {
    if (selfChoice === null) return <h1 className="miss result-miss">הזמן נגמר</h1>;
    return <h1 className="good">נרשם</h1>;
  }
  if (selfChoice === null) return <h1 className="miss result-miss">הזמן נגמר</h1>;
  if (right) {
    return (
      <div className="result-good">
        <CoinBurst count={14} delay={0.2} />
        <h1 className="good">צדקת!</h1>
        <p className="points" dir="ltr">
          +{shownGain.toLocaleString("he-IL")}
        </p>
        {streak >= 2 ? <p className="streak">רצף של {streak}</p> : null}
      </div>
    );
  }
  return <h1 className="miss result-miss">אוי… לא הפעם</h1>;
}

function placeLabel(place: number) {
  if (place === 1) return "מקום ראשון";
  if (place === 2) return "מקום שני";
  if (place === 3) return "מקום שלישי";
  if (place > 0) return `מקום ${place}`;
  return "סיום";
}

function ensurePlayerId() {
  const existing = window.localStorage.getItem("mosif-player");
  if (existing) return existing;
  const created = makeId();
  window.localStorage.setItem("mosif-player", created);
  return created;
}
