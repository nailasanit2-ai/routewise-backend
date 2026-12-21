# routewise-backend

# RouteWise Commute - Backend API

# Project Overview

RouteWise Commute is a commuter guide for shared transport in Accra (tro-tros, shared taxis and buses). Commuters can:

- Register, log in, and set their home and work/campus area
- Browse, search and filter route entries (origin, destination, mode, fare range)
- Contribute new routes (shown publicly after admin approval)
- Save favourite routes for quick access
- Log live traffic, queue and delay updates on a route and see recent updates
- Read a Commuter Safety & Etiquette Guide, filter it, and bookmark guides

Admins can approve, edit or remove routes, flag or delete inaccurate delay reports, manage the safety guide, and view summary statistics.

This repository is the **backend** (Node.js, Express, PostgreSQL). The frontend is in a separate repository.

**Tech stack:** Node.js, Express, PostgreSQL (`pg`), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`

## Deployment Links

| Part | Link |
|---|---|
| Backend (Render) | https://YOUR-RENDER-ADDRESS.onrender.com |
| Frontend (GitHub Pages) | https://nailasanit2-ai.github.io/routewise-frontend/ |
| Backend repository | https://github.com/nailasanit2-ai/routewise-backend |
| Frontend repository | https://github.com/nailasanit2-ai/routewise-frontend |

**Please note:** the backend runs on Render's free plan, which sleeps after 15 minutes of inactivity. The first request after a quiet period can take up to a minute. Open the backend link once to wake it, then use the frontend.

## Login Details

| Role | Email | Password |
|---|---|---|
| Admin | admin@routewise.com | Admin123! |
| Test user | naila@test.com | test1234 |

## Feature Checklist

**1. Commuter Accounts & Saved Routes**
- ✅ User registration and login (passwords hashed, JWT sessions)
- ✅ Profile with home area and work/campus area
- ✅ Edit profile details
- ✅ Save and remove favourite routes, and view saved routes

**2. Route & Fare Directory**
- ✅ Browse route entries
- ✅ Contribute routes (origin, destination, mode, fare, travel time, peak-hour note)
- ✅ Search and filter by origin, destination, transit mode and fare range

**3. Live Delay Reports & Commuter Education**
- ✅ Logged-in users post traffic, queue or delay updates on a route
- ✅ View recent status updates for a route
- ✅ Commuter Safety & Etiquette Guide
- ✅ Filter guides by category and search text
- ✅ Bookmark guides and view bookmarked guides

**4. Admin Route Verification & Analytics**
- ✅ Admin-only access, enforced on the server
- ✅ Approve, edit and remove route entries
- ✅ Flag, unflag and delete inaccurate delay reports
- ✅ Add, edit and delete safety guide entries
- ✅ Summary statistics: total routes, delay updates logged, active commuters


## API Overview

| Area | Endpoints |

| Auth and profile | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/users/me` |
| Routes | `GET/POST /api/routes`, `GET /api/routes/:id` (filters: `origin`, `destination`, `mode`, `minFare`, `maxFare`) |
| Saved routes | `GET /api/users/me/saved`, `POST/DELETE /api/routes/:id/save` |
| Delay reports | `GET/POST /api/routes/:id/delays` |
| Guides | `GET /api/guides` (filters: `category`, `q`), `GET /api/guides/categories` |
| Bookmarks | `GET /api/users/me/bookmarks`, `POST/DELETE /api/guides/:id/bookmark` |
| Admin (admin role only) | `/api/admin/routes`, `/api/admin/delays`, `/api/admin/guides`, `/api/admin/stats` |

## Installation Instructions (run locally)

1. Install [Node.js](https://nodejs.org) and [PostgreSQL](https://www.postgresql.org/download/).
2. Clone the repository and install packages:
   ```bash
   git clone https://github.com/nailasanit2-ai/routewise-backend.git
   cd routewise-backend
   npm install
   ```
3. Create a database called `routewise` and build the tables:
   ```bash
   psql -U postgres -c "CREATE DATABASE routewise;"
   psql -U postgres -d routewise -f schema.sql
   ```
4. Create a `.env` file in the project folder:
   ```
   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/routewise
   JWT_SECRET=any-long-random-string
   PORT=5000
   ```
5. Add the admin account, test account and sample data:
   ```bash
   node seed.js
   ```
6. Start the server:
   ```bash
   npm run dev
   ```
   The API runs at http://localhost:5000.

`schema.sql` deletes and recreates all tables, so only run it on a new or local database.

## Notes

- **Active commuters** means users who posted a delay update in the last 7 days.
- New routes from normal users are saved as *pending* and only appear publicly after an admin approves them.
- Delay reports flagged by an admin are hidden from the public list.
- Sample routes, fares and times are example data for demonstration.
- Render's free database expires 30 days after creation. If it has expired, create a new database and rebuild it with `schema.sql` and `seed.js`.

## AI Accountability & Attribution Log

| AI tool | Task | What I modified or verified myself |
|---|---|---|
| Claude | Planned the database tables and API endpoints from the project brief | I chose Question 3, checked the tables against the four requirement blocks, created them in pgAdmin, and confirmed all six existed with a query |
| Claude | Scaffolded the Express server, JWT middleware and the route, delay, guide and admin endpoints | With the aid of Claude, tested each endpoint  in PowerShell: register, login, a wrong password, saving routes, and a normal user being blocked from admin routes with a 403 |
| Claude | Frontend pages, rewritten to match the structure of my own practice project |  I gave Claude my practice code as the style to follow, created and saved each file, and tested every page in the browser |
| Claude | Deployment steps for Render and GitHub Pages |  I created the services, added the environment variables, put my own Render address in common.js, and tested the live site  |
| Claude | Explaining error messages while debugging | I fixed them myself: the wrong database name in .env, a missing auth.js import path, and the VPN blocking the connection  |

**Personal reflection:** While connecting my backend to the Render database, node db.js failed with database "routewise_db" does not exist, because the end of the link in my .env had a different database name from the one Render created. I found the real name (routewise_db_malb) in my pgAdmin connection, corrected the end of the connection string, and re-ran node db.js until it printed "Database connection successful". When I deployed, I used Render's Internal Database URL for the web service and kept the External URL only in my local .env, so the two links no longer got mixed up
