import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import { connectDatabase } from "../src/config/db.js";
import { validateEnv } from "../src/config/env.js";

async function createFirstAdmin() {
  try {
    validateEnv();
    await connectDatabase();

    const existingAdmin = await User.exists({ role: "admin" });

    if (existingAdmin) {
      throw new Error(
        "An admin account already exists. First-admin creation is disabled."
      );
    }

    const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

    if (!name || name.length < 2 || name.length > 100) {
      throw new Error("Admin name must contain 2 to 100 characters.");
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("A valid admin email address is required.");
    }

    if (
      !password ||
      password.length < 10 ||
      password.length > 128 ||
      !/[A-Za-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      throw new Error(
        "Password must be 10–128 characters and contain a letter and a number."
      );
    }

    const normalizedEmail = email;

    const existingUser = await User.findOne({ normalizedEmail });

    if (existingUser) {
      throw new Error("An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: "admin",
      university: null,
      academicDivision: null
    });

    console.log("First admin account created successfully.");
    console.log(`Admin ID: ${admin._id}`);
    console.log(`Admin email: ${admin.email}`);
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

createFirstAdmin().catch((error) => {
  console.error("Admin creation failed:", error.message);
  process.exitCode = 1;
});