import {
  angle,
  blocked,
  clamp,
  dist,
  floor,
  idle,
  pi,
  weapons,
  wrap,
  type Actor,
  type Input,
  type State,
} from "../shared/model.ts";
type Brain = {
  mode: string;
  side: number;
  next: number;
  attackAt: number;
  input: Input;
  target: string;
};
export class Director {
  minds = new Map<string, Brain>();
  think(p: Actor, s: State): Input {
    const level = clamp(s.config.level + Math.floor((s.wave - 1) / 2), 0, 4);
    let b = this.minds.get(p.id);
    if (!b) {
      b = {
        mode: "watch",
        side: Math.random() < 0.5 ? -1 : 1,
        next: 0,
        attackAt: s.tick + 42,
        input: idle(p.yaw),
        target: "",
      };
      this.minds.set(p.id, b);
    }
    if (s.tick < b.next) return b.input;
    const i = (b.input = idle(p.yaw));
    const enemies = s.players.filter(
      (q) => q.online && q.team && q.team !== p.team && q.hp > 0,
    );
    const allies = s.players.filter(
      (q) => q.hp > 0 && q.team === p.team && q !== p,
    );
    const utility = (q: Actor) =>
      dist(p, q) +
      (q.id === b.target ? -1.35 : 0) +
      level *
        (q.hp / 200 -
          (allies.some((a) => dist(a, q) < 2 && a.hp < 45) ? 0.5 : 0));
    const v = enemies.sort((a, c) => utility(a) - utility(c))[0];
    b.next = s.tick + Math.round(16 - 2.85 * level + Math.random() * 5);
    if (!v) return i;
    b.target = v.id;
    const d = dist(p, v),
      a = angle(p, v),
      range = weapons[p.weapon].length + 0.31;
    if (d > 11) b.next += 6;
    i.yaw = a + (Math.random() - 0.5) * (0.36 - level * 0.067);
    if (Math.random() < 0.09) b.side *= -1;
    const pillar = blocked(p, v);
    if (pillar) {
      b.mode = "avoid";
      const side = wrap(angle(p, pillar) - a) > 0 ? -1 : 1;
      i.yaw =
        angle(p, pillar) +
        side * Math.asin(Math.min(0.99, (pillar.r + 0.65) / dist(p, pillar)));
      i.z = 1;
      return i;
    }
    if (
      Math.abs(p.x) > 9 &&
      Math.abs(p.z) > 9.7 &&
      floor(v.x, v.z) > p.y + 0.3 &&
      p.y < 0.9
    ) {
      i.yaw = angle(p, { x: Math.sign(p.x) * 8, z: Math.sign(p.z) * 9 });
      i.z = 1;
      return i;
    }
    if (p.weapon >= 10) {
      b.mode = "ranged";
      i.yaw = a + (Math.random() - 0.5) * (0.16 - level * 0.03);
      i.pitch = Math.atan2(v.y - p.y - 0.19 + d * d * 0.0048, d);
      if (d < 2.6 && p.phase === "idle") i.switch = true;
      else if (d > 15) i.z = 1;
      else if (p.phase === "idle" && p.energy >= 18 && s.tick > b.attackAt) {
        i.attack = "slash";
        b.attackAt = s.tick + 86 - level * 5;
      } else if (p.phase !== "wind") {
        i.z = d < 5 ? -0.78 : 0;
        i.x = 0.36 * b.side;
      }
      return i;
    }
    const risk =
      (v.phase === "wind" || v.phase === "active") &&
      Math.abs(wrap(v.yaw - angle(v, p))) < 1.38 &&
      d < weapons[v.weapon].length + 1.25;
    const opening =
      v.phase === "recover" || v.phase === "stun" || p.riposte > 0;
    if (
      risk &&
      p.energy >= 14 &&
      Math.random() < 0.1 + level * 0.195 &&
      !p.riposte
    ) {
      b.mode = "defend";
      i.dodge = p.energy > 30 && Math.random() < 0.18;
      i.block = !i.dodge;
      i.z = i.dodge ? -1 : 0;
    } else if (p.energy < 17 || (p.energy < 55 && b.mode === "rest")) {
      b.mode = "rest";
      i.z = d < 3.2 ? -0.85 : 0;
      i.x = 0.42 * b.side;
    } else if (d > range + 0.18) {
      b.mode = "close";
      i.z = 1;
      i.sprint = d > 7 && level > 1 && p.energy > 50;
      if (allies.some((q) => dist(q, p) < 1.6) && d < 6) i.x = 0.57 * b.side;
    } else {
      b.mode = "circle";
      i.x = b.side * (p.phase === "idle" ? 0.6 : 0.08);
      i.z = d < range * 0.6 ? -0.52 : 0;
      if (
        p.phase === "idle" &&
        (s.tick > b.attackAt || (opening && level > 1))
      ) {
        b.mode = "strike";
        i.attack =
          v.phase === "block" && d < 1.5 && level >= 2
            ? "kick"
            : p.weapon === 8 || Math.random() < 0.24
              ? "thrust"
              : Math.random() < 0.35
                ? "chop"
                : "slash";
        b.attackAt = s.tick + Math.floor(92 - level * 12 + Math.random() * 27);
      }
    }
    return i;
  }
}
