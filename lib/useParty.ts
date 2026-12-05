"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { NetInfo, PublicState } from "@/lib/types";

export function useParty(onConnect: (socket: Socket) => void) {
  const onConnectRef = useRef(onConnect);
  onConnectRef.current = onConnect;
  const socketRef = useRef<Socket | null>(null);
  const [state, setState] = useState<PublicState | null>(null);
  const [connected, setConnected] = useState(false);
  const [net, setNet] = useState<NetInfo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receivedAt, setReceivedAt] = useState(() => Date.now());

  useEffect(() => {
    const socket = io({ autoConnect: false });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      onConnectRef.current(socket);
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("net", (info: NetInfo) => setNet(info));
    socket.on("state", (next: PublicState) => {
      setReceivedAt(Date.now());
      setNotice(null);
      setState(next);
    });
    socket.on("oops", (message: string) => setNotice(message));
    socket.connect();
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  return { socket: socketRef, state, connected, net, notice, setNotice, receivedAt };
}
