import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const dest = "assets/haven/";
const headers = { "User-Agent": "IRONFALL-Medieval-Warfare-local-import/0.1" };
async function get(url) {
  const u = new URL(url);
  if (u.protocol !== "https:" || !u.hostname.endsWith(".polyhaven.com"))
    throw Error("Unexpected Poly Haven host");
  const res = await fetch(u, { headers, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw Error("Poly Haven HTTP " + res.status);
  return res;
}
await mkdir(dest, { recursive: true });
const manifest = {};
for (const [id, key] of [
  ["rock_wall_02", "wall"],
  ["aerial_mud_1", "mud"],
  ["kloofendal_48d_partly_cloudy_puresky", "sky"],
]) {
  const files = await (
    await get("https://api.polyhaven.com/files/" + id)
  ).json();
  for (const [type, suffix] of key === "sky"
    ? [["hdri", ".hdr"]]
    : [
        ["Diffuse", ".jpg"],
        ["nor_gl", "-n.jpg"],
        ["arm", "-orm.jpg"],
      ]) {
    const ext = suffix.split(".").pop();
    const f = files[type]?.["2k"]?.[ext] ?? files[type]?.["1k"]?.[ext];
    if (!f?.url || !f.md5) throw Error("Missing metadata " + id + " " + type);
    const name = key + suffix;
    const hash = (b) => createHash("md5").update(b).digest("hex");
    if (
      hash(await readFile(dest + name).catch(() => Buffer.alloc(0))) !== f.md5
    ) {
      const data = Buffer.from(await (await get(f.url)).arrayBuffer());
      if (hash(data) !== f.md5) throw Error("Checksum " + name);
      await writeFile(dest + name, data);
    }
    manifest[name] = f.url;
    console.log("Poly Haven", id, name);
  }
}
await writeFile(dest + "manifest.json", JSON.stringify(manifest, null, 2));
