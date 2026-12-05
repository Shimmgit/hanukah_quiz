import { createServer } from "node:http";
import os from "node:os";
import { parse } from "node:url";
import next from "next";
import { Server } from "socket.io";
import type { JoinInput } from "./server/engine";
import {
  arm,
  createRoom,
  expireOld,
  getRoom,
  hostMatches,
  hostNext,
  joinPlayer,
  markDisconnected,
  restart,
  setAfterChange,
  submitAnswer,
  toPublic,
} from "./server/engine";

const port = Number(process.env.PORT || 3000);
const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

type Meta =
  | { role: "host"; code: string }
  | { role: "player"; code: string; playerId: string };

const metas = new Map<string, Meta>();

function lanHosts() {
  const hosts: string[] = [];
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets ?? []) {
      const family = net.family as string | number;
      if ((family === "IPv4" || family === 4) && !net.internal) hosts.push(net.address);
    }
  }
  return hosts;
}

function preferredLan(hosts: string[]) {
  return (
    hosts.find((host) => host.startsWith("192.168.")) ??
    hosts.find((host) => host.startsWith("10.")) ??
    hosts[0] ??
    null
  );
}

async function publish(io: Server, code: string) {
  arm(code);
  const room = getRoom(code);
  if (!room) return;
  const sockets = await io.in(code).fetchSockets();
  for (const socket of sockets) {
    const meta = metas.get(socket.id);
    const viewer = meta?.role === "player" ? { playerId: meta.playerId } : undefined;
    socket.emit("state", toPublic(room, viewer));
  }
}

app.prepare().then(() => {
  const server = createServer((req, res) => {
    if (req.url === "/health") {
      res.statusCode = 200;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    const parsed = parse(req.url ?? "/", true);
    handle(req, res, parsed).catch((error) => {
      console.error(error);
      res.statusCode = 500;
      res.end("error");
    });
  });

  const io = new Server(server, {
    cors: { origin: true, methods: ["GET", "POST"] },
  });
  setAfterChange((code) => {
    void publish(io, code);
  });

  const hosts = lanHosts();
  const host = preferredLan(hosts);

  io.on("connection", (socket) => {
    socket.emit("net", { host, port });

    socket.on("host:create", () => {
      try {
        const created = createRoom();
        socket.emit("host:created", created);
        console.log(`נפתח חדר ${created.code}`);
      } catch (error) {
        console.error(error);
        socket.emit("oops", "לא הצלחנו לפתוח חדר");
      }
    });

    socket.on("host:claim", async (payload: { code?: string; hostId?: string }) => {
      const code = String(payload?.code ?? "");
      const hostId = String(payload?.hostId ?? "");
      if (!hostMatches(code, hostId)) {
        socket.emit("oops", "המסך נפתח מהמחשב שהתחיל את המשחק");
        return;
      }
      metas.set(socket.id, { role: "host", code });
      await socket.join(code);
      await publish(io, code);
    });

    socket.on("host:next", async () => {
      const meta = metas.get(socket.id);
      if (!meta || meta.role !== "host") return;
      const result = hostNext(meta.code);
      if (!result.ok) socket.emit("oops", result.error);
      await publish(io, meta.code);
    });

    socket.on("host:restart", async () => {
      const meta = metas.get(socket.id);
      if (!meta || meta.role !== "host") return;
      restart(meta.code);
      await publish(io, meta.code);
    });

    socket.on("player:join", async (payload: Partial<JoinInput> & { code?: string }) => {
      const code = String(payload?.code ?? "");
      const input: JoinInput = {
        id: String(payload?.id ?? ""),
        name: String(payload?.name ?? ""),
        avatarId: String(payload?.avatarId ?? ""),
      };
      const result = joinPlayer(code, input);
      if (!result.ok) {
        socket.emit("oops", result.error);
        return;
      }
      const previous = metas.get(socket.id);
      if (previous?.role === "player" && previous.code !== code) {
        markDisconnected(previous.code, previous.playerId);
        socket.leave(previous.code);
        await publish(io, previous.code);
      }
      metas.set(socket.id, { role: "player", code, playerId: input.id });
      await socket.join(code);
      await publish(io, code);
      console.log(`${input.name} נכנסו לחדר ${code}`);
    });

    socket.on("player:answer", async (payload: { choice?: number }) => {
      const meta = metas.get(socket.id);
      if (!meta || meta.role !== "player") return;
      const ok = submitAnswer(meta.code, meta.playerId, Number(payload?.choice));
      if (!ok) socket.emit("answer:rejected");
      await publish(io, meta.code);
    });

    socket.on("disconnect", async () => {
      const meta = metas.get(socket.id);
      metas.delete(socket.id);
      if (!meta || meta.role !== "player") return;
      markDisconnected(meta.code, meta.playerId);
      await publish(io, meta.code);
    });
  });

  setInterval(() => expireOld(8 * 60 * 60 * 1000), 10 * 60 * 1000);

  server.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EADDRINUSE") {
      console.error(`הפורט ${port} תפוס. סוגרים את השרת הקודם ופותחים מחדש.`);
      process.exit(1);
    }
    throw error;
  });

  server.listen(port, "0.0.0.0", () => {
    console.log("");
    console.log("מוסיף והולך");
    console.log(`במחשב:   http://localhost:${port}`);
    if (hosts.length) {
      for (const item of hosts) console.log(`בטלפון:  http://${item}:${port}`);
    }
    console.log("");
  });
});
