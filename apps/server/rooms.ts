import { randomBytes } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";
import type { Server } from "node:http";
import { Game } from "../../packages/shared/simulation.ts";
import {
  clamp,
  idle,
  jobs,
  modes,
  strikes,
  weapons,
  type Config,
  type Input,
  type Profile,
} from "../../packages/shared/model.ts";
const num = (v: unknown, min: number, max: number, fallback = min) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.floor(clamp(v, min, max))
    : fallback;
function config(raw: any): Config {
  const mode = modes.includes(raw?.mode) ? raw.mode : "duel";
  return {
    mode,
    bots: mode === "duel" ? 0 : num(raw?.bots, mode === "survival" ? 1 : 0, 10),
    level: num(raw?.level, 0, 4, 1),
    limit: num(raw?.limit, 1, 30, 5),
  };
}
function profile(raw: any): Profile {
  return {
    name:
      String(raw?.name ?? "")
        .replace(/[^\p{L}\d _-]/gu, "")
        .trim()
        .slice(0, 16) || "Guest",
    team: num(raw?.team, 0, 2, 1),
    job: num(raw?.job, 0, jobs.length - 1),
    weapon: num(raw?.weapon, 0, weapons.length - 1),
    trim: num(raw?.trim, 0, 2),
    crest: num(raw?.crest, 0, 2),
  };
}
function input(raw: any, prev: Input): Input | null {
  if (
    ![raw.x, raw.z, raw.yaw, raw.pitch, raw.time, raw.seq].every(
      Number.isFinite,
    ) ||
    raw.seq <= prev.seq ||
    !Number.isSafeInteger(raw.seq) ||
    raw.time < prev.time
  )
    return null;
  const i = idle(clamp(raw.yaw, -1e5, 1e5));
  i.seq = raw.seq;
  i.time = raw.time;
  i.x = clamp(raw.x, -1, 1);
  i.z = clamp(raw.z, -1, 1);
  i.pitch = clamp(raw.pitch, -0.88, 0.88);
  for (const k of ["charge", "block", "sprint", "crouch"] as const)
    i[k] = raw[k] === true;
  for (const k of ["jump", "interact", "feint", "switch", "dodge"] as const)
    i[k] = prev[k] || raw[k] === true;
  i.attack = prev.attack ?? (strikes.includes(raw.attack) ? raw.attack : null);
  return i;
}
type Seat = {
  id: string;
  token: string;
  profile: Profile;
  socket?: WebSocket;
  last: number;
};
type Room = { code: string; seats: Seat[]; game: Game };
export function attach(server: Server) {
  const rooms = new Map<string, Room>();
  const wss = new WebSocketServer({
    server,
    path: "/play",
    maxPayload: 2048,
    perMessageDeflate: false,
    verifyClient: ({
      origin,
      req,
    }: {
      origin: string;
      req: import("node:http").IncomingMessage;
    }) => {
      try {
        return (
          (!origin || new URL(origin).host === req.headers.host) &&
          wss.clients.size < 256
        );
      } catch {
        return false;
      }
    },
  });
  wss.on("connection", (ws) => {
    let room: Room | undefined,
      seat: Seat | undefined,
      credit = 90,
      stamp = Date.now(),
      last = stamp;
    const send = (data: unknown) => ws.send(JSON.stringify(data));
    const error = (error: string) => send({ type: "error", error });
    const life = setInterval(() => {
      if (Date.now() - last > (seat ? 30000 : 10000)) ws.terminate();
      else ws.ping();
    }, 5000);
    ws.on("pong", () => {
      if (seat) last = Date.now();
    });
    ws.on("message", (buf, binary) => {
      const now = Date.now();
      credit = Math.min(90, credit + (now - stamp) * 0.07) - 1;
      stamp = now;
      if (credit < 0 || binary) return ws.close(1008);
      let m;
      try {
        m = JSON.parse(buf.toString());
      } catch {
        return ws.close(1007);
      }
      if (!m || typeof m !== "object") return;
      if (!seat || !room) {
        if (m.type !== "join") return;
        const code =
          typeof m.code === "string" ? m.code.toUpperCase().trim() : "";
        let r = rooms.get(code);
        if (!r) {
          if (code || m.token) return error("missing");
          if (rooms.size >= 64) return error("full");
          const key = randomBytes(5).toString("hex").toUpperCase();
          r = { code: key, seats: [], game: new Game(config(m.config)) };
          r.game.s.waiting = r.game.s.config.mode === "survival";
          rooms.set(key, r);
          console.info("Room created", rooms.size);
        }
        const s = r.game.s;
        let player = r.seats.find((x) => x.token === m.token);
        if (m.token && !player) return error("expired");
        if (!player) {
          if (r.seats.length >= 16) return error("full");
          const p = profile(m.profile);
          if (p.team && s.config.mode === "survival") p.team = 1;
          if (p.team && s.config.mode === "duel") {
            const taken = r.seats.filter((x) => x.profile.team);
            if (taken.length >= 2) return error("full");
            if (taken[0]?.profile.team === p.team) p.team = 3 - p.team;
          }
          player = {
            id: randomBytes(6).toString("hex"),
            token: randomBytes(24).toString("hex"),
            profile: p,
            last: now,
          };
          r.seats.push(player);
          r.game.add(player.id, p);
        }
        seat = player;
        room = r;
        const old = seat.socket;
        seat.socket = ws;
        old?.close(4001);
        const p = s.players.find((x) => x.id === player.id)!;
        p.online = true;
        p.ack = 0;
        room.game.controls.set(seat.id, idle(p.yaw));
        send({
          type: "welcome",
          code: r.code,
          id: seat.id,
          token: seat.token,
          state: s,
        });
        return;
      }
      if (seat.socket !== ws) return;
      if (m.type === "ping")
        return send({ type: "pong", time: Number(m.time) });
      if (m.type === "leave") {
        seat.last = 0;
        ws.close();
        return;
      }
      if (
        m.type === "begin" &&
        room.game.s.waiting &&
        room.seats.find((x) => x.socket) === seat
      ) {
        room.game.s.waiting = false;
        return;
      }
      if (
        m.type === "restart" &&
        room.game.s.winner &&
        room.seats.find((x) => x.socket) === seat
      ) {
        const game = new Game(room.game.s.config);
        room.game.dispose();
        room.game = game;
        for (const a of room.seats)
          game.add(a.id, a.profile).online = !!a.socket;
        return;
      }
      if (m.type === "input" && seat.profile.team && !room.game.s.waiting) {
        const i = input(m, room.game.controls.get(seat.id) ?? idle());
        if (i) {
          room.game.controls.set(seat.id, i);
          seat.last = now;
        }
      }
    });
    ws.on("close", () => {
      clearInterval(life);
      if (seat && room && seat.socket === ws) {
        seat.socket = undefined;
        if (seat.last) seat.last = Date.now();
        const p = room.game.s.players.find((x) => x.id === seat!.id);
        if (p) p.online = false;
        room.game.controls.delete(seat.id);
      }
    });
    ws.on("error", () => ws.terminate());
  });
  let tick = 0,
    previous = performance.now(),
    acc = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    acc = Math.min(0.18, acc + (now - previous) / 1000);
    previous = now;
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      tick++;
      for (const r of rooms.values()) {
        const g = r.game;
        for (const a of r.seats) {
          if (!a.socket && Date.now() - a.last > 45000) {
            r.seats = r.seats.filter((x) => x !== a);
            g.s.players = g.s.players.filter((x) => x.id !== a.id);
          } else if (a.socket && Date.now() - a.last > 400) {
            const i = g.controls.get(a.id);
            if (i)
              g.controls.set(a.id, {
                ...idle(i.yaw),
                seq: i.seq,
                time: i.time,
              });
          }
        }
        if (!r.seats.length) {
          g.dispose();
          rooms.delete(r.code);
          console.info("Room closed", rooms.size);
          continue;
        }
        if (!r.seats.some((a) => a.socket)) continue;
        if (
          g.s.config.mode !== "duel" ||
          r.seats.filter((x) => x.socket && x.profile.team).length === 2
        )
          g.tick();
        if (tick % 3 === 0) {
          const packet = JSON.stringify({
            type: "state",
            state: g.s,
            events: g.events.splice(0),
            host: r.seats.find((x) => x.socket)?.id,
          });
          for (const a of r.seats)
            if (
              a.socket?.readyState === WebSocket.OPEN &&
              a.socket.bufferedAmount < 131072
            )
              a.socket.send(packet);
        }
      }
    }
  }, 8);
  return () => {
    clearInterval(timer);
    for (const ws of wss.clients) ws.close(1001, "shutdown");
    wss.close();
    for (const r of rooms.values()) r.game.dispose();
  };
}
