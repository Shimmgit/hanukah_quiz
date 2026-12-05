"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { Menorah } from "@/components/Menorah";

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

      <button
        className="host-launch"
        type="button"
        disabled={!ready || busy}
        onClick={() => {
          setBusy(true);
          socketRef.current?.emit("host:create");
        }}
      >
        {busy ? "פותחים…" : "מסך מרכזי"}
      </button>

      <div className="home-hero">
        <Menorah candles={0} shamash />
        <p className="kicker">חידון לחנוכה · משפחת ג׳ייקובס</p>
        <h1>מוסיף והולך</h1>
        <p className="lede">
          ברוכה הבאה משפחת ג׳ייקובס היקרה למשחק טריוויה חווייתי לכל המשפחה.
        </p>
        <p className="family-credit">עוד יצירת מופת מבית ד״ר מרים ג׳ייקובס!</p>
      </div>

      <p className="how-to">
        <span>פותחים את המסך על הטלוויזיה</span>
        <span className="how-sep" aria-hidden>
          ·
        </span>
        <span>נכנסים מהטלפון ובוחרים דמות</span>
        <span className="how-sep" aria-hidden>
          ·
        </span>
        <span>עונים לפי הצבע</span>
      </p>

      {notice ? <p className="banner">{notice}</p> : null}

      <div className="home-actions">
        <a className="btn btn-join" href="/play">
          לסריקת QR וכניסה למשחק
        </a>
      </div>
    </main>
  );
}
