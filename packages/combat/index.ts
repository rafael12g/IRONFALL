import {
  angle,
  blocked,
  clamp,
  dist,
  dt,
  floor,
  jobs,
  move,
  weapons,
  wrap,
  type Actor,
  type Input,
  type Phase,
  type Effect,
  type V3,
  type State,
} from "../shared/model.ts";

export function phase(p: Actor, state: Phase, duration = 0) {
  p.t = 0;
  p.phase = state;
  p.duration = duration;
}
export function event(
  p: Actor,
  kind: Effect["kind"],
  target = p,
  value = 0,
  zone = "",
): Effect {
  return {
    kind,
    x: target.x,
    y: target.y + 1.25,
    z: target.z,
    source: p.id,
    target: target.id,
    value,
    zone,
  };
}
export function stepActor(p: Actor, i: Input, state: State, out: Effect[]) {
  p.t += dt;
  p.flash = Math.max(0, p.flash - dt);
  p.immune = Math.max(0, p.immune - dt);
  p.riposte = Math.max(0, p.riposte - dt);
  if (p.phase === "down") {
    move(p, i, dt);
    return;
  }
  p.ack = i.seq;
  const turning = p.phase === "wind" || p.phase === "active";
  p.yaw = wrap(
    p.yaw +
      clamp(
        wrap(i.yaw - p.yaw),
        -dt * (turning ? 3.9 : 18),
        dt * (turning ? 3.9 : 18),
      ),
  );
  p.pitch = clamp(i.pitch, -0.88, 0.88);
  p.crouch = i.crouch;
  const w = weapons[p.weapon];
  if (p.phase === "wind") {
    if (i.feint && p.t < p.duration && p.energy > 5) {
      p.energy -= 5;
      phase(p, "recover", 0.13);
    } else if (p.t >= p.duration) {
      if (i.charge && p.move !== "kick" && p.charge < 1 && p.energy > 1) {
        p.charge += dt * 1.7;
        p.energy -= dt * 12;
      } else {
        phase(p, "active", p.move === "kick" ? 0.18 : 0.16 + w.wind * 0.22);
        if (p.weapon >= 10 && p.move !== "kick") {
          const speed = p.weapon === 10 ? 22 + 8 * p.charge : 33;
          const speedXZ = speed * Math.cos(p.pitch);
          state.shots.push({
            x: p.x,
            z: p.z,
            y: p.y + 1.48 - (p.crouch ? 0.325 : 0),
            vx: Math.sin(p.yaw) * speedXZ,
            vy: speed * Math.sin(p.pitch),
            vz: -Math.cos(p.yaw) * speedXZ,
            life: 2,
            source: p.id,
            power: w.power * (1 + p.charge * 0.55),
          });
          out.push(event(p, "shot"));
        } else out.push(event(p, "swing"));
      }
    }
  } else if (p.phase === "active" && p.t >= p.duration)
    phase(p, "recover", p.move === "kick" ? 0.34 : w.rest + p.charge * 0.12);
  else if (["stun", "recover", "dodge"].includes(p.phase) && p.t >= p.duration)
    phase(p, "idle");
  if (
    p.phase === "block" &&
    (!i.block || p.energy <= 0 || (i.attack && p.riposte > 0))
  )
    phase(p, "idle");
  if (p.phase === "idle") {
    if (i.switch) {
      [p.weapon, p.backup] = [p.backup, p.weapon];
      phase(p, "recover", 0.22);
    } else if (i.interact) {
      const n = state.drops.findIndex((d) => dist(d, p) < 1.9);
      if (n >= 0) {
        p.weapon = state.drops.splice(n, 1)[0].weapon;
        out.push(event(p, "pickup"));
        phase(p, "recover", 0.27);
      }
    } else if (i.dodge && p.energy >= 22) {
      p.energy -= 22;
      phase(p, "dodge", 0.29);
      const a = p.yaw + Math.atan2(i.x, i.z || (!i.x ? -1 : 0));
      p.vx = 13 * Math.sin(a);
      p.vz = -13 * Math.cos(a);
      out.push(event(p, "dodge"));
    } else if (i.attack && p.energy >= (i.attack === "kick" ? 15 : w.cost)) {
      p.energy -= i.attack === "kick" ? 15 : w.cost;
      p.move = i.attack;
      p.hit = [];
      p.charge = 0;
      p.immune = 0;
      phase(
        p,
        "wind",
        i.attack === "kick"
          ? 0.2
          : w.wind *
              (p.riposte > 0 ? 0.47 : 1) *
              (i.attack === "chop" ? 1.16 : 1),
      );
      p.riposte = 0;
    } else if (i.block && p.energy > 3) phase(p, "block");
    else if (i.jump && p.y <= floor(p.x, p.z) + 0.01 && p.energy >= 10) {
      p.vy = 6.1;
      p.energy -= 10;
    }
  }
  const sprint = move(p, i, dt);
  p.guardTime = Math.max(0, p.guardTime - dt);
  if (p.phase === "block") {
    p.energy -= dt * 4;
  } else if (sprint) p.energy -= dt * 12;
  else if (p.phase === "idle" || (p.phase === "recover" && p.t > 0.2))
    p.energy += dt * 24;
  p.energy = clamp(p.energy, 0, 100);
}
// Anatomical grip and blade coordinates in the fighter's local frame (-Z forward).
export function blade(p: Actor, t = p.t) {
  const a =
    p.phase === "active"
      ? clamp(t / p.duration, 0, 1)
      : p.phase === "recover" || p.phase === "stun"
        ? 1
        : 0;
  const blend =
    p.phase === "wind"
      ? clamp(t / p.duration, 0, 1)
      : p.phase === "active"
        ? 1
        : p.phase === "recover"
          ? 1 - clamp(t / p.duration, 0, 1)
          : 0;
  let yaw = 1.38 - 2.76 * a,
    tilt = 0.13 - 0.26 * a + p.pitch,
    reach = 0.47;
  if (p.move === "thrust") {
    yaw = -0.08;
    tilt = p.pitch;
    reach = 0.08 + 0.72 * Math.sin(a * Math.PI * 0.82);
  }
  if (p.move === "chop") {
    yaw = 0.09;
    tilt = 1.54 - 2.7 * a + p.pitch;
  }
  if (p.move === "kick") {
    yaw = 0;
    tilt = -0.25;
    reach = 0.14;
  }
  const block = p.phase === "block";
  const lerp = (a: number, b: number) => a + (b - a) * blend;
  const hand = {
    x: lerp(block ? 0.36 : 0.42, 0.2 + 0.25 * Math.sin(yaw)),
    y: lerp(block ? 1.38 : 1.02, 1.22 + 0.33 * Math.sin(tilt)),
    z: -lerp(block ? 0.48 : 0.35, reach),
  };
  yaw = lerp(block ? -0.45 : 0.28, yaw);
  tilt = lerp(block ? 0.58 : 0.93, tilt);
  const dir = {
    x: Math.sin(yaw) * Math.cos(tilt),
    y: Math.sin(tilt),
    z: -Math.cos(yaw) * Math.cos(tilt),
  };
  if (p.move === "kick" && blend > 0) {
    hand.x = 0.36;
    hand.y = 1.1;
    hand.z = -0.22;
    dir.x = 0.26;
    dir.y = 0.91;
    dir.z = -0.32;
  }
  return { hand, dir, blend };
}
export function segment(p: Actor, t: number) {
  const { hand, dir } = blade(p, t),
    kick = p.move === "kick";
  const point = (l: number) => {
    const x = kick ? 0.12 : hand.x + dir.x * l,
      z = kick ? -0.15 - l : hand.z + dir.z * l;
    return {
      x: p.x + x * Math.cos(p.yaw) - z * Math.sin(p.yaw),
      z: p.z + z * Math.cos(p.yaw) + x * Math.sin(p.yaw),
      y: p.y + (kick ? 0.97 : hand.y + dir.y * l) - (p.crouch ? 0.34 : 0),
    };
  };
  return [point(0), point(kick ? 1.07 : weapons[p.weapon].length)];
}
function contact(a: V3, b: V3, v: Actor) {
  const x = b.x - a.x,
    z = b.z - a.z;
  const d = clamp(
    ((v.x - a.x) * x + (v.z - a.z) * z) / (x * x + z * z || 1),
    0,
    1,
  );
  if (Math.hypot(a.x + d * x - v.x, a.z + d * z - v.z) > 0.43) return "";
  const h = a.y + (b.y - a.y) * d - v.y + (v.crouch ? 0.34 : 0);
  return h < 0.02 || h > 1.99
    ? ""
    : h > 1.55
      ? "head"
      : h < 0.89
        ? "legs"
        : "torso";
}
// Segment-to-segment distance. Clamp to the finite length of each blade.
export function crosses(a: V3, b: V3, c: V3, d: V3) {
  const sub = (u: V3, v: V3) => ({ x: u.x - v.x, y: u.y - v.y, z: u.z - v.z });
  const dot = (u: V3, v: V3) => u.x * v.x + u.y * v.y + u.z * v.z;
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c);
  const uu = dot(u, u),
    uv = dot(u, v),
    vv = dot(v, v),
    uw = dot(u, w),
    vw = dot(v, w);
  const det = uu * vv - uv * uv;
  if (uu < 1e-8 || vv < 1e-8) return false;
  let t = det > 1e-7 ? clamp((uv * vw - vv * uw) / det, 0, 1) : 0;
  const f = clamp((uv * t + vw) / vv, 0, 1);
  t = clamp((uv * f - uw) / uu, 0, 1);
  return (
    Math.hypot(
      w.x + t * u.x - f * v.x,
      w.y + t * u.y - f * v.y,
      w.z + t * u.z - f * v.z,
    ) < 0.105
  );
}
export function resolve(p: Actor, s: State, out: Effect[]) {
  if (p.phase !== "active") return;
  const w = weapons[p.weapon],
    kick = p.move === "kick";
  if (!kick && p.weapon >= 10) return;
  for (const v of s.players) {
    if (
      !v.team ||
      v.team === p.team ||
      !v.online ||
      v.hp <= 0 ||
      v.immune ||
      v.phase === "dodge" ||
      p.hit.includes(v.id) ||
      dist(v, p) > 3.2 ||
      blocked(p, v)
    )
      continue;
    let zone = "";
    for (let n = 0; n < 4 && !zone; n++) {
      const [a, b] = segment(p, p.t - (dt * n) / 4);
      if (!kick && v.weapon < 10 && v.phase === "active" && v.move !== "kick") {
        const [c, d] = segment(v, v.t - (dt * n) / 4);
        if (crosses(a, b, c, d)) {
          phase(p, "recover", 0.32);
          phase(v, "recover", 0.32);
          out.push({
            ...event(p, "block", v),
            x: (p.x + v.x) / 2,
            z: (p.z + v.z) / 2,
          });
          return;
        }
      }
      zone = contact(a, b, v);
    }
    if (!zone) continue;
    p.hit.push(v.id);
    const shield = jobs[v.job].shield && v.weapon < 5 && v.weapon !== 2;
    const guarded =
      v.phase === "block" &&
      Math.abs(wrap(angle(v, p) - v.yaw)) < (shield ? 1.52 : 1.08);
    const force = (n: number) => {
      const a = angle(p, v);
      v.vx += Math.sin(a) * n;
      v.vz -= Math.cos(a) * n;
    };
    if (guarded && !kick) {
      const perfect = v.t < 0.19 && v.guardTime <= 0;
      v.energy = Math.max(
        0,
        v.energy -
          (perfect ? 3 : w.cost * (shield ? 0.71 : 1.13) * (1 + p.charge)),
      );
      if (v.energy > 0) {
        force(perfect ? 1 : 3);
        if (perfect) {
          phase(p, "stun", 0.43);
          v.riposte = 0.5;
          v.guardTime = 0.8;
        }
        if (!perfect) phase(p, "recover", w.rest);
        out.push(event(p, perfect ? "counter" : "block", v));
        return;
      }
    }
    const broken = guarded && (kick || v.energy <= 0);
    if (broken && v.weapon !== 3) {
      s.drops.push({ x: v.x, z: v.z, life: 18, weapon: v.weapon });
      v.weapon = 3;
      v.backup = 3;
      out.push(event(p, "disarm", v));
    }
    const damage = Math.round(
      kick
        ? 9
        : w.power *
            (1 + p.charge * 0.72) *
            (zone === "head" ? 1.48 : zone === "legs" ? 0.75 : 1) *
            (p.move === "chop"
              ? 1.12
              : p.move === "thrust" && p.weapon === 8
                ? 1.3
                : 1) *
            jobs[v.job].armor *
            (p.boss ? 1.25 : 1),
    );
    hurt(p, v, s, out, damage, zone, force, kick, broken);
  }
}
function hurt(
  p: Actor,
  v: Actor,
  s: State,
  out: Effect[],
  damage: number,
  zone: string,
  force: (n: number) => void,
  kick = false,
  broken = false,
) {
  p.damage += Math.min(v.hp, damage);
  v.hp = Math.max(0, v.hp - damage);
  v.flash = 0.26;
  phase(v, "stun", broken ? 0.8 : kick ? 0.48 : 0.23 + p.charge * 0.21);
  force(kick ? 15 : 3 + p.charge * 6);
  if (kick) v.vy = 3.6;
  out.push(event(p, "hit", v, damage, zone));
  if (!v.hp) {
    phase(v, "down", 3);
    v.deaths++;
    p.kills++;
    s.score[p.team - 1]++;
    force(6);
    out.push(event(p, "death", v));
  }
}
export function projectiles(s: State, out: Effect[]) {
  s.shots = s.shots.filter((q) => {
    const owner = s.players.find((p) => p.id === q.source);
    if (!owner || !owner.online || (q.life -= dt) <= 0) return false;
    const a = { x: q.x, y: q.y, z: q.z };
    q.x += q.vx * dt;
    q.z += q.vz * dt;
    q.y += q.vy * dt;
    q.vy -= 5 * dt;
    if (
      Math.abs(q.x) > 15.8 ||
      Math.abs(q.z) > 19.8 ||
      q.y < floor(q.x, q.z) ||
      (q.y < 2.6 && blocked(a, q)) ||
      s.barrels.some((b) => dist(b, q) < 0.4 && Math.abs(q.y - b.y) < 0.53)
    )
      return false;
    for (const v of s.players) {
      if (
        v.team === owner.team ||
        !v.team ||
        !v.online ||
        v.hp <= 0 ||
        v.immune ||
        v.phase === "dodge"
      )
        continue;
      const zone = contact(a, q, v);
      if (!zone) continue;
      const facing = wrap(Math.atan2(-q.vx, q.vz) - v.yaw);
      if (
        v.phase === "block" &&
        jobs[v.job].shield &&
        v.weapon < 5 &&
        v.weapon !== 2 &&
        Math.abs(facing) < 1.36
      ) {
        v.energy = Math.max(0, v.energy - 10);
        out.push(event(owner, "block", v));
      } else {
        const dmg = Math.round(
          q.power *
            (zone === "head" ? 1.5 : zone === "legs" ? 0.74 : 1) *
            jobs[v.job].armor,
        );
        hurt(owner, v, s, out, dmg, zone, (n) => {
          v.vx += q.vx * n * 0.025;
          v.vz += q.vz * n * 0.025;
        });
      }
      return false;
    }
    return true;
  });
}
