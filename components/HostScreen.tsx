"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { Avatar } from "@/components/Avatar";
import { Menorah } from "@/components/Menorah";
import { Shape } from "@/components/Shape";
import { ANSWERS } from "@/lib/answers";
import { nightTitle } from "@/lib/copy";
import type { PublicPlayer, PublicState } from "@/lib/types";
import { remainingMs, useServerClock } from "@/lib/useClock";
import { useParty } from "@/lib/useParty";

export function HostScreen({ code }: { code: string }) {
  const [missing, setMissing] = useState(false);
  const onConnect = useCallback(
    (socket: Socket) => {
      const hostId = window.localStorage.getItem(`mosif-host-${code}`);
      if (!hostId) {
        setMissing(true);
        return;
      }
      socket.emit("host:claim", { code, hostId });
    },
    [code],
  );
  const party = useParty(onConnect);
  const state = party.state;
  const phaseRef = useRef(state?.phase);
  phaseRef.current = state?.phase;
  const clock = useServerClock(state?.serverNow ?? Date.now(), party.receivedAt);
  const [link, setLink] = useState("");

  useEffect(() => {
    const local = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (local && party.net?.host) {
      setLink(`http://${party.net.host}:${party.net.port}/play/${code}`);
      return;
    }
    setLink(`${window.location.origin}/play/${code}`);
  }, [code, party.net]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.repeat) return;
      if (event.code === "KeyF") {
        toggleFullscreen();
        return;
      }
      if (event.code !== "Space") return;
      const phase = phaseRef.current;
      if (phase !== "lobby" && phase !== "reveal") return;
      event.preventDefault();
      party.socket.current?.emit("host:next");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [party.socket]);

  if (missing) {
    return (
      <main className="host center-message">
        <p className="kicker">מוסיף והולך</p>
        <h1>המסך הזה נפתח מהמחשב שהתחיל את המשחק</h1>
        <a className="btn" href="/">
          פותחים מסך חדש
        </a>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="host center-message">
        <p className="kicker">מוסיף והולך</p>
        <h1>{party.notice ?? "מחברים את המסך…"}</h1>
      </main>
    );
  }

  return (
    <main className="host">
      <div className="host-top">
        <Menorah
          candles={state.candles}
          pulse={state.pulseCandle}
          className={state.phase === "question" || state.phase === "reveal" ? "compact" : ""}
        />
        <div className="host-tools">
          <button type="button" className="text-btn" onClick={toggleFullscreen}>
            מסך מלא
          </button>
          <span className={party.connected ? "dot on" : "dot"} />
        </div>
      </div>

      {party.notice ? <p className="banner">{party.notice}</p> : null}

      {state.phase === "lobby" ? <Lobby state={state} link={link} socket={party.socket} /> : null}
      {state.phase === "countdown" ? <Countdown state={state} clock={clock} /> : null}
      {state.phase === "question" || state.phase === "reveal" ? (
        <QuestionView state={state} clock={clock} socket={party.socket} />
      ) : null}
      {state.phase === "podium" ? <Podium state={state} socket={party.socket} /> : null}
    </main>
  );
}

