# StudyRoom implementation plan

## Product approach

StudyRoom is a shared virtual study room for students who want visible accountability without a noisy productivity app. The MVP will ship as a managed Express-served React app: the server exposes custom email/password auth, JWT access/refresh tokens, room and session endpoints, and Socket.IO events for presence, chat, and the synchronized timer. The browser UI uses the same API contract and remains useful in Preview with seeded in-memory data when no external Mongo connection is configured. The persistence boundary is modeled around the requested `User`, `Room`, and `StudySession` collections, with Mongoose schemas ready for a Mongo-backed deployment.

Required behavior carried into implementation:

- Register and login with access and refresh JWTs; hash passwords with bcrypt-compatible hashing.
- Host and member roles, with host-only room controls enforced in the API layer.
- Create or join a room with a unique code and see who is online.
- Host starts a shared Pomodoro timer; the server broadcasts the end time so all clients render the same countdown.
- Each member sets their current study topic and can use short room chat.
- Each user has study-session history.
- Each room shows a weekly focus-hours leaderboard using aggregated study-session data.

## Project structure

- `server/index.js`: Express server, REST endpoints, Socket.IO room events, JWT auth, and Vite middleware.
- `server/models.js`: Mongoose schemas for User, Room, and StudySession; the runtime falls back to a lightweight in-memory repository for Preview.
- `client/src/App.jsx`: Auth flow, room shell, timer, presence, chat, topic editing, history, leaderboard, and room modal.
- `client/src/styles.css`: Warm dark editorial dashboard styling, responsive layout, motion, and component states.
- `public/manus-routes.json`: Explicit client route manifest for the single-page experience.
- `app.config.ts`: Project branding metadata.

## Design direction

### Candidate styles

1. **Night library / editorial control room** — 0.04 probability.
2. **Soft academic skeuomorphism** — 0.07 probability.
3. **Electric campus utility** — 0.89 probability.

Chosen style: **Night library / editorial control room**.

### Design movement

A contemporary night-library interface: dark ink surfaces, warm paper notes, fluorescent green activity signals, and a quiet editorial grid that feels like a well-run study floor rather than a generic SaaS dashboard.

### Core principles

- **Calm accountability:** the room should make other people’s presence reassuring, not distracting.
- **One focal state:** the timer is the visual anchor; secondary information stays quiet and legible.
- **Human signals:** topic labels, initials, last-seen copy, and small chat notes make the room feel inhabited.
- **Tactile utility:** controls look pressable and stateful, with clear host/member affordances.

### Color philosophy

Near-black ink gives the timer and content hierarchy room to breathe. Bone and sand text soften the contrast so long study sessions do not feel like a code editor. Signal green belongs only to live, successful, or synchronized states; amber is reserved for time and host authority. A muted lilac adds a single calm accent for rankings and history.

### Layout paradigm

A fixed two-column study-floor layout: a compact rail for room navigation and people, plus a fluid work surface split into an upper timer bay and a lower two-panel workspace. On mobile, the rail becomes a horizontal room strip and the timer bay remains first.

### Signature elements

- A large square timer module with a segmented progress ring and a tiny `SERVER SYNCED` marker.
- “Desk cards” with small clipped-corner labels for current topics and room notes.
- Presence avatars that use monogram tiles and a subtle green pulse instead of generic profile circles.

### Interaction philosophy

Every action confirms its effect locally: topic saves show a check state, chat sends append instantly, timer actions show a host label, and room switching preserves the user’s context. Host-only controls are visible but clearly labeled rather than hidden. The app favors direct manipulation and short feedback over modal-heavy flows.

### Animation

Use short 180–260ms ease-out transitions for cards, buttons, tabs, and status changes. The live presence dot softly pulses; the timer ring transitions smoothly once per second but should not shimmer. When switching tabs, fade/slide the content by 8px. Avoid looping decoration or high-frequency motion that would compete with focus.

### Typography system

Use `Space Grotesk` for interface headings, numbers, and navigation; use `DM Sans` for body copy and utility labels. Large headings are tight and slightly tracked, while small labels use uppercase with generous letter spacing. Timer digits use the heading face with tabular numerals.

### Brand essence

A quiet digital study floor for students who focus better when someone else is there. Personality: **grounded, observant, encouraging**.

### Brand voice

Headlines are concise and lightly human: “Settle in.” and “Your room is in sync.” CTAs are practical: “Start focus block” and “Join a room.” Microcopy is reassuring rather than gamified: “Four desks are occupied” and “You’re visible, not interrupted.”

### Wordmark & logo

A compact `S` mark made from two offset study-card corners, paired with the StudyRoom wordmark in a slightly condensed grotesk. The mark appears in the top-left rail and as the favicon/branding seed.

### Signature brand color

Signal green `#C6F36B`, used as the ownable live-room indicator against ink surfaces.
