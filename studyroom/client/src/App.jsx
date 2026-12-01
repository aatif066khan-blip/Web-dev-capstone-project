import React, { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";

const API = "/api";
const DEMO_USER = { id: "u_alex", name: "Alex Chen", email: "alex@studyroom.app", role: "host", currentTopic: "Linear algebra · eigenvalues" };
const DEMO_ROOM = {
  code: "FOCUS-7K3P",
  name: "Wednesday deep work",
  hostId: "u_alex",
  onlineIds: ["u_alex", "u_maya", "u_jon"],
  timerEndAt: Date.now() + 18 * 60 * 1000 + 34 * 1000,
  timerStartedAt: Date.now() - 6 * 60 * 1000,
  timerMinutes: 25,
  members: [
    DEMO_USER,
    { id: "u_maya", name: "Maya Patel", role: "member", currentTopic: "Organic chemistry · reaction maps" },
    { id: "u_jon", name: "Jon Bell", role: "member", currentTopic: "Essay outline · modern cities" },
    { id: "u_ren", name: "Ren Ito", role: "member", currentTopic: "Python · data cleaning" }
  ],
  chat: [
    { id: "c1", userId: "u_alex", text: "Quiet block starts now. See you on the other side.", createdAt: Date.now() - 6 * 60 * 1000 },
    { id: "c2", userId: "u_maya", text: "I’m untangling stereochemistry today. Wish me luck.", createdAt: Date.now() - 4 * 60 * 1000 },
    { id: "c3", userId: "u_jon", text: "Sending good focus energy from desk three.", createdAt: Date.now() - 2 * 60 * 1000 }
  ]
};
const DEMO_LEADERBOARD = [
  { user: { id: "u_alex", name: "Alex Chen" }, hours: 6.8, minutes: 408 },
  { user: { id: "u_maya", name: "Maya Patel" }, hours: 5.2, minutes: 312 },
  { user: { id: "u_jon", name: "Jon Bell" }, hours: 3.7, minutes: 222 },
  { user: { id: "u_ren", name: "Ren Ito" }, hours: 2.9, minutes: 174 }
];
const DEMO_HISTORY = [
  { id: "s1", roomCode: "FOCUS-7K3P", durationMinutes: 42, topic: "Organic chemistry", endedAt: Date.now() - 2 * 60 * 60 * 1000 },
  { id: "s2", roomCode: "FOCUS-7K3P", durationMinutes: 75, topic: "Linear algebra", endedAt: Date.now() - 20 * 60 * 60 * 1000 },
  { id: "s3", roomCode: "FOCUS-7K3P", durationMinutes: 30, topic: "Essay outline", endedAt: Date.now() - 34 * 60 * 60 * 1000 }
];

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, { headers: { "Content-Type": "application/json", ...(options.headers || {}) }, ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || "Something went wrong.");
  return body;
}

function initials(name = "StudyRoom") {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date(timestamp));
}

function formatRelative(timestamp) {
  const minutes = Math.max(1, Math.round((Date.now() - timestamp) / 60000));
  return minutes < 60 ? `${minutes}m ago` : `${Math.round(minutes / 60)}h ago`;
}

function Avatar({ person, size = "md", online = false }) {
  return <span className={`avatar avatar-${size} avatar-${person?.id || "default"}`}><span>{initials(person?.name)}</span>{online && <i className="avatar-pulse" />}</span>;
}

