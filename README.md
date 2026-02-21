# DRE Event Management System

A full-stack event management platform built with Node.js, Express, and MongoDB. The system supports event creation, user registration, role-based access control, and an admin dashboard for managing attendees and users.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [API Reference](#api-reference)
- [Data Models](#data-models)
- [Authentication](#authentication)
- [Key Design Decisions](#key-design-decisions)
- [Frontend Pages](#frontend-pages)

---

## Features

- **Event Management** — Create, edit, publish, and cancel events with full details including venue, program agenda, and organisers
- **User Authentication** — Secure JWT-based login with access and refresh token rotation
- **Role-Based Access Control** — Three roles: Attendee, Organiser, and Admin
- **Event Registration** — Users can sign up for events with phone, organisation, job title, and dietary requirements
- **Waitlist System** — Events at capacity automatically waitlist new signups and promote them when spots open
- **Admin Dashboard** — View all signups, manage users, promote roles, and see platform statistics
- **Pagination** — All list endpoints are paginated for performance
- **Input Validation** — All requests are validated before touching the database
- **Consistent Error Handling** — Every error returns a structured JSON response with a machine-readable code

---

## Tech Stack

| Layer      | Technology                        |
|------------|-----------------------------------|
| Backend    | Node.js + Express                 |
| Database   | MongoDB (hosted on MongoDB Atlas) |
| Auth       | JWT (access + refresh tokens)     |
| Validation | express-validator                 |
| Frontend   | Vanilla HTML, CSS, JavaScript     |

---

## Project Structure

```
dre-backend/
├── config/
│   └── db.js                     # MongoDB connection
├── src/
│   ├── controllers/
│   │   ├── authController.js     # Register, login, refresh, logout
│   │   ├── eventController.js    # Event CRUD + attendee listing
│   │   ├── signupController.js   # Event registration logic
│   │   └── adminController.js    # Dashboard stats, user management
│   ├── middleware/
│   │   ├── auth.js               # JWT verification + role guards
│   │   ├── validate.js           # express-validator error handler
│   │   └── errorHandler.js       # Global error handler + 404
│   ├── models/
│   │   ├── User.js               # User schema with roles
│   │   ├── Event.js              # Event schema with venue, program, organisers
│   │   └── Signup.js             # Registration schema
│   ├── routes/
│   │   ├── auth.js               # Auth endpoints
│   │   ├── events.js             # Event endpoints
│   │   └── admin.js              # Admin + signup endpoints
│   ├── utils/
│   │   ├── helpers.js            # Response helpers, pagination utility
│   │   └── seed.js               # Database seeder
│   └── server.js                 # Express app entry point

dre-frontend/
├── css/
│   └── style.css                 # Shared stylesheet
├── js/
│   └── api.js                    # API client + auth state management
├── index.html                    # Event listing (public)
├── event.html                    # Event detail + registration form
├── login.html                    # Login page
├── register.html                 # Account creation page
├── create.html                   # Create / Edit event (admin & organiser)
├── my-signups.html               # User's registrations
└── admin.html                    # Admin dashboard
```

---

## Getting Started

### Prerequisites

- Node.js v18 or higher
- A MongoDB Atlas account (free tier works fine)

### 1. Clone and install dependencies

```bash
cd dre-backend
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/dre_events
JWT_SECRET=your_long_random_secret
JWT_REFRESH_SECRET=another_long_random_secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
NODE_ENV=development
```

### 3. Seed the database

```bash
npm run seed
```

This creates sample events and the following user accounts:

| Role      | Email                  | Password        |
|-----------|------------------------|-----------------|
| Admin     | admin@dre.com          | Admin1234       |
| Organiser | organiser@dre.com      | Organiser1234   |
| Attendee  | alice@example.com      | Alice1234       |

### 4. Start the backend

```bash
npm run dev      # development with auto-reload
npm start        # production
```

The API will be running at `http://localhost:5000`

### 5. Serve the frontend

```bash
cd dre-frontend
npx http-server . -p 3000 --ext html
```

Open `http://localhost:3000/index.html` in your browser.

---

## API Reference

### Response Format

All responses follow a consistent structure:

**Success:**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "ERR_NOT_FOUND",
    "message": "Event not found",
    "details": [
      { "field": "email", "message": "Valid email is required" }
    ]
  }
}
```

### Auth Endpoints

| Method | Endpoint             | Auth   | Description                        |
|--------|----------------------|--------|------------------------------------|
| POST   | `/api/auth/register` | —      | Create a new account               |
| POST   | `/api/auth/login`    | —      | Login and receive tokens           |
| POST   | `/api/auth/refresh`  | —      | Get a new access token             |
| POST   | `/api/auth/logout`   | Bearer | Revoke refresh token               |
| GET    | `/api/auth/me`       | Bearer | Get current user profile           |

### Event Endpoints

| Method | Endpoint                      | Auth             | Description                    |
|--------|-------------------------------|------------------|--------------------------------|
| GET    | `/api/events`                 | Optional         | List events (paginated)        |
| GET    | `/api/events/:id`             | Optional         | Get single event detail        |
| POST   | `/api/events`                 | Admin/Organiser  | Create a new event             |
| PUT    | `/api/events/:id`             | Admin/Organiser  | Update an event                |
| DELETE | `/api/events/:id`             | Admin            | Delete event and its signups   |
| GET    | `/api/events/:id/attendees`   | Admin/Organiser  | List attendees (paginated)     |
| POST   | `/api/events/:id/signup`      | Authenticated    | Register for an event          |
| DELETE | `/api/events/:id/signup`      | Authenticated    | Cancel your registration       |

**Query parameters for `GET /api/events`:**

| Param    | Description                                  |
|----------|----------------------------------------------|
| `page`   | Page number (default: 1)                     |
| `limit`  | Results per page (default: 10, max: 100)     |
| `search` | Full-text search on name and description     |
| `city`   | Filter by venue city                         |
| `from`   | Filter events starting after this date       |
| `to`     | Filter events starting before this date      |
| `sort`   | `newest` or `name` (default: soonest first)  |
| `status` | Admin only: filter by status                 |

### Admin Endpoints

| Method | Endpoint                            | Auth             | Description                  |
|--------|-------------------------------------|------------------|------------------------------|
| GET    | `/api/admin/stats`                  | Admin/Organiser  | Dashboard statistics         |
| GET    | `/api/admin/signups`                | Admin/Organiser  | All signups (paginated)      |
| PATCH  | `/api/admin/signups/:id`            | Admin            | Update a signup status       |
| GET    | `/api/admin/signups/my`             | Authenticated    | Current user's signups       |
| GET    | `/api/admin/users`                  | Admin            | List all users               |
| PATCH  | `/api/admin/users/:id/role`         | Admin            | Change a user's role         |
| PATCH  | `/api/admin/users/:id/toggle-active`| Admin            | Activate or deactivate user  |

---

## Data Models

### User
```
firstName, lastName        String, required
email                      String, unique, required
password                   String, hashed with bcrypt
phone                      String, optional
role                       attendee | organiser | admin (default: attendee)
isActive                   Boolean (default: true)
refreshTokens              Array of strings (active sessions)
```

### Event
```
name                       String, required
description                String, required
status                     draft | published | cancelled | completed
startDate, endDate         Date, required (endDate must be after startDate)
capacity                   Number, required
venue                      { name, address, city, country, mapLink }
program                    [{ time, title, speaker, description }]
organisers                 [{ name, email, phone, role }]
tags                       Array of strings
createdBy                  Reference to User
```

### Signup
```
event                      Reference to Event
user                       Reference to User
fullName, email            Snapshot of user details at time of signup
phone, notes               Optional
status                     confirmed | waitlisted | cancelled
```

---

## Authentication

The system uses a **JWT dual-token strategy**:

- **Access Token** — Short-lived (15 minutes). Sent with every API request in the `Authorization: Bearer <token>` header.
- **Refresh Token** — Long-lived (7 days). Stored in the database. Used to obtain a new access token when the current one expires.

**Refresh Token Rotation** — Every time a refresh token is used, it is replaced with a new one. If an old refresh token is used again (indicating possible theft), all sessions for that user are immediately revoked.

**Rate Limiting** — Login and register endpoints are limited to 10 requests per 15 minutes to prevent brute force attacks.

---

## Key Design Decisions

**Waitlist System** — When an event reaches capacity, new signups are set to `waitlisted` instead of being rejected. When a confirmed attendee cancels, the system automatically promotes the oldest waitlisted person to `confirmed`.

**Password Hashing** — Passwords are hashed using bcrypt with a cost factor of 12 before being stored. Plain text passwords are never saved.

**Consistent Error Format** — All errors across the entire API return the same JSON structure with a machine-readable `code` field (e.g. `ERR_DUPLICATE_EMAIL`, `ERR_TOKEN_EXPIRED`). This makes frontend error handling predictable.

**Soft Deletion via Status** — Events are not hard-deleted unless explicitly removed by an admin. They can be set to `cancelled` or `completed` to preserve historical data.

**Data Snapshot on Signup** — When a user registers for an event, their name and email are saved on the signup record itself. This means the attendee list stays accurate even if a user later changes their profile details.

---

## Frontend Pages

| Page              | File               | Access          |
|-------------------|--------------------|-----------------|
| Event Listing     | `index.html`       | Public          |
| Event Detail      | `event.html`       | Public          |
| Login             | `login.html`       | Public          |
| Register          | `register.html`    | Public          |
| My Registrations  | `my-signups.html`  | Authenticated   |
| Create/Edit Event | `create.html`      | Admin/Organiser |
| Admin Dashboard   | `admin.html`       | Admin/Organiser |
