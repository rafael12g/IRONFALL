import { existsSync } from "node:fs";
import { defineConfig } from "vite";
export default defineConfig({
  define: {
    __HAVEN__: JSON.stringify(existsSync("assets/haven/manifest.json")),
  },
  publicDir: "../../assets",
  build: { target: "es2022", chunkSizeWarningLimit: 700 },
});
