# eventhive-api

A RESTful event management and ticket booking API built with Express, TypeScript, PostgreSQL, and JWT authentication.

The API supports user registration and login, organizer-managed events, attendee ticket bookings, booking cancellation, seat availability tracking, and event search.

## Features

- JWT-based authentication with configurable expiration
- Separate `attendee` and `organizer` roles
- PostgreSQL database tables initialized automatically
- Event creation, update, deletion, listing, search, and detail retrieval
- Organizer ownership checks
- Ticket booking and cancellation
- Transactional seat and booking updates
- Protection against SQL injection through parameterized PostgreSQL queries
- Prevention of duplicate email registration
- Protection against booking an organizer's own event
- Protection against booking or cancelling passed events

## Tech Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **Framework:** Express 5
- **Database:** PostgreSQL
- **Database client:** `pg`
- **Authentication:** JSON Web Tokens
- **Password hashing:** bcrypt
- **Development runner:** `tsx`

## Project Structure

```text
src/
├── app.ts                         # Express setup and server startup
├── config/
│   └── db.ts                      # PostgreSQL pool and table initialization
├── middleware/
│   └── auth.middleware.ts         # JWT authentication and organizer authorization
└── modules/
    ├── users/                     # Registration and login
    ├── events/                    # Event CRUD and search
    └── bookings/                  # Ticket booking, listing, and cancellation
```

## Prerequisites

- Node.js 18 or later
- npm
- A running PostgreSQL database

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/sumonur/eventhive-api.git
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root:

   ```env
   DATABASE_URL=postgresql://username:password@host:5432/database
   JWT_SECRET=replace-with-a-strong-secret
   JWT_EXPIRES_IN=1d
   PORT=3000
   ```

4. Start the server:

   ```bash
   npm run dev
   ```

The server runs at `http://localhost:<PORT>`. The example uses port `3000`. Database tables are created automatically during startup.

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by `pg` |
| `JWT_SECRET` | Yes | Secret used to sign and verify authentication tokens |
| `JWT_EXPIRES_IN` | Yes | JWT lifetime, for example `1d` or `7d` |
| `PORT` | No | HTTP server port, default `3000` |

Keep `.env` private and never commit real database credentials or JWT secrets.

## JWT Authentication

After a successful login, the API returns a signed JWT. The token payload contains only the authentication claims required by the application:

```json
{
  "id": 1,
  "role": "attendee"
}
```

Send the token with protected requests:

```http
Authorization: Bearer <jwt-token>
```

The server verifies the token using `JWT_SECRET`. The `JWT_EXPIRES_IN` value controls the token lifetime.

## Database Schema

### Users

| Field | Type | Description |
| --- | --- | --- |
| `id` | Integer | Generated primary key |
| `name` | VARCHAR(100) | User name |
| `email` | VARCHAR(255) | Unique normalized email address |
| `password` | VARCHAR(255) | bcrypt password hash |
| `role` | VARCHAR(15) | `attendee` or `organizer` |
| `created_at` | Timestamp | Creation timestamp |
| `updated_at` | Timestamp | Last update timestamp |

### Events

| Field | Type | Description |
| --- | --- | --- |
| `id` | Integer | Generated primary key |
| `title` | VARCHAR(255) | Event title |
| `description` | TEXT | Event description |
| `category` | VARCHAR(50) | Event category |
| `date` | Timestamp | Scheduled event date and time |
| `location` | VARCHAR(255) | Event location |
| `total_seats` | Integer | Original total seat capacity |
| `available_seats` | Integer | Seats remaining |
| `price` | Decimal | Ticket price |
| `organizer_id` | Integer | ID of the organizer |

### Bookings

