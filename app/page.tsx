"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { Menorah } from "@/components/Menorah";
import { unlockAudio } from "@/lib/sound";

export default function HomePage() {
  const router = useRouter();
  const socketRef = useRef<Socket | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const socket = io({ autoConnect: false });
    socketRef.current = socket;
    socket.on("connect", () => setReady(true));
    socket.on("disconnect", () => setReady(false));
    socket.on("host:created", ({ code, hostId }: { code: string; hostId: string }) => {
      window.localStorage.setItem(`mosif-host-${code}`, hostId);
      router.push(`/host/${code}`);
    });
    socket.on("oops", (message: string) => {
      setBusy(false);
      setNotice(message);
    });
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, [router]);

  return (
    <main className="home">
      <div className="embers" aria-hidden>
        {[10, 22, 34, 46, 58, 70, 82, 16, 38, 54, 66, 78, 90].map((left, index) => (
          <span
            key={`${left}-${index}`}
            style={{ left: `${left}%`, animationDelay: `${(index % 6) * 0.85}s` }}
          />
        ))}
      </div>

      <div className="home-hero">
        <Menorah candles={0} shamash />
        <p className="home-line">חידון למסיבת חנוכה - מוסיף והולך</p>
        <h1>ברוכה הבאה משפחת ג׳ייקובס היקרה למשחק טריוויה חווייתי לכל המשפחה.</h1>
        <p className="family-credit">עוד יצירת מופת מבית ד״ר מרים ג׳ייקובס!</p>
      </div>

      <ol className="steps">
        <li>
          <b>1</b>
          <span>
            במסך הבא
            <br />
            יוצג קוד <span dir="ltr">QR</span>
          </span>
        </li>
        <li>
          <b>2</b>
          <span>
            סורקים אותו
            <br />
            עם הטלפון
          </span>
        </li>
        <li>
          <b>3</b>
          <span>
            נכנסים
            <br />
            ובוחרים דמות
          </span>
        </li>
        <li>
          <b>4</b>
          <span>
            עונים
            <br />
            לפי הצבע
          </span>
        </li>
      </ol>

      {notice ? <p className="banner">{notice}</p> : null}

      <div className="home-actions">
        <button
          className="btn btn-join"
          type="button"
          disabled={!ready || busy}
          onClick={() => {
            unlockAudio();
            setBusy(true);
            socketRef.current?.emit("host:create");
          }}
        >
          {busy ? "פותחים…" : "יאללה, בואו נתחיל"}
        </button>
      </div>
    </main>
  );
}
