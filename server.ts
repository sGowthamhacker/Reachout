import http from "http";
import path from "path";
import express from "express";
import { createServer as createViteServer } from "vite";
import app from "./api/index.js";

const PORT = Number(process.env.PORT) || 3000;

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection in server:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception in server:", err);
});

async function startServer() {
  const server = http.createServer(app);
  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;

  if (process.env.NODE_ENV !== "production") {
    viteServer = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server },
      },
      appType: "spa",
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.on("error", (err: NodeJS.ErrnoException) => {
    console.error("HTTP server error:", err);
    if (err.code === "EADDRINUSE") {
      process.exit(1);
    }
  });

  const shutdown = async () => {
    try {
      if (viteServer) {
        await viteServer.close();
      }
      server.close(() => process.exit(0));
    } catch {
      process.exit(0);
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