| Field | Type | Description |
| --- | --- | --- |
| `id` | Integer | Generated primary key |
| `event_id` | Integer | Booked event |
| `attendee_id` | Integer | Attendee making the booking |
| `tickets_booked` | Integer | Number of tickets |
| `total_price` | Decimal | Ticket count multiplied by event price |
| `status` | VARCHAR(15) | `confirmed` or `cancelled` |
| `created_at` | Timestamp | Creation timestamp |
| `updated_at` | Timestamp | Last update timestamp |

## API Overview

The base URL is:

```text
http://localhost:3000
```

Protected routes require an `Authorization` header:

```http
Authorization: Bearer <jwt-token>
```

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/signup` | Public | Register an attendee or organizer |
| `POST` | `/api/v1/auth/login` | Public | Log in and receive a JWT |

#### Signup body

```json
{
  "name": "Sumon",
  "email": "sumon@example.com",
  "password": "securePassword123",
  "role": "attendee"
}
```

The role must be `attendee` or `organizer`, and the password must contain at least 8 characters.

#### Login body

```json
{
  "email": "sumon@example.com",
  "password": "securePassword123"
}
```

### Events

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/events` | Organizer | Create an event |
| `GET` | `/api/v1/events` | Public | List events |
| `GET` | `/api/v1/events?search=conference` | Public | Search event titles and descriptions |
| `GET` | `/api/v1/events/:id` | Public | Get event details |
| `PATCH` | `/api/v1/events/:id` | Organizer | Update an owned event |
| `PUT` | `/api/v1/events/:id` | Organizer | Update an owned event |
| `DELETE` | `/api/v1/events/:id` | Organizer | Delete an owned event with no confirmed bookings |

#### Create event body

```json
{
  "title": "Technology Conference",
  "description": "A full-day technology conference",
  "category": "Conference",
  "date": "2027-01-15T10:00:00.000Z",
  "location": "Dhaka",
  "total_seats": 100,
  "price": 1500
}
```

Only the authenticated organizer who owns an event can update or delete it.

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/bookings` | Authenticated | Book tickets |
| `GET` | `/api/v1/bookings` | Authenticated | List the current user's bookings |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Authenticated | Cancel an owned booking |

#### Create booking body

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

Booking and cancellation operations use database transactions to keep event seat counts and booking records consistent.

## Response Format

Successful responses use a consistent structure:

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {}
}
```

Errors normally use:

```json
{
  "success": false,
  "message": "Error description"
}
```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the TypeScript server in watch mode |
| `npm run build` | Build the application and local server into `dist` |
| `npm start` | Start the built local server |
| `npx tsc --noEmit` | Type-check the project |

No automated test suite is currently configured. The package's `test` script is a placeholder.

## Production Notes

- For Vercel, set `DATABASE_URL`, `JWT_SECRET`, and `JWT_EXPIRES_IN` in the project's Environment Variables before deploying. `vercel.json` routes requests to the Express handler in `src/app.ts`; `src/server.ts` is for running the app locally.
- The Vercel `builds` configuration means Build and Development Settings in the Vercel dashboard are ignored. The CLI warning about this is informational.
- For non-Vercel deployments, run `npm run build` followed by `npm start`, and configure `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `PORT`.
- Use a strong, private JWT secret.
- Keep database credentials private and restrict database network access.
- Use parameterized queries for all dynamic SQL values.
- Run non-Vercel deployments behind a production process manager or container platform.
- Restrict PostgreSQL network access and use TLS where applicable.
- Add HTTPS and centralized logging before public deployment.

## Technical Interview Videos

- <a href="https://drive.google.com/file/d/1MlGyqrn2y3Z-7v1phWTTO5KE7frKtwwm/view?usp=sharing" target="_blank" rel="noopener noreferrer">Topic 1 - JWT Authentication Flow</a>
- <a href="https://drive.google.com/file/d/1jDzGneCnGL5teJnAfE9MnMMFcEaV1CPv/view?usp=sharing" target="_blank" rel="noopener noreferrer">Topic 2 - SQL Injection &amp; Parameterized Queries</a>
