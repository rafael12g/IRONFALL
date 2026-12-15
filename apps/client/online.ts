import {
  move,
  wrap,
  idle,
  type State,
  type Input,
  type Config,
  type Profile,
  type Effect,
} from "../../packages/shared/model.ts";
export class Online {
  socket?: WebSocket;
  code = "";
  token = "";
  id = "";
  ping = 0;
  seq = 0;
  connected = false;
  host = false;
  stop = false;
  state?: State;
  shown?: State;
  events: Effect[] = [];
  pending: { input: Input; dt: number }[] = [];
  lastPing = 0;
  error = "";
  constructor(config: Config, profile: Profile, code: string) {
    this.code = code;
    const open = () => {
      if (this.stop) return;
      const socket = (this.socket = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/play",
      ));
      socket.onopen = () =>
        this.send({
          type: "join",
          config,
          profile,
          code: this.code,
          token: this.token,
        });
      socket.onmessage = ({ data }) => {
        if (this.stop) return;
        const m = JSON.parse(data);
        if (m.type === "error") {
          this.error = m.error;
          this.close();
          return;
        }
        if (m.type === "pong") {
          this.ping = Math.round(performance.now() - m.time);
          return;
        }
        if (m.type === "welcome") {
          this.code = m.code;
          this.token = m.token;
          this.id = m.id;
          this.connected = true;
          this.state = m.state;
          this.shown = structuredClone(m.state);
          this.pending = [];
          return;
        }
        if (m.type === "state") {
          this.host = m.host === this.id;
          this.state = m.state;
          this.events.push(...m.events);
          if (this.events.length > 80) this.events.splice(0, 40);
          const p = this.state!.players.find((a) => a.id === this.id)!;
          this.pending = this.pending.filter((f) => f.input.seq > p.ack);
        }
      };
      socket.onclose = (e) => {
        this.connected = false;
        if (this.stop) return;
        if (e.code === 4001 || !this.token) {
          this.error = "offline";
          this.stop = true;
          return;
        }
        setTimeout(open, 950);
      };
    };
    open();
  }
  send(data: unknown) {
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify(data));
  }
  close() {
    this.stop = true;
    this.send({ type: "leave" });
    this.socket?.close();
  }
  submit(input: Input, dt: number) {
    if (!this.connected) return;
    const now = performance.now();
    if (now - this.lastPing > 1100) {
      this.lastPing = now;
      this.send({ type: "ping", time: now });
    }
    const packet = { ...input, seq: ++this.seq, time: now };
    this.send({ ...packet, type: "input" });
    this.pending.push({ input: packet, dt: Math.min(dt, 0.065) });
    if (this.pending.length > 8) this.pending.shift();
  }
  sample(dt: number) {
    if (!this.state) return;
    const next = structuredClone(this.state);
    for (const p of next.players) {
      const old = this.shown?.players.find((q) => q.id === p.id);
      const local = p.id === this.id;
      if (
        local &&
        p.team &&
        p.hp &&
        next.tick > 0 &&
        !next.winner &&
        this.connected
      ) {
        for (const f of this.pending) {
          p.yaw = f.input.yaw;
          move(p, f.input, f.dt);
        }
      }
      if (!old || Math.abs(old.z - p.z) + Math.abs(old.x - p.x) > 3) continue;
      const a = 1 - Math.exp(-dt * (local ? 39 : 19));
      for (const k of ["x", "y", "z", "walk"] as const)
        p[k] = old[k] + (p[k] - old[k]) * a;
      if (!local) p.yaw = old.yaw + wrap(p.yaw - old.yaw) * a;
    }
    this.shown = next;
    return next;
  }
}
