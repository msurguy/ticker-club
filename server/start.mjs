import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { api } from "./api.mjs";
const root = resolve("dist"),
  port = Number(process.env.PORT || 5173),
  host = process.env.HOST || "127.0.0.1";
createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) return api(req, res);
  try {
    const path = resolve(
      root,
      "." + decodeURIComponent(new URL(req.url, "http://local").pathname),
    );
    if (path !== root && !path.startsWith(root + sep)) throw Error();
    const file = extname(path) ? path : root + "/index.html";
    const data = await readFile(file);
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
        ".png": "image/png",
        ".webmanifest": "application/manifest+json",
        ".woff": "font/woff",
      }[extname(file)] || "application/octet-stream",
    );
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, host, () =>
  console.log("Ticker Club at http://" + host + ":" + port),
);
