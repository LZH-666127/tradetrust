# TradeTrust — Tradespeople Review MVP

Minimal deployable MVP for TradeTrust: tradespeople can register, be manually verified,
and leave reviews for clients. Includes simple admin dashboard for verifying/deleting users.

## What's included
- backend/ : Node.js + Express + SQLite
- frontend/: React (Vite) + Tailwind (minimal)
- .env.example
- docker-compose.yml (optional)
- README instructions

## Quick local run (development)
1. Backend:
   ```
   cd backend
   npm install
   node server.js
   ```
   Backend will run on http://localhost:4000

2. Frontend:
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Frontend will run on http://localhost:5173 (Vite)

## Deploy
- Push to GitHub, then deploy backend to Render (or similar) and frontend to Vercel.
- See README in repo for full deployment steps.
