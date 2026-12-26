# Think Less. Start Now. (Action Coach MVP)

> *"What's stopping you from starting, and how can we make starting easier?"*

An AI-powered psychological action coach built with **React.js, Node.js, Express.js, LangChain.js, LangGraph.js, Sarvam AI, Prisma, and MySQL**.

## Features Included
- **Brain Dump & Worry Parking Lot**: Unload mental clutter and separate one immediate focus from unrelated worries.
- **Emotional & Clinical Safety Triage**: LangGraph state machine routes between clinical safety boundaries (with Tele-MANAS 14416 support) and grounded emotional resets.
- **Task Simplifier**: Converts overwhelming goals into 3 sequential, 2–5 minute physical micro-steps with progressive unlocking.
- **Just Start Mode**: Focused one-thing-at-a-time countdown timer with an "I'm Stuck" difficulty reducer.
- **Evidence Locker**: Logs completed actions in MySQL and feeds them back into LangGraph to counter imposter syndrome and fear of failure.
- **Rate Limiting, Clustering & PM2**: Express rate limiters (global, AI coaching, and client-log ingestion), built-in Node `cluster` runner (`src/cluster.js`), and PM2 cluster config (`ecosystem.config.cjs`).
- **End-to-End Error Tracing**: Correlated `X-Request-Id` logging across frontend API calls, React `ErrorBoundary`, Express routes, Prisma events, and every LangGraph node, persisted to `backend/logs/app.log` and `backend/logs/error.log`.

## Quick Start

### 1. Backend Setup
```bash
cd backend
npm install
```
Copy `.env.example` to `.env` and fill in your MySQL credentials and Sarvam API key:
```bash
cp .env.example .env
```
> If your MySQL password contains `@`, URL-encode it as `%40` in `DATABASE_URL`.

Run Prisma migrations and start the server:
```bash
npx prisma migrate dev --name init
npm start
```

Other backend run modes:
```bash
npm run start:cluster   # Built-in Node.js cluster module
npm run pm2:start       # PM2 cluster mode (uses ecosystem.config.cjs)
npm run pm2:start:prod  # PM2 cluster mode with JSON logs
npm run pm2:logs        # Tail PM2 logs
npm run pm2:reload      # Zero-downtime PM2 reload
npm run pm2:stop        # Stop PM2 processes
```
Note: In-memory Express rate limiting is per worker process. For multi-host production deployments, plug a shared Redis store into `express-rate-limit`.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open the local Vite URL (usually `http://localhost:5173`) in your browser.
