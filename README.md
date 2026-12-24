# ParkSmart

**ParkSmart** is a production-style, **software-only** Smart Parking Management System. It does not require physical ESP32 devices, ultrasonic sensors, CCTV cameras, or other hardware — simulated sensor readings and AI/ML services will be introduced in later phases.

This repository contains the complete **ParkSmart** platform across Phases 1–4:
- **Phase 1:** Project foundation (React 19 + Vite + Tailwind CSS, Express 5, Sequelize SQLite/MySQL-ready, health check)
- **Phase 2:** Database models, JWT + bcrypt authentication, RBAC, parking locations & slots discovery, admin CRUD
- **Phase 3:** Slot reservations with conflict detection, test payment mode (Razorpay test-compatible + local sandbox), QR booking passes & admin check-in/out verification
- **Phase 4:** Socket.IO real-time updates, software-only sensor simulator, Recharts admin analytics dashboard, and Python Flask AI microservice proxy

---

## Technology Stack

### Implemented (Phases 1 & 2)

- **Frontend:** React 19, Vite, Tailwind CSS, React Router, Axios, Lucide React
- **Backend:** Node.js, Express 5, Sequelize ORM, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, dotenv
- **Database:** SQLite (local development via Sequelize), configured for MySQL compatibility in production
- **Workspace Tooling:** `concurrently` (run frontend and backend together)

### Planned for Later Phases

- Reservations & bookings workflow
- Simulated hardware sensor service & Socket.IO real-time updates
- Razorpay test mode payments & QR booking verification
- Recharts admin analytics dashboard
- Python Flask, OpenCV, and scikit-learn AI/ML service

---

## Folder Structure

```text
ParkSmart/
├── .gitignore
├── package.json
├── README.md
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── data/                  # Local SQLite database directory (ignored in Git)
│   └── src/
│       ├── config/            # Environment and Sequelize database config
│       ├── controllers/
│       ├── middleware/        # 404 and centralized error handling
│       ├── models/            # Empty Sequelize export container (Phase 1)
│       ├── routes/
│       ├── services/
│       ├── app.js
│       └── server.js
├── ai-service/
│   ├── app/
│   └── requirements.txt
└── docs/
    └── architecture.md
```

---

## Prerequisites

- **Node.js** `>= 22` (tested on `v24.x`)
- **npm** `>= 10`
- **Python 3** (reserved for future AI service phases)

---

## Installation

1. Install dependencies for the root workspace, backend, and frontend:

   ```bash
   npm run install:all
   ```

2. Create local environment files from the examples:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   > **Note:** On macOS, port `5000` is commonly occupied by AirPlay Receiver (`ControlCenter`). The default backend port is therefore set to `5001`. Update `backend/.env` and `frontend/.env` together if you prefer another port.

---

## Running the Application

From the root workspace:

```bash
# Run both backend (watch mode) and frontend (Vite dev server) together
npm run dev

# Or run individually:
npm run dev:backend      # Backend with node --watch on http://localhost:5001
npm run start:backend    # Backend in standard mode on http://localhost:5001
npm run dev:frontend     # Frontend Vite dev server on http://localhost:5173
npm run start:frontend   # Alias for starting the frontend
npm run build:frontend   # Build production frontend bundle
npm run preview:frontend # Preview built frontend bundle
npm run seed:backend     # Idempotently seed sample users, locations, and slots
```

---

## Phase 2 API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & database health check |
| `POST` | `/api/auth/register` | Public | Register a new driver account (returns JWT + user) |
| `POST` | `/api/auth/login` | Public | Sign in with email & password (returns JWT + user) |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `GET` | `/api/locations` | Public | List active parking locations (`?city=`, `?search=`) with slot summaries |
| `GET` | `/api/locations/:id` | Public | Get location details and slots (`?status=`, `?type=`, `?floor=`) |
| `GET` | `/api/locations/:id/slots` | Public | List filtered slots for a location |
| `POST` | `/api/locations` | Admin | Create location (supports `initialSlots`, `slotPrefix`, `defaultFloor`) |
| `PUT` | `/api/locations/:id` | Admin | Update location details |
| `DELETE` | `/api/locations/:id` | Admin | Delete location and cascade slots |
| `POST` | `/api/locations/:id/slots` | Admin | Add a slot to a location |
| `PATCH` | `/api/slots/:id` | Admin | Update slot details or status |
| `DELETE` | `/api/slots/:id` | Admin | Delete a slot |

---

## Local Development Seed Data

Run `npm run seed:backend` (blocked when `NODE_ENV=production`) to populate:
- **3 parking locations** (`Central Plaza Parking`, `TechPark North Garage`, `Harbor View Lot`) with **48 slots** across floors and bay types.
- **Demo Admin:** `admin@parksmart.local` / `Admin@123` (override via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)
- **Demo Driver:** `driver@parksmart.local` / `Driver@123` (override via `SEED_DRIVER_EMAIL` / `SEED_DRIVER_PASSWORD`)

---

## Testing the Health Endpoint

With the backend running, verify the API and database connection:

```bash
curl http://localhost:5001/api/health
```

Expected response (`HTTP 200 OK`):

```json
{
  "application": "ParkSmart",
  "status": "ok",
  "apiVersion": "1.0.0",
  "timestamp": "2026-12-24T15:37:12.000Z",
  "database": "connected"
}
```

The frontend placeholder home page also queries `GET /api/health` live using Axios and displays the result.

---

## Database Notes

- Local development uses **SQLite**, automatically initialized at `backend/data/parksmart.sqlite` when the server starts.
- No business models are created in Phase 1.
- To switch to **MySQL** in production, install `mysql2` in `backend/` and configure `DB_DIALECT=mysql`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` in `backend/.env`.
