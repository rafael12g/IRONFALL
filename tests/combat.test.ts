import { expect, test, beforeAll, afterEach } from "vitest";
import { Game, ready } from "../packages/shared/simulation.ts";
import { idle, defaultProfile } from "../packages/shared/model.ts";
import { phase } from "../packages/combat/index.ts";
beforeAll(async () => {
  await ready;
});
let game: Game;
afterEach(() => game.dispose());
function start(bots = 0) {
  game = new Game({ mode: "duel", bots, level: 2, limit: 4 });
  const a = game.add("a", defaultProfile),
    b = bots
      ? game.s.players[0]
      : game.add("b", { ...defaultProfile, team: 2 });
  a.z = 0.8;
  b.z = -0.8;
  a.immune = b.immune = 0;
  const i = idle(),
    j = idle(Math.PI);
  game.controls.set("a", i);
  game.controls.set("b", j);
  return {
    a,
    b,
    i,
    j,
    step: (n: number) => {
      for (let k = 0; k < n; k++) game.tick();
    },
  };
}
test("windup then swept contact only once, then recovery", () => {
  const { a, b, i, step } = start();
  i.attack = "slash";
  step(12);
  expect(b.hp).toBe(100);
  expect(a.phase).toBe("wind");
  step(22);
  expect(a.phase).toBe("recover");
  expect(b.hp).toBe(73);
  expect(a.energy).toBeLessThan(100);
  step(26);
  expect(a.phase).toBe("idle");
});
test("outside the swept arc", () => {
  const { b, i, step } = start();
  b.z = 2;
  i.attack = "slash";
  step(40);
  expect(b.hp).toBe(100);
});
test("feint cancels", () => {
  const { i, b, step } = start();
  i.attack = "chop";
  step(5);
  i.feint = true;
  step(35);
  expect(b.hp).toBe(100);
});
test("timed parry interrupts and enables riposte", () => {
  const { i, j, a, b, step } = start();
  i.attack = "slash";
  step(17);
  j.block = true;
  step(10);
  expect(b.hp).toBe(100);
  expect(b.riposte).toBeGreaterThan(0);
  expect(a.phase).toBe("stun");
});
test("kick breaks guard, leaves weapon on ground", () => {
  const { i, j, b, step } = start();
  b.z = -0.35;
  i.attack = "kick";
  j.block = true;
  step(20);
  expect(b.weapon).toBe(3);
  expect(game.s.drops).toHaveLength(1);
  expect(b.vy).toBeGreaterThan(0);
});
test("death score and respawn", () => {
  const { a, b, i, step } = start();
  b.hp = 8;
  i.attack = "thrust";
  step(34);
  expect(b.phase).toBe("down");
  expect(a.kills).toBe(1);
  step(180);
  expect(b.hp).toBe(100);
  expect(b.immune).toBeGreaterThan(0);
});
test("bot closes gap then strikes", () => {
  const { a, b, step } = start(1);
  b.z = -9;
  step(300);
  expect(a.hp).toBeLessThan(100);
  expect(b.z).toBeGreaterThan(-4);
});
test("stun and exhaustion prohibit attacks", () => {
  const { a, i, step } = start();
  phase(a, "stun", 0.4);
  i.attack = "slash";
  step(5);
  expect(a.phase).toBe("stun");
  step(28);
  a.energy = 0;
  i.attack = "slash";
  step(1);
  expect(a.phase).toBe("idle");
});
test("charged attack outdamages basic hit", () => {
  const { i, b, step } = start();
  i.attack = "slash";
  i.charge = true;
  step(54);
  expect(b.hp).toBe(100);
  i.charge = false;
  step(15);
  expect(b.hp).toBeLessThan(65);
});
test("players cannot strike through a pillar", () => {
  const { a, b, i, step } = start();
  a.x = b.x = 7;
  a.z = 8.2;
  b.z = 5.8;
  a.weapon = 8;
  i.attack = "thrust";
  step(50);
  expect(b.hp).toBe(100);
});
test("kick imparts a physical impulse to a keg", () => {
  const { a, i, step } = start();
  a.x = 5;
  a.z = 5.15;
  i.attack = "kick";
  step(30);
  expect(game.s.barrels.find((o) => o.x > 4 && o.z > 0)?.z).toBeLessThan(3);
});
test("duel ends at score limit and stops simulation", () => {
  const { i, b, step } = start();
  game.s.config.limit = 1;
  b.hp = 1;
  i.attack = "slash";
  step(40);
  expect(game.s.winner).toBe(1);
  const t = game.s.tick;
  step(120);
  expect(game.s.tick).toBe(t);
});
test("simultaneous slashes at range can clash before reaching the body", () => {
  const { a, b, i, j, step } = start();
  a.z = 1.15;
  b.z = -1.15;
  i.attack = j.attack = "slash";
  step(36);
  expect(game.events.some((e) => e.kind === "block")).toBe(true);
  expect(a.hp + b.hp).toBe(200);
});
test("spectator cannot take a hit", () => {
  const { b, i, step } = start();
  b.team = 0;
  i.attack = "slash";
  step(40);
  expect(b.hp).toBe(100);
});
test.each([10, 11])(
  "ranged loadout %i spawns a travelling projectile and scores one hit",
  (weapon) => {
    const { a, b, i, step } = start();
    a.weapon = weapon;
    b.z = -8;
    i.attack = "slash";
    step(28);
    expect(game.s.shots).toHaveLength(1);
    expect(b.hp).toBe(100);
    step(34);
    expect(game.s.shots).toHaveLength(0);
    expect(b.hp).toBeLessThan(100);
    expect(game.events.filter((e) => e.kind === "hit")).toHaveLength(1);
  },
);
test("shield facing a ranged attacker absorbs a projectile", () => {
  const { a, b, i, j, step } = start();
  a.weapon = 10;
  b.z = -8;
  i.attack = "slash";
  j.block = true;
  step(65);
  expect(b.hp).toBe(100);
  expect(game.events.some((e) => e.kind === "block")).toBe(true);
});
test("arena pillar stops a projectile", () => {
  const { a, b, i, step } = start();
  a.x = b.x = 7;
  a.z = 10;
  b.z = 4;
  a.weapon = 10;
  i.attack = "slash";
  step(64);
  expect(b.hp).toBe(100);
  expect(game.s.shots.length).toBe(0);
});
