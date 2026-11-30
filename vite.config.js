import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// `npm run build` makes the client for the Node server (server/start.mjs).
// `npm run build:demo` makes a static, server-free demo for GitHub Pages: the
// server code runs in the browser on sample prices and saves to localStorage.
export default defineConfig(({ mode }) =>
  mode === "demo"
    ? {
        base: process.env.BASE || "./",
        define: {
          "import.meta.env.VITE_DEMO": "true",
          // The server code reads these; the demo always runs on sample prices.
          "process.env.SAMPLE_PRICES": JSON.stringify("1"),
          "process.env.FINNHUB_API_KEY": "undefined",
          "process.env.COOKIE_SECURE": "undefined",
          "process.env.DATA_DIR": "undefined",
        },
        resolve: {
          alias: {
            "node:sqlite": here("src/demo/sqlite.js"),
            "node:crypto": here("src/demo/crypto.js"),
            "node:fs": here("src/demo/fs.js"),
            "demo-backend": here("src/demo/backend.js"),
          },
        },
        build: { outDir: "dist-demo", chunkSizeWarningLimit: 2500 },
      }
    : { resolve: { alias: { "demo-backend": here("src/demo/none.js") } } },
);