function Logo() {
  return <div className="brand-lockup"><span className="brand-mark"><i /><i /></span><span>StudyRoom</span></div>;
}

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [fields, setFields] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = await request(`/auth/${mode}`, { method: "POST", body: JSON.stringify(fields) });
      onAuth(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const explore = () => onAuth({ user: DEMO_USER, demo: true });

  return <main className="auth-page">
    <section className="auth-story">
      <div className="story-top"><Logo /><span className="story-kicker">A shared place to focus</span></div>
      <div className="story-copy">
        <p className="eyebrow">The quiet digital study floor</p>
        <h1>Make focus feel a little less <em>solo.</em></h1>
        <p className="story-lede">Join a small room, see who is showing up, and settle into one shared block of time. No feeds. No noise. Just a room that keeps the promise.</p>
      </div>
      <div className="story-note"><span className="live-dot" /> <span>12,480 focus blocks held this week</span><span className="note-rule" /><span>Built for the in-between hours</span></div>
    </section>
    <section className="auth-panel">
      <div className="auth-card">
        <div className="auth-card-heading"><p className="eyebrow">{mode === "login" ? "Good to see you" : "Set up your desk"}</p><h2>{mode === "login" ? "Return to the room." : "Make your room."}</h2><p>{mode === "login" ? "Pick up where you left off, quietly." : "Your first room is a few details away."}</p></div>
        <form onSubmit={submit} className="auth-form">
          {mode === "register" && <label>Name<input value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} placeholder="Your name" required /></label>}
          <label>Email<input type="email" value={fields.email} onChange={(e) => setFields({ ...fields, email: e.target.value })} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" minLength="6" value={fields.password} onChange={(e) => setFields({ ...fields, password: e.target.value })} placeholder="At least 6 characters" required /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="button button-primary button-wide" disabled={busy}>{busy ? "Opening your desk…" : mode === "login" ? "Enter the room" : "Create my account"}<span>→</span></button>
        </form>
        <div className="auth-divider"><span>or</span></div>
        <button className="button button-secondary button-wide" onClick={explore}>Explore the demo room <span>↗</span></button>
        <p className="auth-switch">{mode === "login" ? "New to StudyRoom?" : "Already have a desk?"} <button onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "Create an account" : "Log in"}</button></p>
      </div>
      <p className="auth-footnote">By continuing, you’re choosing a calmer way to get things done.</p>
    </section>
  </main>;
}

function RoomRail({ activePage, setActivePage, room, auth, onRoomAction, onLogout }) {
  const online = room.onlineIds || [];
  return <aside className="room-rail">
    <div className="rail-brand"><Logo /></div>
    <button className="room-switcher" onClick={() => onRoomAction("open")}><span className="room-color" /><span className="room-switcher-copy"><strong>{room.name}</strong><small>{room.code}</small></span><span className="chevron">⌄</span></button>
    <nav className="primary-nav">
      <button className={activePage === "today" ? "active" : ""} onClick={() => setActivePage("today")}><span className="nav-icon">◒</span>Today</button>
      <button className={activePage === "history" ? "active" : ""} onClick={() => setActivePage("history")}><span className="nav-icon">▤</span>My history</button>
      <button className={activePage === "leaderboard" ? "active" : ""} onClick={() => setActivePage("leaderboard")}><span className="nav-icon">↗</span>Leaderboard</button>
    </nav>
    <div className="rail-section"><div className="rail-section-label"><span>In the room</span><span className="member-count">{online.length}</span></div><div className="rail-members">{room.members.map((person) => <div className="rail-member" key={person.id}><Avatar person={person} size="sm" online={online.includes(person.id)} /><span>{person.id === auth.user.id ? "You" : person.name.split(" ")[0]}</span>{person.id === room.hostId && <span className="host-tag">H</span>}</div>)}</div></div>
    <div className="rail-bottom"><div className="mini-profile"><Avatar person={auth.user} size="sm" online /><div><strong>{auth.user.name}</strong><small>{auth.user.role === "host" ? "Room host" : "Member"}</small></div><button onClick={onLogout} aria-label="Log out">↪</button></div><span className="privacy-note"><span className="lock-icon">◇</span> Visible to room members only</span></div>
  </aside>;
}

