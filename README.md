# SupportBot – Minimal AI Customer Support Agent

A full-stack AI customer support chat app. Users sign up / log in, chat with an AI support assistant, and their conversations are saved to MongoDB and listed in a sidebar.

**Live demo:** https://ai-support-agent-7ce8.onrender.com  (free tier — the first load after idle can take ~50 s)

| Layer    | Tech |
|----------|------|
| Frontend | React 18 (Vite), React Router, Axios, Tailwind CSS v4, react-markdown |
| Backend  | Node.js 20, Express 4, Mongoose |
| Database | MongoDB Atlas (free tier) |
| Auth     | JWT in an httpOnly cookie + bcrypt password hashing |
| AI       | OpenRouter (free models, automatic fallback between models) |
| DevOps   | Docker, docker compose, Render blueprint |

## Features

- **Auth** – signup, login, logout with JWT; passwords hashed with bcrypt (12 rounds); protected API routes and protected React routes; session restored on refresh via `/auth/me`.
- **Secure token handling** – the JWT is stored in an `httpOnly`, `SameSite=Strict` (and `Secure` in production) cookie, so JavaScript can't read it (XSS-safe) and it's never in localStorage.
- **Chat** – text input (Enter to send, Shift+Enter for newline), AI replies rendered as Markdown, a customer-support system prompt, and the last 12 messages sent as context.
- **History** – every message is saved in MongoDB, scoped to the logged-in user. The sidebar lists past conversations; click one to reopen it, or delete it.
- **Resilient AI** – tries the primary model, then fallback models; on total failure the user gets a friendly message instead of an error page.
- **Bonus**
  - Typing indicator while the AI is responding
  - Rate limiting with `express-rate-limit` (per-user on chat, per-IP on auth)
  - Environment switching: `NODE_ENV=development|production` changes rate limits, logging, error detail, cookie security, and whether Express serves the built client

## Project structure

```
.
├── client/                 React app (Vite)
│   ├── src/api/            axios instance (withCredentials, 401 handling)
│   ├── src/context/        AuthContext (user, login, signup, logout)
│   ├── src/components/     Sidebar, MessageBubble, ChatInput, TypingIndicator, ProtectedRoute
│   ├── src/pages/          Login, Signup, Chat
│   ├── Dockerfile          build → nginx (proxies /api to the server)
│   └── .env.example
├── server/                 Express API
│   ├── src/config/         env loading + dev/prod settings
│   ├── src/models/         User, Conversation, Message
│   ├── src/middleware/     auth (JWT), rate limits, error handler
│   ├── src/routes/         auth.js, chat.js
│   ├── src/services/ai.js  OpenRouter client
│   ├── Dockerfile
│   └── .env.example
├── .env.example            root env template (server + docker compose)
├── docker-compose.yml      client (nginx :3000) + server (+ optional local Mongo)
├── Dockerfile              single-container image for deployment
└── render.yaml             Render blueprint
```

## Setup

### Prerequisites

- Node.js 20+ and npm (for local dev) or Docker Desktop (for compose)
- A MongoDB connection string (MongoDB Atlas free M0 cluster) — or use the local Mongo container
- An OpenRouter API key from <https://openrouter.ai/keys>

### 1. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set at least `MONGO_URI` (plus optional `DB_NAME`), `JWT_SECRET` (`openssl rand -hex 32`) and `OPENROUTER_API_KEY`.
The server reads `server/.env` or the repo-root `.env`; docker compose reads both.

### 2a. Run with Docker (recommended)

```bash
docker compose up --build
```

Open <http://localhost:3000>.

No Atlas? Set `MONGO_URI=mongodb://mongo:27017/support-agent` in `.env` and run:

```bash
docker compose --profile local-db up --build
```

### 2b. Run locally without Docker

```bash
cd server && npm install && npm run dev      # API on http://localhost:5050
cd client && npm install && npm run dev      # UI  on http://localhost:5173
```

Vite proxies `/api` to the server, so the cookie works on the same origin.

## API

All routes are available under `/api` (used by the frontend) and also at the root paths from the spec (`/auth/*`, `/chat/*`). Chat routes require auth (cookie, or `Authorization: Bearer <jwt>`).

| Method | Route | Body / Query | Response |
|---|---|---|---|
| POST | `/api/auth/signup` | `{ name?, email, password }` | `201 { user }` + sets cookie |
| POST | `/api/auth/login` | `{ email, password }` | `{ user }` + sets cookie |
| POST | `/api/auth/logout` | – | `{ ok: true }`, clears cookie |
| GET  | `/api/auth/me` | – | `{ user }` |
| POST | `/api/chat/send` | `{ message, conversationId? }` | `201 { conversationId, conversation, userMessage, reply }` |
| GET  | `/api/chat/history` | – | `{ conversations: [...] }` newest first |
| GET  | `/api/chat/history?conversationId=<id>` | – | `{ conversation, messages: [...] }` |
| DELETE | `/api/chat/history/:id` | – | `{ ok: true }` |
| GET  | `/api/health` | – | `{ status, env, db }` |

Example:

```bash
curl -c jar -H 'Content-Type: application/json' \
  -d '{"email":"a@b.com","password":"password123"}' localhost:5050/api/auth/signup
curl -b jar -H 'Content-Type: application/json' \
  -d '{"message":"How do I reset my password?"}' localhost:5050/api/chat/send
curl -b jar localhost:5050/api/chat/history
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGO_URI` | ✓ | MongoDB connection string |
| `DB_NAME` | | Database name; overrides the one in `MONGO_URI` |
| `JWT_SECRET` | ✓ | Secret used to sign JWTs |
| `OPENROUTER_API_KEY` | ✓ | OpenRouter key (`OPEN_ROUTER_API_KEY` also accepted) |
| `OPENROUTER_MODEL` | | Model id, default `nvidia/nemotron-3.5-lightning:free` |
| `OPENROUTER_FALLBACK_MODELS` | | Comma-separated fallback model ids |
| `NODE_ENV` | | `development` (default) or `production` |
| `PORT` | | Default `5050` (5000 is taken by macOS AirPlay) |
| `JWT_EXPIRES_IN` | | Default `7d` |
| `CLIENT_URL` | | Allowed CORS origin(s) |
| `COOKIE_SECURE` | | Override the cookie `Secure` flag |

Free OpenRouter models come and go — if replies fail, pick another `:free` model from <https://openrouter.ai/models>.

## Deployment (Render, free tier)

1. Push this repo to GitHub.
2. In MongoDB Atlas → Network Access, allow `0.0.0.0/0` (Render IPs change).
3. Render → **New → Blueprint** → select the repo (uses `render.yaml`), or **New → Web Service** with runtime **Docker** and the root `Dockerfile`.
4. Set `MONGO_URI` and `OPENROUTER_API_KEY` (and `JWT_SECRET` if not generated).
5. Deploy. The single service serves both the React app and the API on one HTTPS URL.

> Free Render instances sleep when idle; the first request after a while can take ~30–60 s.

## Security notes

- Passwords hashed with bcrypt; password hashes are never returned by the API.
- JWT in an httpOnly cookie; `Secure` in production; `SameSite=Strict`.
- Every chat query filters by the authenticated `userId`; other users' conversations return 404.
- Helmet security headers, JSON body size limit, input length limits, rate limiting.
# ai-customer-support-agent
# ai-customer-support-agent
