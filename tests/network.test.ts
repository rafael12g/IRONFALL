import { test, expect } from "vitest";
import { createServer } from "node:http";
import { WebSocket } from "ws";
import { attach } from "../apps/server/rooms.ts";
import { ready } from "../packages/shared/simulation.ts";
import { idle } from "../packages/shared/model.ts";
test("private authoritative room, invalid code, bounded movement, reconnection, observer", async () => {
  await ready;
  const server = createServer(),
    stop = attach(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const sockets: WebSocket[] = [];
  const { port } = server.address() as { port: number };
  function join(params: object) {
    const ws = new WebSocket("ws://127.0.0.1:" + port + "/play");
    sockets.push(ws);
    ws.on("open", () => ws.send(JSON.stringify({ type: "join", ...params })));
    return new Promise<any>((resolve, reject) => {
      ws.once("message", (d) => resolve(JSON.parse(d.toString())));
      ws.on("error", reject);
    });
  }
  try {
    expect((await join({ code: "INVALID" })).error).toBe("missing");
    const a = await join({ config: { mode: "duel" } });
    expect(a.code).toHaveLength(10);
    const b = await join({ code: a.code });
    expect(b.state.players.map((p: any) => p.team)).toEqual([1, 2]);
    const observer = await join({ code: a.code, profile: { team: 0 } });
    expect(observer.state.players[2].team).toBe(0);
    const ws = sockets[1];
    ws.send(
      JSON.stringify({
        type: "input",
        ...idle(),
        x: 1e6,
        z: 0,
        seq: 1,
        time: 40,
        hp: 3,
        kills: 100,
      }),
    );
    ws.send(
      JSON.stringify({ type: "input", ...idle(), x: -1, seq: 1, time: 22 }),
    );
    const msg = await new Promise<any>((r) =>
      ws.on("message", (d) => {
        const m = JSON.parse(d.toString());
        if (m.state?.players[0].ack === 1 && m.state.tick >= 12) r(m);
      }),
    );
    const p = msg.state.players[0];
    expect(p.hp).toBe(100);
    expect(p.kills).toBe(0);
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(2);
    ws.close();
    expect((await join({ code: a.code, token: "incorrect" })).error).toBe(
      "expired",
    );
    const resumed = await join({ code: a.code, token: a.token });
    expect(resumed.id).toBe(a.id);
    expect(resumed.state.players).toHaveLength(3);
    expect(resumed.state.players[0].x).toBeGreaterThan(0);
  } finally {
    for (const socket of sockets) socket.terminate();
    stop();
    server.close();
  }
});
test("two allied sockets each damage the same bot and advance wave together", async () => {
  await ready;
  const server = createServer(),
    stop = attach(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const sockets: WebSocket[] = [];
  const { port } = server.address() as { port: number };
  const ids: string[] = [];
  try {
    const result = await new Promise<number[]>((resolve, reject) => {
      function enter(code = "") {
        const ws = new WebSocket("ws://127.0.0.1:" + port + "/play");
        sockets.push(ws);
        ws.on("open", () =>
          ws.send(
            JSON.stringify({
              type: "join",
              code,
              config: { mode: "survival", bots: 1, level: 0 },
              profile: { weapon: 1, team: 2 },
            }),
          ),
        );
        let id = "",
          seq = 0;
        ws.on("message", (d) => {
          const m = JSON.parse(d.toString());
          if (m.type === "welcome") {
            id = m.id;
            ids.push(id);
            if (!code) enter(m.code);
            else sockets[0].send(JSON.stringify({ type: "begin" }));
            return;
          }
          if (m.type !== "state" || m.state.waiting) return;
          const team = m.state.players.filter((p: any) => !p.bot);
          const p = team.find((v: any) => v.id === id),
            bot = m.state.players.find((v: any) => v.bot);
          if (m.state.wave > 1) {
            resolve(team.map((a: any) => a.damage));
            return;
          }
          if (!p || !bot || p.team !== 1 || m.state.winner) {
            reject(Error("Missing team or defeated"));
            return;
          }
          const dx = bot.x - p.x,
            dz = bot.z - p.z,
            range = Math.hypot(dx, dz);
          const partner = team.find((a: any) => a.id !== p.id);
          const swing =
            range < 1.85 &&
            p.phase === "idle" &&
            (!p.damage || partner?.damage);
          ws.send(
            JSON.stringify({
              type: "input",
              ...idle(Math.atan2(dx, -dz)),
              seq: ++seq,
              time: seq * 50,
              z: range > 1.17 ? 1 : 0,
              attack: swing ? "slash" : null,
            }),
          );
        });
        ws.on("error", reject);
      }
      enter();
    });
    expect(new Set(ids).size).toBe(2);
    expect(result).toHaveLength(2);
    expect(result.every((n) => n > 0)).toBe(true);
    expect(result[0] + result[1]).toBe(100);
  } finally {
    for (const socket of sockets) socket.terminate();
    stop();
    server.close();
  }
}, 17000);