function TimerCard({ room, auth, remaining, onStart, onStop }) {
  const total = (room.timerMinutes || 25) * 60;
  const progress = room.timerEndAt ? Math.max(0, Math.min(1, remaining / total)) : 0;
  const isRunning = remaining > 0 && room.timerEndAt;
  const isHost = room.hostId === auth.user.id || auth.user.role === "host";
  return <section className="timer-card">
    <div className="timer-topline"><div><p className="eyebrow">Shared focus block</p><h2>{isRunning ? "Stay with it." : "Ready when you are."}</h2></div><span className={`sync-status ${isRunning ? "is-live" : ""}`}><i />{isRunning ? "Server synced" : "Room is resting"}</span></div>
    <div className="timer-content"><div className="timer-ring" style={{ "--progress": `${progress * 360}deg` }}><div className="timer-ring-inner"><span className="timer-time">{isRunning ? formatTime(remaining) : `${String(room.timerMinutes || 25).padStart(2, "0")}:00`}</span><span className="timer-caption">{isRunning ? "remaining" : "minutes"}</span></div></div><div className="timer-copy"><span className="timer-phase">{isRunning ? "DEEP WORK" : "NEXT UP"}</span><p>{isRunning ? `Started by ${room.hostName || "the host"}. Your room is in sync.` : "A 25-minute block is waiting on the other side of one button."}</p><div className="timer-actions">{isHost ? <>{isRunning ? <button className="button button-quiet" onClick={onStop}>End block</button> : <button className="button button-primary" onClick={onStart}>Start focus block <span>→</span></button>}<span className="host-note">You’re the host <span>·</span> everyone sees this timer</span></> : <span className="host-note">The host controls the room timer <span>·</span> settle in</span>}</div></div></div>
  </section>;
}

function TopicCard({ currentUser, onSave }) {
  const [topic, setTopic] = useState(currentUser.currentTopic || "");
  const [saved, setSaved] = useState(false);
  useEffect(() => setTopic(currentUser.currentTopic || ""), [currentUser.currentTopic]);
  const save = () => { onSave(topic); setSaved(true); setTimeout(() => setSaved(false), 1500); };
  return <section className="desk-card topic-card"><div className="card-heading"><div><p className="eyebrow">Your desk card</p><h3>What are you studying?</h3></div><span className="card-mark">01</span></div><p className="card-description">A small sign for the people sharing your room.</p><div className="topic-input-row"><input value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="e.g. Chapter 4 · thermodynamics" /><button className={`save-button ${saved ? "saved" : ""}`} onClick={save}>{saved ? "Saved" : "Save"}</button></div></section>;
}

function PresenceCard({ room, auth }) {
  return <section className="desk-card presence-card"><div className="card-heading"><div><p className="eyebrow">Room pulse</p><h3>{room.onlineIds.length} desks occupied</h3></div><span className="live-label"><i /> LIVE</span></div><div className="presence-list">{room.members.map((person) => { const isOnline = room.onlineIds.includes(person.id); return <div className={`presence-row ${isOnline ? "online" : ""}`} key={person.id}><Avatar person={person} online={isOnline} /><div className="presence-copy"><strong>{person.id === auth.user.id ? `${person.name} (you)` : person.name}</strong><span>{person.currentTopic || "Choosing a topic"}</span></div>{person.id === room.hostId ? <span className="presence-role">host</span> : <span className={`presence-state ${isOnline ? "" : "offline"}`}>{isOnline ? "here" : "away"}</span>}</div>; })}</div></section>;
}

function ChatCard({ room, auth, onSend, messages }) {
  const [text, setText] = useState("");
  const send = () => { if (!text.trim()) return; onSend(text.trim()); setText(""); };
  return <section className="desk-card chat-card"><div className="card-heading"><div><p className="eyebrow">Room notes</p><h3>Say hello, stay brief.</h3></div><span className="card-mark">03</span></div><div className="chat-messages">{messages.slice(-4).map((message) => { const person = room.members.find((member) => member.id === message.userId) || auth.user; return <div className="chat-line" key={message.id}><Avatar person={person} size="sm" /><div><p><strong>{person.id === auth.user.id ? "You" : person.name.split(" ")[0]}</strong><span>{formatRelative(message.createdAt)}</span></p><div>{message.text}</div></div></div>; })}</div><div className="chat-input-row"><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Leave a short note…" /><button onClick={send} aria-label="Send message">↑</button></div></section>;
}

