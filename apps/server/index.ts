import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { attach } from "./rooms.ts";
import { ready } from "../../packages/shared/simulation.ts";
await ready;
const dev = process.argv.includes("--dev"),
  port = Number(process.env.PORT || 5173),
  host = process.env.HOST || "127.0.0.1";
const root = resolve("apps/client/dist");
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".hdr": "application/octet-stream",
};
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.url === "/health") {
    res.setHeader("Content-Type", "application/json");
    return res.end('{"ok":true}');
  }
  if (vite) return vite.middlewares(req, res);
  try {
    const path = new URL(req.url!, "http://localhost").pathname;
    const file = resolve(
      root,
      "." + (path === "/" ? "/index.html" : decodeURIComponent(path)),
    );
    if (!file.startsWith(root + sep) || !mime[extname(file)]) throw Error();
    const data = await readFile(file);
    res.setHeader("Content-Type", mime[extname(file)]);
    if (path.startsWith("/assets/"))
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
const vite = dev
  ? await (
      await import("vite")
    ).createServer({
      configLoader: "native",
      root: "apps/client",
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, hmr: false },
    })
  : null;
const stop = attach(server);
server.listen(port, host, () => {
  console.log("IRONFALL http://" + host + ":" + port);
  process.send?.("ready");
});
let stopping = false;
function close() {
  if (stopping) return;
  stopping = true;
  stop();
  void vite?.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 4500).unref();
}
if (process.send)
  process.on("message", (m) => {
    if (m === "close") close();
  });
process.on("SIGINT", close);
process.on("SIGTERM", close);
