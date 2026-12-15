import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const path = "output/playwright/";
await mkdir(path, { recursive: true });
const executablePath =
  process.env.BROWSER_PATH ||
  [
    "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find(existsSync);
const browser = await chromium.launch({
  executablePath,
  args: ["--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(process.env.URL_GAME || "http://127.0.0.1:5173/");
  await page.locator("#solo").click();
  await page.selectOption("#mode", "1");
  await page.selectOption("#bots", "4");
  await page.locator("#start").click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.keyboard.down("w");
  await page.evaluate(() => window.advanceTime(780));
  await page.keyboard.up("w");
  await page.waitForFunction(
    () => JSON.parse(window.render_game_to_text()).state.tick > 94,
  );
  await page.screenshot({ path: path + "battle.jpg", quality: 96 });
  const result = await page.evaluate(() =>
    JSON.parse(window.render_game_to_text()),
  );
  await writeFile(path + "battle.json", JSON.stringify(result, null, 2));
  assert.equal(result.state.players.length, 8);
  assert.equal(result.state.players.filter((p) => p.team === 1).length, 4);
  assert.equal(result.state.players.filter((p) => p.bot).length, 7);
  assert.deepEqual(errors, []);
  console.log("Battle", result.state.tick, result.quality, result.info);
} finally {
  await browser.close();
}
