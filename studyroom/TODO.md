# StudyRoom delivery outcomes

## Custom registration, login, and role-aware sessions

- [x] Students can register and log in with email/password credentials.
- [x] Passwords are hashed with bcrypt-compatible hashing; the API issues JWT access and refresh tokens.
- [x] Room permissions distinguish `host` and `member`, and host-only controls reject non-host callers.

## Shared rooms, room codes, and presence

- [x] A user can create a room or join an existing room with a unique code.
- [x] The room view shows who is online and each member’s current study topic.
- [x] Socket.IO events maintain room presence and short chat updates.

## Shared focus timer

- [x] The host can start a shared Pomodoro block.
- [x] The server sends/broadcasts a shared end time and all clients render the same countdown.
- [x] A completed block creates a study-session record for the current user.

## Topics and chat

- [x] Each member can set and save what they are studying.
- [x] Members can post short messages to the current room chat.

## History and weekly leaderboard

- [x] Each user can inspect study-session history.
- [x] Each room shows a weekly focus-hours leaderboard based on aggregated session data.

## Delivery foundation

- [x] Express serves the React app and API on the managed preview port.
- [x] The app exposes the explicit client route manifest at `/manus-routes.json`.
- [x] The project contains the requested User, Room, and StudySession Mongoose schemas with an in-memory Preview fallback.
