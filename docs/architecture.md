# ParkSmart Architecture (Phase 1)

## Overview

ParkSmart is a software-only Smart Parking Management System structured as independent services within one workspace:

- `frontend/` — React 19 + Vite + Tailwind CSS + React Router + Axios SPA shell
- `backend/` — Node.js + Express 5 + Sequelize REST API
- `ai-service/` — Reserved scaffold for future Python Flask + OpenCV + scikit-learn services
- `docs/` — Architecture and project documentation

## Database Portability

Local development uses **SQLite** via Sequelize (`DB_DIALECT=sqlite`, stored at `backend/data/parksmart.sqlite` and ignored by Git).

The connection module (`backend/src/config/database.js`) supports switching to **MySQL** for production by:

1. Installing the `mysql2` package in `backend/`.
2. Setting `DB_DIALECT=mysql` along with `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` in the environment.

No business models or migrations are introduced in Phase 1.

## API Foundation

- `GET /api/health` — Returns application name, server status, API version, current ISO server timestamp, and live database connectivity status.
- Unmatched routes pass through `notFound` middleware to the centralized `errorHandler`.
