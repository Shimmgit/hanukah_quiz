"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { Avatar } from "@/components/Avatar";
import { CoinBurst, Confetti, Crown, DreidelSpin, PollSplash, useCountUp } from "@/components/Fx";
import { Menorah } from "@/components/Menorah";
import { Shape } from "@/components/Shape";
import { ANSWERS } from "@/lib/answers";
import { nightTitle } from "@/lib/copy";
import { installAudioUnlock, isMuted, onMuteChange, setMuted, sfx, startMusic, stopMusic } from "@/lib/sound";
import type { PublicPlayer, PublicState } from "@/lib/types";
import { remainingMs, useServerClock } from "@/lib/useClock";
import { useParty } from "@/lib/useParty";

/** Reveal choreography, in seconds from the moment the answer is shown. */
const REVEAL = { wrongStart: 0.35, wrongStep: 0.25, correct: 1.2, stats: 1.5, race: 1.9 };
const PODIUM = { third: 0.4, second: 1.0, first: 1.7, music: 4.2 };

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
  const [muted, setMutedState] = useState(false);
  useHostSounds(state, clock);

  useEffect(() => {
    setMutedState(isMuted());
    const offMute = onMuteChange(setMutedState);
    const offUnlock = installAudioUnlock();
    return () => {
      offMute();
      offUnlock();
      stopMusic();
    };
  }, []);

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
      if (phase !== "lobby") return;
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
        {state.phase === "lobby" ? null : (
          <Menorah
            candles={state.candles}
            pulse={state.pulseCandle}
            className={state.phase === "question" || state.phase === "reveal" ? "compact" : ""}
          />
        )}
        <div className="host-tools">
          <button type="button" className="text-btn" onClick={toggleFullscreen}>
            מסך מלא
          </button>
          <button type="button" className="text-btn" onClick={() => setMuted(!muted)}>
            {muted ? "צליל כבוי" : "צליל פועל"}
          </button>
          <span className={party.connected ? "dot on" : "dot"} />
        </div>
      </div>

      {party.notice ? <p className="banner">{party.notice}</p> : null}

      {state.phase === "lobby" ? <Lobby state={state} link={link} socket={party.socket} /> : null}
      {state.phase === "countdown" ? <Countdown state={state} clock={clock} /> : null}
      {state.phase === "question" || state.phase === "reveal" ? <QuestionView state={state} clock={clock} /> : null}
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
  const joined = state.players.length;
  return (
    <section className="lobby">
      <div className="lobby-join">
        <aside className="qr-card">
          {link ? <Qr value={link} /> : <div className="qr-placeholder" />}
        </aside>
        <p className="kicker">סרקו כדי להצטרף</p>
      </div>
      <section className="joined" aria-label="משתתפים">
        <div className="joined-head">
          <h2>
            <span>נכנסו למשחק</span>
            <em className="joined-count" dir="ltr">
              {joined}
            </em>
          </h2>
          <button type="button" className="btn" tabIndex={-1} disabled={!ready} onClick={() => socket.current?.emit("host:next")}>
            מתחילים
          </button>
        </div>
        <div className="people">
          {joined === 0 ? <p className="quiet">כשמישהו סורק, הדמות שלו מופיעה כאן.</p> : null}
          {state.players.map((player) => (
            <Person key={player.id} player={player} />
          ))}
        </div>
      </section>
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
  return <Comp value={value} size={512} bgColor="#fffaf3" fgColor="#1a140c" level="M" />;
}

function Countdown({ state, clock }: { state: PublicState; clock: number }) {
  const seconds = Math.max(1, Math.ceil(remainingMs(state.endsAt, clock) / 1000));
  return (
    <section className="countdown">
      <p className="kicker">מסתכלים על המסך</p>
      <div key={seconds} className="count-num">
        {seconds}
      </div>
    </section>
  );
}

