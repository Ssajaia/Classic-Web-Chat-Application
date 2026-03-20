# ChatApp

Classic web chat application with rooms, DMs, presence tracking, and file sharing.

## Stack

- **Backend**: Node.js, Express, PostgreSQL, WebSockets (`ws`)
- **Frontend**: React, Zustand, Tailwind CSS, Vite
- **Auth**: Session-based (connect-pg-simple)
- **Realtime**: Native WebSocket server
- **Files**: Local filesystem via Multer

---

## Quick Start (Docker)

```bash
# 1. Set a real session secret
nano backend/.env   # Change SESSION_SECRET

# 2. Build and start
docker compose up --build

# App is live at http://localhost
```

---

## Local Development

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env — point DB_HOST to localhost, set credentials

npm install
node src/index.js     # or: npx nodemon src/index.js
```

### Frontend

```bash
cd frontend
npm install
npm run dev           # http://localhost:5173
```

The Vite dev server proxies `/api` to `localhost:4000`.

---

## Project Structure

```
chatapp/
├── backend/
│   ├── src/
│   │   ├── controllers/   auth, friends, rooms, messages, attachments
│   │   ├── db/            pool, schema, init
│   │   ├── middleware/    auth guard
│   │   ├── routes/        all routes
│   │   └── websocket/     connection manager, presence, broadcast
│   ├── uploads/           file storage (gitignored)
│   ├── .env
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/           axios client + typed endpoints
│   │   ├── components/    auth, chat, layout, modals
│   │   ├── hooks/         useWebSocket
│   │   └── store/         authStore, chatStore (Zustand)
│   ├── nginx.conf
│   └── Dockerfile
└── docker-compose.yml
```

---

## Features

- Registration, login, persistent sessions
- Change password, revoke sessions, delete account
- Public rooms (browsable/searchable) and private rooms (invite-only)
- Room roles: owner → admin → member
- Admins can delete messages, remove/ban members
- Owner can manage admins, delete room
- DMs between friends only (blocked by user bans)
- Friend requests, accept/decline, remove, ban
- Real-time messaging via WebSocket
- Presence: online / AFK (1 min idle) / offline, multi-tab aware
- File and image uploads with access control
- Paste-to-upload for images
- Infinite scroll message history (50 messages per page)
- Unread counters per room and DM
- Message edit (own) and delete (own + admins in rooms)

---

## Notes

- `SESSION_SECRET` must be changed before any real deployment.
- Uploaded files are stored in `backend/uploads/`. Mount this as a Docker volume to persist across restarts (already configured in `docker-compose.yml`).
- The schema is auto-applied on first boot via `src/db/init.js`.
