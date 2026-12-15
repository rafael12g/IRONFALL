import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = "apps/client/dist";
const base = process.env.URL_GAME || "http://127.0.0.1:5173";
let count = 0;
async function check(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) {
      await check(file);
    } else if (entry.isFile()) {
      const path = relative(root, file).split(sep).join("/");
      const res = await fetch(base + "/" + path);
      assert.equal(res.status, 200, path);
      assert.deepEqual(Buffer.from(await res.arrayBuffer()), await readFile(file), path);
      count++;
    }
  }
}
await check(root);
assert(count > 20);
assert.equal((await fetch(base + "/missing-file.jpg")).status, 404);
console.log(count, "production files match the local build");
