# DRE Event Management System

A full-stack event management platform with authentication, role-based access control, and an admin dashboard.

---

## Tech Stack

| Layer    | Technology               |
|----------|--------------------------|
| Backend  | Node.js + Express        |
| Database | MongoDB + Mongoose       |
| Auth     | JWT (access + refresh tokens) |
| Frontend | Vanilla HTML/CSS/JS      |

---

## Project Structure

```
dre-backend/
├── config/
│   └── db.js                  # MongoDB connection
├── src/
│   ├── controllers/
│   │   ├── authController.js   # Register, login, refresh, logout
│   │   ├── eventController.js  # Event CRUD + attendees
│   │   ├── signupController.js # Event registration
│   │   └── adminController.js  # Dashboard, user management
│   ├── middleware/
│   │   ├── auth.js             # JWT verify, role guards
│   │   ├── validate.js         # express-validator helper
│   │   └── errorHandler.js     # Global error handler + 404
│   ├── models/
│   │   ├── User.js             # User with roles
│   │   ├── Event.js            # Event with venue, program, organisers
│   │   └── Signup.js           # Event registrations
│   ├── routes/
│   │   ├── auth.js
│   │   ├── events.js
│   │   └── admin.js
│   ├── utils/
│   │   ├── helpers.js          # Response helpers, pagination
│   │   └── seed.js             # Database seeder
│   └── server.js               # Express app entry point

dre-frontend/
├── css/style.css               # Shared stylesheet
├── js/api.js                   # API client + auth state
├── index.html                  # Event listing (public)
├── login.html                  # Login
├── register.html               # Registration
├── event.html                  # Event detail + signup
├── create.html                 # Create/Edit event (admin)
├── my-signups.html             # User's registrations
└── admin.html                  # Admin dashboard
```

---

## Getting Started

### 1. Prerequisites
- Node.js v18+
- MongoDB (local or MongoDB Atlas)

### 2. Backend Setup

```bash
cd dre-backend
npm install

# Copy the example env file
cp .env.example .env
# Then edit .env with your MongoDB URI and a strong JWT secret
```

**.env:**
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/dre_events
JWT_SECRET=change_me_to_a_long_random_string
JWT_REFRESH_SECRET=another_long_random_string
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
NODE_ENV=development
```

### 3. Seed the Database

```bash
npm run seed
```

This creates:
- **Admin:** `admin@dre.com` / `Admin1234`
- **Organiser:** `organiser@dre.com` / `Organiser1234`
- **Attendee:** `alice@example.com` / `Alice1234`
- 3 sample events and some signups

### 4. Start the Backend

```bash
npm run dev     # development (auto-reload)
npm start       # production
```

API running at: `http://localhost:5000`

### 5. Frontend

Serve the `dre-frontend/` folder with any static file server:

```bash
# Option A: VS Code Live Server (just open index.html)
# Option B: Python
cd dre-frontend && python3 -m http.server 3000
# Option C: npx serve
npx serve dre-frontend
```

---

## API Reference

All responses follow this format:
```json
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5, "hasNextPage": true, "hasPrevPage": false }
}
```

Errors:
```json
{
  "success": false,
  "error": {
    "code": "ERR_NOT_FOUND",
    "message": "Event not found",
    "details": [{ "field": "email", "message": "Valid email required" }]
  }
}
```

### Auth Endpoints

| Method | Endpoint              | Auth     | Description                  |
|--------|-----------------------|----------|------------------------------|
| POST   | `/api/auth/register`  | —        | Create account               |
| POST   | `/api/auth/login`     | —        | Login → access + refresh JWT |
| POST   | `/api/auth/refresh`   | —        | Rotate refresh token         |
| POST   | `/api/auth/logout`    | Bearer   | Revoke refresh token         |
| GET    | `/api/auth/me`        | Bearer   | Get current user             |

### Event Endpoints

| Method | Endpoint                       | Auth            | Description               |
|--------|--------------------------------|-----------------|---------------------------|
| GET    | `/api/events`                  | Optional        | List events (paginated)   |
| GET    | `/api/events/:id`              | Optional        | Get event detail          |
| POST   | `/api/events`                  | admin/organiser | Create event              |
| PUT    | `/api/events/:id`              | admin/organiser | Update event              |
| DELETE | `/api/events/:id`              | admin           | Delete event              |
| GET    | `/api/events/:id/attendees`    | admin/organiser | List attendees (paginated)|
| POST   | `/api/events/:id/signup`       | authenticated   | Sign up for event         |
| DELETE | `/api/events/:id/signup`       | authenticated   | Cancel signup             |

**Query params for `GET /api/events`:**
- `page`, `limit` — pagination
- `search` — full-text search
- `city` — filter by city
- `from`, `to` — date range
- `sort` — `newest` or `name`
- `status` — admin only: filter by status

### Admin Endpoints

| Method | Endpoint                          | Auth  | Description             |
|--------|-----------------------------------|-------|-------------------------|
| GET    | `/api/admin/stats`                | admin | Dashboard stats         |
| GET    | `/api/admin/signups`              | admin | All signups (paginated) |
| PATCH  | `/api/admin/signups/:id`          | admin | Update signup status    |
| GET    | `/api/admin/signups/my`           | auth  | My own signups          |
| GET    | `/api/admin/users`                | admin | List all users          |
| PATCH  | `/api/admin/users/:id/role`       | admin | Change user role        |
| PATCH  | `/api/admin/users/:id/toggle-active` | admin | Activate/deactivate  |

---

## Data Models

### Event
```
name, description, status (draft/published/cancelled/completed)
startDate, endDate
capacity
venue: { name, address, city, country, mapLink }
program: [{ time, title, speaker, description }]
organisers: [{ name, email, phone, role }]
tags: [string]
createdBy → User ref
```

### User
```
firstName, lastName, email, password (hashed)
phone, role (attendee/organiser/admin)
isActive, refreshTokens[]
```

### Signup
```
event → Event ref, user → User ref
fullName, email, phone (snapshot at signup time)
status (confirmed/waitlisted/cancelled)
notes
```

---

## Key Design Decisions

**JWT Refresh Token Rotation** — Every refresh call invalidates the old token and issues a new one. If a refresh token is reused (possible theft), all sessions are revoked.

**Waitlist System** — When an event is at capacity, new signups are set to `waitlisted`. When a confirmed attendee cancels, the oldest waitlisted person is automatically promoted to `confirmed`.

**Role-based Access** — Three roles: `attendee` (default), `organiser` (can create/edit events, view attendees), `admin` (full access). Public users see only published events.

**Consistent Error Format** — All errors return `{ success: false, error: { code, message, details } }` with appropriate HTTP status codes and machine-readable error codes (e.g. `ERR_DUPLICATE_EMAIL`).

**Rate Limiting** — 100 req/15min globally, stricter 10 req/15min on login and register to prevent brute force.

---

## Frontend Pages

| Page              | Route             | Access        |
|-------------------|-------------------|---------------|
| Event Listing     | `index.html`      | Public        |
| Event Detail      | `event.html?id=…` | Public        |
| Login             | `login.html`      | Public        |
| Register          | `register.html`   | Public        |
| My Registrations  | `my-signups.html` | Authenticated |
| Create/Edit Event | `create.html`     | Admin/Organiser |
| Admin Dashboard   | `admin.html`      | Admin/Organiser |
