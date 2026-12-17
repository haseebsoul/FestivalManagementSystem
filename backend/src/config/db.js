import mongoose from "mongoose";
import { env } from "./env.js";

// Establish the application's MongoDB Atlas connection.
export async function connectDatabase() {
  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10
    });

    console.log("MongoDB Connected Successfully");

    return mongoose.connection;
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    throw error;
  }
}

// Close the database connection during server shutdown.
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log("MongoDB Disconnected Successfully");
  }
}