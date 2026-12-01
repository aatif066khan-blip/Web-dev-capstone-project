import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import http from "node:http";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const isProduction = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET || "studyroom-preview-secret";
const REFRESH_SECRET = process.env.REFRESH_SECRET || "studyroom-refresh-secret";

const users = new Map();
const rooms = new Map();
const sessions = [];
const refreshTokens = new Set();

const avatarColors = ["#c6f36b", "#c6b5ff", "#ffb36b", "#8bd4ff", "#f4a6bc"];

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function safeUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, currentTopic: user.currentTopic || "" };
}

function createCode() {
  let code = "";
  do {
    code = `${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  } while (rooms.has(code));
  return code;
}

function signTokens(user) {
  const accessToken = jwt.sign({ sub: user.id, role: user.role, type: "access" }, JWT_SECRET, { expiresIn: "2h" });
  const refreshToken = jwt.sign({ sub: user.id, type: "refresh" }, REFRESH_SECRET, { expiresIn: "14d" });
  refreshTokens.add(refreshToken);
  return { accessToken, refreshToken };
}

function authUser(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  try {
    const payload = jwt.verify(auth.slice(7), JWT_SECRET);
    return users.get(payload.sub) || null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = authUser(req);
  if (!user) return res.status(401).json({ message: "A valid access token is required." });
  req.user = user;
  next();
}

function requireHost(req, res, next) {
  if (req.user?.role !== "host") return res.status(403).json({ message: "Only the room host can do that." });
  next();
}

function requireRoomHost(req, res, next) {
  const room = rooms.get(String(req.params.code || "").toUpperCase());
  if (!room || room.hostId !== req.user?.id) return res.status(403).json({ message: "Only the room host can do that." });
  req.user.role = "host";
  req.room = room;
  next();
}

function roomView(room) {
  return {
    ...room,
    members: room.memberIds.map((id) => safeUser(users.get(id))).filter(Boolean),
    onlineCount: room.onlineIds.size,
    onlineIds: [...room.onlineIds]
  };
}

function weeklyLeaderboard(roomCode) {
  const room = rooms.get(roomCode);
  const totals = new Map();
  sessions.filter((session) => session.roomCode === roomCode && Date.now() - session.endedAt < 7 * 24 * 60 * 60 * 1000).forEach((session) => {
    totals.set(session.userId, (totals.get(session.userId) || 0) + session.durationMinutes);
  });
  room?.memberIds.forEach((id) => totals.set(id, totals.get(id) || 0));
  return [...totals.entries()].map(([userId, minutes]) => ({ user: safeUser(users.get(userId)), minutes, hours: Number((minutes / 60).toFixed(1)) })).sort((a, b) => b.minutes - a.minutes);
}

function seed() {
  const seedPeople = [
    { id: "u_alex", name: "Alex Chen", email: "alex@studyroom.app", role: "host", currentTopic: "Linear algebra · eigenvalues" },
    { id: "u_maya", name: "Maya Patel", email: "maya@studyroom.app", role: "member", currentTopic: "Organic chemistry · reaction maps" },
    { id: "u_jon", name: "Jon Bell", email: "jon@studyroom.app", role: "member", currentTopic: "Essay outline · modern cities" },
    { id: "u_ren", name: "Ren Ito", email: "ren@studyroom.app", role: "member", currentTopic: "Python · data cleaning" }
  ];
  seedPeople.forEach((person) => users.set(person.id, { ...person, passwordHash: bcrypt.hashSync("studyroom", 8) }));
  const code = "FOCUS-7K3P";
  rooms.set(code, {
    code,
    name: "Wednesday deep work",
    hostId: "u_alex",
    memberIds: seedPeople.map((person) => person.id),
    onlineIds: new Set(["u_alex", "u_maya", "u_jon"]),
    timerEndAt: Date.now() + 18 * 60 * 1000 + 34 * 1000,
    timerStartedAt: Date.now() - 6 * 60 * 1000,
    timerMinutes: 25,
    chat: [
      { id: "c1", userId: "u_alex", text: "Quiet block starts now. See you on the other side.", createdAt: Date.now() - 6 * 60 * 1000 },
      { id: "c2", userId: "u_maya", text: "I’m untangling stereochemistry today. Wish me luck.", createdAt: Date.now() - 4 * 60 * 1000 },
      { id: "c3", userId: "u_jon", text: "Sending good focus energy from desk three.", createdAt: Date.now() - 2 * 60 * 1000 }
    ]
  });
  sessions.push(
    { id: "s1", userId: "u_maya", roomCode: code, durationMinutes: 42, topic: "Organic chemistry", endedAt: Date.now() - 2 * 60 * 60 * 1000, startedAt: Date.now() - 3 * 60 * 60 * 1000 },
    { id: "s2", userId: "u_alex", roomCode: code, durationMinutes: 75, topic: "Linear algebra", endedAt: Date.now() - 20 * 60 * 60 * 1000, startedAt: Date.now() - 21 * 60 * 60 * 1000 },
    { id: "s3", userId: "u_jon", roomCode: code, durationMinutes: 30, topic: "Essay outline", endedAt: Date.now() - 34 * 60 * 60 * 1000, startedAt: Date.now() - 35 * 60 * 60 * 1000 }
  );
}
seed();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true, credentials: true } });
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "studyroom" }));

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!name || !email || password.length < 6) return res.status(400).json({ message: "Add your name, email, and a 6+ character password." });
  if ([...users.values()].some((user) => user.email === email)) return res.status(409).json({ message: "That email already has a StudyRoom account." });
  const user = { id: uid("u"), name, email, passwordHash: bcrypt.hashSync(password, 10), role: users.size === 0 ? "host" : "member", currentTopic: "" };
  users.set(user.id, user);
  res.status(201).json({ user: safeUser(user), ...signTokens(user) });
});

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const user = [...users.values()].find((candidate) => candidate.email === email);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) return res.status(401).json({ message: "Email or password didn’t match." });
  res.json({ user: safeUser(user), ...signTokens(user) });
});

app.post("/api/auth/refresh", (req, res) => {
  const token = String(req.body?.refreshToken || "");
  if (!refreshTokens.has(token)) return res.status(401).json({ message: "Refresh token expired." });
  try {
    const payload = jwt.verify(token, REFRESH_SECRET);
    const user = users.get(payload.sub);
    if (!user) throw new Error("missing user");
    res.json(signTokens(user));
  } catch {
    res.status(401).json({ message: "Refresh token expired." });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: safeUser(req.user) }));

app.get("/api/rooms/:code", requireAuth, (req, res) => {
  const room = rooms.get(req.params.code.toUpperCase());
  if (!room) return res.status(404).json({ message: "Room not found." });
  res.json({ room: roomView(room), leaderboard: weeklyLeaderboard(room.code) });
});

app.post("/api/rooms/:code/timer", requireAuth, requireRoomHost, requireHost, (req, res) => {
  const room = req.room;
  const minutes = Math.max(1, Math.min(120, Number(req.body?.minutes || 25)));
  room.timerMinutes = minutes;
  room.timerStartedAt = Date.now();
  room.timerEndAt = Date.now() + minutes * 60 * 1000;
  io.to(room.code).emit("room:timer", { timerEndAt: room.timerEndAt, timerStartedAt: room.timerStartedAt, timerMinutes: room.timerMinutes, startedBy: req.user.name });
  res.json({ room: roomView(room) });
});

app.post("/api/rooms", requireAuth, (req, res) => {
  const code = createCode();
  const room = { code, name: String(req.body?.name || "Untitled focus room").trim().slice(0, 48), hostId: req.user.id, memberIds: [req.user.id], onlineIds: new Set(), timerEndAt: null, timerStartedAt: null, timerMinutes: 25, chat: [] };
  req.user.role = "host";
  rooms.set(code, room);
  res.status(201).json({ room: roomView(room), leaderboard: weeklyLeaderboard(code) });
});

app.post("/api/rooms/:code/join", requireAuth, (req, res) => {
  const room = rooms.get(req.params.code.toUpperCase());
  if (!room) return res.status(404).json({ message: "No room with that code. Check the invite and try again." });
  if (!room.memberIds.includes(req.user.id)) room.memberIds.push(req.user.id);
  res.json({ room: roomView(room), leaderboard: weeklyLeaderboard(room.code) });
});

app.get("/api/sessions/me", requireAuth, (req, res) => {
  res.json({ sessions: sessions.filter((session) => session.userId === req.user.id).sort((a, b) => b.endedAt - a.endedAt) });
});

app.post("/api/sessions", requireAuth, (req, res) => {
  const durationMinutes = Math.max(1, Math.round(Number(req.body?.durationMinutes || 25)));
  const session = { id: uid("s"), userId: req.user.id, roomCode: String(req.body?.roomCode || "").toUpperCase(), durationMinutes, topic: String(req.body?.topic || req.user.currentTopic || "Focus block"), startedAt: Date.now() - durationMinutes * 60 * 1000, endedAt: Date.now() };
  sessions.push(session);
  res.status(201).json({ session });
});

io.on("connection", (socket) => {
  socket.on("room:join", ({ code, userId }) => {
    const room = rooms.get(String(code || "").toUpperCase());
    const user = users.get(userId);
    if (!room || !user) return;
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.data.userId = user.id;
    room.onlineIds.add(user.id);
    io.to(room.code).emit("room:presence", roomView(room));
    socket.emit("room:state", { room: roomView(room), leaderboard: weeklyLeaderboard(room.code) });
  });
  socket.on("room:leave", () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    room.onlineIds.delete(socket.data.userId);
    io.to(room.code).emit("room:presence", roomView(room));
  });
  socket.on("room:topic", ({ topic }) => {
    const room = rooms.get(socket.data.roomCode);
    const user = users.get(socket.data.userId);
    if (!room || !user) return;
    user.currentTopic = String(topic || "").trim().slice(0, 80);
    io.to(room.code).emit("room:presence", roomView(room));
  });
  socket.on("room:chat", ({ text }) => {
    const room = rooms.get(socket.data.roomCode);
    const user = users.get(socket.data.userId);
    const clean = String(text || "").trim().slice(0, 180);
    if (!room || !user || !clean) return;
    const message = { id: uid("c"), userId: user.id, text: clean, createdAt: Date.now() };
    room.chat.push(message);
    room.chat = room.chat.slice(-40);
    io.to(room.code).emit("room:chat", message);
  });
  socket.on("room:timer:start", ({ minutes = 25 }) => {
    const room = rooms.get(socket.data.roomCode);
    const user = users.get(socket.data.userId);
    if (!room || !user || room.hostId !== user.id) return;
    room.timerMinutes = Math.max(1, Math.min(120, Number(minutes) || 25));
    room.timerStartedAt = Date.now();
    room.timerEndAt = Date.now() + room.timerMinutes * 60 * 1000;
    io.to(room.code).emit("room:timer", { timerEndAt: room.timerEndAt, timerStartedAt: room.timerStartedAt, timerMinutes: room.timerMinutes, startedBy: user.name });
  });
  socket.on("room:timer:stop", () => {
    const room = rooms.get(socket.data.roomCode);
    const user = users.get(socket.data.userId);
    if (!room || !user || room.hostId !== user.id) return;
    room.timerEndAt = null;
    room.timerStartedAt = null;
    io.to(room.code).emit("room:timer", { timerEndAt: null, timerStartedAt: null, timerMinutes: room.timerMinutes, startedBy: user.name });
  });
  socket.on("disconnect", () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    room.onlineIds.delete(socket.data.userId);
    io.to(room.code).emit("room:presence", roomView(room));
  });
});

if (!isProduction) {
  const vite = await createViteServer({ root: rootDir, server: { middlewareMode: true }, appType: "spa" });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(rootDir, "dist")));
  app.get("*", (_req, res) => res.sendFile(path.join(rootDir, "dist", "index.html")));
}

server.listen(PORT, "0.0.0.0", () => console.log(`StudyRoom listening on ${PORT}`));
