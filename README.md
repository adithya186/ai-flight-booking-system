# AI-Powered Flight Ticket Booking Application

A full-stack flight ticket booking platform powered by **React (Vite)**, **Node.js / Express**, **MongoDB**, **Amadeus Flight API**, and an **Agentic AI Recommendation System** (deterministic 8-factor weighted scoring + **Gemini API** preference parsing & explanations).

## Core Features

- **Authentication & Authorization**: JWT-based registration/login, bcrypt password hashing, saved travel preferences, and role-based access (`user`, `admin`).
- **Live Flight Search**: Search by origin IATA, destination IATA, departure date, passenger count, cabin class, and non-stop filter via Amadeus Flight Offers API (with explicit `isMock: true` flagging when `USE_MOCK_FLIGHTS=true` in development).
- **Agentic AI Flight Recommender**:
  - Fetches available flights via the flight search service.
  - **Deterministic 8-Factor Weighted Scoring Engine**: Evaluates `price`, `duration`, `stops`, `airlineReliability`, `timing`, `baggage`, `cancellationFlexibility`, and `layoverQuality`.
  - Recommends the **Top 2 overall flights** (not simply the cheapest).
  - **Gemini API** translates natural-language preference prompts into weight adjustments and generates grounded explanations citing real flight metrics (with deterministic fallback if `GEMINI_API_KEY` is omitted).
- **Seat Selection & Booking Flow**: Interactive cabin seat map with atomic MongoDB unique-index seat reservations (`{ flightKey, seatNumber }`), passenger details validation, booking confirmation (PNR), booking history, and ticket cancellation with refund calculation and seat release.
- **Admin Dashboard**: Platform KPIs, all-bookings search & cancellation override, user directory, AI recommendation audit logs, and airline reliability CRUD.

## Getting Started

### 1. Environment Configuration

Copy the templates (never commit `.env`):

```bash
cp .env.example .env
cp client/.env.example client/.env
```

Fill in `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` in `.env`. For offline UI testing without Amadeus credentials, set `USE_MOCK_FLIGHTS=true` (all mock results carry a visible development banner).

### 2. Install & Run Backend (`server/`)

```bash
cd server
npm install
npm run dev
```

Optional — seed an admin account:

```bash
# Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment first
npm run seed:admin
```

### 3. Install & Run Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

## API Endpoints

- `GET /api/health` — Health check
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/preferences`
- `GET /api/flights/search`, `GET /api/flights/airports`
- `POST /api/ai/recommend`
- `GET /api/bookings/seats`, `POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/cancel`
- `GET /api/admin/overview`, `GET /api/admin/bookings`, `PATCH /api/admin/bookings/:id/cancel`, `GET /api/admin/users`, `GET /api/admin/recommendations`, `GET/PUT/DELETE /api/admin/airlines`

## Running Tests

```bash
cd server && npm test
cd client && npm test && npm run build
```

## Security & Data Integrity

- All API keys (`GEMINI_API_KEY`, `AMADEUS_CLIENT_ID`, `AMADEUS_CLIENT_SECRET`, `JWT_SECRET`) stay strictly on the server.
- `.env` files are excluded via `.gitignore`.
- Mock flight data is never served when `USE_MOCK_FLIGHTS=false` and is always flagged `isMock: true` when enabled.
