import { fork } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
const port = process.env.TEST_PORT || "5199";
const web = fork("apps/server/index.ts", [], {
  env: { ...process.env, PORT: port, HOST: "127.0.0.1" },
  windowsHide: true,
});
const url = "http://127.0.0.1:" + port;
try {
  await new Promise((ok, fail) => {
    const timer = setTimeout(
      () => fail(Error("Server startup timeout")),
      15000,
    );
    web.once("message", () => {
      clearTimeout(timer);
      ok();
    });
    web.once("exit", () => {
      clearTimeout(timer);
      fail(Error("Server exited"));
    });
  });
  if (!(await fetch(url + "/health")).ok) throw Error("Health check");
  const tests = fork("tests/browser.mjs", [], {
    env: { ...process.env, URL_GAME: url },
    windowsHide: true,
  });
  const [code] = await once(tests, "exit");
  process.exitCode = code ?? 1;
} finally {
  if (web.connected) {
    web.send("close");
    const [result] = await Promise.race([
      once(web, "exit"),
      delay(6000, [1], { ref: false }),
    ]);
    if (result) {
      web.kill();
      process.exitCode = 1;
    }
  }
}
