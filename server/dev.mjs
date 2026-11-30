import { createServer } from "vite";
import { api } from "./api.mjs";
const server = await createServer({
  server: {
    host: process.env.HOST || "127.0.0.1",
    port: Number(process.env.PORT || 5173),
  },
  plugins: [
    {
      name: "club-api",
      configureServer(s) {
        s.middlewares.use((req, res, next) =>
          req.url.startsWith("/api/") ? api(req, res) : next(),
        );
      },
    },
  ],
});
await server.listen();
server.printUrls();
