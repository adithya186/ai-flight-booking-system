# AI-Powered Flight Ticket Booking Application

A full-stack flight ticket booking platform powered by **React**, **Node.js / Express**, **MongoDB**, **Amadeus Flight API**, and an **Agentic AI Recommendation System** (deterministic weighted scoring + **Gemini API** preference understanding & explanations).

## Core Features

- **Authentication & Authorization**: JWT-based user registration, login, and role-based access (`user`, `admin`).
- **Live Flight Search**: Search flights by origin, destination, and travel date via Amadeus API (with explicit `isMock` labeling for any offline dev mock mode).
- **Agentic AI Flight Recommender**:
  - Fetches available flights via the flight search service.
  - Evaluates price, duration, stops, airline reliability, departure/arrival timing, baggage allowance, cancellation flexibility, and layover quality.
  - Uses a **deterministic weighted scoring engine** for transparent ranking and recommends the **Top 2 overall flights** (not merely the cheapest).
  - Uses **Gemini API** to parse natural-language user preferences into weight adjustments and generate clear, grounded explanations for each recommendation.
- **Seat Selection & Booking**: Interactive seat map, passenger details, booking confirmation, booking history, and ticket cancellation.
- **Admin Dashboard**: Manage bookings, monitor search/recommendation metrics, and configure airline reliability metadata.

## Project Structure

```text
ai-flight-booking-system/
├── .env.example
├── .gitignore
├── README.md
├── client/                  # React frontend (Vite)
└── server/                  # Node.js + Express backend
```

## Security & Data Integrity

- All API keys (`GEMINI_API_KEY`, `AMADEUS_CLIENT_ID`, `AMADEUS_CLIENT_SECRET`, `JWT_SECRET`) stay strictly on the backend.
- `.env` files are excluded via `.gitignore`.
- Mock flight data (when explicitly enabled in development) is clearly flagged as mock data and never presented as live search results.