function Leaderboard({ leaderboard, auth }) {
  return <div className="page-content leaderboard-page"><div className="page-heading"><div><p className="eyebrow">The room, measured gently</p><h1>Weekly focus hours</h1><p>Small consistency beats a heroic all-nighter. Here’s this room’s last seven days.</p></div><span className="date-pill">Dec 01 — Dec 07</span></div><section className="leaderboard-card"><div className="leaderboard-head"><span>Rank</span><span>Student</span><span>Focus hours</span></div>{leaderboard.map((entry, index) => <div className={`leaderboard-row ${entry.user.id === auth.user.id ? "is-you" : ""}`} key={entry.user.id}><span className="rank">{String(index + 1).padStart(2, "0")}</span><div className="leader-person"><Avatar person={entry.user} /><span><strong>{entry.user.id === auth.user.id ? `${entry.user.name} (you)` : entry.user.name}</strong><small>{index === 0 ? "Setting the pace" : index === 1 ? "On a steady run" : "Building momentum"}</small></span></div><div className="leader-hours"><strong>{entry.hours.toFixed(1)}<small>h</small></strong><div className="leader-bar"><i style={{ width: `${Math.max(16, (entry.minutes / leaderboard[0].minutes) * 100)}%` }} /></div></div></div>)}<div className="leaderboard-foot"><span>Updated after each completed focus block</span><span>Room total · {leaderboard.reduce((sum, item) => sum + item.hours, 0).toFixed(1)}h</span></div></section></div>;
}

function History({ history }) {
  const total = history.reduce((sum, session) => sum + session.durationMinutes, 0);
  return <div className="page-content history-page"><div className="page-heading"><div><p className="eyebrow">Your quiet receipts</p><h1>Focus history</h1><p>A record of the time you chose to keep.</p></div><div className="history-total"><strong>{(total / 60).toFixed(1)}h</strong><span>logged this week</span></div></div><section className="history-card"><div className="history-head"><span>Session</span><span>Room</span><span>When</span><span>Length</span></div>{history.length ? history.map((session) => <div className="history-row" key={session.id}><div className="history-session"><span className="session-icon">◒</span><span><strong>{session.topic || "Focus block"}</strong><small>Completed focus block</small></span></div><span className="history-room">{session.roomCode}</span><span className="history-when">{formatDate(session.endedAt)}</span><strong className="history-duration">{session.durationMinutes} min</strong></div>) : <div className="empty-state">Complete your first shared block and it will appear here.</div>}</section></div>;
}

function RoomModal({ mode, onClose, onJoin, onCreate }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("Late-night library");
  return <div className="modal-backdrop" onClick={onClose}><div className="room-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose}>×</button><p className="eyebrow">Change rooms</p><h2>{mode === "join" ? "Join a room." : mode === "create" ? "Open a new room." : "Where do you want to focus?"}</h2><p className="modal-copy">Invite a few people, or join a room that’s already holding the quiet.</p>{mode === "open" ? <div className="modal-choice-list"><button onClick={() => onJoin("choose")}><span className="choice-icon">↗</span><span><strong>Join with a code</strong><small>Enter the room code someone sent you.</small></span><span>→</span></button><button onClick={() => onCreate("choose")}><span className="choice-icon">＋</span><span><strong>Create a room</strong><small>Set a name and become the host.</small></span><span>→</span></button></div> : mode === "join" ? <form onSubmit={(event) => { event.preventDefault(); onJoin(code.toUpperCase()); }}><label>Room code<input autoFocus value={code} onChange={(event) => setCode(event.target.value)} placeholder="FOCUS-7K3P" /></label><button className="button button-primary button-wide">Join this room <span>→</span></button></form> : <form onSubmit={(event) => { event.preventDefault(); onCreate(name); }}><label>Room name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Wednesday deep work" /></label><button className="button button-primary button-wide">Create room <span>→</span></button></form>}</div></div>;
}

