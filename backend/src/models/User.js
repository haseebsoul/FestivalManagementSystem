import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required."],
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    email: {
      type: String,
      required: [true, "Email is required."],
      trim: true,
      lowercase: true,
      maxlength: 254
    },

    normalizedEmail: {
      type: String,
      required: true,
      unique: true,
      select: false
    },

    passwordHash: {
      type: String,
      required: [true, "Password hash is required."],
      select: false
    },

    role: {
      type: String,
      required: true,
      enum: ["participant", "organizer", "admin", "judge"],
      default: "participant"
    },

    university: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null
    },

    academicDivision: {
      type: String,
      enum: ["A", "B", "C", null],
      default: null
    },

    // Incremented whenever this organizer's event schedule changes.
    // Used to serialize concurrent workshop schedule operations.
    scheduleRevision: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true,
    versionKey: "__v"
  }
);

// Normalize email before validation and persistence.
userSchema.pre("validate", function () {
  if (this.email) {
    const normalized = this.email.trim().toLowerCase();

    this.email = normalized;
    this.normalizedEmail = normalized;
  }

  if (this.role === "participant") {
    if (!this.university || !this.university.trim()) {
      this.invalidate(
        "university",
        "University is required for participants."
      );
    }

    if (!this.academicDivision) {
      this.invalidate(
        "academicDivision",
        "Academic division is required for participants."
      );
    }
  } else {
    this.academicDivision = null;
  }
});

// Unique index ensures case-insensitive email uniqueness because
// normalizedEmail is always stored in lowercase.
userSchema.index(
  { normalizedEmail: 1 },
  { unique: true, name: "unique_normalized_email" }
);

userSchema.index(
  { role: 1, name: 1 },
  { name: "users_role_name" }
);

userSchema.index(
  { name: 1, email: 1 },
  { name: "users_search" }
);

const User = mongoose.model("User", userSchema);

export default User;