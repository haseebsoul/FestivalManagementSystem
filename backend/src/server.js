import { env, validateEnv } from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase
} from "./config/db.js";
import { createApp } from "./app.js";

async function startServer() {
  // Validate environment variables before starting.
  validateEnv();

  // Database must connect before the application starts.
  await connectDatabase();

  const app = createApp();

  const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log("----------------------------------------");
    console.log("University Technology Festival API");
    console.log(`Server running on port ${env.PORT}`);
    console.log(`Environment: ${env.NODE_ENV}`);
    console.log(`API health: http://localhost:${env.PORT}/api/health`);
    console.log("----------------------------------------");
  });

  let shuttingDown = false;

  // Gracefully stop accepting requests and close MongoDB.
  async function shutdown(signal) {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    console.log(`\n${signal} received. Shutting down server...`);

    server.close(async (error) => {
      if (error) {
        console.error("HTTP server shutdown error:", error.message);
      }

      try {
        await disconnectDatabase();
      } catch (databaseError) {
        console.error(
          "Database shutdown error:",
          databaseError.message
        );
        process.exitCode = 1;
      }

      if (error) {
        process.exitCode = 1;
      }

      console.log("Server shutdown complete.");
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  server.on("error", async (error) => {
    console.error("HTTP Server Error:", error.message);

    try {
      await disconnectDatabase();
    } finally {
      process.exitCode = 1;
    }
  });
}

startServer().catch(async (error) => {
  console.error("\nSERVER STARTUP FAILED:");
  console.error(error.message);

  try {
    await disconnectDatabase();
  } catch {
    // Preserve the original startup error.
  }

  process.exitCode = 1;
});