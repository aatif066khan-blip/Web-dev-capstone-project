import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["host", "member"], default: "member" },
  currentTopic: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});

const roomSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  name: { type: String, required: true },
  hostId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  memberIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  timerEndAt: { type: Date, default: null },
  timerMinutes: { type: Number, default: 25 },
  createdAt: { type: Date, default: Date.now }
});

const studySessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
  startedAt: { type: Date, required: true },
  endedAt: { type: Date, required: true },
  durationMinutes: { type: Number, required: true },
  topic: { type: String, default: "" }
});

export const User = mongoose.models.User || mongoose.model("User", userSchema);
export const Room = mongoose.models.Room || mongoose.model("Room", roomSchema);
export const StudySession = mongoose.models.StudySession || mongoose.model("StudySession", studySessionSchema);
