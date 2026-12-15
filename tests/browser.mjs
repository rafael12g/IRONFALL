import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const base = process.env.URL_GAME || "http://127.0.0.1:5173";
const out = "output/playwright/";
await mkdir(out, { recursive: true });
const exe =
  process.env.BROWSER_PATH ||
  [
    "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find(existsSync);
const browser = await chromium.launch({
  executablePath: exe,
  args: ["--use-angle=swiftshader"],
});
const errors = [],
  checks = [];
const log = (msg) => {
  checks.push(msg);
  console.log(msg);
};
const inspect = (p) =>
  p.evaluate(() => JSON.parse(window.render_game_to_text()));
const myself = (s) => s.state.players.find((v) => v.id === s.id);
const other = (s) => s.state.players.find((v) => v.id !== s.id);
async function until(p, condition, label, timeout = 30000) {
  const deadline = Date.now() + timeout;
  let s;
  while (Date.now() < deadline) {
    s = await inspect(p);
    if (condition(s)) return s;
    await delay(65);
  }
  console.error(label, JSON.stringify(s).slice(0, 2000));
  throw Error("Timeout " + label);
}
async function page(room = "") {
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
  });
  const p = await context.newPage();
  p.setDefaultTimeout(45000);
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  p.on("requestfailed", (r) => errors.push(r.url()));
  await p.addInitScript(() => {
    localStorage.setItem("ironfall.options", JSON.stringify({ quality: 0 }));
    const Socket = window.WebSocket;
    window.WebSocket = class extends Socket {
      constructor(...args) {
        super(...args);
        if (this.url.endsWith("/play")) window.testTransport = this;
      }
    };
  });
  await p.goto(base + room);
  await p.waitForFunction(
    () =>
      window.render_game_to_text &&
      JSON.parse(window.render_game_to_text()).ready,
  );
  return p;
}
async function shot(p, n) {
  await p.screenshot({ path: out + n + ".jpg", quality: 92, timeout: 60000 });
  await writeFile(out + n + ".json", JSON.stringify(await inspect(p), null, 2));
}
const click = (p, id) => p.locator("#" + id).click();
const advance = (p, ms) => p.evaluate((t) => window.advanceTime(t), ms);
async function quit(p) {
  if ((await inspect(p)).page === "play") await p.keyboard.press("Escape");
  await click(p, "quit");
}
try {
  const a = await page();
  log("Page ready");
  if (!process.env.MULTI_ONLY) {
    await a.setViewportSize({ width: 1366, height: 768 });
    await click(a, "settings");
    await a.selectOption("#quality", "1");
    assert.equal((await inspect(a)).quality, 1);
    await click(a, "back");
    await shot(a, "menu");
    await click(a, "solo");
    await a.selectOption("#level", "0");
    await click(a, "start");
    const start = await until(
      a,
      (s) => s.page === "play" && s.locked,
      "pointer lock",
    );
    assert.equal(other(start).bot, true);
    await a.context().setOffline(true);
    await a.keyboard.down("w");
    await advance(a, 300);
    await a.keyboard.up("w");
    const moved = await inspect(a);
    assert(myself(moved).z < myself(start).z - 0.3);
    assert(other(moved).z > other(start).z);
    await a.mouse.move(315, 395);
    await a.mouse.move(333, 397);
    const turn = await inspect(a);
    assert(Math.abs(turn.yaw) > 0.001);
    await a.mouse.move(333 - turn.yaw / 0.00235, 397 + turn.pitch / 0.0021);
    await a.keyboard.press("v");
    assert.equal((await inspect(a)).first, true);
    await a.mouse.down({ button: "right" });
    await advance(a, 110);
    await until(a, (s) => myself(s).phase === "block", "guard");
    await shot(a, "first-person");
    await a.mouse.up({ button: "right" });
    await a.keyboard.press("v");
    await shot(a, "arena");
    log(
      "Solo, quality, pointer lock, keyboard, mouse, view toggle, bot movement and guard",
    );
    await a.mouse.down();
    await advance(a, 200);
    await until(a, (s) => myself(s).phase === "wind", "charged swing");
    await a.mouse.up();
    await advance(a, 700);
    await advance(a, 2500);
    await until(a, (s) => myself(s).hp < 100, "bot damage");
    for (let j = 0; j < 20 && myself(await inspect(a)).deaths === 0; j++)
      await advance(a, 1000);
    const dead = await inspect(a);
    assert(myself(dead).deaths > 0);
    assert.equal(myself(dead).hp, 0);
    await advance(a, 3200);
    assert(myself(await inspect(a)).hp > 0);
    log("Offline attack, bot damage, death and respawn");
    await a.context().setOffline(false);
    await quit(a);
    await click(a, "settings");
    await a.selectOption("#quality", "0");
    await click(a, "back");
  }
  await a.setViewportSize({ width: 800, height: 450 });
  if (!process.env.MULTI_ONLY) {
    await click(a, "armory");
    await a.selectOption("#job", "5");
    assert.equal(await a.inputValue("#weapon"), "10");
    await click(a, "back");
    await click(a, "solo");
    await a.selectOption("#mode", "3");
    await a.selectOption("#bots", "0");
    await click(a, "start");
    await until(a, (s) => s.locked && s.state?.players.length === 1, "sandbox");
    await a.mouse.down();
    await advance(a, 500);
    await a.mouse.up();
    await advance(a, 90);
    const flying = await inspect(a);
    assert.equal(myself(flying).weapon, 10);
    assert.equal(flying.state.shots.length, 1);
    await shot(a, "archer");
    await advance(a, 2000);
    assert.equal((await inspect(a)).state.shots.length, 0);
    await a.mouse.wheel(0, 100);
    await advance(a, 500);
    await until(a, (s) => myself(s).weapon === 3, "weapon switch");
    await quit(a);
    await click(a, "armory");
    await a.selectOption("#job", "0");
    await click(a, "back");
    await click(a, "solo");
    await a.selectOption("#mode", "0");
    await a.selectOption("#limit", "0");
    await click(a, "start");
    await advance(a, 31000);
    await until(
      a,
      (s) => s.page === "end" && s.state.winner === 2,
      "solo defeat",
    );
    await click(a, "again");
    await until(
      a,
      (s) => s.page === "play" && !s.state.winner && s.state.score[1] === 0,
      "replay",
    );
    await quit(a);
    log("Archer loadout, projectile flight, wheel, defeat and replay");
  }
  await click(a, "multi");
  await a.fill("#name", "Aldric");
  await click(a, "start");
  const first = await until(
    a,
    (s) => s.connected && s.code && s.state && s.page === "play",
    "room",
  );
  const b = await page("?room=" + first.code);
  await b.fill("#name", "Briac");
  await click(b, "join");
  const both = await until(
    a,
    (s) => s.state?.players.length === 2,
    "second player",
  );
  const second = await until(
    b,
    (s) => s.connected && s.state?.tick > 0,
    "connected",
  );
  assert.notEqual(first.id, second.id);
  assert.equal(second.code, first.code);
  assert.equal(other(both).id, second.id);
  assert.equal(other(second).name, "Aldric");
  assert.notEqual(myself(both).team, myself(second).team);
  log("Two independent contexts joined by invitation");
  await a.keyboard.down("w");
  await until(b, (s) => other(s).z < -1.72, "move propagated", 45000);
  await a.keyboard.up("w");
  await delay(900);
  const sa = await inspect(a),
    sb = await inspect(b);
  assert(Math.abs(myself(sa).z - other(sb).z) < 0.28);
  log("Synced positions");
  for (let j = 0; j < 4 && myself(await inspect(b)).hp === 100; j++) {
    await a.mouse.down();
    await a.mouse.up();
    await delay(930);
  }
  const hit = await until(b, (s) => myself(s).hp < 100, "PvP damage", 6000);
  await until(a, (s) => other(s).hp === myself(hit).hp, "consistent damage");
  await shot(a, "duel");
  log("PvP damage on both clients");
  await b.evaluate(() => window.testTransport.close());
  await until(b, (s) => !s.connected, "disconnect", 10000);

  const re = await until(
    b,
    (s) => s.connected && s.id === second.id && s.state?.tick > hit.state.tick,
    "reconnect",
  );
  assert.equal(myself(re).hp, myself(hit).hp);
  await until(a, (s) => other(s).online, "presence");
  log("Disconnect and resume with same player and health");
  await quit(b);
  await quit(a);
  await click(a, "multi");
  await a.selectOption("#mode", "2");
  await a.selectOption("#bots", "1");
  await a.selectOption("#level", "0");
  await click(a, "start");
  const coop = await until(
    a,
    (s) => s.connected && s.state?.config.mode === "survival",
    "coop room",
  );
  await click(b, "multi");
  await b.fill("#room", coop.code);
  await click(b, "join");
  const co = await until(
    b,
    (s) => s.connected && s.state?.players.length === 3,
    "coop join",
  );
  assert(co.state.players.filter((p) => !p.bot).every((p) => p.team === 1));
  assert(co.state.players.find((p) => p.bot).team === 2);
  assert(co.state.waiting);
  await a.keyboard.press("Enter");
  await until(
    a,
    (s) => s.state.players.some((p) => !p.bot && p.hp < 100),
    "coop bot damage",
  );
  await shot(b, "coop");
  log("Two allied humans against a damaging survival bot");
  assert.deepEqual(errors, []);
  log("No console, resource or script errors");
} finally {
  await writeFile(
    out + "report.json",
    JSON.stringify({ checks, errors }, null, 2),
  );
  await browser.close();
}
