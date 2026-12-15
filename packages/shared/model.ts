export const dt = 1 / 60,
  pi = Math.PI;
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
export type Point = { x: number; z: number };
export type V3 = Point & { y: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const angle = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);
export const modes = ["duel", "battle", "survival", "sandbox"] as const;
export type Config = {
  mode: (typeof modes)[number];
  bots: number;
  level: number;
  limit: number;
};
export type Profile = {
  name: string;
  team: number;
  job: number;
  weapon: number;
  trim: number;
  crest: number;
};
export const weapons = [
  // length beyond grip, damage, preparation, recovery, cost
  { id: "short", length: 1.04, power: 28, wind: 0.22, rest: 0.28, cost: 12 },
  { id: "sword", length: 1.29, power: 36, wind: 0.31, rest: 0.36, cost: 17 },
  { id: "great", length: 1.56, power: 49, wind: 0.46, rest: 0.52, cost: 25 },
  { id: "dagger", length: 0.68, power: 21, wind: 0.15, rest: 0.21, cost: 9 },
  { id: "axe", length: 1.01, power: 40, wind: 0.34, rest: 0.4, cost: 18 },
  { id: "poleaxe", length: 1.48, power: 54, wind: 0.5, rest: 0.54, cost: 28 },
  { id: "hammer", length: 0.97, power: 46, wind: 0.41, rest: 0.48, cost: 20 },
  { id: "mace", length: 1.11, power: 38, wind: 0.32, rest: 0.39, cost: 16 },
  { id: "spear", length: 1.84, power: 31, wind: 0.36, rest: 0.45, cost: 18 },
  { id: "halberd", length: 1.72, power: 47, wind: 0.47, rest: 0.52, cost: 26 },
  { id: "bow", length: 1, power: 33, wind: 0.43, rest: 0.54, cost: 14 },
  { id: "crossbow", length: 1, power: 55, wind: 0.27, rest: 1.55, cost: 19 },
];
export const jobs = [
  { id: "knight", speed: 3.85, armor: 0.75, shield: true, weapon: 1 },
  { id: "guard", speed: 4.35, armor: 0.87, shield: true, weapon: 4 },
  { id: "duelist", speed: 5, armor: 1, shield: false, weapon: 0 },
  { id: "berserker", speed: 4.6, armor: 0.96, shield: false, weapon: 5 },
  { id: "lancer", speed: 4.25, armor: 0.9, shield: false, weapon: 8 },
  { id: "archer", speed: 4.7, armor: 1, shield: false, weapon: 10 },
];
export const strikes = ["slash", "chop", "thrust", "kick"] as const;
export type Strike = (typeof strikes)[number];
export type Phase =
  "idle" | "wind" | "active" | "recover" | "stun" | "block" | "dodge" | "down";