function Stopwatch({ seconds, ratio, urgent }: { seconds: number; ratio: number; urgent: boolean }) {
  const shown = Math.max(0, Math.min(1, ratio));
  return (
    <div className={`stopwatch${urgent ? " urgent" : ""}`} dir="ltr" aria-label={`${seconds} שניות`}>
      <svg viewBox="0 0 36 36" aria-hidden>
        <circle className="stopwatch-track" cx="18" cy="18" r="15.5" pathLength="100" />
        <circle
          className="stopwatch-value"
          cx="18"
          cy="18"
          r="15.5"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - shown * 100}
        />
      </svg>
      <b>{seconds}</b>
    </div>
  );
}

function QuestionView({ state, clock }: { state: PublicState; clock: number }) {
  const question = state.question;
  if (!question) return null;
  const remain = remainingMs(state.endsAt, clock);
  const ratio = question.durationMs ? remain / question.durationMs : 0;
  const urgent = state.phase === "question" && remain < 5000;
  const revealed = state.phase === "reveal";
  const anyRight = state.players.some((player) => player.correct);
  let wrongOrder = 0;

  return (
    <section className={revealed ? "question-view is-reveal" : "question-view"}>
      {state.phase === "question" && question.double ? <DreidelSpin key={question.id} /> : null}
      {state.phase === "question" && question.poll ? <PollSplash key={question.id} /> : null}
      <div className="qhead">
        <div>
          <p className="kicker">
            {nightTitle(question.night)} · שאלה {question.index + 1} מתוך {question.total}
          </p>
          <h1 className="prompt">{question.prompt}</h1>
        </div>
        {state.phase === "question" ? (
          <Stopwatch seconds={Math.ceil(remain / 1000)} ratio={ratio} urgent={urgent} />
        ) : (
          <div className="clock-num quiet-num">{question.poll ? "ההצבעות" : "התשובה"}</div>
        )}
      </div>
      {state.phase === "question" ? (
        <div className={`timer${urgent ? " urgent" : ""}`}>
          <span style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }} />
        </div>
      ) : null}
      {question.poll ? <p className="ribbon">שאלה לכיף · בלי ניקוד</p> : null}
      {question.double ? <p className="ribbon">שאלה כפולה · הנקודות כפולות</p> : null}
      <div className={`tiles count-${question.choices.length}`} dir="ltr">
        {question.choices.map((choice, index) => {
          const tone = ANSWERS[index];
          const correct = revealed && !question.poll && question.correct === index;
          const dim = revealed && !question.poll && !correct;
          const delay = dim ? REVEAL.wrongStart + wrongOrder++ * REVEAL.wrongStep : REVEAL.correct;
          const pickers = revealed ? state.players.filter((player) => player.choice === index) : [];
          return (
            <article
              key={choice}
              className={`tile${correct ? " is-correct" : ""}${dim ? " is-dim" : ""}`}
              style={revealed ? { animationDelay: `${delay}s` } : { animationDelay: `${index * 0.08}s` }}
            >
              <span className="tile-mark" style={{ background: tone?.color }} aria-hidden>
                {tone ? <Shape name={tone.shape} ink={tone.ink} /> : null}
              </span>
              <span className="tile-text">{choice}</span>
              {correct ? <em className="answer-tag">נכון!</em> : null}
              {revealed && question.poll ? <em className="answer-tag">{pickers.length}</em> : null}
              {correct && anyRight ? <CoinBurst delay={REVEAL.correct + 0.05} seed={question.index + 3} /> : null}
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
      {revealed ? <RevealStats players={state.players} note={question.note} poll={question.poll} /> : null}
      {state.phase === "question" ? (
        <div className="qfoot">
          <AnswerStrip players={state.players} />
        </div>
      ) : null}
    </section>
  );
}

function RevealStats({ players, note, poll }: { players: PublicPlayer[]; note?: string; poll: boolean }) {
  const answered = players.filter((player) => player.choice !== null);
  const right = answered.filter((player) => player.correct).length;
  const wrong = answered.length - right;
  const silent = players.length - answered.length;
  return (
    <div className="reveal-stats">
      <div className="tally" aria-label="סיכום תשובות">
        {poll ? (
          <span className="tally-ok">בלי ניקוד</span>
        ) : (
          <>
            <span className="tally-ok">
              <b>{right}</b> נכון
            </span>
            <span className="tally-miss">
              <b>{wrong}</b> לא נכון
            </span>
          </>
        )}
        {silent > 0 ? (
          <span className="tally-quiet">
            <b>{silent}</b> לא ענו
          </span>
        ) : null}
      </div>
      {note ? <p className="note">{note}</p> : null}
      <Race players={players} />
    </div>
  );
}

function AnswerStrip({ players }: { players: PublicPlayer[] }) {
  const present = players.filter((player) => player.connected);
  const locked = present.filter((player) => player.locked).length;
  return (
    <div className="answer-strip" aria-label={`ענו ${locked} מתוך ${present.length}`}>
      <span className="answer-count">
        ענו <b>{locked}</b> מתוך {present.length}
      </span>
      <span className="answer-faces">
        {present.map((player) => (
          <span key={player.id} className={player.locked ? "face is-locked" : "face"}>
            <Avatar id={player.avatarId} />
          </span>
        ))}
      </span>
    </div>
  );
}

function Race({ players }: { players: PublicPlayer[] }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setGo(true), REVEAL.race * 1000);
    return () => window.clearTimeout(timer);
  }, []);
  const lanes = Math.min(4, Math.max(1, players.length));
  const top = Math.max(1, ...players.map((player) => player.score));
  const leader = players.reduce<PublicPlayer | null>((best, player) => (!best || player.score > best.score ? player : best), null);
  const laneOf = assignLanes(players, top, lanes);
  const used = Math.max(1, ...[...laneOf.values()].map((lane) => lane + 1));
  return (
    <div className="race" style={{ height: `${used * 60 + 22}px` }} aria-label="מירוץ הנקודות">
      <span className="race-finish" aria-hidden />
      {players.map((player, index) => {
        const before = player.score - player.lastGain;
        const value = go ? player.score : before;
        const right = 1 + (value / top) * 72;
        const lane = laneOf.get(player.id) ?? 0;
        const mood = player.correct ? " won" : player.correct === false ? " lost" : "";
        return (
          <div
            key={player.id}
            className={`racer${mood}${go ? " go" : ""}${player.connected ? "" : " off"}`}
            style={{ right: `${right}%`, top: `${lane * 60}px`, transitionDelay: `${(index % 5) * 0.06}s` }}
          >
            {go && leader?.id === player.id && player.score > 0 ? <Crown className="racer-crown" /> : null}
            <Avatar id={player.avatarId} />
            <span className="racer-label">
              <b>{player.name}</b>
              <RaceScore value={player.score} from={before} />
            </span>
            {go && player.lastGain > 0 ? (
              <span className="racer-gain" dir="ltr">
                +{player.lastGain.toLocaleString("he-IL")}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Spread racers that end up close together across different lanes. */
function assignLanes(players: PublicPlayer[], top: number, lanes: number) {
  const lastAt: number[] = Array.from({ length: lanes }, () => -Infinity);
  const result = new Map<string, number>();
  const sorted = [...players].sort((a, b) => a.score - b.score);
  for (const player of sorted) {
    const at = (player.score / top) * 72;
    let lane = lastAt.findIndex((last) => at - last >= 16);
    if (lane === -1) lane = lastAt.indexOf(Math.min(...lastAt));
    lastAt[lane] = at;
    result.set(player.id, lane);
  }
  return result;
}

function RaceScore({ value, from }: { value: number; from: number }) {
  const shown = useCountUp(value, { from, delay: REVEAL.race * 1000, duration: 1100 });
  return <em dir="ltr">{shown.toLocaleString("he-IL")}</em>;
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
      <Confetti />
      <p className="kicker">שמונה נרות דולקים</p>
      <h1>חנוכה שמח</h1>
      <div className="podium" dir="ltr">
        {ordered.map((player) => {
          if (!player) return null;
          const rank = state.players.findIndex((item) => item.id === player.id) + 1;
          return (
            <article key={player.id} className={`pod place-${rank}`}>
              {rank === 1 ? <Crown className="pod-crown" /> : null}
              <Avatar id={player.avatarId} />
              <b>{player.name}</b>
              <PodiumScore value={player.score} rank={rank} />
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
      <a className="podium-home" href="/">
        חזרה למסך הפתיחה
      </a>
    </section>
  );
}

function PodiumScore({ value, rank }: { value: number; rank: number }) {
  const at = rank === 1 ? PODIUM.first : rank === 2 ? PODIUM.second : PODIUM.third;
  const shown = useCountUp(value, { from: 0, delay: at * 1000 + 300, duration: 1200 });
  return <em dir="ltr">{shown.toLocaleString("he-IL")}</em>;
}

function useHostSounds(state: PublicState | null, clock: number) {
  const phase = state?.phase;
  const questionId = state?.question?.id;
  const double = state?.question?.double ?? false;
  const poll = state?.question?.poll ?? false;
  const players = state?.players ?? [];
  const joined = players.length;
  const locked = players.filter((player) => player.locked).length;
  const anyRight = players.some((player) => player.correct);
  const seconds = state?.endsAt ? Math.ceil(remainingMs(state.endsAt, clock) / 1000) : null;
  const prev = useRef({ joined, locked, seconds });

  useEffect(() => {
    if (phase === "lobby") startMusic("lobby");
    else if (phase !== "podium") stopMusic();
  }, [phase]);

  useEffect(() => {
    if (phase !== "question") return;
    sfx.go();
    if (double) {
      const timer = window.setTimeout(() => sfx.dreidel(), 250);
      return () => window.clearTimeout(timer);
    }
    if (poll) {
      const timer = window.setTimeout(() => sfx.pop(), 200);
      return () => window.clearTimeout(timer);
    }
  }, [phase, questionId, double, poll]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const timers = [
      window.setTimeout(() => sfx.gong(), 0),
      window.setTimeout(() => sfx.whoosh(), REVEAL.wrongStart * 1000),
      window.setTimeout(() => (poll ? sfx.pop() : anyRight ? sfx.correct() : sfx.sad()), REVEAL.correct * 1000),
      window.setTimeout(() => !poll && anyRight && sfx.coins(10), (REVEAL.correct + 0.1) * 1000),
      window.setTimeout(() => sfx.whoosh(), REVEAL.race * 1000),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, questionId]);

  useEffect(() => {
    if (phase !== "podium") return;
    stopMusic();
    const timers = [
      window.setTimeout(() => sfx.drum(), PODIUM.third * 1000),
      window.setTimeout(() => sfx.drum(), PODIUM.second * 1000),
      window.setTimeout(() => sfx.fanfare(), PODIUM.first * 1000),
      window.setTimeout(() => sfx.coins(14), (PODIUM.first + 0.4) * 1000),
      window.setTimeout(() => startMusic("podium"), PODIUM.music * 1000),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [phase]);

  useEffect(() => {
    const last = prev.current;
    if (phase === "lobby" && joined > last.joined) sfx.pop();
    if (phase === "question" && locked > last.locked) sfx.lock();
    if (seconds !== null && seconds !== last.seconds) {
      if (phase === "countdown" && seconds >= 1) sfx.count();
      if (phase === "question" && last.seconds !== null && seconds <= 5 && seconds >= 1) sfx.tick(seconds <= 3);
    }
    prev.current = { joined, locked, seconds };
  }, [phase, joined, locked, seconds]);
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