function StudyRoomApp({ auth, onLogout }) {
  const [activePage, setActivePage] = useState("today");
  const [room, setRoom] = useState(DEMO_ROOM);
  const [leaderboard, setLeaderboard] = useState(DEMO_LEADERBOARD);
  const [history, setHistory] = useState(DEMO_HISTORY);
  const [messages, setMessages] = useState(DEMO_ROOM.chat);
  const [remaining, setRemaining] = useState(18 * 60 + 34);
  const [socket, setSocket] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const [hydrating, setHydrating] = useState(Boolean(auth.token));

  const currentUser = useMemo(() => room.members.find((member) => member.id === auth.user.id) || auth.user, [room.members, auth.user]);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      if (!auth.token) { setHydrating(false); return; }
      try {
        const payload = await request(`/rooms/${room.code}`, { headers: { Authorization: `Bearer ${auth.token}` } });
        const sessionPayload = await request("/sessions/me", { headers: { Authorization: `Bearer ${auth.token}` } });
        if (!ignore) { setRoom(payload.room); setLeaderboard(payload.leaderboard); setMessages(payload.room.chat || []); setHistory(sessionPayload.sessions || []); }
      } catch {
        if (!ignore) setToast("Preview room loaded — API data will appear after you join a room.");
      } finally { if (!ignore) setHydrating(false); }
    };
    load();
    return () => { ignore = true; };
  }, [auth.token]);

  useEffect(() => {
    if (!auth.token) return undefined;
    const connection = io({ transports: ["websocket", "polling"] });
    connection.on("connect", () => connection.emit("room:join", { code: room.code, userId: auth.user.id }));
    connection.on("room:presence", (nextRoom) => setRoom((current) => ({ ...current, ...nextRoom })));
    connection.on("room:state", ({ room: nextRoom, leaderboard: nextLeaderboard }) => { setRoom((current) => ({ ...current, ...nextRoom })); setLeaderboard(nextLeaderboard); setMessages(nextRoom.chat || []); });
    connection.on("room:chat", (message) => setMessages((current) => [...current, message]));
    connection.on("room:timer", (timer) => setRoom((current) => ({ ...current, ...timer })));
    setSocket(connection);
    return () => { connection.emit("room:leave"); connection.disconnect(); };
  }, [auth.token, room.code, auth.user.id]);

  useEffect(() => {
    const timer = setInterval(() => setRemaining(room.timerEndAt ? Math.max(0, Math.round((room.timerEndAt - Date.now()) / 1000)) : 0), 1000);
    setRemaining(room.timerEndAt ? Math.max(0, Math.round((room.timerEndAt - Date.now()) / 1000)) : 0);
    return () => clearInterval(timer);
  }, [room.timerEndAt]);

  useEffect(() => { if (!toast) return undefined; const timeout = setTimeout(() => setToast(""), 3200); return () => clearTimeout(timeout); }, [toast]);

  const startTimer = () => {
    const timerMinutes = room.timerMinutes || 25;
    if (socket) socket.emit("room:timer:start", { minutes: timerMinutes });
    else setRoom((current) => ({ ...current, timerEndAt: Date.now() + timerMinutes * 60 * 1000, timerStartedAt: Date.now(), hostName: auth.user.name }));
    setToast("Focus block started. Everyone in the room can see the same end time.");
  };
  const stopTimer = () => {
    const durationMinutes = room.timerMinutes || 25;
    const session = { id: `local-${Date.now()}`, roomCode: room.code, durationMinutes, topic: currentUser.currentTopic || "Focus block", endedAt: Date.now() };
    if (socket) socket.emit("room:timer:stop");
    else setRoom((current) => ({ ...current, timerEndAt: null, timerStartedAt: null }));
    if (auth.token) request("/sessions", { method: "POST", headers: { Authorization: `Bearer ${auth.token}` }, body: JSON.stringify({ roomCode: room.code, durationMinutes, topic: currentUser.currentTopic }) }).then(({ session: saved }) => setHistory((current) => [saved, ...current])).catch(() => setHistory((current) => [session, ...current]));
    else setHistory((current) => [session, ...current]);
    setToast("Block ended. Nice work showing up.");
  };
  const saveTopic = (topic) => {
    if (socket) socket.emit("room:topic", { topic });
    setRoom((current) => ({ ...current, members: current.members.map((person) => person.id === auth.user.id ? { ...person, currentTopic: topic } : person) }));
    setToast("Desk card updated for the room.");
  };
  const sendChat = (text) => {
    if (socket) socket.emit("room:chat", { text });
    else setMessages((current) => [...current, { id: `local-${Date.now()}`, userId: auth.user.id, text, createdAt: Date.now() }]);
  };
  const createRoom = async (value) => {
    if (value === "choose") return setModal("create");
    try {
      const payload = auth.token ? await request("/rooms", { method: "POST", headers: { Authorization: `Bearer ${auth.token}` }, body: JSON.stringify({ name: value }) }) : { room: { ...DEMO_ROOM, name: value, code: "NEW-ROOM" }, leaderboard: DEMO_LEADERBOARD };
      setRoom(payload.room); setLeaderboard(payload.leaderboard); setMessages(payload.room.chat || []); setModal(null); setToast(`You opened ${payload.room.name}.`);
    } catch (err) { setToast(err.message); }
  };
  const joinRoom = async (value) => {
    if (value === "choose") return setModal("join");
    try {
      const payload = auth.token ? await request(`/rooms/${value}/join`, { method: "POST", headers: { Authorization: `Bearer ${auth.token}` } }) : value === DEMO_ROOM.code ? { room: DEMO_ROOM, leaderboard: DEMO_LEADERBOARD } : null;
      if (!payload) throw new Error("That room code isn’t in the demo yet.");
      setRoom(payload.room); setLeaderboard(payload.leaderboard); setMessages(payload.room.chat || []); setModal(null); setToast(`You joined ${payload.room.name}.`);
    } catch (err) { setToast(err.message); }
  };

  if (hydrating) return <div className="loading-screen"><Logo /><span>Setting the room…</span></div>;
  return <div className="app-shell"><RoomRail activePage={activePage} setActivePage={setActivePage} room={room} auth={auth} onRoomAction={() => setModal("open")} onLogout={onLogout} /><main className="main-area"><header className="topbar"><div className="mobile-brand"><Logo /></div><div className="topbar-room"><span className="room-color" /><span><strong>{room.name}</strong><small>Room code <b>{room.code}</b></small></span></div><div className="topbar-actions"><span className="topbar-online"><i />{room.onlineIds.length} online</span><button className="button button-outline" onClick={() => setModal("join")}>Join a room <span>＋</span></button><button className="icon-button" aria-label="Notifications">◌<i /></button></div></header><div className="main-scroll">{activePage === "today" && <div className="today-content"><div className="welcome-row"><div><p className="eyebrow">Tuesday, December 1</p><h1>Good evening, {auth.user.name.split(" ")[0]}.</h1><p className="welcome-sub">Your room is already holding the quiet for you.</p></div><div className="welcome-stat"><span className="stat-label">Your room streak</span><strong>04 <small>days</small></strong><span className="stat-foot">Keep the thread going</span></div></div><TimerCard room={room} auth={auth} remaining={remaining} onStart={startTimer} onStop={stopTimer} /><div className="desk-grid"><div className="desk-stack"><TopicCard currentUser={currentUser} onSave={saveTopic} /><PresenceCard room={room} auth={auth} /></div><ChatCard room={room} auth={auth} onSend={sendChat} messages={messages} /></div></div>}{activePage === "leaderboard" && <Leaderboard leaderboard={leaderboard} auth={auth} />}{activePage === "history" && <History history={history} />}</div></main>{modal && <RoomModal mode={modal} onClose={() => setModal(null)} onJoin={joinRoom} onCreate={createRoom} />}{toast && <div className="toast"><span>✓</span>{toast}</div>}</div>;
}

export default function App() {
  const [auth, setAuth] = useState(() => { try { return JSON.parse(localStorage.getItem("studyroom-auth")) || null; } catch { return null; } });
  const handleAuth = (payload) => { const next = { ...payload, token: payload.accessToken }; localStorage.setItem("studyroom-auth", JSON.stringify(next)); setAuth(next); };
  const logout = () => { localStorage.removeItem("studyroom-auth"); setAuth(null); };
  return auth ? <StudyRoomApp auth={auth} onLogout={logout} /> : <AuthScreen onAuth={handleAuth} />;
}