export type Input = {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  block: boolean;
  charge: boolean;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  feint: boolean;
  dodge: boolean;
  switch: boolean;
  interact: boolean;
  attack: Strike | null;
  seq: number;
  time: number;
};
export function idle(yaw = 0): Input {
  return {
    x: 0,
    z: 0,
    yaw,
    pitch: 0,
    block: false,
    charge: false,
    sprint: false,
    crouch: false,
    jump: false,
    feint: false,
    dodge: false,
    switch: false,
    interact: false,
    attack: null,
    seq: 0,
    time: 0,
  };
}
export function clearEdges(i: Input) {
  i.jump = i.feint = i.dodge = i.switch = i.interact = false;
  i.attack = null;
}
export interface Actor extends Profile, V3 {
  id: string;
  bot: boolean;
  boss: boolean;
  online: boolean;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  vy: number;
  hp: number;
  max: number;
  energy: number;
  kills: number;
  deaths: number;
  damage: number;
  phase: Phase;
  t: number;
  duration: number;
  move: Strike;
  charge: number;
  riposte: number;
  hit: string[];
  flash: number;
  walk: number;
  crouch: boolean;
  guardTime: number;
  backup: number;
  immune: number;
  ack: number;
}
export function fighter(id: string, p: Profile, bot = false): Actor {
  return {
    ...p,
    id,
    bot,
    boss: false,
    online: true,
    x: 0,
    y: 0,
    z: p.team === 1 ? 6 : -6,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: p.team === 1 ? 0 : pi,
    pitch: 0,
    hp: 100,
    max: 100,
    energy: 100,
    kills: 0,
    deaths: 0,
    damage: 0,
    phase: "idle",
    t: 0,
    duration: 0,
    move: "slash",
    charge: 0,
    riposte: 0,
    hit: [],
    flash: 0,
    walk: 0,
    crouch: false,
    guardTime: 0,
    backup: p.weapon === 3 ? 0 : 3,
    immune: 0,
    ack: 0,
  };
}
export type Barrel = V3 & { qx: number; qy: number; qz: number; qw: number };
export type Effect = V3 & {
  kind:
    | "hit"
    | "block"
    | "counter"
    | "death"
    | "swing"
    | "shot"
    | "disarm"
    | "smash"
    | "dodge"
    | "wave"
    | "pickup";
  source: string;
  target: string;
  value: number;
  zone: string;
};
export type State = {
  waiting: boolean;
  config: Config;
  players: Actor[];
  tick: number;
  score: number[];
  remaining: number;
  wave: number;
  breakTime: number;
  winner: number;
  barrels: Barrel[];
  shots: (V3 & {
    vx: number;
    vy: number;
    vz: number;
    source: string;
    power: number;
    life: number;
  })[];
  drops: (Point & { weapon: number; life: number })[];
};
export type Snapshot = { type: "state"; state: State; events: Effect[] };
export const defaultProfile: Profile = {
  name: "Aldric",
  team: 1,
  job: 0,
  weapon: 1,
  trim: 0,
  crest: 0,
};
export const pillars = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((z) => [
    { x: x * 7, z: z * 7, r: 0.83 },
    { x: x * 12, z: z * 14, r: 0.63 },
  ]),
);
export const limits = { x: 15.8, z: 19.8 };
export const floor = (x: number, z: number) =>
  Math.abs(z) < 10
    ? clamp(Math.floor((Math.abs(x) - 9) * 2) * 0.155, 0, 1.24)
    : 0;
export function clip(p: Point, r = 0.36) {
  p.x = clamp(p.x, r - limits.x, limits.x - r);
  p.z = clamp(p.z, r - limits.z, limits.z - r);
  for (const o of pillars) {
    const d = dist(o, p);
    if (d < o.r + r) {
      const a = angle(o, p);
      p.x = o.x + Math.sin(a) * (o.r + r);
      p.z = o.z - Math.cos(a) * (o.r + r);
    }
  }
}
export function blocked(a: Point, b: Point) {
  const x = b.x - a.x,
    z = b.z - a.z;
  return pillars.find((o) => {
    const t = clamp(
      ((o.x - a.x) * x + (o.z - a.z) * z) / (x * x + z * z || 1),
      0,
      1,
    );
    return Math.hypot(a.x + x * t - o.x, a.z + z * t - o.z) < o.r;
  });
}
export function move(p: Actor, i: Input, step: number) {
  const busy = p.phase === "stun" || p.phase === "dodge" || p.phase === "down";
  const running =
    i.sprint && p.energy > 5 && p.phase === "idle" && !i.crouch && i.z > 0;
  const v = busy
    ? 0
    : (jobs[p.job].speed *
        (i.crouch ? 0.53 : running ? 1.55 : p.phase === "idle" ? 1 : 0.58)) /
      Math.max(1, Math.hypot(i.x, i.z));
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const x = p.x,
    z = p.z;
  p.x += (v * (i.x * c + i.z * s) + p.vx) * step;
  p.z += (v * (i.x * s - i.z * c) + p.vz) * step;
  clip(p);
  if (floor(p.x, p.z) > p.y + 0.22) {
    p.z = z;
    if (floor(p.x, p.z) > p.y + 0.22) p.x = x;
  }
  p.walk += Math.hypot(p.x - x, p.z - z) * 2.65;
  p.vx *= Math.exp(-step * 6);
  p.vz *= Math.exp(-step * 6);
  p.vy -= 19 * step;
  p.y += p.vy * step;
  const h = floor(p.x, p.z);
  if (p.y <= h) {
    p.y = h;
    p.vy = 0;
  }
  return running;
}
