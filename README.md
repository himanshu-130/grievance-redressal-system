# Grievance Redressal System

A full-stack web app where students submit complaints, departments resolve them against a deadline, and administrators oversee everything.

## Features

- **Complaints**: category, priority, description and an optional image or PDF (max 5 MB). Each gets a tracking ID such as `GRV-2026-7KQ2MX`.
- **Automatic assignment and deadlines**: the category picks the department; the priority sets the due date (High 2 days, Medium 5, Low 10). Overdue complaints are flagged wherever they appear.
- **Workflow**: Pending → In Progress → Resolved or Rejected. A pending complaint can also be rejected directly, or withdrawn by the student. Rejecting requires a remark.
- **Public tracking**: tracking ID plus email shows the status, department, dates and public remarks. Comments, ratings and staff names stay private.
- **Collaboration**: comment thread, full activity timeline, in-app notifications, and 1 to 5 star ratings after resolution.
- **Email-ready**: sends real email when SMTP is configured, otherwise logs that nothing was sent.
- **Staff dashboard**: the department's complaints with stats, search, filters, sorting and pagination.
- **Admin tools**: all complaints, CSV export of the filtered list, reassignment, deletion, analytics charts and user management.
- **Interface**: dark and light themes, responsive layout, keyboard accessible, respects reduced motion.

## Tech stack

| Part | Built with |
|---|---|
| Client | React, TypeScript, Vite, Tailwind CSS, React Router, lucide-react. Charts are plain CSS and SVG. |
| Server | Node.js, Express, TypeScript, SQLite (better-sqlite3), zod, multer, nodemailer |
| Security | bcryptjs, JSON Web Tokens, helmet, cors, express-rate-limit |

```
client/src   api/  components/  context/  pages/
server/src   db/   routes/      middleware/  services/
```

Access rules live in one place: `scopeFor` in `server/src/services/complaints.ts` decides which complaints a user can see, and every complaint query goes through it.

## Roles and demo accounts

| Role | Email | Password | Can see |
|---|---|---|---|
| Admin | admin@example.com | admin123 | Everything |
| Staff (IT Cell) | staff@example.com | staff123 | Complaints assigned to their department |
| Student | student@example.com | student123 | Their own complaints |

Also seeded: `hostel.staff@`, `academics.staff@`, `estate.staff@`, `exams.staff@` and `welfare.staff@example.com` (staff password), and `asha@example.com` (student password). Only students can register; staff and admin accounts are seeded.

> **Production warning:** these passwords are public. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STAFF_EMAIL` and `STAFF_PASSWORD` **before the first start**, and deactivate the demo students on the Users page. These variables only apply when an account is created. To change a password later, use the Profile page.

## Run locally

Requires Node.js 22 or newer.

```bash
npm run install:all
npm run dev
```

Open http://localhost:5173. The API runs on http://localhost:5000. The database is created and filled with demo data on the first start.

Everything works without configuration. To customise it, copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Without `JWT_SECRET`, a random one is generated on each start, so restarting the server logs everyone out.

| Command | Purpose |
|---|---|
| `npm run dev` | Run client and server with live reload |
| `npm run build` | Build both |
| `npm start` | Run the built server |

To reset the demo data, stop the server and delete `server/grievance.db*` and `server/uploads`.

## API

Errors always have the shape `{ "error": "message" }`. Send the token as `Authorization: Bearer <token>`.

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/register`, `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| POST | `/api/auth/change-password` | Logged in |
| GET | `/api/public/stats` | Public |
| POST | `/api/public/track` | Public (tracking ID and email in the body) |
| POST | `/api/complaints` | Student (multipart, optional `attachment`) |
| GET | `/api/complaints/mine`, `/api/complaints/mine/stats` | Student |
| GET | `/api/complaints/:id`, `/api/complaints/:id/attachment` | Owner, assigned department, admin |
| POST | `/api/complaints/:id/comments` | Owner, assigned department, admin |
| POST | `/api/complaints/:id/withdraw`, `/api/complaints/:id/rate` | Owner |
| GET | `/api/staff/stats`, `/api/staff/complaints`, `/api/staff/complaints/:id` | Staff |
| PATCH | `/api/staff/complaints/:id/status` | Staff |
| GET | `/api/admin/stats`, `/api/admin/analytics`, `/api/admin/departments` | Admin |
| GET | `/api/admin/complaints`, `/api/admin/complaints/export` | Admin |
| PATCH | `/api/admin/complaints/:id/status`, `/api/admin/complaints/:id/department` | Admin |
| DELETE | `/api/admin/complaints/:id` | Admin |
| GET | `/api/admin/users` | Admin |
| PATCH | `/api/admin/users/:id` | Admin |
| GET | `/api/notifications` | Logged in |
| POST | `/api/notifications/:id/read`, `/api/notifications/read-all` | Logged in |

List endpoints accept `search`, `category`, `status` (or `Open`), `priority`, `department`, `overdue=1`, `sort` (`newest`, `oldest`, `due`, `priority`, `updated`), `page` and `limit`.

## Deployment

**Server on Render** (web service, root directory `server`)

- Build command: `npm install --include=dev && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`

| Variable | Notes |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | Required in production: a long random string |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Set before the first start |
| `STAFF_EMAIL`, `STAFF_PASSWORD` | Set before the first start |
| `CLIENT_URL` | The client's address, e.g. `https://your-app.vercel.app`. Separate several with commas. |
| `PORT` | Provided by Render |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional, enables email |
| `DB_PATH`, `UPLOAD_DIR` | Optional, point these at a persistent disk |

**Client on Vercel** (root directory `client`, framework preset Vite)

- Set `VITE_API_URL` to the server's address. It is read at build time, so redeploy after changing it.
- `client/vercel.json` already routes page refreshes to the app.

**Storage limits:** on Render's free tier the disk is ephemeral. Each restart or deploy erases the SQLite database and uploads, and the demo data is seeded again. A real deployment would use managed Postgres and object storage such as S3.
