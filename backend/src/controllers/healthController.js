import mongoose from "mongoose";

// Verify that the API and database connection are available.
export function getHealth(req, res) {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? "Festival API is healthy."
      : "Database connection is unavailable.",
    data: {
      service: "festival-api",
      database: databaseConnected
        ? "connected"
        : "disconnected"
    }
  });
}