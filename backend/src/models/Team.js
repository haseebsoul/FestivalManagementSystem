import mongoose from "mongoose";

const { Schema } = mongoose;

const memberSnapshotSchema = new Schema({
  participantId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  division: { type: String, enum: ["A", "B", "C"], required: true }
}, { _id: false });

const teamSchema = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  eventCode: { type: String, required: true, uppercase: true, trim: true, immutable: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  normalizedName: { type: String, required: true, trim: true, lowercase: true },
  captainId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  memberIds: {
    type: [{ type: Schema.Types.ObjectId, ref: "User" }],
    required: true,
    validate: {
      validator(value) {
        return Array.isArray(value) && value.length >= 1 && value.length <= 4
          && new Set(value.map(String)).size === value.length;
      },
      message: "A team must contain one to four distinct accepted members while assembling."
    }
  },
  memberSnapshots: {
    type: [memberSnapshotSchema],
    required: true,
    validate: { validator: (value) => Array.isArray(value) && value.length >= 1 && value.length <= 4 }
  },
  locked: { type: Boolean, default: false, required: true },
  lockedByEntryId: { type: Schema.Types.ObjectId, ref: "Entry", default: null },
  lockedAt: { type: Date, default: null },
  unlockedAt: { type: Date, default: null }
}, { timestamps: true });

teamSchema.pre("validate", function () {
  if (this.name) this.normalizedName = this.name.trim().toLowerCase();
  if (this.captainId && !this.memberIds?.some((id) => String(id) === String(this.captainId))) {
    this.invalidate("captainId", "The captain must be an accepted team member.");
  }
});

teamSchema.index({ eventId: 1, memberIds: 1 }, { unique: true, name: "unique_team_member_per_competition" });
teamSchema.index({ eventId: 1, captainId: 1 }, { unique: true, name: "unique_team_captain_per_competition" });
teamSchema.index({ eventId: 1, normalizedName: 1 }, { unique: true, name: "unique_team_name_per_competition" });
teamSchema.index({ eventId: 1, locked: 1, updatedAt: -1 }, { name: "competition_team_lock_lookup" });

export default mongoose.models.Team || mongoose.model("Team", teamSchema);
