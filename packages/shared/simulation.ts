import R from "@dimforge/rapier3d-compat";
import { Director } from "../ai/index.ts";
import {
  projectiles,
  stepActor,
  resolve,
  event,
  phase,
} from "../combat/index.ts";
import {
  type Config,
  type Input,
  type State,
  type Actor,
  type Profile,
  type Effect,
  angle,
  clip,
  dist,
  dt,
  idle,
  fighter,
  jobs,
  wrap,
  pillars,
  floor,
  clearEdges,
} from "./model.ts";

export const ready = R.init();
const names = [
  "Oswin",
  "Hilde",
  "Gauthier",
  "Rowan",
  "Ulric",
  "Edwin",
  "Raoul",
  "Sigrid",
  "Harald",
  "Adèle",
  "Konrad",
  "Henri",
];
export class Game {
  s: State;
  ai = new Director();
  events: Effect[] = [];
  world = new R.World({ x: 0, y: -15, z: 0 });
  bodies: R.RigidBody[] = [];
  controls = new Map<string, Input>();
  constructor(config: Config) {
    this.s = {
      config,
      waiting: false,
      tick: 0,
      players: [],
      remaining: config.mode === "sandbox" ? 0 : 300,
      wave: 1,
      score: [0, 0],
      breakTime: 0,
      winner: 0,
      barrels: [],
      shots: [],
      drops: [],
    };
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
    ) =>
      this.world.createCollider(
        R.ColliderDesc.cuboid(w, h, l).setTranslation(x, y, z),
      );
    box(0, -1, 0, 16, 1, 20);
    for (const sign of [-1, 1]) {
      box(16.2 * sign, 0, 0, 0.4, 4, 20);
      box(0, 0, 20.2 * sign, 16, 4, 0.4);
      for (let j = 1; j <= 8; j++)
        box(sign * (9.25 + j * 0.5), 0, 0, 0.25, j * 0.155, 10);
      box(sign * 14.75, 0, 0, 1.25, 1.24, 10);
      for (const z of [-4, 4]) {
        const b = this.world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(sign * 5, 0.54, z)
            .setAngularDamping(0.27)
            .setLinearDamping(0.36),
        );
        this.world.createCollider(
          R.ColliderDesc.roundCylinder(0.43, 0.32, 0.045)
            .setDensity(4)
            .setRestitution(0.34),
          b,
        );
        this.bodies.push(b);
      }
    }
    for (const p of pillars)
      this.world.createCollider(
        R.ColliderDesc.cylinder(2, p.r).setTranslation(p.x, 1, p.z),
      );
    this.spawnWave();
  }
  add(id: string, profile: Profile, bot = false) {
    const p = fighter(id, profile, bot);
    this.place(p);
    this.s.players.push(p);
    return p;
  }
  place(p: Actor) {
    const others = this.s.players.filter(
      (q) => q !== p && q.team === p.team && q.online && q.hp > 0,
    );
    const k = others.length % 9;
    p.x = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.1;
    p.z =
      (p.team === 1 ? 1 : -1) *
      ((this.s.config.mode === "duel" ? 3.5 : 6.5) +
        Math.floor(others.length / 9) * 1.6);
    for (let n = 0; n < 10 && others.some((q) => dist(p, q) < 1); n++)
      p.z += p.team === 1 ? 1 : -1;
    p.y = floor(p.x, p.z);
    p.yaw = p.team === 1 ? 0 : Math.PI;
    p.immune = 1.05;
  }
  spawnWave() {
    const { config: c, wave } = this.s,
      survive = c.mode === "survival";
    const count = survive
      ? Math.min(12, Math.max(c.bots, 1) + wave - 1)
      : c.bots;
    for (let n = 0; n < count; n++) {
      const job = (n + wave - 1) % jobs.length,
        boss = survive && wave % 3 === 0 && n === 0;
      const p = this.add(
        "bot" + n,
        {
          name: boss ? "Ragnar" : names[n],
          team: 2,
          job,
          weapon: boss ? 2 : jobs[job].weapon,
          trim: boss ? 1 : n % 3,
          crest: 1,
        },
        true,
      );
      if (boss) {
        p.boss = true;
        p.max = p.hp = 220;
      }
      if (c.mode === "battle" && n > 0 && n < 6)
        this.add(
          "ally" + n,
          { ...p, name: names[11 - n], team: 1, crest: 0 },
          true,
        );
    }
  }
  physics() {
    this.world.step();
    this.s.barrels = this.bodies.map((b, n) => {
      const v = b.translation(),
        q = b.rotation();
      for (const p of this.s.players) {
        if (!p.online || !p.team || p.hp <= 0 || Math.abs(p.y + 0.4 - v.y) > 1)
          continue;
        const d = dist(v, p),
          a = angle(p, v),
          x = Math.sin(a),
          z = -Math.cos(a);
        if (
          d < 1.52 &&
          p.phase === "active" &&
          (p.weapon < 10 || p.move === "kick") &&
          !p.hit.includes("#" + n) &&
          Math.abs(wrap(a - p.yaw)) < 0.8
        ) {
          const f = p.move === "kick" ? 13 : 6;
          b.setLinvel({ x: x * f, y: f * 0.33, z: z * f }, true);
          b.setAngvel({ x: z * 9, y: 2, z: -x * 9 }, true);
          p.hit.push("#" + n);
          this.events.push(event(p, "smash"));
        } else if (d < 0.77) {
          const vel = b.linvel();
          if (vel.x * x + vel.z * z < -4) {
            phase(p, "stun", 0.4);
            p.vx = vel.x;
            p.vz = vel.z;
            p.vy = 2;
          }
          b.applyImpulse({ x: x * 0.11, y: 0, z: z * 0.11 }, true);
          p.x -= x * (0.77 - d) * 0.6;
          p.z -= z * (0.77 - d) * 0.6;
          clip(p);
        }
      }
      return { x: v.x, y: v.y, z: v.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w };
    });
  }
  tick() {
    const s = this.s,
      c = s.config;
    if (
      s.waiting ||
      s.winner ||
      !s.players.some((p) => !p.bot && p.online && p.team)
    )
      return;
    s.tick++;
    const live = s.players.filter((p) => p.online && p.team);
    for (const p of live) {
      const i = p.bot
        ? this.ai.think(p, s)
        : (this.controls.get(p.id) ?? idle(p.yaw));
      stepActor(p, i, s, this.events);
      clearEdges(i);
      if (p.phase === "down" && p.t >= p.duration && c.mode !== "survival") {
        p.hp = p.max;
        p.energy = 100;
        p.vx = p.vz = p.vy = 0;
        this.place(p);
        phase(p, "idle");
      }
    }
    for (let n = 0; n < live.length; n++) {
      const p = live[n];
      if (!p.hp) continue;
      for (const q of live.slice(n + 1)) {
        if (!q.hp || Math.abs(p.y - q.y) > 1.3) continue;
        const overlap = 0.85 - dist(p, q);
        if (overlap > 0) {
          const a = angle(p, q),
            x = Math.sin(a) * overlap * 0.5,
            z = -Math.cos(a) * overlap * 0.5;
          p.x -= x;
          p.z -= z;
          q.x += x;
          q.z += z;
          clip(p);
          clip(q);
        }
      }
      resolve(p, s, this.events);
    }
    projectiles(s, this.events);
    this.physics();
    s.drops = s.drops.filter((d) => (d.life -= dt) > 0);
    if (c.mode === "survival") {
      if (!live.some((p) => p.team === 1 && p.hp > 0)) s.winner = 2;
      else if (!live.some((p) => p.team === 2 && p.hp > 0)) {
        if (!s.breakTime) s.breakTime = 4;
        s.breakTime -= dt;
        if (s.breakTime <= 0) {
          s.breakTime = 0;
          s.wave++;
          s.players = s.players.filter((p) => !p.bot);
          for (const p of s.players) {
            p.hp = Math.min(p.max, p.hp + 40);
            if (p.phase === "down") {
              phase(p, "idle");
              this.place(p);
            }
          }
          this.ai.minds.clear();
          this.spawnWave();
          this.events.push(event(s.players[0], "wave"));
        }
      }
    } else if (c.mode !== "sandbox") {
      s.remaining = Math.max(0, s.remaining - dt);
      if (!s.remaining || Math.max(...s.score) >= c.limit)
        s.winner =
          s.score[0] === s.score[1] ? 3 : s.score[0] > s.score[1] ? 1 : 2;
    }
  }
  dispose() {
    this.world.free();
  }
}