function Lobby({
  state,
  link,
  socket,
}: {
  state: PublicState;
  link: string;
  socket: { current: { emit: (event: string) => void } | null };
}) {
  const ready = state.players.some((player) => player.connected);
  return (
    <section className="lobby">
      <div className="lobby-copy">
        <p className="kicker">חידון לחנוכה</p>
        <h1>מוסיף והולך</h1>
        <p className="lede">השאלה כאן על המסך. בטלפון לוחצים את הצבע.</p>
        <div className="code-digits" dir="ltr">
          {state.code}
        </div>
        <p className="quiet">
          {state.questionCount} שאלות מהאקדמיה ללשון · שמונה נרות
          <br />
          מקש רווח מתחיל
        </p>
        <button type="button" className="btn" tabIndex={-1} disabled={!ready} onClick={() => socket.current?.emit("host:next")}>
          מתחילים
        </button>
      </div>
      <aside className="qr-card">
        {link ? <Qr value={link} /> : <div className="qr-placeholder" />}
        <p dir="ltr">{link.replace(/^https?:\/\//, "")}</p>
      </aside>
      <div className="people">
        {state.players.length === 0 ? <p className="quiet">כשמישהו נכנס, הדמות שלו מופיעה כאן.</p> : null}
        {state.players.map((player) => (
          <Person key={player.id} player={player} />
        ))}
      </div>
    </section>
  );
}

function Qr({ value }: { value: string }) {
  const [Comp, setComp] = useState<typeof import("qrcode.react").QRCodeSVG | null>(null);
  useEffect(() => {
    let alive = true;
    import("qrcode.react").then((mod) => {
      if (alive) setComp(() => mod.QRCodeSVG);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!Comp) return <div className="qr-placeholder" />;
  return <Comp value={value} size={220} bgColor="#fffaf3" fgColor="#1a140c" level="M" />;
}

function Countdown({ state, clock }: { state: PublicState; clock: number }) {
  const seconds = Math.max(1, Math.ceil(remainingMs(state.endsAt, clock) / 1000));
  return (
    <section className="countdown">
      <p className="kicker">מסתכלים על המסך</p>
      <div className="count-num">{seconds}</div>
    </section>
  );
}

function QuestionView({
  state,
  clock,
  socket,
}: {
  state: PublicState;
  clock: number;
  socket: { current: { emit: (event: string) => void } | null };
}) {
  const question = state.question;
  if (!question) return null;
  const remain = remainingMs(state.endsAt, clock);
  const ratio = question.durationMs ? remain / question.durationMs : 0;
  const urgent = state.phase === "question" && remain < 5000;
  const last = question.index === question.total - 1;
  const locked = state.players.filter((player) => player.locked).length;
  const connected = state.players.filter((player) => player.connected).length;

  return (
    <section className="question-view">
      <div className="qhead">
        <div>
          <p className="kicker">
            {nightTitle(question.night)} · שאלה {question.index + 1} מתוך {question.total}
          </p>
          <h1 className="prompt">{question.prompt}</h1>
        </div>
        {state.phase === "question" ? (
          <div className={`clock-num${urgent ? " urgent" : ""}`} dir="ltr">
            {Math.ceil(remain / 1000)}
          </div>
        ) : (
          <div className="clock-num quiet-num">התשובה</div>
        )}
      </div>
      {state.phase === "question" ? (
        <div className={`timer${urgent ? " urgent" : ""}`}>
          <span style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }} />
        </div>
      ) : null}
      {question.double ? <p className="ribbon">שאלה כפולה · הנקודות כפולות</p> : null}
      <div className={`tiles count-${question.choices.length}`} dir="ltr">
        {question.choices.map((choice, index) => {
          const tone = ANSWERS[index];
          const revealed = state.phase === "reveal";
          const correct = revealed && question.correct === index;
          const dim = revealed && !correct;
          const pickers = revealed ? state.players.filter((player) => player.choice === index) : [];
          return (
            <article key={choice} className={`tile${correct ? " is-correct" : ""}${dim ? " is-dim" : ""}`}>
              <span className="tile-mark" style={{ background: tone?.color }} aria-hidden>
                {tone ? <Shape name={tone.shape} ink={tone.ink} /> : null}
              </span>
              <span className="tile-text">{choice}</span>
              {correct ? <em className="answer-tag">נכון</em> : null}
              {pickers.length ? (
                <span className="who">
                  {pickers.slice(0, 6).map((player) => (
                    <Avatar key={player.id} id={player.avatarId} />
                  ))}
                </span>
              ) : null}
            </article>
          );
        })}
      </div>
      {state.phase === "reveal" ? <RevealStats players={state.players} note={question.note} /> : null}
      {state.phase === "question" ? (
        <div className="qfoot">
          <span className="quiet">
            ענו {locked} מתוך {connected}
          </span>
          <button type="button" className="text-btn" tabIndex={-1} onClick={() => socket.current?.emit("host:next")}>
            סוגרים את השאלה
          </button>
        </div>
      ) : (
        <div className="qfoot reveal-foot">
          <button type="button" className="btn" tabIndex={-1} onClick={() => socket.current?.emit("host:next")}>
            {last ? "אל הפודיום" : "ממשיכים"}
          </button>
        </div>
      )}
    </section>
  );
}

function RevealStats({ players, note }: { players: PublicPlayer[]; note?: string }) {
  const answered = players.filter((player) => player.choice !== null);
  const right = answered.filter((player) => player.correct).length;
  const wrong = answered.length - right;
  const silent = players.length - answered.length;
  return (
    <div className="reveal-stats">
      <div className="tally" aria-label="סיכום תשובות">
        <span className="tally-ok">
          <b>{right}</b> נכון
        </span>
        <span className="tally-miss">
          <b>{wrong}</b> לא נכון
        </span>
        {silent > 0 ? (
          <span className="tally-quiet">
            <b>{silent}</b> לא ענו
          </span>
        ) : null}
      </div>
      {note ? <p className="note">{note}</p> : null}
      <div className="score-cloud" aria-label="מצב נקודות">
        {players.map((player) => (
          <div key={player.id} className={player.connected ? "score-pill" : "score-pill off"}>
            <Avatar id={player.avatarId} />
            <em dir="ltr">{player.score.toLocaleString("he-IL")}</em>
            {player.lastGain > 0 ? <span dir="ltr">+{player.lastGain.toLocaleString("he-IL")}</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function Podium({
  state,
  socket,
}: {
  state: PublicState;
  socket: { current: { emit: (event: string) => void } | null };
}) {
  const top = state.players.slice(0, 3);
  const rest = state.players.slice(3);
  const ordered = top.length >= 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
  return (
    <section className="podium-wrap">
      <Embers />
      <p className="kicker">שמונה נרות דולקים</p>
      <h1>חנוכה שמח</h1>
      <div className="podium" dir="ltr">
        {ordered.map((player) => {
          if (!player) return null;
          const rank = state.players.findIndex((item) => item.id === player.id) + 1;
          return (
            <article key={player.id} className={`pod place-${rank}`}>
              <Avatar id={player.avatarId} />
              <b>{player.name}</b>
              <em dir="ltr">{player.score.toLocaleString("he-IL")}</em>
              <small>{rankLabel(rank)}</small>
            </article>
          );
        })}
      </div>
      {rest.length ? (
        <div className="score-row rest">
          {rest.map((player, index) => (
            <div key={player.id} className="score-chip">
              <Avatar id={player.avatarId} />
              <b>
                {index + 4}. {player.name}
              </b>
              <em dir="ltr">{player.score.toLocaleString("he-IL")}</em>
            </div>
          ))}
        </div>
      ) : null}
      <button type="button" className="btn" tabIndex={-1} onClick={() => socket.current?.emit("host:restart")}>
        עוד סיבוב
      </button>
    </section>
  );
}

function Person({ player }: { player: PublicPlayer }) {
  return (
    <article className={player.connected ? "person" : "person off"}>
      <Avatar id={player.avatarId} />
      <b>{player.name}</b>
      {player.locked ? <small>נעול</small> : null}
    </article>
  );
}

function Embers() {
  const spec = [8, 18, 28, 40, 52, 63, 74, 86, 15, 33, 47, 70, 91];
  return (
    <div className="embers" aria-hidden>
      {spec.map((left, index) => (
        <span key={left} style={{ left: `${left}%`, animationDelay: `${(index % 5) * 0.7}s` }} />
      ))}
    </div>
  );
}

function rankLabel(rank: number) {
  if (rank === 1) return "מקום ראשון";
  if (rank === 2) return "מקום שני";
  if (rank === 3) return "מקום שלישי";
  return `מקום ${rank}`;
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
    return;
  }
  void document.exitFullscreen?.().catch(() => undefined);
}
