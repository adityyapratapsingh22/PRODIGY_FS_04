# Signal Room — Real-Time Chat Application

A full-stack real-time chat app built for Task-04: **React (Vite) frontend** + **Node.js/Express + Socket.IO backend**, using WebSockets for instant messaging.

## Features

**Core**
- User accounts (register / login) with JWT auth and bcrypt-hashed passwords
- Create and join public chat rooms
- Start private 1:1 conversations with any user
- Real-time message delivery over WebSockets (Socket.IO)

**Optional features (all implemented)**
- **Chat history** — messages persist in MongoDB and load when you open a conversation
- **Notifications** — unread badges per room/DM, plus in-app toast pop-ups for new messages in conversations you're not currently viewing
- **User presence** — live online/offline indicators with an animated "pulse" for online users, and typing indicators
- **Multimedia file sharing** — attach images, video, audio, PDFs, or text files (up to 15MB) directly in chat

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 18 (Vite), React Router, socket.io-client, axios, lucide-react |
| Backend | Node.js, Express, Socket.IO, Mongoose, JWT, bcryptjs, multer |
| Database | MongoDB (local install or MongoDB Atlas) |

## Project structure

```
chat-app/
├── backend/           Express + Socket.IO API server
│   ├── models/          Mongoose schemas (User, Room, Message)
│   ├── routes/         REST endpoints (auth, rooms, users, messages, upload)
│   ├── socket/          Socket.IO connection + event handlers
│   ├── middleware/     JWT auth middleware
│   ├── utils/            Shared response serializers
│   ├── db.js            MongoDB connection + seed logic
│   └── server.js        Entry point
└── frontend/          React (Vite) single-page app
    └── src/
        ├── pages/        Login, Register, Chat
        ├── components/  Sidebar, Composer, MessageRow, ToastStack, AuthVisual
        ├── context/      AuthContext (session state)
        ├── api/           REST client
        └── socket.js      Socket.IO client
```

## Getting started

You'll need **Node.js 18+** and a **MongoDB** database (local or cloud) — pick one of the two options below.

### 0. Get a MongoDB database

**Option A — MongoDB Atlas (cloud, easiest, no install)**
1. Create a free account at https://www.mongodb.com/cloud/atlas/register
2. Create a free (M0) cluster
3. Under **Database Access**, add a database user with a username/password
4. Under **Network Access**, add your current IP (or `0.0.0.0/0` for local dev, since it's just a dev database)
5. Click **Connect → Drivers**, copy the connection string — it looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/
   ```
6. You'll paste this into `backend/.env` in Step 1 below (add `signal-room` as the database name before the `?`, e.g. `.../signal-room?retryWrites=true...`)

**Option B — Local MongoDB (Windows)**
1. Download **MongoDB Community Server** from https://www.mongodb.com/try/download/community
2. Run the installer, choosing **"Install as a Windows Service"** when prompted (this starts MongoDB automatically and keeps it running in the background)
3. That's it — it'll be reachable at `mongodb://127.0.0.1:27017` with no further setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and set `MONGODB_URI` to whichever option you chose above (the local default is already filled in and works as-is for Option B).

```bash
npm start
```

The API + WebSocket server runs at `http://localhost:4000`. On first successful connection it seeds a default `general` room in your database. If you see `MongoDB connection error` in the terminal, double check your `MONGODB_URI` and — for Atlas — that your IP is allow-listed under Network Access.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env      # points at http://localhost:4000 by default
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Try it out

1. Register two different accounts (e.g. in a normal window and an incognito window).
2. You'll both land in the `#general` room automatically — send a message and watch it appear instantly in the other window.
3. Click a username under **Direct messages** in the sidebar to start a private conversation.
4. Try the paperclip icon to share an image or file.
5. Open a different conversation while a message arrives elsewhere — you'll see an unread badge and a toast notification.

## Notes on the implementation

- **Auth**: JWT is issued on login/register and stored in `localStorage`. Both REST calls (via an axios interceptor) and the Socket.IO handshake (`auth: { token }`) use it.
- **Real-time flow**: the client never renders a sent message optimistically — it emits over the socket and the server echoes the persisted message back to every relevant client (including the sender). This keeps every open tab/device in sync and avoids duplicate-message bugs.
- **Presence**: the server tracks online users in memory (a `userId -> Set<socketId>` map), so a user is only marked offline once every one of their tabs/devices disconnects.
- **File uploads**: handled over REST (`POST /api/upload`, multipart/form-data) rather than the socket, then the resulting file URL is sent as part of a normal socket message — keeps the WebSocket connection free of large binary payloads.
- **Data layer**: `backend/models/` holds the three Mongoose schemas (User, Room, Message). API responses are shaped by `backend/utils/serialize.js` so the JSON the frontend receives looks the same regardless of what's underneath (Mongo `ObjectId`s come back as plain strings in an `id` field) — the React app has no idea it's talking to MongoDB.

## Production considerations

This is a complete, working reference implementation sized for learning/demo use. Before shipping it for real users you'd want to additionally:
- Move file uploads to object storage (S3, etc.) instead of local disk
- Use a managed MongoDB cluster (e.g. Atlas) with backups enabled, rather than a single local instance
- Set a strong, unique `JWT_SECRET` and serve everything over HTTPS
- Add rate limiting on auth and upload endpoints
